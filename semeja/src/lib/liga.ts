import "server-only";
import { QueryTypes, type Transaction } from "sequelize";
import { KAPASITAS_LIGA, NAMA_TINGKAT_LIGA, type LigaMingguan } from "@/contracts/liga";
import { sequelize } from "./db";
import { awalMingguWib, tanggalWib } from "./waktu-wib";

const SEMINGGU_MS = 7 * 24 * 60 * 60 * 1000;
type TempatLiga = { minggu: string; tingkat: number; kursi: number; perpindahan: number | null };
type SkorLiga = {
  id: string;
  username: string;
  nama: string;
  detik: number;
  bertambah_sampai: Date | null;
  terblokir: boolean;
};

const awalKursi = (kursi: number) => Math.floor((kursi - 1) / KAPASITAS_LIGA) * KAPASITAS_LIGA;
const batasiTingkat = (tingkat: number) => Math.min(NAMA_TINGKAT_LIGA.length, Math.max(1, tingkat));

function kuotaPerpindahan(tingkat: number, jumlah: number) {
  const kuota = Math.floor(jumlah / 4);
  return {
    kuotaNaik: tingkat < NAMA_TINGKAT_LIGA.length ? kuota : 0,
    kuotaTurun: tingkat > 1 ? kuota : 0,
  };
}

async function tempatTerakhir(userId: string, minggu: string, transaction?: Transaction) {
  const [tempat] = await sequelize.query<TempatLiga>(
    `select minggu::text, tingkat, kursi, perpindahan
       from liga_peserta
      where profile_id = $1 and minggu <= $2::date
      order by minggu desc limit 1`,
    { bind: [userId, minggu], type: QueryTypes.SELECT, transaction },
  );
  return tempat;
}

async function skorKelompok(tempat: TempatLiga, saat: Date, userId: string, transaction?: Transaction) {
  const mulai = new Date(`${tempat.minggu}T00:00:00+07:00`);
  const akhir = new Date(mulai.getTime() + SEMINGGU_MS);
  // Solo uses the portion inside the week, capped at its plan. Meja time is credited when saved.
  return sequelize.query<SkorLiga>(
    `with anggota as (
       select profile_id, kursi from liga_peserta
        where minggu = $1::date and tingkat = $2 and kursi > $3 and kursi <= $4
     ), sesi as (
       select s.profile_id, s.sumber, s.selesai_at, s.durasi_detik,
              greatest(s.mulai_at, $5::timestamptz) as mulai,
              least(s.mulai_at + s.durasi_rencana_menit * interval '1 minute', $7::timestamptz) as batas
         from study_sessions s join anggota a on a.profile_id = s.profile_id
        where (s.sumber = 'solo' and s.mulai_at < $6::timestamptz
               and (s.selesai_at is null or s.selesai_at > $5::timestamptz))
           or (s.sumber = 'meja' and s.selesai_at >= $5::timestamptz
               and s.selesai_at <= $6::timestamptz and s.selesai_at < $7::timestamptz)
     ), skor as (
       select profile_id,
              sum(case when sumber = 'meja' then durasi_detik
                   else greatest(0, floor(extract(epoch from (least(selesai_at, batas, $6::timestamptz) - mulai)))) end)::int as detik,
              max(batas) filter (where sumber = 'solo' and selesai_at is null and batas > $6::timestamptz) as bertambah_sampai
         from sesi group by profile_id
     )
     select p.id, p.username, p.nama, coalesce(s.detik, 0) as detik, s.bertambah_sampai,
            exists (select 1 from blokir b
                     where (b.pemblokir_id = $8 and b.diblokir_id = p.id)
                        or (b.diblokir_id = $8 and b.pemblokir_id = p.id)) as terblokir
       from anggota a join profiles p on p.id = a.profile_id
       left join skor s on s.profile_id = p.id
      order by detik desc, a.kursi`,
    {
      bind: [tempat.minggu, tempat.tingkat, awalKursi(tempat.kursi), awalKursi(tempat.kursi) + KAPASITAS_LIGA,
        mulai.toISOString(), saat.toISOString(), akhir.toISOString(), userId],
      type: QueryTypes.SELECT,
      transaction,
    },
  );
}

async function bentukLiga(userId: string, sekarang: Date, tempat?: TempatLiga, transaction?: Transaction): Promise<LigaMingguan> {
  const mulai = awalMingguWib(sekarang);
  const periode = {
    mulaiAt: mulai.toISOString(),
    berakhirAt: new Date(mulai.getTime() + SEMINGGU_MS).toISOString(),
    diukurAt: sekarang.toISOString(),
  };
  if (!tempat || tempat.minggu !== tanggalWib(mulai)) return { ...periode, kelompok: null };

  const skor = await skorKelompok(tempat, sekarang, userId, transaction);
  if (!skor.some((baris) => baris.id === userId)) return { ...periode, kelompok: null };
  const tingkat = batasiTingkat(tempat.tingkat);
  return { ...periode, kelompok: {
    tingkat,
    jumlahPeserta: skor.length,
    ...kuotaPerpindahan(tingkat, skor.length),
    peringkat: skor.map((baris, i) => ({
      peringkat: i + 1,
      profil: { id: baris.id, username: baris.username, nama: baris.nama },
      detik: baris.detik,
      bertambahSampai: baris.bertambah_sampai?.toISOString() ?? null,
      isSaya: baris.id === userId,
    })).filter((_, i) => !skor[i].terblokir),
  } };
}

async function tetapkanPerpindahan(tempat: TempatLiga, userId: string, transaction: Transaction) {
  const akhir = new Date(new Date(`${tempat.minggu}T00:00:00+07:00`).getTime() + SEMINGGU_MS);
  const skor = await skorKelompok(tempat, akhir, userId, transaction);
  const { kuotaNaik, kuotaTurun } = kuotaPerpindahan(tempat.tingkat, skor.length);
  const perubahan = skor.map((_, i) => i < kuotaNaik ? 1 : i >= skor.length - kuotaTurun ? -1 : 0);
  await sequelize.query(
    `update liga_peserta l set perpindahan = hasil.delta
       from unnest($3::uuid[], $4::smallint[]) as hasil(profil, delta)
      where l.minggu = $1::date and l.tingkat = $2 and l.profile_id = hasil.profil and l.perpindahan is null`,
    { bind: [tempat.minggu, tempat.tingkat, skor.map((baris) => baris.id), perubahan], transaction },
  );
  return perubahan[skor.findIndex((baris) => baris.id === userId)] ?? 0;
}

export async function ambilLiga(userId: string) {
  const sekarang = new Date();
  const tempat = await tempatTerakhir(userId, tanggalWib(awalMingguWib(sekarang)));
  return bentukLiga(userId, sekarang, tempat);
}

export function gabungLiga(userId: string) {
  return sequelize.transaction(async (transaction) => {
    // Serialize seat assignments and weekly results, including simultaneous first joins.
    await sequelize.query("select pg_advisory_xact_lock(hashtext('semeja.liga'), 1)", { transaction });
    const sekarang = new Date();
    const minggu = tanggalWib(awalMingguWib(sekarang));
    const lalu = await tempatTerakhir(userId, minggu, transaction);
    if (lalu?.minggu === minggu) return bentukLiga(userId, sekarang, lalu, transaction);

    let tingkat = 1;
    if (lalu) {
      const perpindahan = lalu.perpindahan ?? await tetapkanPerpindahan(lalu, userId, transaction);
      tingkat = batasiTingkat(batasiTingkat(lalu.tingkat) + perpindahan);
    }
    const [tempat] = await sequelize.query<TempatLiga>(
      `insert into liga_peserta (minggu, profile_id, tingkat, kursi)
       select $1::date, $2::uuid, $3::int, coalesce(max(kursi), 0) + 1
         from liga_peserta where minggu = $1::date and tingkat = $3::int
       returning minggu::text, tingkat, kursi, perpindahan`,
      { bind: [minggu, userId, tingkat], transaction, type: QueryTypes.SELECT },
    );
    return bentukLiga(userId, sekarang, tempat, transaction);
  });
}
