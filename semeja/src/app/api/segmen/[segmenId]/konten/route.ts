import type { Transaction } from "sequelize";
import { kontenTerkunci, SimpanKontenBody, type IsiKonten } from "@/contracts/challenge";
import { Id } from "@/contracts/common";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { ambilBedahSoal, ambilPemantik, gantiBedahSoal, gantiPemantik } from "@/lib/bedah-diskusi";
import { sequelize } from "@/lib/db";
import { requireHost } from "@/lib/izin-meja";
import { ambilFlashcard, ambilQuiz, ambilQuizPeserta, gantiFlashcard, gantiQuiz } from "@/lib/konten-challenge";
import { kunciMejaDanSegmen } from "@/lib/konten-penampil";
import { ambilSlidePresentasi, gantiSlidePresentasi } from "@/lib/presentasi";
import { Meja, MejaPeserta, MejaSegmen } from "@/models/meja";

type Ctx = RouteContext<"/api/segmen/[segmenId]/konten">;

/** GET: Host/co-host melihat semua; peserta hanya setelah check-in dan segmen mulai, dengan isi rahasia disaring. */
export const GET = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser(req);
  const { segmen, meja } = await cariSegmen((await ctx.params).segmenId);
  const modePeserta = new URL(req.url).searchParams.get("mode") === "peserta";
  const aksesPengelola = !modePeserta && (user.id === meja.host_id || user.id === meja.cohost_id);

  if (!aksesPengelola) {
    const peserta = await MejaPeserta.findOne({ where: { meja_id: meja.id, profile_id: user.id } });
    const segmenTerbuka = segmen.status === "berjalan" || segmen.status === "selesai";
    const presentasiDibatalkan = segmen.aktivitas === "presentasi" && meja.status === "dibatalkan";
    if (!peserta?.checkin_at || !segmenTerbuka || presentasiDibatalkan) {
      throw new HttpError("CONTENT_NOT_OPEN", "Konten terbuka setelah Anda mengonfirmasi kehadiran dan segmen dimulai.");
    }
  }

  const respons = ok(await susunKonten(segmen, meja, aksesPengelola, user.id));
  respons.headers.set("Cache-Control", "private, no-store");
  return respons;
});

/** PUT: Host/co-host mengganti semua konten segmen, selama konten belum terkunci. */
export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser(req);
  const { segmenId } = await ctx.params;
  const awal = await cariSegmen(segmenId);
  requireHost(awal.meja, user.id);
  const body = await parseBody(req, SimpanKontenBody);

  // Satu transaksi: kalau salah satu langkah gagal, konten lama tetap utuh.
  const data = await sequelize.transaction(async (transaction) => {
    const { meja, segmen } = await kunciMejaDanSegmen(segmenId, transaction);
    requireHost(meja, user.id);
    if (body.aktivitas !== segmen.aktivitas) throw new HttpError("SEGMENT_TYPE_MISMATCH", "Jenis konten tidak sama dengan aktivitas segmen.");
    if (kontenTerkunci({ status: meja.status, mulaiRencana: meja.mulai_rencana })) {
      throw new HttpError("CONTENT_LOCKED", "Konten terkunci karena Meja sudah dimulai atau jam mulainya sudah lewat.");
    }
    if (body.aktivitas === "flashcard") await gantiFlashcard(segmen.id, body.kartu, transaction);
    if (body.aktivitas === "quiz") await gantiQuiz(segmen.id, body.soal, transaction);
    if (body.aktivitas === "bedah_soal") await gantiBedahSoal(segmen.id, body.item, transaction);
    if (body.aktivitas === "diskusi") await gantiPemantik(segmen.id, body.pemantik, transaction);
    if (body.aktivitas === "presentasi") await gantiSlidePresentasi(segmen.id, body.slide, transaction);
    await segmen.update({ sumber_konten: body.sumber, indeks_tampil: 0 }, { transaction });
    return susunKonten(segmen, meja, true, user.id, transaction);
  });

  return ok(data);
});

/** Ambil segmen + Meja-nya. 404 kalau tidak ada; 422 kalau segmen bukan Challenge. */
async function cariSegmen(segmenId: string) {
  // ID rusak langsung 404; kalau diteruskan, Postgres menolak cast uuid dan route menjawab 500.
  const segmen = Id.safeParse(segmenId).success ? await MejaSegmen.findByPk(segmenId) : null;
  const meja = segmen ? await Meja.findByPk(segmen.meja_id) : null;
  if (!segmen || !meja) throw new HttpError("NOT_FOUND", "Segmen tidak ditemukan.");
  if (segmen.aktivitas === "belajar_mandiri" || segmen.aktivitas === "istirahat") {
    throw new HttpError("SEGMENT_TYPE_MISMATCH", "Segmen ini tidak memiliki konten Challenge.");
  }
  return { segmen, meja };
}

/** Bentuk respons KontenSegmen: bagian bersama + isi sesuai aktivitas. */
async function susunKonten(segmen: MejaSegmen, meja: Meja, isHost: boolean, userId: string, transaction?: Transaction) {
  let isi: IsiKonten;
  switch (segmen.aktivitas) {
    case "flashcard":
      isi = { aktivitas: "flashcard", kartu: await ambilFlashcard(segmen.id, transaction) };
      break;
    case "quiz": {
      // Kunci jawaban baru ikut di endpoint konten peserta setelah segmen selesai.
      const tertutup = segmen.status === "selesai";
      isi = { aktivitas: "quiz", soal: isHost || tertutup ? await ambilQuiz(segmen.id, transaction) : await ambilQuizPeserta(segmen.id, userId, transaction) };
      break;
    }
    case "bedah_soal":
      isi = { aktivitas: "bedah_soal", item: await ambilBedahSoal(segmen.id, isHost ? "host" : "peserta", transaction) };
      break;
    case "diskusi":
      isi = { aktivitas: "diskusi", pemantik: await ambilPemantik(segmen.id, transaction) };
      break;
    case "presentasi":
      isi = { aktivitas: "presentasi", slide: await ambilSlidePresentasi(segmen.id, isHost ? "host" : "peserta", transaction) };
      break;
    default:
      throw new HttpError("SEGMENT_TYPE_MISMATCH", "Segmen ini tidak memiliki konten Challenge.");
  }

  return {
    segmenId: segmen.id,
    topik: segmen.topik,
    sumber: segmen.sumber_konten,
    terkunci: kontenTerkunci({ status: meja.status, mulaiRencana: meja.mulai_rencana }),
    indeksTampil: segmen.indeks_tampil,
    ...isi,
  };
}
