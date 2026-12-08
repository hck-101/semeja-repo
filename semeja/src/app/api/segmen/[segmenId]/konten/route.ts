import { kontenTerkunci, SimpanKontenBody, type IsiKonten } from "@/contracts/challenge";
import { Id } from "@/contracts/common";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { ambilBedahSoal, ambilPemantik, gantiBedahSoal, gantiPemantik } from "@/lib/bedah-diskusi";
import { sequelize } from "@/lib/db";
import { requireHost } from "@/lib/izin-meja";
import { ambilFlashcard, ambilQuiz, ambilQuizPeserta, gantiFlashcard, gantiQuiz } from "@/lib/konten-challenge";
import { Meja, MejaPeserta, MejaSegmen } from "@/models/meja";

type Ctx = RouteContext<"/api/segmen/[segmenId]/konten">;

/** GET: Host/co-host melihat semua; peserta hanya setelah check-in dan segmen mulai, dengan isi rahasia disaring. */
export const GET = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser(req);
  const { segmen, meja } = await cariSegmen((await ctx.params).segmenId);
  const isHost = user.id === meja.host_id || user.id === meja.cohost_id;

  if (!isHost) {
    const peserta = await MejaPeserta.findOne({ where: { meja_id: meja.id, profile_id: user.id } });
    if (!peserta?.checkin_at || segmen.status === "menunggu") {
      throw new HttpError("CONTENT_NOT_OPEN", "Konten terbuka setelah kamu check-in dan segmen dimulai.");
    }
  }

  return ok(await susunKonten(segmen, meja, isHost, user.id));
});

/** PUT: Host/co-host mengganti semua konten segmen, selama konten belum terkunci. */
export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser(req);
  const { segmen, meja } = await cariSegmen((await ctx.params).segmenId);
  requireHost(meja, user.id);

  const body = await parseBody(req, SimpanKontenBody);
  if (body.aktivitas !== segmen.aktivitas) throw new HttpError("SEGMENT_TYPE_MISMATCH", "Jenis konten tidak sama dengan aktivitas segmen.");
  if (kontenTerkunci({ status: meja.status, mulaiRencana: meja.mulai_rencana })) {
    throw new HttpError("CONTENT_LOCKED", "Konten terkunci karena Meja sudah dimulai atau jam mulainya sudah lewat.");
  }
  // shortcut: tabel presentasi_slide milik Dev 1 belum ada; sambungkan ke fungsi Dev 1 saat sudah tersedia.
  if (body.aktivitas === "presentasi") throw new HttpError("INTERNAL", "Simpan konten Presentasi belum tersedia.");

  // Satu transaksi: kalau salah satu langkah gagal, konten lama tetap utuh.
  await sequelize.transaction(async (transaction) => {
    if (body.aktivitas === "flashcard") await gantiFlashcard(segmen.id, body.kartu, transaction);
    if (body.aktivitas === "quiz") await gantiQuiz(segmen.id, body.soal, transaction);
    if (body.aktivitas === "bedah_soal") await gantiBedahSoal(segmen.id, body.item, transaction);
    if (body.aktivitas === "diskusi") await gantiPemantik(segmen.id, body.pemantik, transaction);
    await segmen.update({ sumber_konten: body.sumber }, { transaction });
  });

  return ok(await susunKonten(segmen, meja, true, user.id));
});

/** Ambil segmen + Meja-nya. 404 kalau tidak ada; 422 kalau segmen bukan Challenge. */
async function cariSegmen(segmenId: string) {
  // ID rusak langsung 404; kalau diteruskan, Postgres menolak cast uuid dan route menjawab 500.
  const segmen = Id.safeParse(segmenId).success ? await MejaSegmen.findByPk(segmenId) : null;
  const meja = segmen ? await Meja.findByPk(segmen.meja_id) : null;
  if (!segmen || !meja) throw new HttpError("NOT_FOUND", "Segmen tidak ditemukan.");
  if (segmen.aktivitas === "belajar_mandiri" || segmen.aktivitas === "istirahat") {
    throw new HttpError("SEGMENT_TYPE_MISMATCH", "Segmen ini tidak punya konten Challenge.");
  }
  return { segmen, meja };
}

/** Bentuk respons KontenSegmen: bagian bersama + isi sesuai aktivitas. */
async function susunKonten(segmen: MejaSegmen, meja: Meja, isHost: boolean, userId: string) {
  let isi: IsiKonten;
  switch (segmen.aktivitas) {
    case "flashcard":
      isi = { aktivitas: "flashcard", kartu: await ambilFlashcard(segmen.id) };
      break;
    case "quiz": {
      // Kunci jawaban baru terbuka untuk peserta setelah quiz ditutup (segmen selesai/dilewati).
      const tertutup = segmen.status === "selesai" || segmen.status === "dilewati";
      isi = { aktivitas: "quiz", soal: isHost || tertutup ? await ambilQuiz(segmen.id) : await ambilQuizPeserta(segmen.id, userId) };
      break;
    }
    case "bedah_soal":
      isi = { aktivitas: "bedah_soal", item: await ambilBedahSoal(segmen.id, isHost ? "host" : "peserta") };
      break;
    case "diskusi":
      isi = { aktivitas: "diskusi", pemantik: await ambilPemantik(segmen.id) };
      break;
    default: // presentasi: shortcut sampai fungsi Dev 1 ada
      isi = { aktivitas: "presentasi", slide: [] };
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
