import "server-only";
import { QueryTypes, type Transaction } from "sequelize";
import type { Kartu, Soal, SoalInput, SoalPeserta } from "@/contracts/challenge";
import { Id } from "@/contracts/common";
import { HttpError } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { Meja, MejaPeserta, MejaSegmen } from "@/models/meja";

// Fungsi baca/tulis konten Flashcard dan Quiz. Cek izin dan kunci dilakukan di route sebelum memanggil ini.

// ---------- Flashcard ----------

export async function ambilFlashcard(segmenId: string, transaction?: Transaction): Promise<Kartu[]> {
  return sequelize.query<Kartu>(
    "select id, urutan, depan, belakang from flashcards where segmen_id = :segmenId order by urutan",
    { replacements: { segmenId }, type: QueryTypes.SELECT, transaction },
  );
}

/** Hapus semua kartu segmen, lalu simpan kartu baru. Wajib di dalam transaksi. */
export async function gantiFlashcard(segmenId: string, kartu: { depan: string; belakang: string }[], transaction: Transaction) {
  await sequelize.query("delete from flashcards where segmen_id = :segmenId", { replacements: { segmenId }, transaction });
  for (const [i, k] of kartu.entries()) {
    await sequelize.query(
      "insert into flashcards (segmen_id, urutan, depan, belakang) values (:segmenId, :urutan, :depan, :belakang)",
      { replacements: { segmenId, urutan: i + 1, depan: k.depan, belakang: k.belakang }, transaction },
    );
  }
}

// ---------- Quiz ----------

/** Soal lengkap dengan kunci jawaban. Hanya untuk Host, atau peserta setelah quiz ditutup. */
export async function ambilQuiz(segmenId: string, transaction?: Transaction): Promise<Soal[]> {
  return sequelize.query<Soal>(
    `select id, urutan, pertanyaan, pilihan, jawaban_benar as "jawabanBenar", pembahasan
     from quiz_soal where segmen_id = :segmenId order by urutan`,
    { replacements: { segmenId }, type: QueryTypes.SELECT, transaction },
  );
}

/** Soal untuk peserta saat quiz berjalan: kunci dan pembahasan tidak diambil dari database. */
export async function ambilQuizPeserta(segmenId: string, userId: string, transaction?: Transaction): Promise<SoalPeserta[]> {
  return sequelize.query<SoalPeserta>(
    `select s.id, s.urutan, s.pertanyaan, s.pilihan, j.pilihan as "jawabanSaya"
     from quiz_soal s
     left join quiz_jawaban j on j.soal_id = s.id and j.profile_id = :userId
     where s.segmen_id = :segmenId order by s.urutan`,
    { replacements: { segmenId, userId }, type: QueryTypes.SELECT, transaction },
  );
}

/** Hapus semua soal segmen (jawaban ikut terhapus), lalu simpan soal baru. Wajib di dalam transaksi. */
export async function gantiQuiz(segmenId: string, soal: SoalInput[], transaction: Transaction) {
  await sequelize.query("delete from quiz_soal where segmen_id = :segmenId", { replacements: { segmenId }, transaction });
  for (const [i, s] of soal.entries()) {
    await sequelize.query(
      `insert into quiz_soal (segmen_id, urutan, pertanyaan, pilihan, jawaban_benar, pembahasan)
       values (:segmenId, :urutan, :pertanyaan, :pilihan, :jawabanBenar, :pembahasan)`,
      {
        replacements: {
          segmenId,
          urutan: i + 1,
          pertanyaan: s.pertanyaan,
          pilihan: JSON.stringify(s.pilihan), // kolom jsonb
          jawabanBenar: s.jawabanBenar,
          pembahasan: s.pembahasan,
        },
        transaction,
      },
    );
  }
}

// ---------- Quiz saat berjalan ----------

/** Segmen Quiz + Meja-nya. 404 kalau tidak ada; 422 kalau segmen bukan Quiz. */
export async function cariSegmenQuiz(segmenId: string) {
  // ID rusak langsung 404; kalau diteruskan, Postgres menolak cast uuid dan route menjawab 500.
  const segmen = Id.safeParse(segmenId).success ? await MejaSegmen.findByPk(segmenId) : null;
  const meja = segmen ? await Meja.findByPk(segmen.meja_id) : null;
  if (!segmen || !meja) throw new HttpError("NOT_FOUND", "Segmen tidak ditemukan.");
  if (segmen.aktivitas !== "quiz") throw new HttpError("SEGMENT_TYPE_MISMATCH", "Segmen ini bukan Kuis.");
  return { segmen, meja };
}

/** Peserta yang sudah check-in dan belum pulang. */
export async function hadirDiMeja(mejaId: string, userId: string, transaction?: Transaction): Promise<boolean> {
  const peserta = await MejaPeserta.findOne({ where: { meja_id: mejaId, profile_id: userId }, transaction });
  return Boolean(peserta?.checkin_at && !peserta.pulang_at);
}
