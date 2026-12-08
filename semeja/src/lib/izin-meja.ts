import "server-only";
import { HttpError } from "./api";

// Hanya Host atau co-host Meja ini; wajib dipanggil di route yang mengubah Meja karena tidak ada RLS yang menangkap (ADR-0014)
export function requireHost(meja: { host_id: string; cohost_id: string | null }, userId: string): void {
  if (userId !== meja.host_id && userId !== meja.cohost_id) throw new HttpError("NOT_MEJA_HOST", "Hanya Host Meja yang boleh melakukan ini");
}
