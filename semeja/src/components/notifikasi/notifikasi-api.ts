"use client";

import { z } from "zod";
import { ApiError, page } from "@/contracts/common";
import { JumlahBelumDibaca, Notifikasi } from "@/contracts/moderasi";

const HalamanNotifikasi = page(Notifikasi);
export type HalamanNotifikasi = z.infer<typeof HalamanNotifikasi>;

const BATAS_WAKTU_MS = 10_000;

type OpsiMinta = { method?: "GET" | "PATCH"; json?: unknown; signal?: AbortSignal };

async function minta(path: string, accessToken: string, opsi: OpsiMinta = {}): Promise<unknown> {
  const headers: Record<string, string> = { authorization: `Bearer ${accessToken}` };
  if (opsi.json !== undefined) headers["content-type"] = "application/json";
  const timeout = AbortSignal.timeout(BATAS_WAKTU_MS);

  let response: Response;
  try {
    response = await fetch(path, {
      method: opsi.method ?? "GET",
      headers,
      body: opsi.json === undefined ? undefined : JSON.stringify(opsi.json),
      cache: "no-store",
      signal: opsi.signal ? AbortSignal.any([opsi.signal, timeout]) : timeout,
    });
  } catch (error) {
    if (opsi.signal?.aborted) throw error;
    if (timeout.aborted) throw new Error("Server terlalu lama menjawab. Coba lagi.");
    throw new Error("Koneksi terputus. Periksa jaringan lalu coba lagi.");
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = ApiError.safeParse(payload);
    throw new Error(parsed.success ? parsed.data.error.message : "Notifikasi gagal dimuat. Coba lagi.");
  }
  return payload;
}

export async function ambilHalaman(
  accessToken: string,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<HalamanNotifikasi> {
  const query = cursor ? `?${new URLSearchParams({ cursor })}` : "";
  const parsed = HalamanNotifikasi.safeParse(await minta(`/api/notifications${query}`, accessToken, { signal }));
  if (!parsed.success) throw new Error("Data notifikasi tidak dapat dibaca. Muat ulang halaman.");
  return parsed.data;
}

export async function ambilJumlahBelumDibaca(accessToken: string, signal?: AbortSignal): Promise<number> {
  const payload = await minta("/api/notifications/unread", accessToken, { signal });
  const parsed = z.object({ data: JumlahBelumDibaca }).safeParse(payload);
  if (!parsed.success) throw new Error("Jumlah notifikasi tidak dapat dibaca.");
  return parsed.data.data.jumlah;
}

export async function kirimTandaiDibaca(accessToken: string, ids: string[]): Promise<void> {
  await minta("/api/notifications/read", accessToken, { method: "PATCH", json: { ids } });
}
