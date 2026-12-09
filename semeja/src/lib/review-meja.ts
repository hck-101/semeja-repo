import "server-only";
import { Op, QueryTypes, type Transaction } from "sequelize";
import type { z } from "zod";
import { detikMeja, detikSegmen } from "@/contracts/clock";
import type { ReviewBody, ReviewMeja, RiwayatMeja } from "@/contracts/meja";
import { Meja, MejaPeserta, MejaSegmen } from "@/models/meja";
import { HttpError } from "./api";
import { sequelize } from "./db";
import { pastikanId } from "./grup";
import { keDaftarSegmen, keProfil, keStatusJam } from "./meja";
import { salingTerblokir } from "./profil";

export async function daftarRiwayatMeja(userId: string): Promise<RiwayatMeja> {
  const [tabel] = await sequelize.query<{ tersedia: boolean }>(
    "select to_regclass('public.blokir') is not null as tersedia",
    { type: QueryTypes.SELECT },
  );
  const filterBlokir = tabel?.tersedia ? `and not exists (
    select 1 from blokir b
    where (b.pemblokir_id = $1 and b.diblokir_id in (m.host_id, m.cohost_id))
       or (b.diblokir_id = $1 and b.pemblokir_id in (m.host_id, m.cohost_id))
  )` : "";

  type BarisRiwayat = Omit<RiwayatMeja[number], "mulaiRencana"> & { mulaiRencana: Date };
  const riwayat = await sequelize.query<BarisRiwayat>(
    `select m.id, m.topik, m.status, m.mulai_rencana as "mulaiRencana",
            jsonb_build_object('nama', g.nama) as grup,
            (select count(*)::int from meja_peserta p where p.meja_id = m.id and p.checkin_at is not null) as "jumlahHadir"
     from meja m join grup g on g.id = m.grup_id
     where m.status in ('selesai', 'dibatalkan')
       and (m.host_id = $1 or m.cohost_id = $1 or exists (
         select 1 from meja_peserta p where p.meja_id = m.id and p.profile_id = $1
       ))
       ${filterBlokir}
     order by coalesce(m.selesai_at, m.mulai_rencana) desc, m.id desc`,
    { bind: [userId], type: QueryTypes.SELECT },
  );
  return riwayat.map((meja) => ({ ...meja, mulaiRencana: meja.mulaiRencana.toISOString() }));
}

async function konteksReview(mejaId: string, userId: string) {
  pastikanId(mejaId, "Meja tidak ditemukan");
  const meja = await Meja.findByPk(mejaId);
  if (!meja) throw new HttpError("NOT_FOUND", "Meja tidak ditemukan");

  const saya = await MejaPeserta.findOne({ where: { meja_id: mejaId, profile_id: userId } });
  if (!saya && meja.host_id !== userId && meja.cohost_id !== userId) {
    throw new HttpError("FORBIDDEN", "Ulasan hanya tersedia untuk pemandu, pendamping pemandu, dan peserta Meja ini.");
  }
  if (await salingTerblokir(userId, meja.host_id) || (meja.cohost_id && await salingTerblokir(userId, meja.cohost_id))) {
    throw new HttpError("NOT_FOUND", "Meja tidak ditemukan");
  }

  const status = meja.status;
  if (status !== "selesai" && status !== "dibatalkan") {
    throw new HttpError("MEJA_NOT_EDITABLE", "Ulasan terbuka setelah Meja berakhir.");
  }
  return { meja, status, hadir: Boolean(saya?.checkin_at) };
}

type KonteksReview = Awaited<ReturnType<typeof konteksReview>>;

async function bacaReview({ meja, status, hadir }: KonteksReview, userId: string, transaction?: Transaction): Promise<ReviewMeja> {
  const selesai = status === "selesai";
  const [segmenBaris, pesertaHadir] = await Promise.all([
    MejaSegmen.findAll({ where: { meja_id: meja.id }, order: [["urutan", "ASC"]], transaction }),
    MejaPeserta.findAll({
      where: { meja_id: meja.id, checkin_at: { [Op.ne]: null } },
      include: [{ association: "profil", attributes: ["id", "username", "nama"], required: true }],
      order: [["checkin_at", "ASC"], ["profile_id", "ASC"]],
      transaction,
    }),
  ]);
  const segmen = keDaftarSegmen(segmenBaris, meja.mulai_rencana, new Map());
  const belajar = segmen.filter((item) => item.aktivitas !== "istirahat");
  const jam = keStatusJam(meja);
  const waktuAkhir = meja.selesai_at ?? new Date();

  return {
    mejaId: meja.id,
    status,
    jumlahHadir: pesertaHadir.length,
    rencanaDetik: belajar.reduce((total, item) => total + item.durasiRencanaMenit * 60, 0),
    realisasiDetik: selesai ? detikMeja(jam, waktuAkhir) : 0,
    totalBersamaDetik: pesertaHadir.reduce((total, item) => total + (item.durasi_detik ?? 0), 0),
    waktuSayaDetik: selesai ? pesertaHadir.find((item) => item.profile_id === userId)?.durasi_detik ?? null : null,
    perSegmen: selesai ? belajar.map((item) => ({
      aktivitas: item.aktivitas,
      catatan: item.catatan,
      rencanaDetik: item.durasiRencanaMenit * 60,
      realitaDetik: item.status === "selesai" ? detikSegmen(item, jam, waktuAkhir) : null,
      status: item.status === "selesai" ? "selesai" : "dilewati",
    })) : [],
    quiz: selesai ? await ringkasanQuiz(segmenBaris, userId, hadir, transaction) : [],
    pesertaHadir: pesertaHadir.map((item) => keProfil(item.profil!)),
    catatanHost: selesai ? meja.catatan_host : null,
    kalimat: selesai ? pesertaHadir.flatMap((item) => item.kalimat ? [{ profil: keProfil(item.profil!), kalimat: item.kalimat }] : []) : [],
    ringkasanAi: selesai ? meja.ringkasan_ai : null,
  };
}

async function ringkasanQuiz(segmen: MejaSegmen[], userId: string, hadir: boolean, transaction?: Transaction): Promise<ReviewMeja["quiz"]> {
  const quiz = segmen.filter((item) => item.aktivitas === "quiz" && (item.status === "selesai" || item.status === "dilewati"));
  if (quiz.length === 0) return [];

  const [tabel] = await sequelize.query<{ tersedia: boolean }>(
    "select to_regclass('public.quiz_soal') is not null and to_regclass('public.quiz_jawaban') is not null as tersedia",
    { type: QueryTypes.SELECT, transaction },
  );
  if (!tabel.tersedia) return [];

  const hasil = await sequelize.query<ReviewMeja["quiz"][number]>(
    `select s.segmen_id as "segmenId", count(*)::int as "totalSoal",
      (count(*) filter (where j.pilihan = s.jawaban_benar))::int as "skorSaya"
     from quiz_soal s
     left join quiz_jawaban j on j.soal_id = s.id and j.profile_id = $2
     where s.segmen_id = any($1::uuid[])
     group by s.segmen_id`,
    { bind: [quiz.map((item) => item.id), userId], type: QueryTypes.SELECT, transaction },
  );
  const menurutSegmen = new Map(hasil.map((item) => [item.segmenId, item]));
  return quiz.flatMap((item) => {
    const ringkasan = menurutSegmen.get(item.id);
    return ringkasan ? [{ ...ringkasan, skorSaya: hadir && item.mulai_at ? ringkasan.skorSaya : null }] : [];
  });
}

export async function ambilReviewMeja(mejaId: string, userId: string) {
  return bacaReview(await konteksReview(mejaId, userId), userId);
}

export async function simpanReviewMeja(mejaId: string, userId: string, body: z.infer<typeof ReviewBody>) {
  const konteks = await konteksReview(mejaId, userId);
  if (konteks.status !== "selesai") throw new HttpError("MEJA_CLOSED", "Ulasan Meja yang dibatalkan tidak dapat disunting.");

  if ("catatanHost" in body && konteks.meja.host_id !== userId) {
    throw new HttpError("NOT_MEJA_HOST", "Hanya pemandu yang dapat mengisi catatan.");
  }

  return sequelize.transaction(async (transaction) => {
    if ("catatanHost" in body) {
      await Meja.update({ catatan_host: body.catatanHost }, { where: { id: mejaId }, transaction });
    } else {
      const [terubah] = await MejaPeserta.update({ kalimat: body.kalimat }, {
        where: { meja_id: mejaId, profile_id: userId, checkin_at: { [Op.ne]: null } },
        transaction,
      });
      if (!terubah) throw new HttpError("NOT_CHECKED_IN", "Anda perlu mengonfirmasi kehadiran untuk menulis refleksi.");
    }
    // Baca catatan terbaru juga saat peserta dan Host menyimpan secara bersamaan.
    await konteks.meja.reload({ transaction });
    return bacaReview(konteks, userId, transaction);
  });
}
