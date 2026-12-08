"use client";

import { z } from "zod";
import { ApiError, type ErrorCode } from "@/contracts/common";
import { MejaRealtimeEvent } from "@/contracts/meja";
import { supabase } from "./supabase";

// Error dari API Meja: code + pesan dari server + detail per field (VALIDATION_FAILED)
export class MejaApiError extends Error {
  constructor(
    public code: ErrorCode | "NETWORK",
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

// fetch ke API dengan token login; respons divalidasi dengan skema kontrak
export async function requestMeja<T>(
  path: string,
  schema: z.ZodType<T>,
  { token, method = "GET", body, signal }: { token: string; method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: object; signal?: AbortSignal },
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body && { "Content-Type": "application/json" }) },
      body: body && JSON.stringify(body),
      cache: "no-store",
      signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new MejaApiError("NETWORK", "Koneksi terputus. Periksa jaringan lalu coba lagi.");
  }
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const gagal = ApiError.safeParse(json);
    if (gagal.success) throw new MejaApiError(gagal.data.error.code, gagal.data.error.message, gagal.data.error.fields);
    throw new MejaApiError("INTERNAL", "Permintaan belum berhasil. Coba lagi.");
  }
  const hasil = z.object({ data: schema }).safeParse(json);
  if (!hasil.success) throw new MejaApiError("INTERNAL", "Respons server tidak valid. Coba lagi.");
  return hasil.data.data;
}

type EventMeja<T extends MejaRealtimeEvent["tipe"]> = Extract<MejaRealtimeEvent, { tipe: T }>;

// Dengarkan satu jenis event Broadcast `meja:<id>` dari siarkanKeMeja; mengembalikan fungsi untuk berhenti
export function dengarMeja<T extends MejaRealtimeEvent["tipe"]>(mejaId: string, tipe: T, onEvent: (event: EventMeja<T>) => void): () => void {
  const klien = supabase;
  if (!klien) return () => {};
  const channel = klien
    .channel(`meja:${mejaId}`)
    .on("broadcast", { event: tipe }, ({ payload }) => {
      const hasil = MejaRealtimeEvent.safeParse(payload);
      if (hasil.success && hasil.data.tipe === tipe) onEvent(hasil.data as EventMeja<T>);
    })
    .subscribe();
  return () => void klien.removeChannel(channel);
}

// Pesan yang ditampilkan ke pengguna; pesan per field diutamakan karena lebih spesifik
export function pesanGagal(e: unknown): string {
  if (!(e instanceof MejaApiError)) return "Terjadi kesalahan. Coba lagi.";
  const field = Object.values(e.fields)[0];
  if (field === "TOPIK_CHALLENGE_WAJIB") return "Isi topik untuk setiap segmen Challenge.";
  if (field === "INVALID_TIME_RANGE") return "Total durasi rundown maksimal 12 jam.";
  return field && field !== e.code ? field : e.message;
}
