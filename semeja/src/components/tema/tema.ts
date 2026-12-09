// Konstanta & script tema (gelap/terang) yang dipakai bersama oleh root layout dan ThemeToggle.

/** Kunci localStorage untuk pilihan tema manual. Kosong = ikut setelan sistem. */
export const KUNCI_TEMA = "semeja-tema";

/** Event window yang dikirim setelah tema diganti, supaya semua tombol tema ikut sinkron. */
export const EVENT_TEMA = "semeja:tema";

/**
 * Script inline yang dijalankan sebelum halaman tampil: memasang pilihan tema tersimpan
 * ke <html data-theme> agar tidak ada kedipan warna (flash) saat halaman dimuat.
 */
export const SKRIP_TEMA = `try{var t=localStorage.getItem("${KUNCI_TEMA}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
