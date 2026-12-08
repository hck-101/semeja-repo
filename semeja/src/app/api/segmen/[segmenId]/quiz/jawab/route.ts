import { QueryTypes } from "sequelize";
import { JawabBody } from "@/contracts/challenge";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { cariSegmenQuiz, hadirDiMeja } from "@/lib/konten-challenge";
import { siarkanKeMeja } from "@/lib/realtime";

/**
 * POST /api/segmen/:segmenId/quiz/jawab — peserta yang hadir menjawab satu soal saat segmen berjalan.
 * Sekali per soal. Respons sengaja tidak memberi tahu benar/salah.
 */
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/segmen/[segmenId]/quiz/jawab">) => {
  const user = await requireUser(req);
  const { segmen, meja } = await cariSegmenQuiz((await ctx.params).segmenId);

  if (segmen.status === "selesai" || segmen.status === "dilewati") throw new HttpError("QUIZ_CLOSED", "Quiz sudah ditutup.");
  if (segmen.status !== "berjalan" || !(await hadirDiMeja(meja.id, user.id))) {
    throw new HttpError("CONTENT_NOT_OPEN", "Quiz bisa dijawab setelah kamu check-in dan segmen dimulai.");
  }

  const { soalId, pilihan } = await parseBody(req, JawabBody);
  const [soal] = await sequelize.query<{ jumlah_pilihan: number; jawaban_benar: number }>(
    "select jsonb_array_length(pilihan) as jumlah_pilihan, jawaban_benar from quiz_soal where id = :soalId and segmen_id = :segmenId",
    { replacements: { soalId, segmenId: segmen.id }, type: QueryTypes.SELECT },
  );
  if (!soal) throw new HttpError("NOT_FOUND", "Soal tidak ditemukan di Quiz ini.");
  if (pilihan >= soal.jumlah_pilihan) throw new HttpError("VALIDATION_FAILED", "Pilihan tidak ada.", { pilihan: "Pilihan tidak ada" });

  // "on conflict do nothing": kalau soal ini sudah pernah dijawab, tidak ada baris baru.
  const baru = await sequelize.query(
    `insert into quiz_jawaban (soal_id, profile_id, pilihan, benar) values (:soalId, :userId, :pilihan, :benar)
     on conflict do nothing returning soal_id`,
    { replacements: { soalId, userId: user.id, pilihan, benar: pilihan === soal.jawaban_benar }, type: QueryTypes.SELECT },
  );
  if (baru.length === 0) throw new HttpError("QUIZ_ALREADY_ANSWERED", "Soal ini sudah kamu jawab.");

  const [{ terjawab, total }] = await sequelize.query<{ terjawab: number; total: number }>(
    `select count(j.soal_id)::int as terjawab, count(*)::int as total
     from quiz_soal s left join quiz_jawaban j on j.soal_id = s.id and j.profile_id = :userId
     where s.segmen_id = :segmenId`,
    { replacements: { userId: user.id, segmenId: segmen.id }, type: QueryTypes.SELECT },
  );

  // Kabari layar Host setiap kali satu peserta selesai menjawab semua soal.
  if (terjawab === total) await kirimProgres(meja.id, segmen.id, total);

  return ok({ terjawab, total });
});

async function kirimProgres(mejaId: string, segmenId: string, totalSoal: number) {
  const [hitung] = await sequelize.query<{ selesai: number; hadir: number }>(
    `select
       (select count(*)::int from (
          select j.profile_id from quiz_jawaban j join quiz_soal s on s.id = j.soal_id
          where s.segmen_id = :segmenId group by j.profile_id having count(*) = :totalSoal) t) as selesai,
       (select count(*)::int from meja_peserta where meja_id = :mejaId and checkin_at is not null and pulang_at is null) as hadir`,
    { replacements: { mejaId, segmenId, totalSoal }, type: QueryTypes.SELECT },
  );
  await siarkanKeMeja(mejaId, { tipe: "quiz_progres", segmenId, selesaiMenjawab: hitung.selesai, jumlahHadir: hitung.hadir });
}
