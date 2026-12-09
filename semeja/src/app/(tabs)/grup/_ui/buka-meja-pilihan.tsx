import Image from "next/image";
import { useState, type FormEvent } from "react";
import type { ProfilRingkas } from "@/contracts/akun";
import { AktivitasRundown } from "@/contracts/enums";
import type { GrupDetail } from "@/contracts/grup";
import { PATOKAN_MAKS_BYTE, PATOKAN_TIPE, SegmenRencana } from "@/contracts/meja";
import type { Tempat } from "@/contracts/tempat";
import { usePlacePicker } from "@/components/places/usePlacePicker";
import { butuhTopikChallenge, labelAktivitas, type SegmenDraft } from "../../_meja/jadwal-meja";
import { pilihanTempatContoh } from "../../_meja/meja-contoh";
import styles from "./buka-meja.module.css";

const petunjukTempatUmum = "Untuk Grup publik, pilih tempat umum seperti kafe, restoran, atau perpustakaan.";

export function PilihTempat({ visibilitas, terpilih, onPilih }: {
  visibilitas: GrupDetail["visibilitas"];
  terpilih: Tempat | null;
  onPilih: (tempat: Tempat) => void;
}) {
  const [cari, setCari] = useState("");
  const [tempat, setTempat] = useState(terpilih);
  const kata = cari.toLocaleLowerCase("id-ID").trim();
  const hasil = pilihanTempatContoh.filter((item) => `${item.nama} ${item.alamat} ${item.kecamatan}`.toLocaleLowerCase("id-ID").includes(kata));

  return (
    <div className={styles.body}>
      <label className={styles.field}>
        Nama atau alamat
        <input type="search" value={cari} onChange={(event) => setCari(event.target.value)} placeholder="Cari tempat di Jakarta Selatan" />
      </label>
      {visibilitas === "publik" && <p className={styles.hint}>{petunjukTempatUmum}</p>}
      {hasil.length > 0 ? (
        <div className={styles.choices} role="group" aria-label="Hasil pencarian tempat">
          {hasil.map((item) => (
            <button key={item.id} type="button" className={styles.choice}
              aria-pressed={tempat?.id === item.id} disabled={visibilitas === "publik" && !item.isPublik}
              onClick={() => setTempat(item)}
            >
              <strong>{item.nama}</strong>
              <span>{item.alamat}</span>
              <small>{item.isPublik ? "Tempat umum" : "Tempat privat"}</small>
            </button>
          ))}
        </div>
      ) : <p role="status">Tempat belum ditemukan. Coba kata kunci lain.</p>}
      <button type="button" className={styles.primary} disabled={!tempat} onClick={() => tempat && onPilih(tempat)}>
        {tempat ? `Gunakan ${tempat.nama}` : "Gunakan lokasi"}
      </button>
    </div>
  );
}

// Pencarian tempat sungguhan lewat /api/places (hook Dev 4) dengan tampilan yang sama seperti PilihTempat
export function CariTempat({ accessToken, visibilitas, terpilih, onPilih }: {
  accessToken: string;
  visibilitas: GrupDetail["visibilitas"];
  terpilih: Tempat | null;
  onPilih: (tempat: Tempat) => void;
}) {
  const picker = usePlacePicker({ accessToken, grupVisibilitas: visibilitas, hasValue: false, onChange: (tempat) => tempat && onPilih(tempat) });
  const umum = visibilitas === "publik";

  return (
    <div className={styles.body}>
      {terpilih && <p className={styles.hint}>Lokasi sekarang: {terpilih.nama}</p>}
      <label className={styles.field}>
        Nama atau alamat
        <input type="search" autoComplete="off" value={picker.query} onChange={(event) => picker.changeQuery(event.target.value)}
          placeholder={umum ? "Cari nama tempat umum" : "Cari nama tempat atau alamat"} disabled={picker.resolving}
          aria-busy={picker.searchState === "loading" || picker.resolving} />
      </label>
      {umum && <p className={styles.hint}>{petunjukTempatUmum}</p>}
      {picker.dariCache && <p className={styles.hint}>Kuota pencarian hari ini hampir habis; hasil diambil dari tempat yang pernah dipakai.</p>}
      {picker.searchState === "loading" && <p role="status">Mencari tempat…</p>}
      {picker.resolving && <p role="status">Memuat detail tempat…</p>}
      {picker.message && (
        <div className={styles.actions}>
          <p role="alert" className={styles.error}>{picker.message}</p>
          {picker.canRetry && <button type="button" className={styles.secondary} onClick={picker.retry}>Coba lagi</button>}
        </div>
      )}
      {picker.suggestions.length > 0 && (
        <div className={styles.choices} role="group" aria-label="Hasil pencarian tempat">
          {picker.suggestions.map((item) => (
            <button key={item.placeId} type="button" className={styles.choice} disabled={picker.resolving} onClick={() => picker.choosePlace(item)}>
              <strong>{item.judul}</strong>
              <span>{item.subjudul}</span>
            </button>
          ))}
        </div>
      )}
      {picker.searchState === "success" && picker.suggestions.length === 0 && (
        <p role="status">{umum ? "Tempat umum belum ditemukan. Coba nama tempat lain." : "Tempat belum ditemukan. Coba kata kunci lain."}</p>
      )}
    </div>
  );
}

/** fotoPath: undefined = foto tidak diubah, null = foto dihapus, string = path foto baru di Storage */
export type PatokanDraft = { teks: string; fotoUrl: string | null; fotoPath?: string | null };

// unggah diisi = mode sungguhan: foto langsung diunggah ke Storage; tanpa unggah = pratinjau lokal (data URL)
export function IsiPatokan({ patokan, onSimpan, unggah }: {
  patokan: PatokanDraft;
  onSimpan: (value: PatokanDraft) => void;
  unggah?: (file: File) => Promise<string>;
}) {
  const [teks, setTeks] = useState(patokan.teks);
  const [foto, setFoto] = useState(patokan.fotoUrl);
  const [fotoPath, setFotoPath] = useState(patokan.fotoPath);
  const [error, setError] = useState("");
  const [membaca, setMembaca] = useState(false);

  async function pilihFoto(file: File | undefined) {
    if (!file) return;
    if (!(PATOKAN_TIPE as readonly string[]).includes(file.type) || file.size > PATOKAN_MAKS_BYTE) {
      setError("Pilih gambar JPG, PNG, atau WebP dengan ukuran maksimal 2 MB.");
      return;
    }

    setMembaca(true);
    setError("");
    if (unggah) {
      try {
        const path = await unggah(file);
        setFotoPath(path);
        setFoto(URL.createObjectURL(file));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Foto belum berhasil diunggah. Coba lagi.");
      } finally {
        setMembaca(false);
      }
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setFoto(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => setError("Foto belum dapat dibaca. Pilih kembali berkas foto.");
    reader.onloadend = () => setMembaca(false);
    reader.readAsDataURL(file);
  }

  return (
    <form className={styles.body} onSubmit={(event) => {
      event.preventDefault();
      if (!membaca) onSimpan({ teks: teks.trim(), fotoUrl: foto, fotoPath });
    }}>
      <label className={styles.field}>
        Petunjuk lokasi
        <textarea value={teks} onChange={(event) => setTeks(event.target.value)}
          maxLength={200} rows={4} placeholder="Meja panjang dekat jendela, lantai 2"
        />
      </label>
      <label className={styles.field}>
        Foto patokan <span className={styles.hint}>Opsional · JPG, PNG, atau WebP maksimal 2 MB</span>
        <input type="file" accept={PATOKAN_TIPE.join(",")} disabled={membaca} onChange={(event) => {
          void pilihFoto(event.target.files?.[0]);
          event.target.value = "";
        }} />
      </label>
      {membaca && <p role="status" className={styles.hint}>{unggah ? "Mengunggah foto…" : "Membaca foto…"}</p>}
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {foto && (
        <div className={styles.photo}>
          <Image unoptimized width={640} height={400} src={foto} alt="Pratinjau foto patokan" />
          <button type="button" className={styles.secondary} disabled={membaca} onClick={() => { setFoto(null); setFotoPath(null); setError(""); }}>Hapus foto</button>
        </div>
      )}
      <button type="submit" className={styles.primary} disabled={membaca}>Simpan patokan</button>
    </form>
  );
}

export function PilihCohost({ anggota, cohost, onPilih }: {
  anggota: ProfilRingkas[];
  cohost: ProfilRingkas | null;
  onPilih: (value: ProfilRingkas | null) => void;
}) {
  const [pilihan, setPilihan] = useState(cohost);
  return (
    <div className={styles.body}>
      {anggota.length > 0 ? (
        <div className={styles.choices} role="group" aria-label="Anggota yang dapat dipilih">
          {anggota.map((orang) => (
            <button type="button" key={orang.id} className={styles.choice} aria-pressed={pilihan?.id === orang.id}
              onClick={() => setPilihan(orang)}
            >
              <strong>{orang.nama}</strong><span>@{orang.username}</span>
            </button>
          ))}
        </div>
      ) : <p>Belum ada anggota lain yang dapat dipilih.</p>}
      <div className={styles.actions}>
        {pilihan && <button type="button" className={styles.primary} onClick={() => onPilih(pilihan)}>Pilih {pilihan.nama}</button>}
        <button type="button" className={styles.secondary} onClick={() => onPilih(null)}>Tanpa pendamping pemandu</button>
      </div>
    </div>
  );
}

export function EditSegmen({ kontenTerkunci, onSimpan }: { kontenTerkunci: boolean; onSimpan: (segmen: Omit<SegmenDraft, "id">) => void }) {
  const [error, setError] = useState("");
  const [aktivitas, setAktivitas] = useState<AktivitasRundown>("diskusi");
  const challenge = butuhTopikChallenge(aktivitas);

  function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const result = SegmenRencana.safeParse({
      aktivitas: data.get("aktivitas"),
      durasiRencanaMenit: Number(data.get("durasi")),
      catatan: String(data.get("catatan") ?? "").trim() || null,
    });
    if (!result.success) {
      setError("Pilih aktivitas dan durasi antara 5 dan 240 menit.");
      return;
    }
    const topik = challenge ? String(data.get("topik") ?? "").trim() : null;
    if (challenge && !topik) {
      setError("Isi Topik tantangan untuk segmen ini.");
      return;
    }
    onSimpan({ ...result.data, topik });
  }

  return (
    <form className={styles.body} onSubmit={simpan}>
      <div className={styles.pair}>
        <label className={styles.field}>
          Jenis segmen
          <select name="aktivitas" value={aktivitas} onChange={event => setAktivitas(AktivitasRundown.parse(event.target.value))}>
            {Object.entries(labelAktivitas).map(([id, nama]) => <option key={id} value={id}>{nama}</option>)}
          </select>
        </label>
        <label className={styles.field}>
          Durasi (menit)
          <input type="number" name="durasi" required min={5} max={240} defaultValue={30} />
        </label>
      </div>
      {challenge && (
        <>
          <label className={styles.field}>Topik tantangan
            <input name="topik" required maxLength={120} placeholder="Refleksi latihan speaking" />
          </label>
          {kontenTerkunci && <p className={styles.summary}>Konten sudah terkunci. Segmen tambahan berjalan sebagai timer biasa.</p>}
        </>
      )}
      <label className={styles.field}>
        Catatan <span className={styles.hint}>Opsional</span>
        <textarea name="catatan" rows={3} maxLength={200} />
      </label>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <button type="submit" className={styles.primary}>Simpan segmen</button>
    </form>
  );
}
