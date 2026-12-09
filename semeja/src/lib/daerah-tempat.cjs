// Nama provinsi BPS dipakai untuk mengenali komponen alamat yang disimpan sebelum ada kolom wilayah.
const provinsiBps = [
  "Aceh", "Sumatera Utara", "Sumatera Barat", "Riau", "Jambi", "Sumatera Selatan", "Bengkulu", "Lampung",
  "Kepulauan Bangka Belitung", "Kepulauan Riau", "DKI Jakarta", "Jawa Barat", "Jawa Tengah", "DI Yogyakarta",
  "Jawa Timur", "Banten", "Bali", "Nusa Tenggara Barat", "Nusa Tenggara Timur", "Kalimantan Barat",
  "Kalimantan Tengah", "Kalimantan Selatan", "Kalimantan Timur", "Kalimantan Utara", "Sulawesi Utara",
  "Sulawesi Tengah", "Sulawesi Selatan", "Sulawesi Tenggara", "Gorontalo", "Sulawesi Barat", "Maluku",
  "Maluku Utara", "Papua Barat", "Papua Barat Daya", "Papua", "Papua Selatan", "Papua Tengah", "Papua Pegunungan",
];
const namaDKI = ["jakarta", "dki jakarta", "daerah khusus ibukota jakarta", "daerah khusus jakarta", "jakarta special capital region"];
const provinsiBaku = new Map([
  ...provinsiBps.map((nama) => [nama.toLowerCase(), nama]),
  ...namaDKI.map((nama) => [nama, "DKI Jakarta"]),
  ["daerah istimewa yogyakarta", "DI Yogyakarta"],
  ["d.i. yogyakarta", "DI Yogyakarta"],
]);
const padananKotaJakarta = [
  ["central jakarta", "Jakarta Pusat"], ["north jakarta", "Jakarta Utara"], ["south jakarta", "Jakarta Selatan"],
  ["east jakarta", "Jakarta Timur"], ["west jakarta", "Jakarta Barat"],
];
const kotaJakarta = new Map(padananKotaJakarta.flatMap(([alias, nama]) => [[alias, nama], [nama.toLowerCase(), nama]]));

/** @param {string | null | undefined} nama */
const rapikanNama = (nama) => nama?.trim().replace(/\s+/g, " ") ?? "";

/** @param {string | null | undefined} nama */
function namaProvinsi(nama) {
  const bersih = rapikanNama(nama).replace(/^provinsi\s+/i, "");
  return provinsiBaku.get(bersih.toLowerCase()) ?? (bersih || null);
}

/** @param {string | null | undefined} nama */
function namaKotaKabupaten(nama) {
  const bersih = rapikanNama(nama).replace(/^kab\.?\s+/i, "Kabupaten ");
  const tanpaAwalan = bersih.replace(/^(?:kota(?: administrasi| adm\.?)?)\s+/i, "").toLowerCase();
  const jakarta = kotaJakarta.get(tanpaAwalan);
  if (/^(?:kabupaten(?: administrasi)?\s+)?kepulauan seribu$/i.test(bersih)) return "Kabupaten Administrasi Kepulauan Seribu";
  return jakarta ? `Kota Administrasi ${jakarta}` : bersih || null;
}

/** @param {string} alamat @param {string} kecamatan */
function daerahDariAlamatLama(alamat, kecamatan) {
  // Bagian pertama biasanya nama tempat atau jalan. Ambil komponen wilayah dari bagian sesudahnya.
  const bagian = alamat.split(",").slice(1)
    .map((item) => rapikanNama(item).replace(/(?:^|\s)\d{5}$/, "").trim())
    .filter((item) => item && !/^indonesia$/i.test(item));
  const indeksProvinsi = bagian.findLastIndex((item) => provinsiBaku.has(item.replace(/^provinsi\s+/i, "").toLowerCase()));
  const sebelumProvinsi = indeksProvinsi < 0 ? bagian : bagian.slice(0, indeksProvinsi);
  const duaTerakhir = sebelumProvinsi.slice(-2);
  const [distrik, kandidatKota] = duaTerakhir;
  const kotaTerakhir = sebelumProvinsi.at(-1) ?? "";
  const bentukKota = namaKotaKabupaten(kotaTerakhir);
  const kotaDiJakarta = bentukKota && /^(?:kota administrasi jakarta |kabupaten administrasi kepulauan seribu$)/i.test(bentukKota);
  const kotaTertulis = kotaDiJakarta || (indeksProvinsi >= 0 && /^(?:kota|kabupaten|kab\.)\s+/i.test(kotaTerakhir)) ? bentukKota : null;
  // Alamat terformat bisa menyimpan urutan kecamatan, kota, provinsi dengan nama kota tanpa awalan.
  const setelahKecamatan = indeksProvinsi >= 0 && kandidatKota && distrik.replace(/^(?:kecamatan|kec\.)\s+/i, "").toLowerCase() === kecamatan.toLowerCase()
    && /^[\p{L}][\p{L}\p{M}\s.-]+$/u.test(kandidatKota) && !/^(?:jl\.|jalan|gang|blok|rt|rw|kelurahan|desa|kampung|dusun)\b/i.test(kandidatKota)
    ? kandidatKota : null;
  const kotaKabupaten = namaKotaKabupaten(kotaTertulis ?? setelahKecamatan);
  const provinsi = indeksProvinsi >= 0 ? namaProvinsi(bagian[indeksProvinsi]) : kotaDiJakarta ? "DKI Jakarta" : null;
  return { kotaKabupaten, provinsi };
}

/** @param {string} isian */
function variasiNamaDaerah(isian) {
  const nama = rapikanNama(isian).toLowerCase();
  const provinsi = namaProvinsi(nama)?.toLowerCase() ?? nama;
  const kota = namaKotaKabupaten(nama)?.toLowerCase() ?? nama;
  const tanpaKota = kota.replace(/^kota(?: administrasi| adm\.?)?\s+/, "");
  const tanpaKabupaten = kota.replace(/^kabupaten(?: administrasi)?\s+/, "");
  const tanpaAwalan = kota === nama && tanpaKota === nama && tanpaKabupaten === nama;
  const namaKota = [kota];
  if (tanpaKota !== kota || tanpaAwalan) namaKota.push(`kota ${tanpaKota}`, `kota administrasi ${tanpaKota}`, `kota adm. ${tanpaKota}`);
  if (tanpaKabupaten !== kota || tanpaAwalan) namaKota.push(`kabupaten ${tanpaKabupaten}`, `kabupaten administrasi ${tanpaKabupaten}`, `kab. ${tanpaKabupaten}`);
  return {
    kecamatan: nama.replace(/^(?:kecamatan|kec\.)\s+/, ""),
    kotaKabupaten: [...new Set(namaKota)],
    provinsi: provinsi === "dki jakarta" ? namaDKI : [provinsi],
  };
}

module.exports = { daerahDariAlamatLama, namaKotaKabupaten, namaProvinsi, variasiNamaDaerah };
