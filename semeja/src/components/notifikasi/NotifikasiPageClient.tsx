"use client";

import Link from "next/link";
import { useStudyPreview } from "@/app/(tabs)/_study/study-preview";
import { NotifikasiItem } from "./NotifikasiItem";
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
        <p>Notifikasi Meja baru, Meja batal, dan permintaan bergabung dari Grup yang Anda ikuti akan muncul di sini.</p>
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
  // Token selalu ada di dalam (tabs): AkunGate hanya merender isinya setelah sesi login siap.
  const { accessToken } = useStudyPreview();

  return (
    <section className="notifikasi" aria-labelledby="judul-notifikasi">
      <h1 id="judul-notifikasi" className="page-title">Notifikasi</h1>
      <p className="notifikasi__subjudul">Notifikasi dari Meja dan Grup yang Anda ikuti.</p>
      <DaftarNotifikasi accessToken={accessToken} />
    </section>
  );
}
