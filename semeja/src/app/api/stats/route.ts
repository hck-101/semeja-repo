import { connection } from "next/server";
import { Op } from "sequelize";
import { StatistikQuery, type Statistik } from "@/contracts/akun";
import { handle, HttpError, ok, parseQuery, requireUser } from "@/lib/api";
import { SELISIH_WIB_MS, tanggalWib } from "@/lib/waktu-wib";
import { StudySession } from "@/models/study-session";

const SEHARI_MS = 24 * 60 * 60 * 1000;

const statistik = handle(async (req: Request) => {
  const { id } = await requireUser(req);
  const { range, date } = parseQuery(req, StatistikQuery);
  // Aritmetika kalender memakai UTC; batas query digeser ke tengah malam WIB.
  const awal = new Date(`${date}T00:00:00Z`);
  if (range === "week") awal.setUTCDate(awal.getUTCDate() - (awal.getUTCDay() + 6) % 7);
  if (range === "month") awal.setUTCDate(1);

  const batas = new Date(awal);
  if (range === "month") batas.setUTCMonth(batas.getUTCMonth() + 1);
  else batas.setUTCDate(batas.getUTCDate() + (range === "week" ? 7 : 1));
  const hariTerakhir = new Date(batas.getTime() - SEHARI_MS);
  if (awal.getUTCFullYear() < 1 || hariTerakhir.getUTCFullYear() > 9999) {
    throw new HttpError("VALIDATION_FAILED", "Periode di luar rentang tanggal yang didukung.");
  }

  const sesiSelesai = await StudySession.findAll({
    attributes: ["sumber", "mulai_at", "durasi_detik"],
    where: {
      profile_id: id,
      mulai_at: {
        [Op.gte]: new Date(awal.getTime() - SELISIH_WIB_MS),
        [Op.lt]: new Date(batas.getTime() - SELISIH_WIB_MS),
      },
      selesai_at: { [Op.ne]: null },
      durasi_detik: { [Op.gt]: 0 },
    },
    include: [
      { association: "topic", attributes: ["id", "nama"], where: { profile_id: id }, required: false },
      { association: "meja", attributes: ["topik"], required: false },
    ],
  });

  const perHari = new Map<string, Statistik["perHari"][number]>();
  for (let hari = awal.getTime(); hari < batas.getTime(); hari += SEHARI_MS) {
    const tanggal = new Date(hari).toISOString().slice(0, 10);
    perHari.set(tanggal, { tanggal, soloDetik: 0, mejaDetik: 0 });
  }

  const perTopik = new Map<string, Statistik["perTopik"][number]>();
  let soloDetik = 0;
  let mejaDetik = 0;
  for (const sesi of sesiSelesai) {
    const hari = perHari.get(tanggalWib(sesi.mulai_at));
    if (!hari || sesi.durasi_detik === null) continue;
    const detik = sesi.durasi_detik;
    if (sesi.sumber === "solo") {
      hari.soloDetik += detik;
      soloDetik += detik;
    } else {
      hari.mejaDetik += detik;
      mejaDetik += detik;
    }

    const { sumber } = sesi;
    const topicId = sumber === "solo" ? sesi.topic?.id ?? null : null;
    const nama = (sumber === "solo" ? sesi.topic?.nama : sesi.meja?.topik.trim()) || "Tanpa topik";
    const kunci = `${sumber}:${topicId ?? nama}`;
    perTopik.set(kunci, { topicId, nama, sumber, detik: (perTopik.get(kunci)?.detik ?? 0) + detik });
  }

  const data: Statistik = {
    range,
    mulai: awal.toISOString().slice(0, 10),
    akhir: hariTerakhir.toISOString().slice(0, 10),
    totalDetik: soloDetik + mejaDetik,
    soloDetik,
    mejaDetik,
    perHari: [...perHari.values()],
    perTopik: [...perTopik.values()].sort((a, b) => b.detik - a.detik || a.nama.localeCompare(b.nama, "id")),
  };
  const response = ok(data);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
});

export async function GET(req: Request) {
  await connection();
  return statistik(req, undefined);
}
