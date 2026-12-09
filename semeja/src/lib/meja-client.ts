"use client";

import { z } from "zod";
import { ApiError, type ErrorCode } from "@/contracts/common";
import { MejaRealtimeEvent, PatokanUploadRespons } from "@/contracts/meja";
import type { RealtimeChannel } from "@supabase/supabase-js";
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
  { token, method = "GET", body, signal }: { token: string; method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: object; signal?: AbortSignal },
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

// Minta signed upload URL ke server lalu unggah langsung ke Storage; path-nya dikirim sebagai patokanFotoPath
export async function unggahFotoPatokan(grupId: string, file: File, token: string): Promise<string> {
  const izin = await requestMeja(`/api/groups/${grupId}/meja/patokan-upload-url`, PatokanUploadRespons, {
    token, method: "POST", body: { mime: file.type, ukuran: file.size },
  });
  if (!supabase) throw new MejaApiError("INTERNAL", "Pengunggahan foto belum tersedia.");
  const { error } = await supabase.storage.from("patokan-meja").uploadToSignedUrl(izin.path, izin.token, file, { contentType: file.type });
  if (error) throw new MejaApiError("INTERNAL", "Foto belum berhasil diunggah. Coba lagi.");
  return izin.path;
}

type EventMeja<T extends MejaRealtimeEvent["tipe"]> = Extract<MejaRealtimeEvent, { tipe: T }>;
export type PenanganMeja = { [T in MejaRealtimeEvent["tipe"]]?: (event: EventMeja<T>) => void } & { tersambung?: () => void };
type Langganan = { channel: RealtimeChannel; penangan: Set<PenanganMeja>; tutup?: ReturnType<typeof setTimeout> };
const langganan = new Map<string, Langganan>();

// Satu channel `meja:<id>` dipakai bersama semua layar (supabase.channel() mengembalikan channel yang sama untuk nama yang sama)
export function dengarMeja(mejaId: string, penangan: PenanganMeja): () => void {
  const klien = supabase;
  if (!klien) return () => {};
  let l = langganan.get(mejaId);
  if (!l) {
    const daftar = new Set<PenanganMeja>();
    const channel = klien
      .channel(`meja:${mejaId}`)
      .on("broadcast", { event: "*" }, ({ payload }) => {
        const hasil = MejaRealtimeEvent.safeParse(payload);
        if (hasil.success) daftar.forEach((p) => (p[hasil.data.tipe] as ((e: MejaRealtimeEvent) => void) | undefined)?.(hasil.data));
      })
      // Setiap kali (ulang) tersambung, layar mengambil keadaan terbaru karena event saat terputus tidak dikirim ulang
      .subscribe((status) => { if (status === "SUBSCRIBED") daftar.forEach((p) => p.tersambung?.()); });
    l = { channel, penangan: daftar };
    langganan.set(mejaId, l);
  }
  const aktif = l;
  clearTimeout(aktif.tutup);
  aktif.penangan.add(penangan);
  return () => {
    aktif.penangan.delete(penangan);
    if (aktif.penangan.size > 0) return;
    // Ditutup sedikit terlambat supaya pindah layar tidak membuka-tutup channel yang sama
    aktif.tutup = setTimeout(() => {
      if (aktif.penangan.size > 0) return;
      langganan.delete(mejaId);
      void klien.removeChannel(aktif.channel);
    }, 1000);
  };
}

// Pesan yang ditampilkan ke pengguna; pesan per field diutamakan karena lebih spesifik
export function pesanGagal(e: unknown): string {
  if (!(e instanceof MejaApiError)) return "Terjadi kesalahan. Coba lagi.";
  const field = Object.values(e.fields)[0];
  if (field === "TOPIK_CHALLENGE_WAJIB") return "Isi topik untuk setiap segmen tantangan.";
  if (field === "INVALID_TIME_RANGE") return "Total durasi susunan kegiatan maksimal 12 jam.";
  return field && field !== e.code ? field : e.message;
}
