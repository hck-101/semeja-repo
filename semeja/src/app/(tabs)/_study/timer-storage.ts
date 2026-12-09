import { z } from "zod";
import { Id } from "@/contracts/common";
import { ModeTimer } from "@/contracts/enums";

const PengaturanTimer = z.object({
  mode: ModeTimer,
  fokus: z.number().int().min(1).max(600),
  istirahat: z.number().int().min(1).max(120),
  siklus: z.number().int().min(1),
});

const PutaranTimer = z.object({
  pengaturan: PengaturanTimer,
  urutan: z.number().int().min(1),
  topikId: Id.nullable(),
});

const SimpananTimer = z.discriminatedUnion("screen", [
  z.object({ screen: z.literal("running"), sesiId: Id, putaran: PutaranTimer }),
  z.object({ screen: z.literal("rest"), sampai: z.number(), putaran: PutaranTimer }),
]);

export type TimerSettings = z.infer<typeof PengaturanTimer>;
export type TimerRound = z.infer<typeof PutaranTimer>;
export type TimerStorage = z.infer<typeof SimpananTimer>;

export function bacaTimer(userId: string) {
  try {
    const data = SimpananTimer.safeParse(JSON.parse(sessionStorage.getItem(`semeja:timer:${userId}`) ?? "null"));
    return data.success ? data.data : null;
  } catch {
    return null;
  }
}

export function simpanTimer(userId: string, data: TimerStorage | null) {
  try {
    const key = `semeja:timer:${userId}`;
    if (data) sessionStorage.setItem(key, JSON.stringify(data));
    else sessionStorage.removeItem(key);
  } catch {
    // Sesi fokus tetap bisa dipulihkan dari API saat penyimpanan browser tidak tersedia.
  }
}
