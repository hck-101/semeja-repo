const tanggalWib = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function cukupUsia(tanggalLahir: string) {
  const [tahun, bulan, hari] = tanggalWib.format(new Date()).split("-").map(Number);
  const [lahirTahun, lahirBulan, lahirHari] = tanggalLahir.split("-").map(Number);
  const sudahUlangTahun = bulan > lahirBulan || (bulan === lahirBulan && hari >= lahirHari);
  return tahun - lahirTahun - Number(!sudahUlangTahun) >= 18;
}
