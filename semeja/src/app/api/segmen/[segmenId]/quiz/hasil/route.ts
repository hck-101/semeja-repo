import { QueryTypes } from "sequelize";
import { handle, HttpError, ok, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { ambilQuiz, ambilQuizPeserta, cariSegmenQuiz } from "@/lib/konten-challenge";
import { MejaPeserta } from "@/models/meja";

/**
 * GET /api/segmen/:segmenId/quiz/hasil — setelah quiz ditutup (segmen selesai/dilewati).
 * Skor semua peserta yang check-in, plus soal lengkap dengan kunci, pembahasan, dan jawaban saya.
 */
export const GET = handle(async (req: Request, ctx: RouteContext<"/api/segmen/[segmenId]/quiz/hasil">) => {
  const user = await requireUser(req);
  const { segmen, meja } = await cariSegmenQuiz((await ctx.params).segmenId);

  // Yang boleh melihat: Host/co-host, atau peserta yang sudah check-in (walau sudah pulang).
  const isHost = user.id === meja.host_id || user.id === meja.cohost_id;
  const peserta = isHost ? null : await MejaPeserta.findOne({ where: { meja_id: meja.id, profile_id: user.id } });
  if (!isHost && !peserta?.checkin_at) throw new HttpError("CONTENT_NOT_OPEN", "Hasil Kuis hanya untuk peserta yang telah mengonfirmasi kehadiran.");
  if (segmen.status !== "selesai" && segmen.status !== "dilewati") throw new HttpError("QUIZ_NOT_OPEN", "Hasil terbuka setelah Kuis ditutup.");

  // Skor per peserta yang check-in. Soal yang tidak dijawab dihitung salah.
  // Seri: yang lebih dulu selesai menjawab di atas; yang tidak menjawab sama sekali di bawah.
  const baris = await sequelize.query<{ id: string; username: string; nama: string; benar: number }>(
    `select p.id, p.username, p.nama, count(j.soal_id) filter (where j.benar)::int as benar
     from meja_peserta mp
     join profiles p on p.id = mp.profile_id
     left join quiz_jawaban j on j.profile_id = mp.profile_id
       and j.soal_id in (select id from quiz_soal where segmen_id = :segmenId)
     where mp.meja_id = :mejaId and mp.checkin_at is not null
     group by p.id
     order by benar desc, max(j.dijawab_at) asc nulls last`,
    { replacements: { segmenId: segmen.id, mejaId: meja.id }, type: QueryTypes.SELECT },
  );

  // Soal lengkap + jawaban saya (null kalau tidak menjawab).
  const [soal, jawabanSaya] = await Promise.all([ambilQuiz(segmen.id), ambilQuizPeserta(segmen.id, user.id)]);
  const pilihanSaya = new Map(jawabanSaya.map((s) => [s.id, s.jawabanSaya]));

  return ok({
    segmenId: segmen.id,
    totalSoal: soal.length,
    ditutupAt: segmen.selesai_at?.toISOString() ?? null,
    skor: baris.map((b, i) => ({
      peringkat: i + 1,
      profil: { id: b.id, username: b.username, nama: b.nama },
      benar: b.benar,
      isSaya: b.id === user.id,
    })),
    soal: soal.map((s) => ({ ...s, jawabanSaya: pilihanSaya.get(s.id) ?? null })),
  });
});
