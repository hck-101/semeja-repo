"use client";

import Link from "next/link";
import { KartuMejaDaftar } from "./KartuMejaDaftar";
import type { StatusRekomendasi } from "./useRekomendasiMeja";

const ID_JUDUL = "judul-rekomendasi";

/**
 * Bagian "Sesuai minatmu" di atas Daftar. Disembunyikan saat belum ada area/lokasi dan saat
 * tidak ada Meja yang cocok, supaya daftar utama tidak terdorong ke bawah oleh bagian kosong.
 */
export function RekomendasiMeja({ keadaan, onRetry }: { keadaan: StatusRekomendasi; onRetry: () => void }) {
  if (keadaan.status === "idle") return null;
  if (keadaan.status === "success" && keadaan.data.adaMinat && keadaan.data.meja.length === 0) return null;

  return (
    <section className="discover-map__group-section discover-map__recommendation" aria-labelledby={ID_JUDUL}>
      <div className="discover-map__group-heading discover-map__recommendation-heading">
        <h2 id={ID_JUDUL}>Sesuai minat Anda</h2>
      </div>
      <IsiRekomendasi keadaan={keadaan} onRetry={onRetry} />
    </section>
  );
}

function IsiRekomendasi({ keadaan, onRetry }: { keadaan: Exclude<StatusRekomendasi, { status: "idle" }>; onRetry: () => void }) {
  if (keadaan.status === "loading") {
    return (
      <div className="discover-map__list-skeleton discover-map__recommendation-body" role="status" aria-label="Memuat rekomendasi Meja">
        <span />
      </div>
    );
  }

  if (keadaan.status === "error") {
    return (
      <div className="discover-map__recommendation-body discover-map__recommendation-note" role="alert">
        <p>{keadaan.pesan}</p>
        <button type="button" onClick={onRetry} className="discover-map__action discover-map__action--cream">Coba lagi</button>
      </div>
    );
  }

  if (!keadaan.data.adaMinat) {
    return (
      <div className="discover-map__recommendation-body discover-map__recommendation-note">
        <p>Pilih minat belajar di profil Anda agar rekomendasi Meja muncul di sini.</p>
        <Link href="/profil" className="discover-map__session-link">Pilih minat</Link>
      </div>
    );
  }

  return (
    <ul className="discover-map__list-cards">
      {keadaan.data.meja.map((item) => <KartuMejaDaftar key={item.id} item={item} tampilkanGrup />)}
    </ul>
  );
}
