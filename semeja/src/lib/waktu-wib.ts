export const SELISIH_WIB_MS = 7 * 60 * 60 * 1000;

export function tanggalWib(waktu: Date) {
  return new Date(waktu.getTime() + SELISIH_WIB_MS).toISOString().slice(0, 10);
}

export function awalMingguWib(saat = new Date()) {
  const wib = new Date(saat.getTime() + SELISIH_WIB_MS);
  const mundurHari = (wib.getUTCDay() + 6) % 7;
  const tengahMalamWib = Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate() - mundurHari);
  return new Date(tengahMalamWib - SELISIH_WIB_MS);
}
