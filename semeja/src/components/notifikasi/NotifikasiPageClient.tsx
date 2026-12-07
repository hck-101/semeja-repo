"use client";

import Link from "next/link";
import { NotifikasiItem } from "./NotifikasiItem";
import { useAccessToken } from "./useAccessToken";
import { useNotifikasi } from "./useNotifikasi";
import "./notifikasi.css";

function Kerangka() {
  return (
    <ul className="notifikasi-daftar notifikasi-kerangka" role="status" aria-label="Memuat notifikasi">
      <li /><li /><li />
    </ul>
  );
}

function DaftarNotifikasi({ accessToken }: { accessToken: string }) {
  const { daftar, muatLagi, retry, loadMore } = useNotifikasi(accessToken);

  if (daftar.state === "loading") return <Kerangka />;

  if (daftar.state === "error") {
    return (
      <div className="notifikasi-pesan" role="alert">
        <p className="notifikasi-pesan__judul">Notifikasi belum termuat</p>
        <p>{daftar.message}</p>
        <button type="button" className="notifikasi-tombol" onClick={retry}>Coba lagi</button>
      </div>
    );
  }

  if (daftar.items.length === 0) {
    return (
      <div className="notifikasi-pesan">
        <p className="notifikasi-pesan__judul">Belum ada notifikasi</p>
        <p>Kabar Meja baru, Meja batal, dan permintaan gabung dari Grup yang kamu ikuti akan muncul di sini.</p>
        <Link href="/peta" className="notifikasi-tombol">Cari Meja di Peta</Link>
      </div>
    );
  }

  return (
    <>
      <ul className="notifikasi-daftar">
        {daftar.items.map((item) => <NotifikasiItem key={item.id} notifikasi={item} />)}
      </ul>
      {muatLagi.state === "error" && <p className="notifikasi-galat" role="alert">{muatLagi.message}</p>}
      {daftar.nextCursor && (
        <button
          type="button"
          className="notifikasi-tombol notifikasi-tombol--lebar"
          onClick={() => void loadMore()}
          disabled={muatLagi.state === "loading"}
        >
          {muatLagi.state === "loading" ? "Memuat…" : "Muat notifikasi lama"}
        </button>
      )}
    </>
  );
}

export function NotifikasiPageClient() {
  const sesi = useAccessToken();

  return (
    <section className="notifikasi" aria-labelledby="judul-notifikasi">
      <h1 id="judul-notifikasi" className="page-title">Notifikasi</h1>
      <p className="notifikasi__subjudul">Kabar dari Meja dan Grup yang kamu ikuti.</p>

      {sesi.state === "loading" && <Kerangka />}
      {sesi.state === "anonymous" && (
        <p className="notifikasi-pesan" role="status">Masuk ke akun Semeja untuk melihat notifikasimu.</p>
      )}
      {sesi.state === "error" && (
        <div className="notifikasi-pesan" role="alert">
          <p className="notifikasi-pesan__judul">Sesi login tidak dapat diperiksa</p>
          <p>Periksa koneksi lalu muat ulang halaman.</p>
          <button type="button" className="notifikasi-tombol" onClick={() => window.location.reload()}>
            Muat ulang
          </button>
        </div>
      )}
      {sesi.state === "ready" && <DaftarNotifikasi accessToken={sesi.accessToken} />}
    </section>
  );
}
