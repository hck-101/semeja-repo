import { QueryTypes } from "sequelize";
import { JawabBody } from "@/contracts/challenge";
import { Id } from "@/contracts/common";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { hadirDiMeja } from "@/lib/konten-challenge";
import { kunciMejaDanSegmen } from "@/lib/konten-penampil";
import { siarkanKeMeja } from "@/lib/realtime";

/**
 * POST /api/segmen/:segmenId/quiz/jawab — peserta yang hadir menjawab satu soal saat segmen berjalan.
 * Sekali per soal. Respons sengaja tidak memberi tahu benar/salah.
 */
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/segmen/[segmenId]/quiz/jawab">) => {
  const user = await requireUser(req);
  const { segmenId } = await ctx.params;
  if (!Id.safeParse(segmenId).success) throw new HttpError("NOT_FOUND", "Segmen tidak ditemukan.");
  const { mejaId, terjawab, total } = await sequelize.transaction(async (transaction) => {
    const { segmen, meja } = await kunciMejaDanSegmen(segmenId, transaction);
    if (segmen.aktivitas !== "quiz") throw new HttpError("SEGMENT_TYPE_MISMATCH", "Segmen ini bukan Kuis.");
    if (segmen.status === "selesai" || segmen.status === "dilewati") throw new HttpError("QUIZ_CLOSED", "Kuis sudah ditutup.");
    if (segmen.status !== "berjalan" || !(await hadirDiMeja(meja.id, user.id, transaction))) {
      throw new HttpError("CONTENT_NOT_OPEN", "Kuis dapat dijawab setelah Anda mengonfirmasi kehadiran dan segmen dimulai.");
    }

    const { soalId, pilihan } = await parseBody(req, JawabBody);
    const [soal] = await sequelize.query<{ jumlah_pilihan: number; jawaban_benar: number }>(
      "select jsonb_array_length(pilihan) as jumlah_pilihan, jawaban_benar from quiz_soal where id = :soalId and segmen_id = :segmenId",
      { replacements: { soalId, segmenId }, type: QueryTypes.SELECT, transaction },
    );
    if (!soal) throw new HttpError("NOT_FOUND", "Soal tidak ditemukan di Kuis ini.");
    if (pilihan >= soal.jumlah_pilihan) throw new HttpError("VALIDATION_FAILED", "Pilihan tidak ada.", { pilihan: "Pilihan tidak ada" });

    const baru = await sequelize.query(
      `insert into quiz_jawaban (soal_id, profile_id, pilihan, benar) values (:soalId, :userId, :pilihan, :benar)
       on conflict do nothing returning soal_id`,
      { replacements: { soalId, userId: user.id, pilihan, benar: pilihan === soal.jawaban_benar }, type: QueryTypes.SELECT, transaction },
    );
    if (baru.length === 0) throw new HttpError("QUIZ_ALREADY_ANSWERED", "Soal ini sudah Anda jawab.");

    const [hitung] = await sequelize.query<{ terjawab: number; total: number }>(
      `select count(j.soal_id)::int as terjawab, count(*)::int as total
       from quiz_soal s left join quiz_jawaban j on j.soal_id = s.id and j.profile_id = :userId
       where s.segmen_id = :segmenId`,
      { replacements: { userId: user.id, segmenId }, type: QueryTypes.SELECT, transaction },
    );
    return { mejaId: meja.id, ...hitung };
  });

  // Kabari layar Host setiap kali satu peserta selesai menjawab semua soal.
  if (terjawab === total) await kirimProgres(mejaId, segmenId, total);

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
