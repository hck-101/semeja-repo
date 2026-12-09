// Dev 5 · Data dummy untuk demo: Grup dan Meja di Jakarta Selatan, lengkap dengan konten kelima Challenge.
// Jalankan: npm run db:seed   ·   Hapus lagi: npm run db:seed:undo
// Akun dibuat lewat Supabase Auth supaya bisa dipakai login. Password diambil dari SEED_PASSWORD di .env.
// Semua data dummy bisa dikenali: email @seed.semeja.test, external_place_id "seed-...".

const { randomUUID } = require("node:crypto");
const { createClient } = require("@supabase/supabase-js");

const DOMAIN = "@seed.semeja.test";

// ---------- Data ----------

// [username, nama, minat]
const PENGGUNA = [
  ["rina.putri", "Rina Putri", ["English"]],
  ["bagas.pratama", "Bagas Pratama", ["Pemrograman", "Matematika"]],
  ["sari.dewi", "Sari Dewi", ["UTBK", "Matematika"]],
  ["dimas.arya", "Dimas Arya", ["Desain UI"]],
  ["nadia.zahra", "Nadia Zahra", ["English", "UTBK"]],
  ["fajar.nugroho", "Fajar Nugroho", ["Fisika", "Matematika"]],
  ["intan.maharani", "Intan Maharani", ["Desain UI", "English"]],
  ["raka.saputra", "Raka Saputra", ["Pemrograman"]],
  ["ayu.lestari", "Ayu Lestari", ["UTBK"]],
  ["yoga.permana", "Yoga Permana", ["Fisika"]],
  ["citra.anindya", "Citra Anindya", ["English"]],
  ["hendra.wijaya", "Hendra Wijaya", ["Pemrograman", "Desain UI"]],
];

// Titik pusat kecamatan (perkiraan), dipakai untuk Meja privat.
const KECAMATAN = {
  "Kebayoran Baru": [-6.2433, 106.7999],
  Tebet: [-6.226, 106.853],
  Setiabudi: [-6.2183, 106.8299],
  "Mampang Prapatan": [-6.25, 106.825],
  Cilandak: [-6.285, 106.795],
  Pancoran: [-6.255, 106.845],
  "Pasar Minggu": [-6.285, 106.843],
  "Kebayoran Lama": [-6.245, 106.775],
  Jagakarsa: [-6.335, 106.825],
  Pesanggrahan: [-6.255, 106.755],
};

// Tempat fiktif (bukan usaha sungguhan). [kode, nama, alamat, kecamatan, lat, lng, tipe]
const TEMPAT = [
  ["blokm", "Kafe Taman Blok M", "Jl. Melawai Raya, Kebayoran Baru", "Kebayoran Baru", -6.2441, 106.8003, "cafe"],
  ["senopati", "Ruang Kopi Senopati", "Jl. Senopati, Kebayoran Baru", "Kebayoran Baru", -6.2352, 106.8085, "cafe"],
  ["tebet", "Ruang Baca Taman Tebet", "Jl. Tebet Barat Dalam, Tebet", "Tebet", -6.2312, 106.8478, "library"],
  ["kuningan", "Kafe Kuningan Sentral", "Jl. HR Rasuna Said, Setiabudi", "Setiabudi", -6.2205, 106.8318, "cafe"],
  ["mampang", "Kopi Mampang Raya", "Jl. Mampang Prapatan Raya", "Mampang Prapatan", -6.2479, 106.8231, "cafe"],
  ["cilandak", "Perpustakaan Warga Cilandak", "Jl. TB Simatupang, Cilandak", "Cilandak", -6.2902, 106.7978, "library"],
  ["pancoran", "Kafe Pancoran Timur", "Jl. Pancoran Timur, Pancoran", "Pancoran", -6.2531, 106.8461, "cafe"],
  ["pasarminggu", "Kopi Ragunan", "Jl. Harsono RM, Pasar Minggu", "Pasar Minggu", -6.2889, 106.8236, "cafe"],
  ["kebayoranlama", "Kafe Gandaria", "Jl. Gandaria, Kebayoran Lama", "Kebayoran Lama", -6.2443, 106.7835, "cafe"],
  ["jagakarsa", "Ruang Belajar Srengseng Sawah", "Jl. Moh. Kahfi, Jagakarsa", "Jagakarsa", -6.3396, 106.8226, "library"],
  ["bintaro", "Kafe Bintaro Utara", "Jl. Bintaro Utara, Pesanggrahan", "Pesanggrahan", -6.2582, 106.7583, "cafe"],
  ["fatmawati", "Kopi Fatmawati", "Jl. RS Fatmawati, Cilandak", "Cilandak", -6.2786, 106.7972, "cafe"],
];

// Rundown per mapel. Segmen Challenge membawa topik dan kontennya; total lima jenis Challenge terpakai.
const RUNDOWN = {
  english: [
    { aktivitas: "belajar_mandiri", menit: 25, catatan: "Baca artikel pendek dan catat kosakata baru" },
    {
      aktivitas: "flashcard", menit: 15, topik: "Vocabulary for describing places",
      kartu: [
        ["Bustling", "Ramai dan penuh aktivitas"],
        ["Cozy", "Nyaman dan hangat"],
        ["Spacious", "Luas, banyak ruang"],
        ["Picturesque", "Indah seperti lukisan"],
        ["Crowded", "Penuh sesak"],
        ["Landmark", "Bangunan atau tempat yang mudah dikenali"],
      ],
    },
    { aktivitas: "istirahat", menit: 10 },
    {
      aktivitas: "diskusi", menit: 20, topik: "Remote work vs office",
      pemantik: [
        "Apa satu hal yang hilang saat bekerja dari rumah?",
        "Kalau boleh memilih, kamu mau kerja di kantor berapa hari seminggu?",
        "Bagaimana cara menjaga fokus saat bekerja di kafe?",
        "Apakah kerja jarak jauh membuat tim lebih sulit akrab?",
      ],
    },
  ],
  utbk: [
    { aktivitas: "belajar_mandiri", menit: 30, catatan: "Kerjakan 10 soal penalaran umum" },
    {
      aktivitas: "quiz", menit: 15, topik: "Penalaran kuantitatif",
      soal: [
        ["Jika 3x + 5 = 20, berapa nilai x?", ["3", "5", "7", "15"], 1, "3x = 15, jadi x = 5."],
        ["Barisan 2, 6, 18, 54, ... Bilangan berikutnya?", ["108", "162", "216"], 1, "Setiap suku dikali 3: 54 × 3 = 162."],
        ["Harga naik 20% dari Rp50.000 menjadi?", ["Rp55.000", "Rp60.000", "Rp70.000"], 1, "20% dari 50.000 = 10.000."],
        ["Rata-rata 4, 8, 10, dan 6 adalah?", ["6", "7", "8"], 1, "Jumlah 28 dibagi 4 = 7."],
      ],
    },
    { aktivitas: "istirahat", menit: 10 },
    {
      aktivitas: "bedah_soal", menit: 20, topik: "Soal peluang UTBK",
      item: [
        ["Dua dadu dilempar. Berapa peluang jumlah mata dadu 7?", "Ada 6 pasangan dari 36 kemungkinan: (1,6), (2,5), (3,4), (4,3), (5,2), (6,1). Peluang = 6/36 = 1/6."],
        ["Dari 5 siswa dipilih 2 untuk lomba. Ada berapa cara?", "Kombinasi C(5,2) = 5! / (2! × 3!) = 10 cara."],
      ],
    },
  ],
  pemrograman: [
    { aktivitas: "belajar_mandiri", menit: 30, catatan: "Lanjutkan proyek masing-masing" },
    {
      aktivitas: "presentasi", menit: 15, topik: "Mengenal async/await di JavaScript",
      slide: [
        ["Kenapa butuh async?", ["Ambil data dari server butuh waktu", "Halaman tidak boleh macet saat menunggu"], "Mulai dengan contoh fetch data cuaca"],
        ["Promise", ["Janji hasil di masa depan", "Status: pending, fulfilled, rejected"], null],
        ["async/await", ["Menulis kode async seperti kode biasa", "Bungkus dengan try/catch untuk error"], "Tunjukkan perbandingan .then() dan await"],
      ],
    },
    { aktivitas: "istirahat", menit: 10 },
    {
      aktivitas: "quiz", menit: 10, topik: "Dasar JavaScript",
      soal: [
        ["Hasil dari typeof []?", ["array", "object", "list"], 1, "Array di JavaScript adalah object."],
        ["Kata kunci untuk variabel yang tidak bisa diganti?", ["var", "let", "const"], 2, "const tidak bisa di-assign ulang."],
        ["Method untuk menambah item di akhir array?", ["push", "pop", "shift"], 0, "push menambah di akhir, pop menghapus dari akhir."],
      ],
    },
  ],
  desain: [
    { aktivitas: "belajar_mandiri", menit: 25, catatan: "Rapikan satu layar di Figma" },
    {
      aktivitas: "presentasi", menit: 15, topik: "Prinsip hierarki visual",
      slide: [
        ["Apa itu hierarki visual?", ["Urutan mata membaca isi layar", "Yang paling penting harus paling menonjol"], null],
        ["Alatnya", ["Ukuran", "Warna dan kontras", "Jarak (whitespace)"], "Bandingkan dua desain kartu produk"],
      ],
    },
    {
      aktivitas: "diskusi", menit: 20, topik: "Kritik desain aplikasi favorit",
      pemantik: [
        "Aplikasi apa yang paling enak dipakai menurutmu, dan kenapa?",
        "Tombol apa yang sering kamu salah tekan?",
        "Kalau bisa mengubah satu layar di aplikasi itu, apa yang kamu ubah?",
      ],
    },
  ],
  fisika: [
    { aktivitas: "belajar_mandiri", menit: 30, catatan: "Ringkas bab gerak lurus" },
    {
      aktivitas: "flashcard", menit: 15, topik: "Rumus gerak lurus",
      kartu: [
        ["GLB", "s = v × t"],
        ["GLBB (kecepatan)", "v = v₀ + a × t"],
        ["GLBB (jarak)", "s = v₀ × t + ½ × a × t²"],
        ["Satuan percepatan", "m/s²"],
      ],
    },
    { aktivitas: "istirahat", menit: 10 },
    {
      aktivitas: "quiz", menit: 10, topik: "Gerak lurus",
      soal: [
        ["Mobil bergerak 20 m/s selama 5 s. Jarak tempuhnya?", ["4 m", "25 m", "100 m"], 2, "s = v × t = 20 × 5 = 100 m."],
        ["Benda diam lalu dipercepat 2 m/s² selama 3 s. Kecepatan akhirnya?", ["5 m/s", "6 m/s", "9 m/s"], 1, "v = 0 + 2 × 3 = 6 m/s."],
      ],
    },
  ],
};

// Grup dan Meja-nya. Meja: [kode tempat, mapel, topik, rundown, hari ke-, jam WIB]
const GRUP = [
  { nama: "English Club Jaksel", visibilitas: "publik", owner: "rina.putri", anggota: ["nadia.zahra", "citra.anindya", "intan.maharani", "bagas.pratama"],
    deskripsi: "Latihan speaking santai tiap minggu di kafe sekitar Blok M.",
    meja: [["blokm", "English", "Describing places", "english", 0, 16], ["senopati", "English", "Job interview practice", "english", 3, 10]] },
  { nama: "Pejuang UTBK Tebet", visibilitas: "publik", owner: "sari.dewi", anggota: ["ayu.lestari", "nadia.zahra", "fajar.nugroho"],
    deskripsi: "Belajar bareng persiapan UTBK, bahas soal tiap sesi.",
    meja: [["tebet", "UTBK", "Penalaran kuantitatif", "utbk", 1, 9], ["tebet", "UTBK", "Peluang dan statistika", "utbk", 4, 13]] },
  { nama: "Ngoding Bareng Kuningan", visibilitas: "publik", owner: "bagas.pratama", anggota: ["raka.saputra", "hendra.wijaya", "dimas.arya"],
    deskripsi: "Kerjakan proyek masing-masing, lalu sharing singkat.",
    meja: [["kuningan", "Pemrograman", "JavaScript async", "pemrograman", 0, 19], ["kuningan", "Pemrograman", "Belajar API", "pemrograman", 5, 14]] },
  { nama: "Desain UI Mampang", visibilitas: "publik", owner: "dimas.arya", anggota: ["intan.maharani", "hendra.wijaya"],
    deskripsi: "Komunitas belajar desain antarmuka dan Figma.",
    meja: [["mampang", "Desain UI", "Hierarki visual", "desain", 2, 15]] },
  { nama: "Fisika Seru Cilandak", visibilitas: "publik", owner: "fajar.nugroho", anggota: ["yoga.permana", "sari.dewi"],
    deskripsi: "Belajar fisika SMA dengan latihan soal.",
    meja: [["cilandak", "Fisika", "Gerak lurus", "fisika", 1, 16]] },
  { nama: "Speaking Pancoran", visibilitas: "publik", owner: "citra.anindya", anggota: ["rina.putri", "nadia.zahra"],
    deskripsi: "Ngobrol bahasa Inggris tanpa takut salah.",
    meja: [["pancoran", "English", "Daily conversation", "english", 2, 18]] },
  { nama: "Belajar Mandiri Ragunan", visibilitas: "publik", owner: "ayu.lestari", anggota: ["sari.dewi", "yoga.permana"],
    deskripsi: "Teman fokus belajar, apa pun mapelnya.",
    meja: [["pasarminggu", "UTBK", "Literasi bahasa", "utbk", 3, 9]] },
  { nama: "Frontend Gandaria", visibilitas: "publik", owner: "raka.saputra", anggota: ["bagas.pratama", "hendra.wijaya"],
    deskripsi: "Belajar React dan JavaScript dari nol.",
    meja: [["kebayoranlama", "Pemrograman", "Dasar JavaScript", "pemrograman", 6, 10]] },
  { nama: "Fisika Jagakarsa", visibilitas: "publik", owner: "yoga.permana", anggota: ["fajar.nugroho"],
    deskripsi: "Persiapan olimpiade fisika tingkat SMA.",
    meja: [["jagakarsa", "Fisika", "Kinematika", "fisika", 4, 15]] },
  { nama: "Desainer Bintaro", visibilitas: "privat", owner: "intan.maharani", anggota: ["dimas.arya", "citra.anindya"],
    deskripsi: "Grup kecil untuk saling review portofolio.",
    meja: [["bintaro", "Desain UI", "Review portofolio", "desain", 5, 16]] },
  { nama: "Kelompok Belajar Fatmawati", visibilitas: "privat", owner: "nadia.zahra", anggota: ["ayu.lestari", "rina.putri"],
    deskripsi: "Teman satu kampus, persiapan tes bahasa Inggris.",
    meja: [["fatmawati", "English", "IELTS speaking part 2", "english", 1, 19]] },
  { nama: "Startup Senopati", visibilitas: "privat", owner: "hendra.wijaya", anggota: ["raka.saputra", "bagas.pratama", "dimas.arya"],
    deskripsi: "Tim kecil yang belajar bikin produk digital.",
    meja: [["senopati", "Pemrograman", "Belajar database", "pemrograman", 6, 19]] },
];

// ---------- Bantuan ----------

const titik = (lat, lng) => `SRID=4326;POINT(${lng} ${lat})`;

/** Jam WIB pada hari ke-`hari` dari sekarang. Kalau sudah lewat (atau < 1 jam lagi), digeser ke besok. */
function jadwal(hari, jamWib) {
  const WIB = 7 * 3600e3;
  const sekarang = new Date(Date.now() + WIB);
  const tengahMalam = Date.UTC(sekarang.getUTCFullYear(), sekarang.getUTCMonth(), sekarang.getUTCDate()) - WIB;
  let t = tengahMalam + hari * 86400e3 + jamWib * 3600e3;
  if (t < Date.now() + 3600e3) t += 86400e3;
  return new Date(t);
}

function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Buat akun Auth; kalau email sudah terdaftar (seeder dijalankan ulang), pakai akun yang ada. */
async function buatAkun(admin, email, password) {
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (!error) return data.user.id;
  const { data: daftar } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const ada = daftar?.users.find((u) => u.email === email);
  if (!ada) throw error;
  return ada.id;
}

// ---------- Seeder ----------

module.exports = {
  async up(queryInterface) {
    const password = process.env.SEED_PASSWORD;
    if (!password || password.length < 8) throw new Error("Isi SEED_PASSWORD (minimal 8 karakter) di .env");
    const admin = supabaseAdmin();

    // 1. Akun Auth (di luar transaksi database karena lewat API Supabase)
    const idPengguna = {};
    for (const [username] of PENGGUNA) idPengguna[username] = await buatAkun(admin, username + DOMAIN, password);

    const [minatRows] = await queryInterface.sequelize.query("select id, nama from minat");
    const idMinat = Object.fromEntries(minatRows.map((m) => [m.nama, m.id]));

    await queryInterface.sequelize.transaction(async (transaction) => {
      const sisip = (tabel, baris) => (baris.length ? queryInterface.bulkInsert(tabel, baris, { transaction }) : null);

      // 2. Profil + minat
      await sisip("profiles", PENGGUNA.map(([username, nama]) => ({ id: idPengguna[username], username, nama, tanggal_lahir: "2000-01-01" })));
      await sisip("profile_minat", PENGGUNA.flatMap(([username, , minat]) =>
        minat.filter((m) => idMinat[m]).map((m) => ({ profile_id: idPengguna[username], minat_id: idMinat[m] }))));

      // 3. Tempat
      const idTempat = {};
      await sisip("tempat", TEMPAT.map(([kode, nama, alamat, kecamatan, lat, lng, tipe]) => {
        idTempat[kode] = randomUUID();
        return {
          id: idTempat[kode], external_place_id: "seed-" + kode, nama, alamat, tipe_utama: tipe, is_publik: true,
          lokasi: titik(lat, lng), kecamatan, kecamatan_pusat: titik(...KECAMATAN[kecamatan]),
          kota_kabupaten: "Kota Administrasi Jakarta Selatan", provinsi: "DKI Jakarta",
        };
      }));

      // 4. Grup, anggota, Meja, segmen, dan konten Challenge
      const baris = { grup: [], grup_anggota: [], meja: [], meja_peserta: [], meja_segmen: [],
        flashcards: [], quiz_soal: [], presentasi_slide: [], bedah_soal_item: [], diskusi_pemantik: [] };

      GRUP.forEach((g, i) => {
        const grupId = randomUUID();
        baris.grup.push({ id: grupId, owner_id: idPengguna[g.owner], nama: g.nama, deskripsi: g.deskripsi, visibilitas: g.visibilitas,
          invite_code: `SEED${String(i + 1).padStart(4, "0")}` });
        baris.grup_anggota.push({ grup_id: grupId, profile_id: idPengguna[g.owner], peran: "owner", boleh_buka_meja: true });
        for (const u of g.anggota) baris.grup_anggota.push({ grup_id: grupId, profile_id: idPengguna[u], peran: "anggota", boleh_buka_meja: false });

        for (const [tempat, mapel, topik, rundown, hari, jam] of g.meja) {
          const mejaId = randomUUID();
          const segmen = RUNDOWN[rundown];
          const mulai = jadwal(hari, jam);
          const totalMenit = segmen.reduce((n, s) => n + s.menit, 0);
          baris.meja.push({ id: mejaId, grup_id: grupId, host_id: idPengguna[g.owner], tempat_id: idTempat[tempat], mapel, topik,
            mulai_rencana: mulai, selesai_rencana: new Date(mulai.getTime() + totalMenit * 60e3), qr_secret: randomUUID().replace(/-/g, "") });
          // Dua anggota pertama sudah gabung (belum check-in)
          for (const u of g.anggota.slice(0, 2)) baris.meja_peserta.push({ meja_id: mejaId, profile_id: idPengguna[u] });

          segmen.forEach((s, urutanKe) => {
            const segmenId = randomUUID();
            const adaKonten = Boolean(s.kartu || s.soal || s.slide || s.item || s.pemantik);
            baris.meja_segmen.push({ id: segmenId, meja_id: mejaId, urutan: urutanKe + 1, aktivitas: s.aktivitas, catatan: s.catatan ?? null,
              durasi_rencana_menit: s.menit, topik: s.topik ?? null, sumber_konten: adaKonten ? "manual" : null });

            const ke = (j) => ({ segmen_id: segmenId, urutan: j + 1 });
            (s.kartu ?? []).forEach(([depan, belakang], j) => baris.flashcards.push({ ...ke(j), depan, belakang }));
            (s.soal ?? []).forEach(([pertanyaan, pilihan, benar, pembahasan], j) =>
              baris.quiz_soal.push({ ...ke(j), pertanyaan, pilihan: JSON.stringify(pilihan), jawaban_benar: benar, pembahasan }));
            (s.slide ?? []).forEach(([judul, poin, catatan], j) =>
              baris.presentasi_slide.push({ ...ke(j), judul, poin: JSON.stringify(poin), catatan_pembicara: catatan }));
            (s.item ?? []).forEach(([soal, jawaban], j) => baris.bedah_soal_item.push({ ...ke(j), soal, jawaban }));
            (s.pemantik ?? []).forEach((teks, j) => baris.diskusi_pemantik.push({ ...ke(j), teks }));
          });
        }
      });

      // Urutan penting: induk dulu, baru anak.
      for (const [tabel, isi] of Object.entries(baris)) await sisip(tabel, isi);
    });
  },

  async down(queryInterface) {
    const [akun] = await queryInterface.sequelize.query(`select id from auth.users where email like '%${DOMAIN}'`);
    const ids = akun.map((a) => a.id);

    if (ids.length) {
      // Grup dihapus dulu (owner_id RESTRICT); anggota, Meja, segmen, dan konten ikut terhapus (CASCADE).
      await queryInterface.sequelize.query("delete from grup where owner_id in (:ids)", { replacements: { ids } });
    }
    // Tempat dummy yang masih dipakai Meja buatan tim tidak dihapus.
    await queryInterface.sequelize.query(
      "delete from tempat where external_place_id like 'seed-%' and id not in (select tempat_id from meja)",
    );
    // Hapus akun lewat Supabase; profil dan sisa datanya ikut terhapus (CASCADE).
    const admin = supabaseAdmin();
    for (const id of ids) await admin.auth.admin.deleteUser(id);
  },
};
