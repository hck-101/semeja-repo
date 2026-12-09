import { Op } from "sequelize";
import { z } from "zod";
import { AiRingkasanBody } from "@/contracts/moderasi";
import { mintaTerstruktur } from "@/lib/ai";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { ambilBedahSoal, ambilPemantik } from "@/lib/bedah-diskusi";
import { ambilFlashcard, ambilQuiz } from "@/lib/konten-challenge";
import { requireHost } from "@/lib/izin-meja";
import { ambilSlidePresentasi } from "@/lib/presentasi";
import { Meja, MejaPeserta, MejaSegmen } from "@/models/meja";

/**
 * POST /api/ai/summary — Host/co-host membuat ringkasan materi untuk Review Meja (P2).
 * Disimpan di meja.ringkasan_ai; boleh dibuat ulang (menimpa yang lama).
 */
// shortcut: belum ada batas jumlah panggilan AI per pengguna; tambahkan rate limit kalau kuota Gemini mulai habis.
export const POST = handle(async (req: Request) => {
  const user = await requireUser(req);
  const { mejaId } = await parseBody(req, AiRingkasanBody);
  const meja = await Meja.findByPk(mejaId);
  if (!meja) throw new HttpError("NOT_FOUND", "Meja tidak ditemukan");
  requireHost(meja, user.id);
  if (meja.status !== "selesai") throw new HttpError("MEJA_NOT_EDITABLE", "Ringkasan dapat dibuat setelah Meja selesai.");

  const [segmen, peserta] = await Promise.all([
    MejaSegmen.findAll({ where: { meja_id: meja.id }, order: [["urutan", "ASC"]] }),
    MejaPeserta.findAll({ where: { meja_id: meja.id, kalimat: { [Op.ne]: null } }, attributes: ["kalimat"] }),
  ]);
  const bagianSegmen = await Promise.all(segmen.map(async (s) => `- ${s.aktivitas}${s.topik ? ` · ${s.topik}` : ""}${await isiKonten(s)}`));

  const prompt = `Buat ringkasan materi dari sesi belajar kelompok berikut, untuk dibaca ulang peserta.
Mata pelajaran: ${meja.mapel}
Topik: ${meja.topik}
Segmen dan isinya:
${bagianSegmen.join("\n")}
Catatan Host: ${meja.catatan_host ?? "-"}
Refleksi peserta:
${peserta.map((p) => `- ${p.kalimat}`).join("\n") || "-"}

Aturan: tulis 3–8 poin materi penting (diawali "- "), lalu satu kalimat saran belajar berikutnya.
Jangan menyebut nama orang. Maksimal 2000 karakter. Gunakan bahasa yang sama dengan topik.
Jawab HANYA dengan JSON: {"ringkasan":"..."}`;

  const { ringkasan } = await mintaTerstruktur(prompt, z.object({ ringkasan: z.string().trim().min(1).max(3000) }));
  await meja.update({ ringkasan_ai: ringkasan });
  return ok({ ringkasan });
});

/** Isi konten satu segmen dalam bentuk teks singkat untuk prompt (dibatasi supaya prompt tidak terlalu panjang). */
async function isiKonten(s: MejaSegmen): Promise<string> {
  const baris = (daftar: string[]) => (daftar.length ? `\n  ${daftar.slice(0, 15).join("\n  ")}` : "");
  switch (s.aktivitas) {
    case "flashcard": return baris((await ambilFlashcard(s.id)).map((k) => `${k.depan}: ${k.belakang}`));
    case "quiz": return baris((await ambilQuiz(s.id)).map((q) => `${q.pertanyaan} → ${q.pilihan[q.jawabanBenar]}`));
    case "presentasi": return baris((await ambilSlidePresentasi(s.id, "host")).map((sl) => `${sl.judul}: ${sl.poin.join("; ")}`));
    case "bedah_soal": return baris((await ambilBedahSoal(s.id, "host")).map((b) => `${b.soal} → ${b.jawaban}`));
    case "diskusi": return baris((await ambilPemantik(s.id)).map((p) => p.teks));
    default: return "";
  }
}
