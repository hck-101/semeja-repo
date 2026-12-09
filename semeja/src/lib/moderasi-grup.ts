/**
 * Penanganan laporan oleh Owner Grup + pembekuan (Dev 2, ADR-0012). Server-only.
 *
 * Laporan dikirim anggota lewat POST /api/reports (Dev 5). File ini menangani sisi Owner:
 * daftar laporan, tindakan (abaikan / hapus konten / bekukan 3 hari), daftar pembekuan aktif,
 * dan pembatalan pembekuan lebih awal.
 * Cek izin TIDAK ada di sini: route memakai `wajibOwner` dari `izin-grup.ts`.
 */
import "server-only";
import { QueryTypes, type Transaction } from "sequelize";
import { z } from "zod";
import {
  Id, PEMBEKUAN_HARI, Timestamp, type LaporanUntukOwner, type Pembekuan, type StatusLaporan, type TindakLaporanBody,
} from "@/contracts";
import { HttpError } from "./api";
import { sequelize } from "./db";
import { kirimNotifikasiGrup, pastikanId } from "./grup";
import { hapusFileRak } from "./rak";
import { siarkanKeMeja } from "./realtime";

type Status = z.infer<typeof StatusLaporan>;
type Tindakan = z.infer<typeof TindakLaporanBody>["aksi"];

const UKURAN_HALAMAN = 20;
const SEHARI_MS = 24 * 60 * 60 * 1000;

// ---------- Daftar laporan ----------

/** Isi cursor: waktu dibuat + id laporan terakhir di halaman sebelumnya (urutan terbaru dulu). */
const IsiCursor = z.object({ t: Timestamp, id: Id });

function buatCursor(t: Date | string, id: string): string {
  return Buffer.from(JSON.stringify({ t: new Date(t).toISOString(), id })).toString("base64url");
}

function bacaCursor(cursor: string): z.infer<typeof IsiCursor> {
  try {
    return IsiCursor.parse(JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
  } catch {
    throw new HttpError("VALIDATION_FAILED", "Data tidak valid", { cursor: "tidak valid" });
  }
}

type BarisLaporan = {
  id: string;
  target_jenis: LaporanUntukOwner["targetJenis"];
  target_id: string;
  target_label: string;
  alasan: LaporanUntukOwner["alasan"];
  detail: string | null;
  status: Status;
  tindakan: Tindakan | null;
  created_at: Date | string;
  pelapor_id: string;
  pelapor_username: string;
  pelapor_nama: string;
  pj_id: string;
  pj_username: string;
  pj_nama: string;
};

/**
 * Target laporan + penanggung jawabnya: user terlapor, Host Meja, atau pengunggah item Rak.
 * Inner join ke profil penanggung jawab: laporan yang targetnya sudah tidak ada (misal item Rak
 * dihapus) tidak ditampilkan, karena kontrak mewajibkan `penanggungJawab` terisi.
 * Target juga harus berada di Grup laporan itu (Meja/Rak dari Grup lain diabaikan).
 */
const FROM_LAPORAN = `
    from laporan l
    join profiles pl on pl.id = l.pelapor_id
    left join profiles tu on l.target_jenis = 'user' and tu.id = l.target_id
    left join meja m on l.target_jenis = 'meja' and m.id = l.target_id and m.grup_id = l.grup_id
    left join rak_item r on l.target_jenis = 'rak_item' and r.id = l.target_id and r.grup_id = l.grup_id
    join profiles pj on pj.id = case l.target_jenis
                                  when 'user' then tu.id
                                  when 'meja' then m.host_id
                                  when 'rak_item' then r.uploader_id
                                end`;

const SELECT_LAPORAN = `
  select l.id, l.target_jenis, l.target_id, l.alasan, l.detail, l.status, l.tindakan, l.created_at,
         case l.target_jenis
           when 'user' then tu.nama
           when 'meja' then m.mapel || ' · ' || m.topik
           when 'rak_item' then r.judul
         end as target_label,
         pl.id as pelapor_id, pl.username as pelapor_username, pl.nama as pelapor_nama,
         pj.id as pj_id, pj.username as pj_username, pj.nama as pj_nama
  ${FROM_LAPORAN}`;

function keLaporan(b: BarisLaporan): LaporanUntukOwner {
  return {
    id: b.id,
    pelapor: { id: b.pelapor_id, username: b.pelapor_username, nama: b.pelapor_nama },
    targetJenis: b.target_jenis,
    targetId: b.target_id,
    targetLabel: b.target_label,
    penanggungJawab: { id: b.pj_id, username: b.pj_username, nama: b.pj_nama },
    alasan: b.alasan,
    detail: b.detail,
    status: b.status,
    tindakan: b.tindakan,
    dibuatAt: new Date(b.created_at).toISOString(),
  };
}

/**
 * Laporan satu Grup untuk Owner, terbaru dulu, 20 per halaman.
 * @param status Filter status; undefined = semua.
 * @returns Bentuk `page(LaporanUntukOwner)`: `{ data, nextCursor }`.
 */
export async function daftarLaporanGrup(
  grupId: string,
  status: Status | undefined,
  cursor: string | undefined,
): Promise<{ data: LaporanUntukOwner[]; nextCursor: string | null }> {
  const posisi = cursor ? bacaCursor(cursor) : null;
  // Ambil satu baris lebih untuk tahu apakah masih ada halaman berikutnya.
  const baris = await sequelize.query<BarisLaporan>(
    `${SELECT_LAPORAN}
      where l.grup_id = $1
        and ($2::status_laporan is null or l.status = $2::status_laporan)
        and ($3::timestamptz is null or (l.created_at, l.id) < ($3::timestamptz, $4::uuid))
      order by l.created_at desc, l.id desc
      limit $5`,
    { bind: [grupId, status ?? null, posisi?.t ?? null, posisi?.id ?? null, UKURAN_HALAMAN + 1], type: QueryTypes.SELECT },
  );
  const halaman = baris.slice(0, UKURAN_HALAMAN);
  const terakhir = halaman.at(-1);
  return {
    data: halaman.map(keLaporan),
    nextCursor: baris.length > UKURAN_HALAMAN && terakhir ? buatCursor(terakhir.created_at, terakhir.id) : null,
  };
}

// ---------- Tindakan Owner ----------

/** Pekerjaan yang dijalankan SETELAH transaksi commit (Storage & Realtime tidak ikut rollback). */
type SetelahCommit = { hapusFile: string | null; mejaDibatalkan: string | null; mejaDikeluarkan: string[] };

/**
 * Jalankan tindakan Owner atas satu laporan, lalu tutup laporan (status `selesai`).
 * - abaikan: hanya menutup laporan.
 * - hapus_konten: hapus item Rak, atau batalkan Meja yang masih terjadwal. Laporan terbuka lain
 *   atas konten yang sama ikut ditutup. Tidak berlaku untuk laporan terhadap anggota.
 * - bekukan: pembekuan 3 hari, keluarkan penanggung jawab dari Meja terjadwal dan tutup
 *   laporan terbuka lain yang langsung menargetkan pengguna itu di Grup ini.
 * Pelapor mendapat notifikasi `laporan_ditangani`; yang dibekukan mendapat `dibekukan`.
 * @returns Pembekuan yang dibuat (aksi bekukan), selain itu null.
 * @throws 404 NOT_FOUND, 400 VALIDATION_FAILED (sudah ditangani / aksi tidak cocok), 409 MEJA_NOT_EDITABLE.
 */
export async function tindakLaporan(
  grupId: string,
  laporanId: string,
  ownerId: string,
  body: z.infer<typeof TindakLaporanBody>,
): Promise<Pembekuan | null> {
  pastikanId(laporanId, "Laporan tidak ditemukan");
  const setelah: SetelahCommit = { hapusFile: null, mejaDibatalkan: null, mejaDikeluarkan: [] };

  const pembekuan = await sequelize.transaction(async (transaction) => {
    // Urutkan tindakan per Grup sebelum mengunci laporan karena satu aksi bisa menutup beberapa laporan.
    const grupNama = await ambilNamaGrup(grupId, transaction);
    const [laporan] = await sequelize.query<{ id: string; status: Status; target_jenis: BarisLaporan["target_jenis"]; target_id: string }>(
      "select id, status, target_jenis, target_id from laporan where id = $1 and grup_id = $2 for update",
      { bind: [laporanId, grupId], type: QueryTypes.SELECT, transaction },
    );
    if (!laporan) throw new HttpError("NOT_FOUND", "Laporan tidak ditemukan");
    if (laporan.status === "selesai") {
      throw new HttpError("VALIDATION_FAILED", "Laporan ini sudah ditangani", { laporan: "Laporan ini sudah ditangani" });
    }
    let hasil: Pembekuan | null = null;
    let laporanDitutup = [laporan.id];
    if (body.aksi === "hapus_konten") {
      await hapusKonten(grupId, ownerId, grupNama, laporan.target_jenis, laporan.target_id, setelah, transaction);
      // Konten sudah hilang/dibatalkan: laporan terbuka lain atas konten yang sama tidak perlu ditinjau lagi.
      laporanDitutup = await idLaporanTerbukaTarget(grupId, laporan.target_jenis, laporan.target_id, transaction);
    } else if (body.aksi === "bekukan") {
      hasil = await bekukan(grupId, ownerId, grupNama, laporan, setelah, transaction);
      const laporanAnggota = await idLaporanTerbukaTarget(grupId, "user", hasil.profil.id, transaction);
      laporanDitutup = [laporan.id, ...laporanAnggota];
    }

    // Tutup laporan; pelapor diberi kabar tanpa menyebut tindakannya (identitas & hukuman tetap urusan Owner).
    const pelapor = await sequelize.query<{ pelapor_id: string }>(
      `update laporan
          set status = 'selesai', tindakan = $2, ditangani_oleh = $3, catatan_owner = $4
        where id = any($1::uuid[])
        returning pelapor_id`,
      { bind: [laporanDitutup, body.aksi, ownerId, body.catatan?.trim() || null], type: QueryTypes.SELECT, transaction },
    );
    // Tanpa aktorId: ini kabar moderasi, tetap dikirim walau pelapor memblokir Owner.
    await kirimNotifikasiGrup(
      { penerimaIds: pelapor.map((p) => p.pelapor_id), notifikasi: { jenis: "laporan_ditangani", data: { grupId, grupNama } } },
      transaction,
    );
    return hasil;
  });

  // Efek di luar database, setelah commit.
  await hapusFileRak(setelah.hapusFile);
  if (setelah.mejaDibatalkan) await siarkanKeMeja(setelah.mejaDibatalkan, { tipe: "dibatalkan", alasan: ALASAN_BATAL });
  if (pembekuan) {
    for (const mejaId of setelah.mejaDikeluarkan) await siarkanKeMeja(mejaId, { tipe: "dikeluarkan", profilId: pembekuan.profil.id });
  }
  return pembekuan;
}

const ALASAN_BATAL = "Dibatalkan oleh pemilik grup karena laporan anggota";

async function ambilNamaGrup(grupId: string, transaction: Transaction): Promise<string> {
  const [g] = await sequelize.query<{ nama: string }>("select nama from grup where id = $1 for no key update", {
    bind: [grupId],
    type: QueryTypes.SELECT,
    transaction,
  });
  if (!g) throw new HttpError("NOT_FOUND", "Grup tidak ditemukan");
  return g.nama;
}

/** Id laporan berstatus belum selesai untuk target yang sama di Grup ini (termasuk laporan yang sedang ditindak). */
async function idLaporanTerbukaTarget(grupId: string, jenis: BarisLaporan["target_jenis"], targetId: string, transaction: Transaction): Promise<string[]> {
  const baris = await sequelize.query<{ id: string }>(
    `select id from laporan
      where grup_id = $1 and target_jenis = $2::target_laporan and target_id = $3 and status <> 'selesai'
      for update`,
    { bind: [grupId, jenis, targetId], type: QueryTypes.SELECT, transaction },
  );
  return baris.map((b) => b.id);
}

/**
 * Hapus konten yang dilaporkan.
 * - rak_item: hapus barisnya sekarang, file Storage setelah commit. Jika sudah terhapus, cukup tutup laporan.
 * - meja: batalkan jika masih terjadwal (peserta, co-host, dan Host dikabari). Sudah dibatalkan = cukup tutup.
 *   Meja yang sudah dimulai/selesai tidak bisa dibatalkan: Owner bisa memilih bekukan atau abaikan.
 */
async function hapusKonten(
  grupId: string,
  ownerId: string,
  grupNama: string,
  jenis: BarisLaporan["target_jenis"],
  targetId: string,
  setelah: SetelahCommit,
  transaction: Transaction,
): Promise<void> {
  if (jenis === "user") {
    throw new HttpError("VALIDATION_FAILED", "Laporan terhadap anggota tidak memiliki konten untuk dihapus", {
      aksi: "Pilih abaikan atau bekukan",
    });
  }

  if (jenis === "rak_item") {
    const [r] = await sequelize.query<{ storage_path: string | null }>(
      "delete from rak_item where id = $1 and grup_id = $2 returning storage_path",
      { bind: [targetId, grupId], type: QueryTypes.SELECT, transaction },
    );
    setelah.hapusFile = r?.storage_path ?? null;
    return;
  }

  // Kunci Meja supaya tidak bentrok dengan Host yang menekan Mulai di saat yang sama.
  const [m] = await sequelize.query<{ id: string; status: string; topik: string; host_id: string; cohost_id: string | null }>(
    "select id, status, topik, host_id, cohost_id from meja where id = $1 and grup_id = $2 for update",
    { bind: [targetId, grupId], type: QueryTypes.SELECT, transaction },
  );
  if (!m || m.status === "dibatalkan") return;
  if (m.status !== "terjadwal") {
    throw new HttpError("MEJA_NOT_EDITABLE", "Meja yang sudah dimulai atau selesai tidak dapat dibatalkan. Pilih bekukan atau abaikan.");
  }
  await sequelize.query("update meja set status = 'dibatalkan', alasan_batal = $2 where id = $1", {
    bind: [m.id, ALASAN_BATAL],
    transaction,
  });
  const peserta = await sequelize.query<{ profile_id: string }>("select profile_id from meja_peserta where meja_id = $1", {
    bind: [m.id],
    type: QueryTypes.SELECT,
    transaction,
  });
  await kirimNotifikasiGrup(
    {
      penerimaIds: [m.host_id, ...(m.cohost_id ? [m.cohost_id] : []), ...peserta.map((p) => p.profile_id)],
      aktorId: ownerId,
      notifikasi: { jenis: "meja_batal", data: { mejaId: m.id, grupNama, topik: m.topik, otomatis: false, alasan: ALASAN_BATAL } },
    },
    transaction,
  );
  setelah.mejaDibatalkan = m.id;
}

/**
 * Bekukan penanggung jawab laporan selama PEMBEKUAN_HARI hari di Grup ini.
 * Ia dikeluarkan dari Meja Grup yang masih terjadwal (sebagai peserta) dan dilepas dari posisi co-host-nya.
 * Meja terjadwal yang ia buka sebagai Host tidak diubah; Owner bisa membatalkannya lewat laporan Meja.
 */
async function bekukan(
  grupId: string,
  ownerId: string,
  grupNama: string,
  laporan: { id: string; target_jenis: BarisLaporan["target_jenis"]; target_id: string },
  setelah: SetelahCommit,
  transaction: Transaction,
): Promise<Pembekuan> {
  const [pj] = await sequelize.query<{ id: string; username: string; nama: string }>(
    `select pj.id, pj.username, pj.nama ${FROM_LAPORAN} where l.id = $1`,
    { bind: [laporan.id], type: QueryTypes.SELECT, transaction },
  );
  if (!pj) throw new HttpError("NOT_FOUND", "Yang dilaporkan sudah tidak ada di Grup ini");
  if (pj.id === ownerId) {
    throw new HttpError("VALIDATION_FAILED", "Pemilik tidak dapat membekukan dirinya sendiri", { aksi: "Pilih abaikan" });
  }

  const sampai = new Date(Date.now() + PEMBEKUAN_HARI * SEHARI_MS);
  const [baru] = await sequelize.query<{ id: string; created_at: Date | string }>(
    `insert into grup_pembekuan (grup_id, profile_id, sampai, laporan_id, dibuat_oleh)
     values ($1, $2, $3, $4, $5) returning id, created_at`,
    { bind: [grupId, pj.id, sampai.toISOString(), laporan.id, ownerId], type: QueryTypes.SELECT, transaction },
  );

  // Keluarkan dari Meja Grup yang belum dimulai (ADR-0012). Meja yang sedang berjalan tidak diganggu.
  const keluar = await sequelize.query<{ meja_id: string }>(
    `delete from meja_peserta mp using meja m
      where m.id = mp.meja_id and m.grup_id = $1 and m.status = 'terjadwal' and mp.profile_id = $2
      returning mp.meja_id`,
    { bind: [grupId, pj.id], type: QueryTypes.SELECT, transaction },
  );
  setelah.mejaDikeluarkan = keluar.map((k) => k.meja_id);
  await sequelize.query("update meja set cohost_id = null where grup_id = $1 and status = 'terjadwal' and cohost_id = $2", {
    bind: [grupId, pj.id],
    transaction,
  });

  // Tanpa aktorId: kabar pembekuan tetap sampai walau ia memblokir Owner.
  await kirimNotifikasiGrup(
    { penerimaIds: [pj.id], notifikasi: { jenis: "dibekukan", data: { grupId, grupNama, sampai: sampai.toISOString() } } },
    transaction,
  );

  return {
    id: baru.id,
    profil: { id: pj.id, username: pj.username, nama: pj.nama },
    sampai: sampai.toISOString(),
    laporanId: laporan.id,
    dibuatAt: new Date(baru.created_at).toISOString(),
  };
}

// ---------- Pembekuan ----------

/** Pembekuan yang masih berlaku di Grup ini (belum dibatalkan dan `sampai` belum lewat), yang paling cepat berakhir dulu. */
export async function daftarPembekuanAktif(grupId: string): Promise<Pembekuan[]> {
  const baris = await sequelize.query<{
    id: string; sampai: Date | string; laporan_id: string | null; created_at: Date | string;
    profile_id: string; username: string; nama: string;
  }>(
    `select gp.id, gp.sampai, gp.laporan_id, gp.created_at, p.id as profile_id, p.username, p.nama
       from grup_pembekuan gp
       join profiles p on p.id = gp.profile_id
      where gp.grup_id = $1 and gp.dibatalkan_at is null and gp.sampai > now()
      order by gp.sampai`,
    { bind: [grupId], type: QueryTypes.SELECT },
  );
  return baris.map((b) => ({
    id: b.id,
    profil: { id: b.profile_id, username: b.username, nama: b.nama },
    sampai: new Date(b.sampai).toISOString(),
    laporanId: b.laporan_id,
    dibuatAt: new Date(b.created_at).toISOString(),
  }));
}

/**
 * Batalkan semua pembekuan aktif satu pengguna di Grup ini lebih awal (isi `dibatalkan_at`).
 * Baris tidak dihapus supaya riwayat siapa yang pernah dibekukan tetap ada.
 * @throws 404 NOT_FOUND jika tidak ada pembekuan aktif.
 */
export async function batalkanPembekuan(grupId: string, userId: string): Promise<void> {
  pastikanId(userId, "Pembekuan tidak ditemukan");
  const baris = await sequelize.query<{ id: string }>(
    `update grup_pembekuan set dibatalkan_at = now()
      where grup_id = $1 and profile_id = $2 and dibatalkan_at is null and sampai > now()
      returning id`,
    { bind: [grupId, userId], type: QueryTypes.SELECT },
  );
  if (baris.length === 0) throw new HttpError("NOT_FOUND", "Pembekuan tidak ditemukan");
}
