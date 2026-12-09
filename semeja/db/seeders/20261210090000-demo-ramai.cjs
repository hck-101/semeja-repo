// Dev 5 · Data demo "aplikasi sudah ramai dipakai".
// Isi: 40 akun dummy + akun tim yang sudah ada, 22 Grup di Jabodetabek, riwayat Meja 5 minggu terakhir,
// beberapa Meja yang sedang berlangsung, jadwal Meja 8 hari ke depan, sesi timer solo, Liga mingguan,
// Rak, notifikasi, permintaan gabung, dan satu laporan.
//
// Jalankan seeder ini saja:  npx sequelize-cli db:seed --seed 20261210090000-demo-ramai.cjs
// Hapus lagi:                npx sequelize-cli db:seed:undo --seed 20261210090000-demo-ramai.cjs
//
// Penanda data demo (dipakai `down`):
// - akun dummy: email @demo.semeja.test, password dari SEED_PASSWORD di .env
// - Grup: invite_code "DEMO....", tempat: external_place_id "demo-..."
// - topik, sesi belajar, dan notifikasi (termasuk milik akun tim): id diawali "dec0de00"
// Jadwal dihitung dari waktu seeder dijalankan, jadi jalankan ulang (undo lalu seed) menjelang demo.

const { randomUUID } = require("node:crypto");
const { createClient } = require("@supabase/supabase-js");

const DOMAIN = "@demo.semeja.test";
const PREFIX_ID = "dec0de00";
const PREFIX_UNDANGAN = "DEMO";
const PREFIX_TEMPAT = "demo-";

const DETIK = 1e3;
const MENIT = 60e3;
const JAM = 3600e3;
const HARI = 86400e3;
const WIB = 7 * JAM;
const HARI_RIWAYAT = 35; // riwayat Meja & timer solo ke belakang
const HARI_KE_DEPAN = 8; // jadwal Meja ke depan
const MINGGU_LIGA = 4; // minggu ini + 3 minggu sebelumnya
const KAPASITAS_LIGA = 20; // sama dengan src/contracts/liga.ts
const TINGKAT_MAKS = 3; // Perunggu, Perak, Emas

// ---------- Data ----------

// [username, nama, minat, pendidikan, bio, tahun lahir]
const PENGGUNA = [
  ["alya.rahma", "Alya Rahmawati", ["UTBK", "Matematika"], "SMA / sederajat", "Gap year, ngejar PTN impian.", 2006],
  ["bima.santoso", "Bima Santoso", ["Pemrograman"], "S1", "Backend developer pemula, suka Go dan Postgres.", 1999],
  ["clara.wibowo", "Clara Wibowo", ["English"], "S1", "Lagi persiapan IELTS buat lanjut S2.", 1998],
  ["daffa.ramadhan", "Daffa Ramadhan", ["UTBK", "Fisika"], "SMA / sederajat", "Target teknik di Bandung.", 2006],
  ["elsa.marpaung", "Elsa Marpaung", ["Desain UI"], "S1", "UI designer di startup kecil.", 1997],
  ["farhan.hakim", "Farhan Hakim", ["Pemrograman", "Matematika"], "S1", "Belajar data science pelan-pelan.", 2000],
  ["gita.purnama", "Gita Purnama", ["English", "Desain UI"], "D3", "Ilustrator lepas.", 1999],
  ["hana.kusuma", "Hana Kusuma", ["UTBK"], "SMA / sederajat", "Pejuang SNBT 2027.", 2007],
  ["ilham.siregar", "Ilham Siregar", ["Fisika", "Matematika"], "S1", "Asisten lab fisika dasar.", 1998],
  ["jessica.tan", "Jessica Tanoto", ["English"], "S1", "Kerja di agensi, butuh English buat klien.", 1996],
  ["kevin.halim", "Kevin Halim", ["Pemrograman"], "S1", "Frontend engineer, suka React.", 1997],
  ["laras.ayu", "Laras Ayu Pertiwi", ["sejarah", "English"], "S1", "Guru sejarah, hobi keliling museum.", 1995],
  ["mira.oktavia", "Mira Oktavia", ["Desain UI"], "S1", "Pindah karier dari desain grafis ke UI/UX.", 1998],
  ["naufal.akbar", "Naufal Akbar", ["UTBK", "Matematika"], "SMA / sederajat", "Suka soal penalaran kuantitatif.", 2006],
  ["olivia.hartono", "Olivia Hartono", ["English", "UTBK"], "SMA / sederajat", null, 2006],
  ["putra.wardana", "Putra Wardana", ["Pemrograman", "Desain UI"], "S1", "Bikin aplikasi kecil-kecilan.", 1996],
  ["qori.hidayat", "Qori Hidayat", ["Arab"], "S1", "Belajar bahasa Arab buat kuliah di Kairo.", 2001],
  ["rafi.maulana", "Rafi Maulana", ["Fisika"], "SMA / sederajat", "Persiapan olimpiade fisika.", 2007],
  ["salsa.nabila", "Salsabila Nabila", ["UTBK", "English"], "SMA / sederajat", "Belajar lebih semangat kalau rame.", 2006],
  ["tegar.prakoso", "Tegar Prakoso", ["Pemrograman"], "D3", "Lagi belajar DevOps.", 2000],
  ["umi.kalsum", "Umi Kalsum", ["Arab", "sejarah"], "S2", null, 1993],
  ["vina.anggraini", "Vina Anggraini", ["Desain UI", "English"], "S1", "Product designer, suka riset pengguna.", 1997],
  ["wahyu.firmansyah", "Wahyu Firmansyah", ["Matematika"], "S1", "Guru les matematika.", 1995],
  ["xena.paramitha", "Xena Paramitha", ["English"], "S1", null, 1999],
  ["yusuf.alamsyah", "Yusuf Alamsyah", ["Arab", "Matematika"], "S1", "Santri yang suka matematika.", 2000],
  ["zahra.amalia", "Zahra Amalia", ["UTBK"], "SMA / sederajat", "Target kedokteran.", 2007],
  ["adit.nugraha", "Aditya Nugraha", ["Pemrograman", "English"], "S1", "Mobile developer.", 1996],
  ["bella.safitri", "Bella Safitri", ["Desain UI"], "D3", null, 2001],
  ["cahyo.utomo", "Cahyo Utomo", ["Fisika", "UTBK"], "SMA / sederajat", null, 2006],
  ["dewi.anjani", "Dewi Anjani", ["English", "sejarah"], "S1", "Pemandu wisata, latihan English tiap minggu.", 1994],
  ["eko.prasetyo", "Eko Prasetyo", ["Pemrograman"], "S2", "Dosen informatika.", 1990],
  ["fitri.handayani", "Fitri Handayani", ["Matematika", "UTBK"], "S1", "Mahasiswi pendidikan matematika.", 2002],
  ["galih.saputra", "Galih Saputra", ["Desain UI", "Pemrograman"], "S1", null, 1999],
  ["indah.permata", "Indah Permata", ["English"], "D3", "Customer service, mau naik ke level C1.", 1998],
  ["joko.susilo", "Joko Susilo", ["sejarah"], "S1", "Suka baca buku sejarah Nusantara.", 1992],
  ["kirana.dewanti", "Kirana Dewanti", ["UTBK", "English"], "SMA / sederajat", null, 2007],
  ["lukman.hakim", "Lukman Hakim", ["Arab"], "S1", null, 1997],
  ["maya.puspita", "Maya Puspita", ["Desain UI"], "S1", "Belajar Figma dari nol.", 2001],
  ["nico.sitompul", "Nico Sitompul", ["Pemrograman", "Matematika"], "S1", "Competitive programmer.", 2002],
  ["putri.ramadhani", "Putri Ramadhani", ["English", "UTBK"], "SMA / sederajat", "Les bareng biar konsisten.", 2006],
];

const KOTA = {
  jaksel: ["Kota Administrasi Jakarta Selatan", "DKI Jakarta"],
  jakpus: ["Kota Administrasi Jakarta Pusat", "DKI Jakarta"],
  jakbar: ["Kota Administrasi Jakarta Barat", "DKI Jakarta"],
  jaktim: ["Kota Administrasi Jakarta Timur", "DKI Jakarta"],
  jakut: ["Kota Administrasi Jakarta Utara", "DKI Jakarta"],
  depok: ["Kota Depok", "Jawa Barat"],
  tangsel: ["Kota Tangerang Selatan", "Banten"],
};

// Titik pusat kecamatan (perkiraan), dipakai peta untuk lingkaran kecamatan Grup privat.
const KECAMATAN = {
  "Kebayoran Baru": [-6.2433, 106.7999], Tebet: [-6.226, 106.853], Setiabudi: [-6.2183, 106.8299],
  "Mampang Prapatan": [-6.25, 106.825], Cilandak: [-6.285, 106.795], "Pasar Minggu": [-6.285, 106.843],
  "Kebayoran Lama": [-6.245, 106.775], Jagakarsa: [-6.335, 106.825], Menteng: [-6.196, 106.835],
  Senen: [-6.18, 106.845], "Tanah Abang": [-6.2, 106.81], Kemayoran: [-6.16, 106.855],
  "Grogol Petamburan": [-6.165, 106.79], "Kebon Jeruk": [-6.195, 106.775], Kembangan: [-6.19, 106.74],
  "Pulo Gadung": [-6.19, 106.89], Jatinegara: [-6.225, 106.87], "Kramat Jati": [-6.27, 106.865],
  "Duren Sawit": [-6.23, 106.915], "Kelapa Gading": [-6.16, 106.905], "Tanjung Priok": [-6.13, 106.88],
  Penjaringan: [-6.12, 106.78], Beji: [-6.375, 106.815], "Pondok Aren": [-6.27, 106.7], Serpong: [-6.31, 106.67],
};

// Tempat fiktif (bukan usaha sungguhan), kategori sesuai daftar putih tempat umum di src/contracts/tempat.ts.
// [kode, nama, alamat, kecamatan, kota, lat, lng, tipe, patokan]
const TEMPAT = [
  ["blokm", "Kopi Teras Melawai", "Jl. Melawai Raya No. 18", "Kebayoran Baru", "jaksel", -6.2441, 106.8003, "catering.cafe", "Meja panjang dekat jendela"],
  ["senopati", "Ruang Seduh Senopati", "Jl. Senopati No. 41", "Kebayoran Baru", "jaksel", -6.2352, 106.8085, "catering.cafe", "Lantai 2, pojok kanan"],
  ["tebet", "Pustaka Taman Tebet", "Jl. Tebet Barat Dalam Raya", "Tebet", "jaksel", -6.2312, 106.8478, "education.library", "Ruang baca lantai 1"],
  ["kuningan", "Ruang Kerja Kuningan", "Jl. HR Rasuna Said Kav. 9", "Setiabudi", "jaksel", -6.2205, 106.8318, "office.coworking", "Ruang rapat kaca, lantai 3"],
  ["mampang", "Kedai Kopi Mampang", "Jl. Mampang Prapatan Raya No. 72", "Mampang Prapatan", "jaksel", -6.2479, 106.8231, "catering.cafe", "Area belakang dekat taman"],
  ["kemang", "Toko Buku & Kopi Kemang", "Jl. Kemang Raya No. 5", "Mampang Prapatan", "jaksel", -6.2607, 106.8135, "commercial.books", "Meja bundar di lantai 2"],
  ["cilandak", "Perpustakaan Warga Cilandak", "Jl. TB Simatupang", "Cilandak", "jaksel", -6.2902, 106.7978, "education.library", "Ruang diskusi kecil"],
  ["pasarminggu", "Kopi Kebun Ragunan", "Jl. Harsono RM", "Pasar Minggu", "jaksel", -6.2889, 106.8236, "catering.cafe", "Area outdoor"],
  ["gandaria", "Kafe Gandaria Utara", "Jl. Gandaria I", "Kebayoran Lama", "jaksel", -6.2443, 106.7835, "catering.cafe", "Sofa dekat kasir"],
  ["jagakarsa", "Ruang Belajar Srengseng", "Jl. Moh. Kahfi II", "Jagakarsa", "jaksel", -6.3396, 106.8226, "education.library", "Ruang baca lantai 1"],
  ["menteng", "Kopi Taman Menteng", "Jl. HOS Cokroaminoto", "Menteng", "jakpus", -6.1965, 106.8297, "catering.cafe", "Meja panjang dekat jendela"],
  ["salemba", "Kafe Salemba Raya", "Jl. Salemba Raya No. 28", "Senen", "jakpus", -6.1935, 106.8494, "catering.cafe", "Lantai 2"],
  ["cikini", "Ruang Baca Cikini", "Jl. Cikini Raya No. 73", "Menteng", "jakpus", -6.1897, 106.8394, "education.library", "Ruang diskusi belakang"],
  ["kebonkacang", "Kopi Kebon Kacang", "Jl. Kebon Kacang Raya", "Tanah Abang", "jakpus", -6.1925, 106.8156, "catering.cafe", "Pojok kiri dekat colokan"],
  ["kemayoran", "Ruang Kerja Kemayoran", "Jl. Benyamin Sueb", "Kemayoran", "jakpus", -6.1595, 106.8467, "office.coworking", "Hot desk lantai 1"],
  ["tanjungduren", "Kopi Tanjung Duren", "Jl. Tanjung Duren Raya No. 12", "Grogol Petamburan", "jakbar", -6.1767, 106.788, "catering.cafe", "Lantai 2, meja besar"],
  ["kebonjeruk", "Kafe Kebon Jeruk", "Jl. Panjang No. 20", "Kebon Jeruk", "jakbar", -6.1935, 106.7695, "catering.cafe", "Area indoor ber-AC"],
  ["grogol", "Pojok Belajar Grogol", "Jl. Kyai Tapa", "Grogol Petamburan", "jakbar", -6.1683, 106.7905, "education.library", "Ruang baca lantai 2"],
  ["puri", "Kopi Puri Indah", "Jl. Puri Indah Raya", "Kembangan", "jakbar", -6.1876, 106.734, "catering.cafe", "Teras depan"],
  ["rawamangun", "Kafe Rawamangun", "Jl. Pemuda No. 10", "Pulo Gadung", "jaktim", -6.1937, 106.889, "catering.cafe", "Meja panjang di tengah"],
  ["jatinegara", "Ruang Baca Jatinegara", "Jl. Jatinegara Barat", "Jatinegara", "jaktim", -6.2155, 106.87, "education.library", "Ruang baca lantai 1"],
  ["cawang", "Kopi Cawang Atas", "Jl. Dewi Sartika", "Kramat Jati", "jaktim", -6.2466, 106.8701, "catering.cafe", "Lantai 2"],
  ["durensawit", "Kafe Duren Sawit", "Jl. Kolonel Sugiono", "Duren Sawit", "jaktim", -6.2305, 106.9097, "catering.cafe", "Area belakang"],
  ["kelapagading", "Kopi Kelapa Gading", "Jl. Boulevard Raya", "Kelapa Gading", "jakut", -6.1578, 106.9056, "catering.cafe", "Sofa dekat jendela"],
  ["sunter", "Ruang Kerja Sunter", "Jl. Danau Sunter Utara", "Tanjung Priok", "jakut", -6.144, 106.868, "office.coworking", "Ruang fokus lantai 2"],
  ["pluit", "Kafe Pluit Karang", "Jl. Pluit Karang Utara", "Penjaringan", "jakut", -6.117, 106.7905, "catering.cafe", "Meja panjang dekat jendela"],
  ["margonda", "Kopi Margonda", "Jl. Margonda Raya No. 300", "Beji", "depok", -6.369, 106.832, "catering.cafe", "Lantai 2, dekat tangga"],
  ["kukusan", "Perpustakaan Warga Kukusan", "Jl. Kukusan Raya", "Beji", "depok", -6.366, 106.82, "education.library", "Ruang diskusi"],
  ["bintaro", "Kafe Bintaro Sektor 9", "Jl. Bintaro Utama 9", "Pondok Aren", "tangsel", -6.275, 106.714, "catering.cafe", "Area outdoor"],
  ["bsd", "Ruang Kerja BSD", "Jl. BSD Raya Utama", "Serpong", "tangsel", -6.301, 106.653, "office.coworking", "Ruang rapat B"],
];

// Materi per jenis Grup: mapel, variasi topik, rundown (+ konten Challenge), contoh ringkasan AI, dan link Rak.
const MATERI = {
  english: {
    mapel: "English",
    topik: ["Describing places", "Job interview practice", "Small talk at work", "IELTS speaking part 2", "Phrasal verbs", "Giving opinions"],
    rundown: [
      { aktivitas: "belajar_mandiri", menit: 25, catatan: "Baca artikel pendek dan catat kosakata baru" },
      { aktivitas: "flashcard", menit: 15, topik: "Vocabulary for describing places", kartu: [
        ["Bustling", "Ramai dan penuh aktivitas"], ["Cozy", "Nyaman dan hangat"], ["Spacious", "Luas, banyak ruang"],
        ["Picturesque", "Indah seperti lukisan"], ["Crowded", "Penuh sesak"], ["Landmark", "Bangunan atau tempat yang mudah dikenali"],
      ] },
      { aktivitas: "istirahat", menit: 10 },
      { aktivitas: "diskusi", menit: 20, topik: "Remote work vs office", pemantik: [
        "Apa satu hal yang hilang saat bekerja dari rumah?",
        "Kalau boleh memilih, kamu mau kerja di kantor berapa hari seminggu?",
        "Bagaimana cara menjaga fokus saat bekerja di kafe?",
        "Apakah kerja jarak jauh membuat tim lebih sulit akrab?",
      ] },
    ],
    ringkasan: "- Latihan kosakata untuk mendeskripsikan tempat: bustling, cozy, spacious, picturesque.\n- Peserta berlatih menyusun kalimat deskriptif dengan kata sifat yang tepat.\n- Diskusi remote work vs office: sebagian besar memilih pola hybrid.\nSaran belajar berikutnya: Rekam dirimu bercerita 2 menit tentang tempat favorit, lalu dengarkan ulang untuk cek pelafalan.",
    rak: [["BBC Learning English", "https://www.bbc.co.uk/learningenglish"], ["Cambridge Dictionary", "https://dictionary.cambridge.org/"], ["Info tes IELTS", "https://www.ielts.org/"]],
  },
  utbk: {
    mapel: "UTBK",
    topik: ["Penalaran kuantitatif", "Peluang dan statistika", "Literasi bahasa Indonesia", "Penalaran umum", "Pengetahuan kuantitatif"],
    rundown: [
      { aktivitas: "belajar_mandiri", menit: 30, catatan: "Kerjakan 10 soal penalaran umum" },
      { aktivitas: "quiz", menit: 15, topik: "Penalaran kuantitatif", soal: [
        ["Jika 3x + 5 = 20, berapa nilai x?", ["3", "5", "7", "15"], 1, "3x = 15, jadi x = 5."],
        ["Barisan 2, 6, 18, 54, ... Bilangan berikutnya?", ["108", "162", "216"], 1, "Setiap suku dikali 3: 54 × 3 = 162."],
        ["Harga naik 20% dari Rp50.000 menjadi?", ["Rp55.000", "Rp60.000", "Rp70.000"], 1, "20% dari 50.000 = 10.000."],
        ["Rata-rata 4, 8, 10, dan 6 adalah?", ["6", "7", "8"], 1, "Jumlah 28 dibagi 4 = 7."],
      ] },
      { aktivitas: "istirahat", menit: 10 },
      { aktivitas: "bedah_soal", menit: 20, topik: "Soal peluang UTBK", item: [
        ["Dua dadu dilempar. Berapa peluang jumlah mata dadu 7?", "Ada 6 pasangan dari 36 kemungkinan: (1,6), (2,5), (3,4), (4,3), (5,2), (6,1). Peluang = 6/36 = 1/6."],
        ["Dari 5 siswa dipilih 2 untuk lomba. Ada berapa cara?", "Kombinasi C(5,2) = 5! / (2! × 3!) = 10 cara."],
      ] },
    ],
    ringkasan: "- Persamaan linear sederhana diselesaikan dengan memindahkan konstanta lalu membagi koefisien.\n- Barisan geometri dikenali dari rasio tetap antarsuku.\n- Peluang = banyak kejadian yang diinginkan dibagi seluruh kemungkinan.\n- Kombinasi dipakai saat urutan tidak diperhatikan.\nSaran belajar berikutnya: Kerjakan 20 soal peluang campuran dengan batas waktu 30 menit.",
    rak: [["Info resmi SNPMB", "https://snpmb.id/"], ["Khan Academy: Statistika & Peluang", "https://www.khanacademy.org/math/statistics-probability"]],
  },
  pemrograman: {
    mapel: "Pemrograman",
    topik: ["JavaScript async", "Belajar REST API", "Dasar SQL", "React hooks", "Git untuk pemula", "Struktur data"],
    rundown: [
      { aktivitas: "belajar_mandiri", menit: 30, catatan: "Lanjutkan proyek masing-masing" },
      { aktivitas: "presentasi", menit: 15, topik: "Mengenal async/await di JavaScript", slide: [
        ["Kenapa butuh async?", ["Ambil data dari server butuh waktu", "Halaman tidak boleh macet saat menunggu"], "Mulai dengan contoh fetch data cuaca"],
        ["Promise", ["Janji hasil di masa depan", "Status: pending, fulfilled, rejected"], null],
        ["async/await", ["Menulis kode async seperti kode biasa", "Bungkus dengan try/catch untuk error"], "Tunjukkan perbandingan .then() dan await"],
      ] },
      { aktivitas: "istirahat", menit: 10 },
      { aktivitas: "quiz", menit: 10, topik: "Dasar JavaScript", soal: [
        ["Hasil dari typeof []?", ["array", "object", "list"], 1, "Array di JavaScript adalah object."],
        ["Kata kunci untuk variabel yang tidak bisa diganti?", ["var", "let", "const"], 2, "const tidak bisa di-assign ulang."],
        ["Method untuk menambah item di akhir array?", ["push", "pop", "shift"], 0, "push menambah di akhir, pop menghapus dari akhir."],
      ] },
    ],
    ringkasan: "- Operasi async dibutuhkan agar halaman tidak macet saat menunggu data.\n- Promise punya tiga status: pending, fulfilled, rejected.\n- async/await membuat kode async terbaca seperti kode biasa; tangani error dengan try/catch.\n- Array di JavaScript bertipe object, dan const tidak bisa di-assign ulang.\nSaran belajar berikutnya: Ubah satu fungsi berbasis .then() di proyekmu menjadi async/await.",
    rak: [["MDN: async function", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function"], ["Dokumentasi React", "https://react.dev/learn"], ["SQLBolt: latihan SQL interaktif", "https://sqlbolt.com/"], ["Buku Pro Git", "https://git-scm.com/book/en/v2"]],
  },
  desain: {
    mapel: "Desain UI",
    topik: ["Hierarki visual", "Design system", "Review portofolio", "Wireframing", "Tipografi"],
    rundown: [
      { aktivitas: "belajar_mandiri", menit: 25, catatan: "Rapikan satu layar di Figma" },
      { aktivitas: "presentasi", menit: 15, topik: "Prinsip hierarki visual", slide: [
        ["Apa itu hierarki visual?", ["Urutan mata membaca isi layar", "Yang paling penting harus paling menonjol"], null],
        ["Alatnya", ["Ukuran", "Warna dan kontras", "Jarak (whitespace)"], "Bandingkan dua desain kartu produk"],
      ] },
      { aktivitas: "diskusi", menit: 20, topik: "Kritik desain aplikasi favorit", pemantik: [
        "Aplikasi apa yang paling enak dipakai menurutmu, dan kenapa?",
        "Tombol apa yang sering kamu salah tekan?",
        "Kalau bisa mengubah satu layar di aplikasi itu, apa yang kamu ubah?",
      ] },
    ],
    ringkasan: "- Hierarki visual mengatur urutan mata membaca layar.\n- Ukuran, kontras warna, dan whitespace adalah alat utama membentuk hierarki.\n- Dari kritik aplikasi favorit: tombol yang terlalu mirip sering salah tekan.\nSaran belajar berikutnya: Desain ulang satu kartu produk dengan tiga tingkat hierarki yang jelas.",
    rak: [["Figma Learn", "https://help.figma.com/hc/en-us"], ["Laws of UX", "https://lawsofux.com/"], ["Material Design 3", "https://m3.material.io/"]],
  },
  fisika: {
    mapel: "Fisika",
    topik: ["Gerak lurus", "Hukum Newton", "Usaha dan energi", "Momentum", "Kinematika"],
    rundown: [
      { aktivitas: "belajar_mandiri", menit: 30, catatan: "Ringkas bab gerak lurus" },
      { aktivitas: "flashcard", menit: 15, topik: "Rumus gerak lurus", kartu: [
        ["GLB", "s = v × t"], ["GLBB (kecepatan)", "v = v₀ + a × t"], ["GLBB (jarak)", "s = v₀ × t + ½ × a × t²"], ["Satuan percepatan", "m/s²"],
      ] },
      { aktivitas: "istirahat", menit: 10 },
      { aktivitas: "quiz", menit: 10, topik: "Gerak lurus", soal: [
        ["Mobil bergerak 20 m/s selama 5 s. Jarak tempuhnya?", ["4 m", "25 m", "100 m"], 2, "s = v × t = 20 × 5 = 100 m."],
        ["Benda diam lalu dipercepat 2 m/s² selama 3 s. Kecepatan akhirnya?", ["5 m/s", "6 m/s", "9 m/s"], 1, "v = 0 + 2 × 3 = 6 m/s."],
      ] },
    ],
    ringkasan: "- GLB: jarak = kecepatan × waktu.\n- GLBB: v = v₀ + a·t dan s = v₀·t + ½·a·t².\n- Satuan percepatan adalah m/s².\nSaran belajar berikutnya: Latih soal GLBB memakai grafik v–t untuk memperkuat intuisi.",
    rak: [["Simulasi PhET", "https://phet.colorado.edu/"], ["Khan Academy: Physics", "https://www.khanacademy.org/science/physics"]],
  },
  matematika: {
    mapel: "Matematika",
    topik: ["Turunan fungsi", "Limit", "Integral dasar", "Trigonometri", "Barisan dan deret"],
    rundown: [
      { aktivitas: "belajar_mandiri", menit: 30, catatan: "Kerjakan latihan turunan di buku masing-masing" },
      { aktivitas: "flashcard", menit: 15, topik: "Rumus turunan dasar", kartu: [
        ["d/dx (xⁿ)", "n·xⁿ⁻¹"], ["d/dx (sin x)", "cos x"], ["d/dx (cos x)", "−sin x"], ["d/dx (eˣ)", "eˣ"], ["d/dx (ln x)", "1/x"],
      ] },
      { aktivitas: "istirahat", menit: 10 },
      { aktivitas: "bedah_soal", menit: 20, topik: "Soal limit dan turunan", item: [
        ["Hitung lim x→2 (x² − 4)/(x − 2).", "Faktorkan: (x − 2)(x + 2)/(x − 2) = x + 2. Substitusi x = 2, hasilnya 4."],
        ["Tentukan turunan f(x) = 3x² + 5x − 7.", "f'(x) = 6x + 5."],
        ["Tentukan turunan f(x) = (2x + 1)³.", "Aturan rantai: 3(2x + 1)² × 2 = 6(2x + 1)²."],
      ] },
    ],
    ringkasan: "- Turunan xⁿ adalah n·xⁿ⁻¹.\n- Turunan sin x = cos x, cos x = −sin x, eˣ = eˣ, ln x = 1/x.\n- Limit bentuk 0/0 diselesaikan dengan pemfaktoran.\nSaran belajar berikutnya: Kerjakan 10 soal turunan fungsi komposisi dengan aturan rantai.",
    rak: [["Khan Academy: Calculus 1", "https://www.khanacademy.org/math/calculus-1"], ["Desmos Graphing Calculator", "https://www.desmos.com/calculator"]],
  },
  arab: {
    mapel: "Arab",
    topik: ["Mufradat sehari-hari", "Nahwu dasar", "Percakapan perkenalan", "Membaca teks pendek"],
    rundown: [
      { aktivitas: "belajar_mandiri", menit: 25, catatan: "Hafalkan 20 mufradat baru" },
      { aktivitas: "flashcard", menit: 15, topik: "Mufradat sehari-hari", kartu: [
        ["كِتَاب (kitāb)", "Buku"], ["قَلَم (qalam)", "Pena"], ["مَدْرَسَة (madrasah)", "Sekolah"],
        ["بَيْت (bait)", "Rumah"], ["مَاء (mā')", "Air"], ["صَدِيق (ṣadīq)", "Teman"],
      ] },
      { aktivitas: "istirahat", menit: 10 },
      { aktivitas: "diskusi", menit: 20, topik: "Perkenalan diri dalam bahasa Arab", pemantik: [
        "Sebutkan nama dan asal kotamu dalam bahasa Arab.",
        "Apa pekerjaan atau kegiatanmu sehari-hari?",
        "Kenapa kamu ingin belajar bahasa Arab?",
      ] },
    ],
    ringkasan: "- Mufradat benda sehari-hari: kitāb, qalam, madrasah, bait, mā', ṣadīq.\n- Latihan perkenalan diri: nama, asal, dan kegiatan sehari-hari dalam bahasa Arab.\n- Peserta saling mengoreksi pelafalan huruf yang mirip.\nSaran belajar berikutnya: Tulis lima kalimat perkenalan diri dan baca keras-keras setiap hari.",
    rak: [["Kamus Almaany", "https://www.almaany.com/"], ["Wikibooks: Arabic", "https://en.wikibooks.org/wiki/Arabic"]],
  },
  sejarah: {
    mapel: "Sejarah",
    topik: ["Jalur rempah", "Kerajaan Majapahit", "Masa pergerakan nasional", "Sejarah Jakarta"],
    rundown: [
      { aktivitas: "belajar_mandiri", menit: 25, catatan: "Baca satu bab buku sejarah pilihan" },
      { aktivitas: "presentasi", menit: 15, topik: "Jalur rempah Nusantara", slide: [
        ["Apa itu jalur rempah?", ["Jaringan dagang laut lintas benua", "Cengkih dan pala dari Maluku jadi primadona"], "Tunjukkan peta Maluku"],
        ["Dampaknya", ["Kota pelabuhan tumbuh pesat", "Bangsa Eropa datang mencari sumber rempah"], null],
      ] },
      { aktivitas: "istirahat", menit: 10 },
      { aktivitas: "quiz", menit: 10, topik: "Sejarah Indonesia", soal: [
        ["Proklamasi kemerdekaan dibacakan pada tanggal?", ["16 Agustus 1945", "17 Agustus 1945", "18 Agustus 1945"], 1, "Dibacakan Soekarno–Hatta pada 17 Agustus 1945."],
        ["Sumpah Pemuda diikrarkan pada tahun?", ["1908", "1928", "1945"], 1, "Kongres Pemuda II, 28 Oktober 1928."],
        ["Kerajaan Hindu tertua di Indonesia?", ["Majapahit", "Kutai", "Sriwijaya"], 1, "Kutai di Kalimantan Timur, sekitar abad ke-4."],
      ] },
    ],
    ringkasan: "- Jalur rempah menghubungkan Nusantara dengan India, Tiongkok, Timur Tengah, dan Eropa.\n- Proklamasi dibacakan 17 Agustus 1945; Sumpah Pemuda diikrarkan 1928.\n- Kutai di Kalimantan Timur adalah kerajaan Hindu tertua di Indonesia.\nSaran belajar berikutnya: Buat garis waktu singkat dari Kutai sampai Majapahit.",
    rak: [["Wikipedia: Jalur Rempah", "https://id.wikipedia.org/wiki/Jalur_Rempah"], ["Wikipedia: Majapahit", "https://id.wikipedia.org/wiki/Majapahit"]],
  },
  fokus: {
    mapel: "Belajar Mandiri",
    topik: ["Sesi fokus pagi", "Ngerjain skripsi", "Deep work", "Baca jurnal", "Kejar tugas kuliah"],
    rundown: [
      { aktivitas: "belajar_mandiri", menit: 50, catatan: "Kerjakan target pribadi, HP mode senyap" },
      { aktivitas: "istirahat", menit: 10 },
      { aktivitas: "belajar_mandiri", menit: 50, catatan: "Lanjutkan target, tulis progres di akhir sesi" },
    ],
    ringkasan: null,
    rak: [["Teknik Pomodoro", "https://id.wikipedia.org/wiki/Teknik_Pomodoro"]],
  },
};

// Grup demo. `tim: true` → pemiliknya akun tim (bergiliran); `pemilik` dipakai jika akun tim kurang.
// hari: hari rutin dalam WIB (0 = Minggu ... 6 = Sabtu), jam: jam mulai WIB.
const GRUP = [
  { tim: true, pemilik: "hana.kusuma", nama: "Pejuang PTN 2027", materi: "utbk", visibilitas: "publik", tempat: ["tebet", "salemba"], hari: [2, 4, 6], jam: [9, 13], suasana: "Serius tapi santai", deskripsi: "Belajar bareng persiapan SNBT, bahas soal tiap sesi." },
  { tim: true, pemilik: "jessica.tan", nama: "English Speaking Club Menteng", materi: "english", visibilitas: "publik", tempat: ["menteng", "cikini"], hari: [1, 3, 6], jam: [16, 19], suasana: "Diskusi aktif", deskripsi: "Latihan speaking santai tiap minggu, semua level boleh ikut." },
  { tim: true, pemilik: "kevin.halim", nama: "Ngoding Malam Kuningan", materi: "pemrograman", visibilitas: "publik", tempat: ["kuningan", "kemang"], hari: [2, 4], jam: [19], suasana: "Fokus masing-masing", deskripsi: "Kerjakan proyek masing-masing, lalu sharing singkat." },
  { tim: true, pemilik: "vina.anggraini", nama: "Kelas Desain UI Kemang", materi: "desain", visibilitas: "publik", tempat: ["kemang", "senopati"], hari: [3, 6], jam: [14], suasana: "Santai", deskripsi: "Belajar desain antarmuka dan Figma bareng-bareng." },
  { tim: true, pemilik: "fitri.handayani", nama: "Matematika Asyik Rawamangun", materi: "matematika", visibilitas: "publik", tempat: ["rawamangun", "jatinegara"], hari: [1, 5], jam: [15], suasana: "Serius tapi santai", deskripsi: "Latihan kalkulus dan aljabar untuk mahasiswa tingkat awal." },
  { tim: true, pemilik: "rafi.maulana", nama: "Fisika Olimpiade Depok", materi: "fisika", visibilitas: "publik", tempat: ["kukusan", "margonda"], hari: [6, 0], jam: [9], suasana: "Serius", deskripsi: "Persiapan olimpiade fisika tingkat SMA." },
  { tim: true, pemilik: "yusuf.alamsyah", nama: "Belajar Bahasa Arab Cikini", materi: "arab", visibilitas: "publik", tempat: ["cikini", "menteng"], hari: [2, 5], jam: [16], suasana: "Santai", deskripsi: "Mufradat dan percakapan dasar bahasa Arab." },
  { tim: true, pemilik: "bima.santoso", nama: "Tim Belajar Kantor", materi: "pemrograman", visibilitas: "privat", tempat: ["kuningan"], hari: [3], jam: [12], suasana: "Fokus masing-masing", deskripsi: "Belajar bareng saat makan siang, khusus rekan kantor." },
  { tim: true, pemilik: "indah.permata", nama: "Persiapan IELTS Bareng", materi: "english", visibilitas: "privat", tempat: ["senopati", "blokm"], hari: [2, 5], jam: [19], suasana: "Diskusi aktif", deskripsi: "Grup kecil target band 7, latihan speaking dan writing." },
  { tim: true, pemilik: "joko.susilo", nama: "Klub Sejarah Nusantara", materi: "sejarah", visibilitas: "publik", tempat: ["cikini", "menteng"], hari: [0], jam: [10], suasana: "Santai", deskripsi: "Ngobrol sejarah Indonesia sambil ngopi." },
  { tim: true, pemilik: "olivia.hartono", nama: "Fokus Bareng Kelapa Gading", materi: "fokus", visibilitas: "publik", tempat: ["kelapagading", "sunter"], hari: [1, 3, 5], jam: [10, 14], suasana: "Tenang", deskripsi: "Teman fokus belajar, apa pun mapelnya." },
  { tim: true, pemilik: "adit.nugraha", nama: "Frontend Study Group BSD", materi: "pemrograman", visibilitas: "publik", tempat: ["bsd", "bintaro"], hari: [4, 6], jam: [19, 10], suasana: "Diskusi aktif", deskripsi: "Belajar React dan JavaScript dari nol." },
  { pemilik: "alya.rahma", nama: "UTBK Squad Depok", materi: "utbk", visibilitas: "publik", tempat: ["margonda", "kukusan"], hari: [1, 3, 6], jam: [15], suasana: "Serius tapi santai", deskripsi: "Pejuang PTN se-Depok, tryout bareng tiap minggu." },
  { pemilik: "clara.wibowo", nama: "English Club Jaksel", materi: "english", visibilitas: "publik", tempat: ["blokm", "gandaria"], hari: [2, 6], jam: [16], suasana: "Diskusi aktif", deskripsi: "Ngobrol bahasa Inggris tanpa takut salah." },
  { pemilik: "farhan.hakim", nama: "Data & Algoritma Jakbar", materi: "pemrograman", visibilitas: "publik", tempat: ["tanjungduren", "kebonjeruk"], hari: [3, 6], jam: [19, 13], suasana: "Fokus masing-masing", deskripsi: "Latihan algoritma, SQL, dan dasar data science." },
  { pemilik: "elsa.marpaung", nama: "UI/UX Jakarta Barat", materi: "desain", visibilitas: "publik", tempat: ["puri", "tanjungduren"], hari: [4], jam: [16], suasana: "Santai", deskripsi: "Komunitas belajar UI/UX, saling review karya." },
  { pemilik: "naufal.akbar", nama: "Pejuang SNBT Jaktim", materi: "utbk", visibilitas: "publik", tempat: ["cawang", "durensawit"], hari: [2, 4, 0], jam: [9], suasana: "Serius", deskripsi: "Belajar intensif persiapan SNBT untuk wilayah Jakarta Timur." },
  { pemilik: "ilham.siregar", nama: "Fisika Seru Cilandak", materi: "fisika", visibilitas: "publik", tempat: ["cilandak", "pasarminggu"], hari: [3, 6], jam: [10], suasana: "Santai", deskripsi: "Belajar fisika SMA dengan latihan soal." },
  { pemilik: "xena.paramitha", nama: "Teman Fokus Pluit", materi: "fokus", visibilitas: "publik", tempat: ["pluit", "sunter"], hari: [1, 2, 4], jam: [9], suasana: "Tenang", deskripsi: "Kerja dan belajar bareng biar nggak gampang terdistraksi." },
  { pemilik: "qori.hidayat", nama: "Persiapan Kuliah Kairo", materi: "arab", visibilitas: "privat", tempat: ["jagakarsa"], hari: [6], jam: [9], suasana: "Serius", deskripsi: "Persiapan tes bahasa Arab untuk kuliah di Mesir." },
  { pemilik: "wahyu.firmansyah", nama: "Mabar Matematika Jagakarsa", materi: "matematika", visibilitas: "publik", tempat: ["jagakarsa", "pasarminggu"], hari: [2, 5], jam: [16], suasana: "Santai", deskripsi: "Main bareng soal matematika, dari SMA sampai kuliah." },
  { pemilik: "dewi.anjani", nama: "Kelompok Belajar Gading", materi: "english", visibilitas: "privat", tempat: ["kelapagading"], hari: [4], jam: [19], suasana: "Diskusi aktif", deskripsi: "Teman satu kantor, latihan English untuk presentasi." },
];

// Index Grup yang punya Meja sedang berlangsung saat seeder dijalankan.
const GRUP_LIVE = [0, 1, 10, 14];

// Topik timer solo berdasarkan minat.
const TOPIK_MINAT = {
  English: ["Vocabulary", "Speaking practice"], Matematika: ["Latihan soal matematika"], UTBK: ["Tryout UTBK", "Penalaran umum"],
  "Desain UI": ["Latihan Figma"], Pemrograman: ["Ngoding proyek", "Latihan algoritma"], Programming: ["Ngoding proyek"],
  Fisika: ["Latihan soal fisika"], Arab: ["Mufradat"], sejarah: ["Baca buku sejarah"], Barista: ["Teori kopi"],
  Agama: ["Kajian"], Otomotif: ["Mesin kendaraan"],
};
const WARNA_TOPIK = ["#6DCCBD", "#CAB8E8", "#FFA54D", "#6139B4", "#F28B82", "#7FB3FF"];

const KALIMAT = [
  "Akhirnya paham konsep yang dari kemarin bikin bingung.", "Seru, minggu depan ikut lagi!", "Quiz-nya menantang, aku salah dua.",
  "Tempatnya nyaman dan nggak terlalu ramai.", "Belajar bareng bikin lebih fokus daripada sendirian.", "Dapat banyak tips baru dari teman-teman.",
  "Sesi istirahatnya pas, nggak kepanjangan.", "Diskusinya hidup banget hari ini.", "Target hari ini tercapai.", "Makasih host, rundown-nya rapi.",
];
const CATATAN_HOST = [
  "Peserta aktif, sebagian besar quiz dijawab benar.", "Minggu depan lanjut ke materi berikutnya.",
  "Beberapa datang telat, minggu depan kita mulai tepat waktu ya.", "Diskusi paling seru sejauh ini.",
];
const ALASAN_BATAL = ["Host sakit, dijadwal ulang minggu depan.", "Hujan deras dan banjir di sekitar lokasi.", "Tempat tutup mendadak."];
const PESAN_GABUNG = ["Halo kak, boleh ikut gabung?", "Saya rekan kantornya, izin gabung ya.", "Lagi cari teman belajar, boleh ikut?"];

// ---------- Bantuan ----------

/** Pembangkit acak dengan benih tetap (mulberry32) supaya isi demo sama setiap kali dijalankan. */
function buatAcak(benih) {
  let a = benih >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Kumpulan fungsi acak di atas satu pembangkit. */
function alatAcak(acak) {
  const antara = (min, max) => min + Math.floor(acak() * (max - min + 1));
  const pilih = (daftar) => daftar[Math.floor(acak() * daftar.length)];
  const peluang = (p) => acak() < p;
  const kocok = (daftar) => {
    const salin = [...daftar];
    for (let i = salin.length - 1; i > 0; i--) {
      const j = Math.floor(acak() * (i + 1));
      [salin[i], salin[j]] = [salin[j], salin[i]];
    }
    return salin;
  };
  return { acak, antara, pilih, peluang, kocok };
}

const titik = (lat, lng) => `SRID=4326;POINT(${lng} ${lat})`;
const idDemo = () => PREFIX_ID + randomUUID().slice(8);
const tgl = (ms) => new Date(ms);

/** Epoch ms tengah malam WIB untuk hari yang memuat `ms`. */
function tengahMalamWib(ms) {
  const w = new Date(ms + WIB);
  return Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate()) - WIB;
}
const hariWib = (ms) => new Date(ms + WIB).getUTCDay();
const tanggalWib = (ms) => new Date(ms + WIB).toISOString().slice(0, 10);
/** Senin 00:00 WIB dari minggu yang memuat `ms` (minggu Liga & leaderboard). */
const seninWib = (ms) => tengahMalamWib(ms) - ((hariWib(ms) + 6) % 7) * HARI;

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

// ---------- Penyusun data ----------

/**
 * Menyusun semua baris demo di memori (belum ada yang ditulis ke database).
 * @param {object} ctx sekarang (epoch ms), pengguna (akun dummy + tim), idMinat (nama → id)
 * @returns {{ baris: Record<string, object[]>, mejaLive: object[] }} baris per tabel sesuai urutan insert,
 *   dan Meja live yang perlu di-update setelah segmennya masuk (karena FK melingkar meja ↔ meja_segmen).
 */
function susunData({ sekarang, pengguna, idMinat }) {
  const r = alatAcak(buatAcak(20261210));
  const baris = {
    profiles: [], profile_minat: [], topics: [], tempat: [], grup: [], grup_anggota: [], grup_permintaan: [], rak_item: [],
    meja: [], meja_segmen: [], meja_peserta: [], flashcards: [], quiz_soal: [], presentasi_slide: [], bedah_soal_item: [],
    diskusi_pemantik: [], quiz_jawaban: [], meja_materi: [], study_sessions: [], liga_peserta: [], laporan: [], notifikasi: [],
  };
  const mejaLive = [];
  const tim = pengguna.filter((p) => p.tim);
  const dummy = pengguna.filter((p) => !p.tim);
  const byUsername = Object.fromEntries(pengguna.map((p) => [p.username, p]));
  // Skor mingguan per pengguna (detik) untuk menentukan naik/turun Liga, kunci: "<profileId>|<senin>"
  const skor = new Map();
  const tambahSkor = (profileId, selesaiMs, detik) => {
    const kunci = `${profileId}|${seninWib(selesaiMs)}`;
    skor.set(kunci, (skor.get(kunci) ?? 0) + detik);
  };
  const notif = (profileId, jenis, data, waktuMs) => {
    if (waktuMs > sekarang) waktuMs = sekarang - r.antara(1, 30) * MENIT;
    baris.notifikasi.push({
      id: idDemo(), profile_id: profileId, jenis, data: JSON.stringify(data),
      dibaca: sekarang - waktuMs > 2 * HARI ? r.peluang(0.9) : r.peluang(0.3), created_at: tgl(waktuMs),
    });
  };

  // 1. Profil dummy + minat; topik timer untuk semua pengguna (dummy dan tim)
  for (const p of dummy) {
    baris.profiles.push({
      id: p.id, nama: p.nama, username: p.username, tanggal_lahir: `${p.tahun}-${String(r.antara(1, 12)).padStart(2, "0")}-${String(r.antara(1, 28)).padStart(2, "0")}`,
      pendidikan: p.pendidikan, bio: p.bio, created_at: tgl(sekarang - r.antara(60, 95) * HARI),
    });
    for (const m of p.minat) if (idMinat[m]) baris.profile_minat.push({ profile_id: p.id, minat_id: idMinat[m], created_at: tgl(sekarang - 60 * HARI) });
  }
  const topikPengguna = {};
  for (const p of pengguna) {
    const nama = [...new Set([...p.minat.flatMap((m) => TOPIK_MINAT[m] ?? []), "Baca buku"])].slice(0, 3);
    topikPengguna[p.id] = nama.map((n, i) => {
      const id = idDemo();
      baris.topics.push({ id, profile_id: p.id, nama: n, warna: WARNA_TOPIK[(i + p.username.length) % WARNA_TOPIK.length], urutan: i, created_at: tgl(sekarang - 40 * HARI) });
      return id;
    });
  }

  // 2. Tempat
  const tempat = {};
  for (const [kode, nama, alamat, kecamatan, kota, lat, lng, tipe, patokan] of TEMPAT) {
    tempat[kode] = { id: randomUUID(), patokan };
    baris.tempat.push({
      id: tempat[kode].id, external_place_id: PREFIX_TEMPAT + kode, nama, alamat, lokasi: titik(lat, lng), tipe_utama: tipe, is_publik: true,
      kecamatan, kecamatan_pusat: titik(...KECAMATAN[kecamatan]), kota_kabupaten: KOTA[kota][0], provinsi: KOTA[kota][1],
      created_at: tgl(sekarang - 70 * HARI),
    });
  }

  // 3. Grup + anggota. Akun tim memiliki Grup bertanda `tim` (bergiliran) dan ikut 3 Grup lain.
  let giliranTim = 0;
  const grupList = GRUP.map((g, i) => {
    const owner = g.tim && giliranTim < tim.length ? tim[giliranTim++] : byUsername[g.pemilik];
    const dibuat = sekarang - r.antara(45, 75) * HARI;
    const grup = { ...g, id: randomUUID(), owner, dibuat, anggota: [owner], bolehBuka: [owner], materiObj: MATERI[g.materi], rak: [] };
    baris.grup.push({
      id: grup.id, owner_id: owner.id, nama: g.nama, deskripsi: g.deskripsi, foto_path: null, visibilitas: g.visibilitas,
      invite_code: `${PREFIX_UNDANGAN}${String(i + 1).padStart(4, "0")}`, created_at: tgl(dibuat),
    });
    baris.grup_anggota.push({ grup_id: grup.id, profile_id: owner.id, peran: "owner", boleh_buka_meja: true, joined_at: tgl(dibuat), created_at: tgl(dibuat) });
    return grup;
  });

  /** Tambah anggota ke Grup; untuk Grup privat dicatat juga permintaan gabung yang diterima. */
  const gabungGrup = (grup, p) => {
    if (grup.anggota.includes(p)) return;
    const masuk = grup.dibuat + r.antara(1, 10) * HARI;
    const boleh = r.peluang(0.15);
    grup.anggota.push(p);
    if (boleh) grup.bolehBuka.push(p);
    baris.grup_anggota.push({ grup_id: grup.id, profile_id: p.id, peran: "anggota", boleh_buka_meja: boleh, joined_at: tgl(masuk), created_at: tgl(masuk) });
    if (grup.visibilitas === "privat") {
      baris.grup_permintaan.push({ id: randomUUID(), grup_id: grup.id, profile_id: p.id, pesan: r.pilih(PESAN_GABUNG), status: "diterima",
        decided_at: tgl(masuk), created_at: tgl(masuk - r.antara(1, 20) * JAM) });
      if (p.tim) notif(p.id, "permintaan_diterima", { grupId: grup.id, grupNama: grup.nama }, masuk);
    }
  };

  for (const grup of grupList) {
    // Dummy yang minatnya cocok didahulukan supaya isi Grup masuk akal
    const mapelMinat = { english: "English", utbk: "UTBK", pemrograman: "Pemrograman", desain: "Desain UI", fisika: "Fisika", matematika: "Matematika", arab: "Arab", sejarah: "sejarah" }[grup.materi];
    const cocok = r.kocok(dummy.filter((p) => p.minat.includes(mapelMinat)));
    const lain = r.kocok(dummy.filter((p) => !p.minat.includes(mapelMinat)));
    const jumlah = grup.visibilitas === "privat" ? r.antara(4, 7) : r.antara(8, 15);
    for (const p of [...cocok, ...lain].slice(0, jumlah)) gabungGrup(grup, p);
  }
  for (const p of tim) for (const grup of r.kocok(grupList.filter((g) => g.owner !== p)).slice(0, 3)) gabungGrup(grup, p);

  // Permintaan gabung yang masih menunggu di Grup privat → notifikasi ke Owner
  for (const grup of grupList.filter((g) => g.visibilitas === "privat")) {
    for (const p of r.kocok(dummy.filter((d) => !grup.anggota.includes(d))).slice(0, r.antara(1, 2))) {
      const waktu = sekarang - r.antara(2, 40) * JAM;
      baris.grup_permintaan.push({ id: randomUUID(), grup_id: grup.id, profile_id: p.id, pesan: r.pilih(PESAN_GABUNG), status: "pending", decided_at: null, created_at: tgl(waktu) });
      notif(grup.owner.id, "permintaan_gabung", { grupId: grup.id, grupNama: grup.nama, pemohonUsername: p.username }, waktu);
    }
  }

  // 4. Rak: link materi per Grup
  for (const grup of grupList) {
    for (const [judul, url] of grup.materiObj.rak) {
      const id = randomUUID();
      grup.rak.push(id);
      baris.rak_item.push({ id, grup_id: grup.id, uploader_id: r.pilih(grup.bolehBuka).id, jenis: "link", judul, url, storage_path: null, mime: null, ukuran_byte: null,
        created_at: tgl(grup.dibuat + r.antara(1, 20) * HARI) });
    }
  }

  // 5. Meja: riwayat (selesai/dibatalkan), sedang berlangsung, dan terjadwal
  /**
   * Menyusun satu Meja lengkap dengan segmen, konten Challenge, peserta, jawaban quiz, dan sesi belajar.
   * @param {object} o grup, mulaiRencana (ms), jenis ("selesai" | "batal" | "berlangsung" | "terjadwal")
   */
  const buatMeja = (o) => {
    const { grup, mulaiRencana, jenis } = o;
    const materi = grup.materiObj;
    const mejaId = randomUUID();
    const host = r.peluang(0.75) ? grup.owner : r.pilih(grup.bolehBuka);
    const kandidatCohost = grup.bolehBuka.filter((p) => p !== host);
    const cohost = kandidatCohost.length && r.peluang(0.2) ? r.pilih(kandidatCohost) : null;
    const totalMenit = materi.rundown.reduce((n, s) => n + s.menit, 0);
    const dibuat = Math.min(mulaiRencana - r.antara(20, 120) * JAM, sekarang - 30 * MENIT);
    const tempatKode = r.pilih(grup.tempat);
    const topik = r.pilih(materi.topik);

    const meja = {
      id: mejaId, grup_id: grup.id, host_id: host.id, cohost_id: cohost?.id ?? null, tempat_id: tempat[tempatKode].id,
      mapel: materi.mapel, topik, mulai_rencana: tgl(mulaiRencana), selesai_rencana: tgl(mulaiRencana + totalMenit * MENIT),
      patokan_teks: r.peluang(0.7) ? tempat[tempatKode].patokan : null, patokan_foto_path: null, suasana: grup.suasana,
      status: "terjadwal", jam_mulai_at: null, istirahat_sejak: null, total_istirahat_detik: 0, segmen_aktif_id: null,
      selesai_at: null, alasan_batal: null, catatan_host: null, ringkasan_ai: null, qr_secret: randomUUID().replace(/-/g, ""), created_at: tgl(dibuat),
    };

    // Segmen dan jalannya waktu. `istirahat` berisi rentang segmen Istirahat untuk menghitung jam Meja.
    const jamMulai = jenis === "selesai" ? mulaiRencana + r.antara(0, 6) * MENIT : jenis === "berlangsung" ? o.jamMulai : null;
    const istirahat = [];
    let kursor = jamMulai;
    let aktif = null;
    const segmen = materi.rundown.map((s, i) => {
      const adaKonten = Boolean(s.kartu || s.soal || s.slide || s.item || s.pemantik);
      const seg = { id: randomUUID(), meja_id: mejaId, urutan: i + 1, aktivitas: s.aktivitas, catatan: s.catatan ?? null, durasi_rencana_menit: s.menit,
        status: "menunggu", mulai_at: null, selesai_at: null, jeda_detik: 0, topik: s.topik ?? null,
        sumber_konten: adaKonten ? (r.peluang(0.3) ? "ai" : "manual") : null, indeks_tampil: 0, created_at: tgl(dibuat) };
      if (kursor !== null && !aktif) {
        const durasi = s.menit * MENIT + r.antara(-2, 4) * MENIT + r.antara(0, 59) * DETIK;
        if (jenis === "selesai" || kursor + durasi <= sekarang) {
          seg.status = "selesai"; seg.mulai_at = tgl(kursor); seg.selesai_at = tgl(kursor + durasi);
          if (s.aktivitas === "istirahat") istirahat.push([kursor, kursor + durasi]);
          kursor += durasi + r.antara(5, 40) * DETIK;
        } else {
          seg.status = "berjalan"; seg.mulai_at = tgl(kursor); aktif = seg;
        }
      }
      baris.meja_segmen.push(seg);
      return { seg, s };
    });
    const totalIstirahatMs = istirahat.reduce((n, [a, b]) => n + (b - a), 0);
    /** Nilai jam Meja (detik) pada waktu t: waktu sejak mulai dikurangi Istirahat yang sudah lewat. */
    const detikMeja = (t) => Math.max(0, Math.floor((t - jamMulai - istirahat.reduce((n, [a, b]) => n + Math.max(0, Math.min(b, t) - a), 0)) / DETIK));
    const selesaiAt = jenis === "selesai" ? segmen[segmen.length - 1].seg.selesai_at.getTime() : null;

    // Peserta: host selalu ikut; sebagian anggota lain gabung, ada yang telat, pulang lebih awal, atau tidak datang.
    const lain = r.kocok(grup.anggota.filter((p) => p !== host)).slice(0, Math.min(grup.anggota.length - 1, r.antara(3, 9)));
    const peserta = [host, ...lain].map((p, i) => {
      const row = { meja_id: mejaId, profile_id: p.id, gabung_at: tgl(dibuat + (i === 0 ? 0 : r.acak() * Math.max(0, Math.min(mulaiRencana, sekarang) - dibuat))),
        checkin_at: null, meja_detik_saat_checkin: null, pulang_at: null, durasi_detik: null, kalimat: null, created_at: null };
      row.created_at = row.gabung_at;
      const datang = i === 0 || r.peluang(0.88);
      if ((jenis === "selesai" || jenis === "berlangsung") && datang) {
        const batasTelat = jenis === "berlangsung" ? Math.max(2, Math.floor((sekarang - jamMulai) / MENIT) - 2) : 20;
        const telat = i > 0 && r.peluang(0.25);
        const checkin = telat ? jamMulai + r.antara(2, Math.min(20, batasTelat)) * MENIT : jamMulai - r.antara(1, 15) * MENIT;
        row.checkin_at = tgl(checkin);
        row.meja_detik_saat_checkin = telat ? detikMeja(checkin) : 0;
        if (jenis === "selesai") {
          const pulang = i > 0 && r.peluang(0.15) ? Math.max(checkin + 40 * MENIT, selesaiAt - r.antara(10, 25) * MENIT) : selesaiAt;
          row.pulang_at = tgl(Math.min(pulang, selesaiAt));
          row.durasi_detik = Math.max(0, detikMeja(row.pulang_at.getTime()) - row.meja_detik_saat_checkin);
          if (r.peluang(0.5)) row.kalimat = r.pilih(KALIMAT);
          // Sesi belajar Meja (seperti yang dibuat saat Meja selesai) → statistik profil & skor Liga
          baris.study_sessions.push({ id: idDemo(), profile_id: p.id, sumber: "meja", topic_id: null, meja_id: mejaId, mode: null, durasi_rencana_menit: null,
            mulai_at: row.checkin_at, selesai_at: row.pulang_at, durasi_detik: row.durasi_detik, created_at: row.pulang_at });
          tambahSkor(p.id, row.pulang_at.getTime(), row.durasi_detik);
        }
      }
      baris.meja_peserta.push(row);
      return { p, row };
    });

    // Konten Challenge; untuk Meja yang sudah lewat, jawaban Bedah soal sudah dibuka dan quiz sudah dijawab.
    for (const { seg, s } of segmen) {
      const lewat = seg.status === "selesai";
      (s.kartu ?? []).forEach(([depan, belakang], j) => baris.flashcards.push({ segmen_id: seg.id, urutan: j + 1, depan, belakang }));
      (s.slide ?? []).forEach(([judul, poin, catatan], j) =>
        baris.presentasi_slide.push({ segmen_id: seg.id, urutan: j + 1, judul, poin: JSON.stringify(poin), catatan_pembicara: catatan, created_at: tgl(dibuat) }));
      (s.pemantik ?? []).forEach((teks, j) => baris.diskusi_pemantik.push({ segmen_id: seg.id, urutan: j + 1, teks, created_at: tgl(dibuat) }));
      (s.item ?? []).forEach(([soal, jawaban], j, semua) => {
        const dibuka = lewat ? tgl(seg.mulai_at.getTime() + ((j + 1) * (seg.selesai_at - seg.mulai_at)) / (semua.length + 1)) : null;
        baris.bedah_soal_item.push({ segmen_id: seg.id, urutan: j + 1, soal, jawaban, dibuka_at: dibuka, created_at: tgl(dibuat) });
      });
      (s.soal ?? []).forEach(([pertanyaan, pilihan, benar, pembahasan], j) => {
        const soalId = randomUUID();
        baris.quiz_soal.push({ id: soalId, segmen_id: seg.id, urutan: j + 1, pertanyaan, pilihan: JSON.stringify(pilihan), jawaban_benar: benar, pembahasan });
        if (!lewat) return;
        // Hanya peserta yang hadir sepanjang segmen quiz yang menjawab
        for (const { p, row } of peserta) {
          if (!row.checkin_at || row.checkin_at > seg.mulai_at || row.pulang_at < seg.selesai_at) continue;
          const tepat = r.peluang(0.72);
          const pilihanSalah = pilihan.map((_, k) => k).filter((k) => k !== benar);
          baris.quiz_jawaban.push({ soal_id: soalId, profile_id: p.id, pilihan: tepat ? benar : r.pilih(pilihanSalah), benar: tepat,
            dijawab_at: tgl(seg.mulai_at.getTime() + r.antara(20, 240) * DETIK) });
        }
      });
    }

    // Status akhir Meja
    if (jenis === "selesai") {
      Object.assign(meja, { status: "selesai", jam_mulai_at: tgl(jamMulai), total_istirahat_detik: Math.floor(totalIstirahatMs / DETIK), selesai_at: tgl(selesaiAt),
        catatan_host: r.peluang(0.4) ? r.pilih(CATATAN_HOST) : null, ringkasan_ai: materi.ringkasan && r.peluang(0.5) ? materi.ringkasan : null });
    } else if (jenis === "batal") {
      Object.assign(meja, { status: "dibatalkan", alasan_batal: o.alasan });
    } else if (jenis === "berlangsung") {
      // Masuk sebagai "terjadwal" dulu; status live di-update setelah segmen ada (segmen_aktif_id butuh segmen).
      const update = { mejaId, jamMulai: tgl(jamMulai), segmenAktif: aktif.id, totalIstirahat: Math.floor(totalIstirahatMs / DETIK), status: "berlangsung", istirahatSejak: null };
      if (aktif.aktivitas === "istirahat") Object.assign(update, { status: "istirahat", istirahatSejak: aktif.mulai_at });
      mejaLive.push(update);
    }
    baris.meja.push(meja);

    // Sebagian Meja akan datang melampirkan materi dari Rak Grupnya
    if (jenis === "terjadwal" && grup.rak.length && r.peluang(0.4)) {
      r.kocok(grup.rak).slice(0, r.antara(1, Math.min(2, grup.rak.length))).forEach((rakId, k) => baris.meja_materi.push({ meja_id: mejaId, rak_item_id: rakId, urutan: k + 1 }));
    }

    // Notifikasi untuk akun tim yang menjadi anggota Grup ini
    for (const p of grup.anggota.filter((a) => a.tim && a !== host)) {
      if (jenis === "terjadwal" || (sekarang - dibuat < 7 * HARI && jenis !== "batal")) {
        notif(p.id, "meja_baru", { topik, mejaId, grupNama: grup.nama, mulaiRencana: tgl(mulaiRencana).toISOString() }, dibuat);
      }
    }
    if (jenis === "batal") {
      for (const { p } of peserta.filter(({ p: x }) => x.tim)) {
        notif(p.id, "meja_batal", { topik, alasan: o.alasan, mejaId, grupNama: grup.nama, otomatis: o.alasan === null }, mulaiRencana + (o.alasan === null ? 30 * MENIT : -r.antara(2, 20) * JAM));
      }
    }
  };

  const hariIni = tengahMalamWib(sekarang);
  grupList.forEach((grup, gi) => {
    const totalMenit = grup.materiObj.rundown.reduce((n, s) => n + s.menit, 0);
    for (let d = -HARI_RIWAYAT; d <= HARI_KE_DEPAN; d++) {
      const hari = hariIni + d * HARI;
      if (!grup.hari.includes(hariWib(hari + 12 * JAM)) || hari < grup.dibuat + 7 * HARI) continue;
      const mulai = hari + r.pilih(grup.jam) * JAM + r.pilih([0, 0, 30]) * MENIT;
      // Lewati jadwal yang "nanggung" (sedang/baru saja berjalan) supaya tidak bentrok dengan aturan tutup otomatis.
      if (mulai + (totalMenit + 90) * MENIT < sekarang) {
        if (!r.peluang(0.82)) continue;
        if (r.peluang(0.08)) buatMeja({ grup, mulaiRencana: mulai, jenis: "batal", alasan: r.peluang(0.5) ? r.pilih(ALASAN_BATAL) : null });
        else buatMeja({ grup, mulaiRencana: mulai, jenis: "selesai" });
      } else if (mulai > sekarang + 90 * MENIT) {
        buatMeja({ grup, mulaiRencana: mulai, jenis: "terjadwal" });
      }
    }
    // Meja yang sedang berlangsung saat ini
    if (GRUP_LIVE.includes(gi)) {
      const jamMulai = sekarang - r.antara(20, 55) * MENIT;
      buatMeja({ grup, mulaiRencana: jamMulai - r.antara(0, 5) * MENIT, jenis: "berlangsung", jamMulai });
    }
  });

  // 6. Timer solo 35 hari terakhir. Tiap orang punya "tingkat rajin" berbeda supaya peringkat bervariasi.
  for (const p of pengguna) {
    const rajin = (p.tim ? 0.55 : 0.4) * (0.5 + r.acak());
    for (let d = HARI_RIWAYAT; d >= 0; d--) {
      if (!r.peluang(rajin)) continue;
      for (let k = 0; k < (r.peluang(0.3) ? 2 : 1); k++) {
        const pomodoro = r.peluang(0.6);
        const rencana = pomodoro ? 25 : r.pilih([30, 45, 60, 90]);
        const durasi = pomodoro && r.peluang(0.7) ? rencana * 60 : Math.floor(rencana * 60 * (0.6 + 0.4 * r.acak()));
        const mulai = hariIni - d * HARI + r.antara(7, 21) * JAM + r.antara(0, 59) * MENIT;
        if (mulai + durasi * DETIK > sekarang - 5 * MENIT) continue;
        baris.study_sessions.push({ id: idDemo(), profile_id: p.id, sumber: "solo", topic_id: r.pilih(topikPengguna[p.id]), meja_id: null, mode: pomodoro ? "pomodoro" : "kustom",
          durasi_rencana_menit: rencana, mulai_at: tgl(mulai), selesai_at: tgl(mulai + durasi * DETIK), durasi_detik: durasi, created_at: tgl(mulai) });
        tambahSkor(p.id, mulai + durasi * DETIK, durasi);
      }
    }
  }

  // 7. Liga: 4 minggu terakhir. Kelompok = 20 kursi per tingkat; seperempat teratas naik, seperempat terbawah turun.
  const seninIni = seninWib(sekarang);
  const tingkatBerikut = new Map();
  for (let w = MINGGU_LIGA - 1; w >= 0; w--) {
    const senin = seninIni - w * 7 * HARI;
    const mingguIni = w === 0;
    const ikut = r.kocok(pengguna.filter((p) => (mingguIni && p.tim) || ((skor.get(`${p.id}|${senin}`) ?? 0) > 0 && r.peluang(0.9))));
    const kursiTerakhir = {};
    const peserta = ikut.map((p) => {
      const tingkat = tingkatBerikut.get(p.id) ?? 1;
      kursiTerakhir[tingkat] = (kursiTerakhir[tingkat] ?? 0) + 1;
      return { p, tingkat, kursi: kursiTerakhir[tingkat], perpindahan: null };
    });
    if (!mingguIni) {
      // Hitung naik/turun per kelompok seperti tetapkanPerpindahan() di src/lib/liga.ts
      const kelompok = new Map();
      for (const x of peserta) {
        const kunci = `${x.tingkat}|${Math.floor((x.kursi - 1) / KAPASITAS_LIGA)}`;
        if (!kelompok.has(kunci)) kelompok.set(kunci, []);
        kelompok.get(kunci).push(x);
      }
      for (const anggota of kelompok.values()) {
        anggota.sort((a, b) => (skor.get(`${b.p.id}|${senin}`) ?? 0) - (skor.get(`${a.p.id}|${senin}`) ?? 0) || a.kursi - b.kursi);
        const kuota = Math.floor(anggota.length / 4);
        anggota.forEach((x, i) => {
          const naik = x.tingkat < TINGKAT_MAKS && i < kuota;
          const turun = x.tingkat > 1 && i >= anggota.length - kuota;
          x.perpindahan = naik ? 1 : turun ? -1 : 0;
          tingkatBerikut.set(x.p.id, Math.min(TINGKAT_MAKS, Math.max(1, x.tingkat + x.perpindahan)));
        });
      }
    }
    for (const x of peserta) baris.liga_peserta.push({ minggu: tanggalWib(senin), profile_id: x.p.id, tingkat: x.tingkat, kursi: x.kursi, perpindahan: x.perpindahan });
  }

  // 8. Satu laporan baru di Grup publik milik akun tim, supaya alur moderasi bisa didemokan
  const grupLapor = grupList.find((g) => g.owner.tim && g.visibilitas === "publik" && g.anggota.filter((a) => !a.tim).length >= 2);
  if (grupLapor) {
    const [pelapor, terlapor] = grupLapor.anggota.filter((a) => !a.tim && a !== grupLapor.owner);
    const waktu = sekarang - r.antara(3, 20) * JAM;
    baris.laporan.push({ id: randomUUID(), grup_id: grupLapor.id, pelapor_id: pelapor.id, target_jenis: "user", target_id: terlapor.id, alasan: "spam",
      detail: "Berkali-kali kirim link promosi kursus berbayar di Rak Grup.", status: "baru", tindakan: null, ditangani_oleh: null, catatan_owner: null, created_at: tgl(waktu) });
    notif(grupLapor.owner.id, "laporan_baru", { grupId: grupLapor.id, grupNama: grupLapor.nama }, waktu);
  }

  return { baris, mejaLive };
}

// ---------- Seeder ----------

module.exports = {
  async up(queryInterface) {
    const password = process.env.SEED_PASSWORD;
    if (!password || password.length < 8) throw new Error("Isi SEED_PASSWORD (minimal 8 karakter) di .env");
    const q = (sql, replacements) => queryInterface.sequelize.query(sql, { replacements }).then(([rows]) => rows);

    // Cegah data dobel: seeder ini tidak dicatat sequelize-cli, jadi cek penandanya sendiri.
    const [{ n }] = await q("select count(*)::int as n from grup where invite_code like :pola", { pola: `${PREFIX_UNDANGAN}%` });
    if (n > 0) throw new Error("Data demo sudah ada. Jalankan db:seed:undo untuk seeder ini dulu.");

    // 1. Akun Auth dummy (di luar transaksi database karena lewat API Supabase)
    const admin = supabaseAdmin();
    const dummy = [];
    for (const [username, nama, minat, pendidikan, bio, tahun] of PENGGUNA) {
      dummy.push({ id: await buatAkun(admin, username + DOMAIN, password), username, nama, minat, pendidikan, bio, tahun, tim: false });
    }

    // 2. Akun tim = semua profil yang bukan akun dummy/seed, beserta minatnya
    const timRows = await q(
      `select p.id, p.username, p.nama, coalesce(array_agg(m.nama) filter (where m.nama is not null), '{}') as minat
         from profiles p join auth.users u on u.id = p.id
         left join profile_minat pm on pm.profile_id = p.id left join minat m on m.id = pm.minat_id
        where u.email not like :demo and u.email not like '%@seed.semeja.test'
        group by p.id, p.username, p.nama, p.created_at order by p.created_at`,
      { demo: `%${DOMAIN}` },
    );
    const tim = timRows.map((t) => ({ ...t, tim: true }));
    const idMinat = Object.fromEntries((await q("select id, nama from minat")).map((m) => [m.nama, m.id]));

    const { baris, mejaLive } = susunData({ sekarang: Date.now(), pengguna: [...tim, ...dummy], idMinat });

    // 3. Tulis semua dalam satu transaksi; dipotong per 500 baris supaya tidak melebihi batas parameter Postgres.
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const [tabel, isi] of Object.entries(baris)) {
        for (let i = 0; i < isi.length; i += 500) await queryInterface.bulkInsert(tabel, isi.slice(i, i + 500), { transaction });
      }
      for (const m of mejaLive) {
        await queryInterface.sequelize.query(
          `update meja set status = :status, jam_mulai_at = :jamMulai, segmen_aktif_id = :segmenAktif,
                  total_istirahat_detik = :totalIstirahat, istirahat_sejak = :istirahatSejak where id = :mejaId`,
          { replacements: m, transaction },
        );
      }
    });

    const ringkas = Object.entries(baris).map(([t, isi]) => `${t}=${isi.length}`).join(", ");
    console.log(`Demo siap: ${dummy.length} akun dummy, ${tim.length} akun tim. ${ringkas}`);
  },

  async down(queryInterface) {
    const q = (sql, replacements, transaction) => queryInterface.sequelize.query(sql, { replacements, transaction }).then(([rows]) => rows);
    const ids = (await q("select id from auth.users where email like :pola", { pola: `%${DOMAIN}` })).map((a) => a.id);

    await queryInterface.sequelize.transaction(async (transaction) => {
      // Liga minggu-minggu demo direset untuk semua orang karena kursi akun tim bercampur dengan akun dummy.
      if (ids.length) {
        await q("delete from liga_peserta where minggu in (select distinct minggu from liga_peserta where profile_id in (:ids))", { ids }, transaction);
      }
      // Baris demo milik akun tim ditandai lewat awalan id.
      for (const tabel of ["notifikasi", "study_sessions", "topics"]) {
        await q(`delete from ${tabel} where id::text like :pola`, { pola: `${PREFIX_ID}%` }, transaction);
      }
      // Grup demo (anggota, Rak, Meja, segmen, peserta, laporan ikut terhapus lewat CASCADE)
      await q("delete from grup where invite_code like :pola or owner_id in (:ids)", { pola: `${PREFIX_UNDANGAN}%`, ids: ids.length ? ids : [null] }, transaction);
      // Tempat demo yang masih dipakai Meja buatan tim tidak dihapus.
      await q("delete from tempat where external_place_id like :pola and id not in (select tempat_id from meja)", { pola: `${PREFIX_TEMPAT}%` }, transaction);
    });

    // Hapus akun dummy lewat Supabase; profil dan sisa datanya ikut terhapus (CASCADE).
    const admin = supabaseAdmin();
    for (const id of ids) await admin.auth.admin.deleteUser(id);
  },
};
