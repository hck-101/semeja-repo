export const SELISIH_WIB_MS = 7 * 60 * 60 * 1000;

export function tanggalWib(waktu: Date) {
  return new Date(waktu.getTime() + SELISIH_WIB_MS).toISOString().slice(0, 10);
}
