"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { Minat } from "@/contracts/akun";
import { ErrorCode } from "@/contracts/common";

export const pesanKonfigurasiAkun = "Konfigurasi Supabase untuk autentikasi belum tersedia.";

export function tujuanSetelahMasuk() {
  const next = new URLSearchParams(window.location.search).get("next") ?? "/";
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/";
  const tujuan = new URL(next, window.location.origin);
  if (tujuan.origin !== window.location.origin || ["/daftar", "/masuk"].includes(tujuan.pathname)) return "/";
  return tujuan.pathname + tujuan.search + tujuan.hash;
}

const ResponsError = z.object({ error: z.object({ code: ErrorCode, message: z.string() }) });

export class AkunApiError extends Error {
  constructor(public code: z.infer<typeof ErrorCode>, message: string) {
    super(message);
  }
}

export async function requestAkun<T>(
  path: string,
  schema: z.ZodType<T>,
  { token, method = "GET", body, signal }: {
    token?: string;
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: object;
    signal?: AbortSignal;
  } = {},
) {
  const response = await fetch(path, {
    method,
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && { "Content-Type": "application/json" }),
    },
    body: body && JSON.stringify(body),
    cache: "no-store",
    signal,
  });
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    const result = ResponsError.safeParse(json);
    if (result.success) throw new AkunApiError(result.data.error.code, result.data.error.message);
    throw new Error("Permintaan akun belum berhasil. Coba lagi.");
  }
  const result = z.object({ data: schema }).safeParse(json);
  if (!result.success) throw new Error("Respons akun tidak valid. Coba lagi.");
  return result.data.data;
}

export function useDaftarMinat() {
  const [state, setState] = useState<{ minat?: z.infer<typeof Minat>[]; error?: string }>({});
  const [ulangan, setUlangan] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    requestAkun("/api/minat", z.array(Minat), { signal: controller.signal })
      .then((minat) => setState({ minat }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ error: "Daftar minat gagal dimuat." });
      });
    return () => controller.abort();
  }, [ulangan]);

  return { ...state, muatUlang: () => { setState({}); setUlangan((value) => value + 1); } };
}
