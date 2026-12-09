import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ProfilRingkas } from "@/contracts/akun";
import { RakItemRingkas } from "@/contracts/grup";
import { BuatMejaBody } from "@/contracts/meja";
import { pesanGagal, unggahFotoPatokan } from "@/lib/meja-client";
import type { Tempat } from "@/contracts/tempat";
import { buatMejaPratinjau, hariIniWib, ubahMejaPratinjau, type RencanaMejaPreview } from "../../_meja/buka-meja-contoh";
import { formatJamMeja, formatTanggalMeja, jadwalFormMeja, labelAktivitas, MAKS_MENIT_RUNDOWN, totalMenitRundown, type SegmenDraft } from "../../_meja/jadwal-meja";
import { minatContoh, type MejaContoh, type MejaDetailPreview } from "../../_meja/meja-contoh";
import { useMejaPreview } from "../../_meja/meja-preview-store";
import { QrHostPreview } from "../../_meja/qr-preview";
import { bisaKelolaMeja, mejaBerakhir } from "../../_meja/jalankan-meja";
import { RundownMejaPreview } from "../../_meja/rundown-meja-preview";
import { AturRundown, RingkasanWaktuRencana } from "./atur-rundown";
import { CariTempat, IsiPatokan, PilihCohost, PilihTempat, type PatokanDraft } from "./buka-meja-pilihan";
import { akunContoh, type GrupPreviewData } from "./group-data";
import { useGrupPreview } from "./grup-preview-store";
import { tipeMateri } from "./materi-preview";
import styles from "./buka-meja.module.css";

type Layar = "form" | "tempat" | "patokan" | "cohost" | "rundown";
const MAKS_MATERI_MEJA = 10;

// accessToken diisi = mode sungguhan: lokasi dicari lewat API dan onSimpan boleh mengembalikan pesan gagal dari server
export function FormRencanaMeja({ grup, awal, anggota, rak, accessToken, onBack, onSimpan }: {
  grup: MejaDetailPreview["grup"];
  awal?: MejaDetailPreview;
  anggota: ProfilRingkas[];
  rak: RakItemRingkas[];
  accessToken?: string;
  onBack: () => void;
  onSimpan: (rencana: RencanaMejaPreview) => void | Promise<string | null>;
}) {
  const [layar, setLayar] = useState<Layar>("form");
  const [mengirim, setMengirim] = useState(false);
  const [hariIni] = useState(hariIniWib);
  const jadwalAwal = awal ? jadwalFormMeja(awal.mulaiRencana) : { tanggal: hariIni, jam: "" };
  const hanyaMandiri = awal?.segmen.length === 1 && awal.segmen[0].aktivitas === "belajar_mandiri" && !awal.segmen[0].catatan
    ? awal.segmen[0] : undefined;
  const [jadwal, setJadwal] = useState(jadwalAwal);
  const [mapel, setMapel] = useState(awal?.mapel ?? "");
  const [topik, setTopik] = useState(awal?.topik ?? "");
  const [suasana, setSuasana] = useState(awal?.suasana ?? "");
  const [tempat, setTempat] = useState<Tempat | null>(awal?.lokasi.tingkat === "persis" ? awal.lokasi.tempat : null);
  const [patokan, setPatokan] = useState<PatokanDraft>({ teks: awal?.patokanTeks ?? "", fotoUrl: awal?.patokanFotoUrl ?? null });
  const [cohost, setCohost] = useState<ProfilRingkas | null>(awal?.cohost ?? null);
  const [materiId, setMateriId] = useState<string[]>(awal?.materi.map(item => item.id) ?? []);
  const [rundown, setRundown] = useState<SegmenDraft[]>(hanyaMandiri ? [] : awal?.segmen ?? []);
  const [durasi, setDurasi] = useState(hanyaMandiri?.durasiRencanaMenit ?? 60);
  const [error, setError] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const judulForm = awal ? "Ubah Meja" : "Buka Meja";
  const jadwalDiubah = jadwal.tanggal !== jadwalAwal.tanggal || jadwal.jam !== jadwalAwal.jam;
  const mulai = awal && !jadwalDiubah ? Date.parse(awal.mulaiRencana) : Date.parse(`${jadwal.tanggal}T${jadwal.jam}:00+07:00`);
  const totalMenit = rundown.length ? totalMenitRundown(rundown) : durasi;
  const materiTerpilih = rak.filter(item => materiId.includes(item.id));
  const batasMateri = materiTerpilih.length >= MAKS_MATERI_MEJA;

  useEffect(() => {
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [layar]);

  function keForm() {
    setError("");
    setLayar("form");
  }

  // Mode sungguhan: foto langsung diunggah ke Storage saat dipilih, pesan gagal dari server diteruskan ke form patokan
  const unggahFoto = accessToken
    ? (file: File) => unggahFotoPatokan(grup.id, file, accessToken).catch((e: unknown) => { throw new Error(pesanGagal(e)); })
    : undefined;

  async function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mengirim) return;
    if (!mapel.trim() || !topik.trim()) {
      setError("Isi mata pelajaran dan topik.");
      return;
    }
    if (!tempat || (grup.visibilitas === "publik" && !tempat.isPublik)) {
      setError("Pilih lokasi yang sesuai dengan visibilitas Grup.");
      return;
    }
    if (!Number.isFinite(mulai) || ((!awal || jadwalDiubah) && mulai <= Date.now())) {
      setError("Pilih tanggal dan jam mulai setelah waktu saat ini di WIB.");
      return;
    }

    const segmen: SegmenDraft[] = rundown.length ? rundown : [{
      id: hanyaMandiri?.id ?? crypto.randomUUID(),
      aktivitas: "belajar_mandiri", durasiRencanaMenit: durasi, catatan: null, topik: null,
    }];
    const hasil = BuatMejaBody.safeParse({
      mapel: mapel.trim(), topik: topik.trim(), mulaiRencana: new Date(mulai).toISOString(), tempatId: tempat.id,
      patokanTeks: patokan.teks || undefined, suasana: suasana.trim() || undefined, cohostId: cohost?.id,
      segmen, materiRakIds: materiTerpilih.map(item => item.id),
    });
    if (!hasil.success) {
      setError(totalMenit > MAKS_MENIT_RUNDOWN ? "Total durasi susunan kegiatan maksimal 12 jam." : "Periksa isian Meja dan susunan kegiatan.");
      return;
    }

    const materi = materiTerpilih.map(item => RakItemRingkas.parse(item));
    setError("");
    setMengirim(true);
    const gagal = await onSimpan({
      ...hasil.data, tempat, cohost, materi, patokanFotoUrl: patokan.fotoUrl, patokanFotoPath: patokan.fotoPath,
      segmen: hasil.data.segmen.map((item, index) => ({ ...item, id: segmen[index].id, topik: segmen[index].topik ?? null })),
    });
    setMengirim(false);
    if (gagal) setError(gagal);
  }

  if (layar === "rundown") {
    return (
      <div className={styles.page}>
        <TombolNavigasi onClick={keForm}>{judulForm}</TombolNavigasi>
        <h1 className="page-title" ref={title} tabIndex={-1}>Atur susunan kegiatan</h1>
        <AturRundown awal={rundown} durasiMandiri={durasi} mapel={mapel} topik={topik} suasana={suasana} mulai={mulai} accessToken={accessToken}
          onSimpan={(item) => { setRundown(item); keForm(); }} />
      </div>
    );
  }
  if (layar !== "form") {
    const judul = {
      tempat: "Pilih lokasi",
      patokan: "Patokan Meja",
      cohost: "Pilih pendamping pemandu",
    }[layar];
    return (
      <div className={styles.page}>
        <TombolNavigasi onClick={keForm}>{judulForm}</TombolNavigasi>
        <h1 className="page-title" ref={title} tabIndex={-1}>{judul}</h1>
        <section className={`retro-panel ${styles.editor}`} aria-label={judul}>
          <h2 className="panel-title">{grup.nama}</h2>
          {layar === "tempat" && (accessToken
            ? <CariTempat accessToken={accessToken} visibilitas={grup.visibilitas} terpilih={tempat} onPilih={(item) => { setTempat(item); keForm(); }} />
            : <PilihTempat visibilitas={grup.visibilitas} terpilih={tempat} onPilih={(item) => { setTempat(item); keForm(); }} />)}
          {layar === "patokan" && <IsiPatokan patokan={patokan} unggah={unggahFoto} onSimpan={(item) => { setPatokan(item); keForm(); }} />}
          {layar === "cohost" && <PilihCohost anggota={anggota} cohost={cohost} onPilih={(item) => { setCohost(item); keForm(); }} />}
        </section>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <TombolNavigasi onClick={onBack}>{awal ? "Detail Meja" : grup.nama}</TombolNavigasi>
      <h1 className="page-title" ref={title} tabIndex={-1}>{judulForm}</h1>
      <form className={styles.columns} onSubmit={simpan}>
        <div className={styles.stack}>
          <section className="retro-panel" aria-labelledby="judul-detail-buka-meja">
            <h2 id="judul-detail-buka-meja" className="panel-title">Detail Meja</h2>
            <div className={styles.body}>
              <div className={styles.pair}>
                <label className={styles.field}>
                  Mata pelajaran
                  <input required list="saran-mapel-meja" value={mapel} maxLength={60} onChange={(event) => setMapel(event.target.value)} placeholder="Bahasa Inggris" />
                </label>
                <datalist id="saran-mapel-meja">{minatContoh.map((item) => <option key={item.id}>{item.nama}</option>)}</datalist>
                <label className={styles.field}>
                  Topik
                  <input required value={topik} maxLength={120} onChange={(event) => setTopik(event.target.value)} placeholder="Speaking practice" />
                </label>
                <label className={styles.field}>
                  Tanggal mulai
                  <input required type="date" min={!awal || jadwal.tanggal !== jadwalAwal.tanggal ? hariIni : undefined} value={jadwal.tanggal} onChange={(event) => setJadwal({ ...jadwal, tanggal: event.target.value })} />
                </label>
                <label className={styles.field}>
                  Jam mulai (WIB)
                  <input required type="time" value={jadwal.jam} onChange={(event) => setJadwal({ ...jadwal, jam: event.target.value })} />
                </label>
              </div>
              <button type="button" className={styles.choice} onClick={() => setLayar("tempat")}>
                <strong>{tempat ? "Ganti lokasi" : "Pilih lokasi"}</strong>
                {tempat && <span>{tempat.nama} · {tempat.alamat}</span>}
              </button>
              <button type="button" className={styles.choice} onClick={() => setLayar("patokan")}>
                <strong>Patokan Meja</strong>
                {patokan.teks && <span>{patokan.teks}</span>}
                <span>{patokan.fotoUrl ? "Foto patokan ditambahkan" : patokan.teks ? "Foto opsional" : "Tambah petunjuk lokasi atau foto"}</span>
              </button>
              <div className={styles.pair}>
                <label className={styles.field}>
                  Suasana <span className={styles.hint}>Opsional</span>
                  <input value={suasana} maxLength={60} onChange={(event) => setSuasana(event.target.value)} placeholder="Diskusi aktif" />
                </label>
                <button type="button" className={styles.choice} onClick={() => setLayar("cohost")}>
                  <strong>Pilih pendamping pemandu</strong>
                  <span>{cohost ? `@${cohost.username}` : "Opsional"}</span>
                </button>
              </div>
            </div>
          </section>

          <section className="retro-panel" aria-labelledby="judul-materi-buka-meja">
            <h2 id="judul-materi-buka-meja" className="panel-title">Materi dari Rak</h2>
            <div className={styles.body}>
              {rak.length === 0 ? <p>Rak Grup masih kosong. Tambahkan materi melalui tab Rak.</p> : (
                <fieldset className={styles.materi}>
                  <legend>Pilih lampiran · {materiTerpilih.length}/{MAKS_MATERI_MEJA}</legend>
                  {rak.map((item) => (
                    <label key={item.id} className={styles.check}>
                      <input type="checkbox" checked={materiId.includes(item.id)} disabled={batasMateri && !materiId.includes(item.id)}
                        onChange={(event) => {
                          const dipilih = event.target.checked;
                          setMateriId(current => dipilih ? [...current, item.id] : current.filter(id => id !== item.id));
                        }}
                      />
                      <span>{item.judul}<small>{tipeMateri(item)}</small></span>
                    </label>
                  ))}
                </fieldset>
              )}
            </div>
          </section>
        </div>

        <div className={styles.stack}>
          <section className="retro-panel" aria-labelledby="judul-rundown-buka-meja">
            <h2 id="judul-rundown-buka-meja" className="panel-title">Susunan kegiatan</h2>
            <div className={styles.body}>
              <button type="button" className={styles.secondary} onClick={() => setLayar("rundown")}>Atur susunan kegiatan</button>
              {rundown.length > 0 ? (
                <ol className={styles.segments}>
                  {rundown.map((item, index) => (
                    <li key={item.id}>
                      <div className={styles.segmentTitle}>
                        <span className={styles.step}>{index + 1}</span>
                        <div>
                          <strong>{labelAktivitas[item.aktivitas]}</strong>
                          {item.topik && <p>{item.topik}</p>}
                          {item.catatan && <p>{item.catatan}</p>}
                        </div>
                        <span>{item.durasiRencanaMenit} menit</span>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className={styles.field}>
                  <label className={styles.field}>
                    Durasi belajar mandiri (menit)
                    <input type="number" min={5} max={240} required aria-describedby="hint-durasi-mandiri"
                      value={durasi || ""} onChange={(event) => setDurasi(Number(event.target.value))} />
                  </label>
                  <p id="hint-durasi-mandiri" className={styles.hint}>Dipakai jika Meja dibuat tanpa susunan kegiatan.</p>
                </div>
              )}
              <RingkasanWaktuRencana mulai={mulai} total={totalMenit} />
            </div>
          </section>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button type="submit" className={styles.primary} disabled={mengirim}>
            {mengirim ? "Menyimpan…" : awal ? "Simpan perubahan" : "Terbitkan Meja"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function BukaMejaForm({ group, onBack, onTerbit }: {
  group: GrupPreviewData;
  onBack: () => void;
  onTerbit: (meja: MejaContoh) => void;
}) {
  return <FormRencanaMeja grup={group.detail} anggota={group.anggota.map(item => item.profil).filter(profil => profil.id !== akunContoh.id)}
    rak={group.rak} onBack={onBack} onSimpan={(rencana) => onTerbit(buatMejaPratinjau(rencana, group.detail, akunContoh))} />;
}

export function EditMejaForm({ meja, group, onBack, onSimpan }: {
  meja: MejaContoh;
  group?: GrupPreviewData;
  onBack: () => void;
  onSimpan: () => void;
}) {
  const { ubahMeja } = useMejaPreview();
  const { groups } = useGrupPreview();
  const { detail } = meja;
  if (detail.status !== "terjadwal" || !bisaKelolaMeja(detail) || detail.lokasi.tingkat !== "persis") return null;

  const grupAsal = groups.find(item => item.detail.id === detail.grup.id) ?? group;
  const anggota = grupAsal?.anggota.map(item => item.profil).filter(profil => profil.id !== detail.host.id) ?? [];
  if (detail.cohost && !anggota.some(item => item.id === detail.cohost?.id)) anggota.push(detail.cohost);
  const pilihanMateri = grupAsal?.rak ?? detail.materi;

  return <FormRencanaMeja grup={detail.grup} awal={detail} anggota={anggota} rak={pilihanMateri} onBack={onBack}
    onSimpan={(rencana) => {
      ubahMeja(detail.id, (current) => ubahMejaPratinjau(current, rencana));
      onSimpan();
    }} />;
}

export function MejaTerbit({ meja, group, onBack }: { meja: MejaContoh; group?: GrupPreviewData; onBack: () => void }) {
  const [layar, setLayar] = useState<"terbit" | "qr" | "rundown" | "batal" | "edit">("terbit");
  const [disimpan, setDisimpan] = useState(false);
  const { detail } = meja;
  const mulai = new Date(detail.mulaiRencana);

  if (mejaBerakhir(detail.status)) return <RundownMejaPreview id={detail.id} onBack={onBack} labelKembali="Kembali ke Grup" />;
  if (layar === "edit" && detail.status === "terjadwal") {
    return <EditMejaForm meja={meja} group={group} onBack={() => setLayar("terbit")} onSimpan={() => {
      setDisimpan(true);
      setLayar("terbit");
    }} />;
  }
  if (layar === "rundown" || layar === "batal") {
    return <RundownMejaPreview id={detail.id} awal={layar === "batal" ? "batal" : "utama"} onBack={() => setLayar("terbit")} labelKembali="Kembali ke layar terbit" />;
  }
  if (layar === "qr") return <QrHostPreview mejaId={detail.id} topik={detail.topik} onBack={() => setLayar("terbit")} />;
  return (
    <div className={styles.page}>
      <TombolNavigasi onClick={onBack}>Kembali ke Grup</TombolNavigasi>
      <h1 className="page-title">Meja terbit</h1>
      <div className={styles.columns}>
        <section className={`retro-panel ${styles.published}`} aria-label="Ringkasan Meja yang terbit">
          <h2 className="panel-title">Meja {detail.grup.visibilitas}</h2>
          <div className={styles.body}>
            <h3>{detail.topik}</h3>
            <p>{detail.grup.nama}</p>
            <p>{formatTanggalMeja.format(mulai)} · {formatJamMeja.format(mulai)} WIB{detail.lokasi.tingkat === "persis" && ` · ${detail.lokasi.tempat.nama}`}</p>
            <p role="status">{disimpan ? "Perubahan Meja disimpan." : "Meja sudah tampil di agenda Grup pada pratinjau ini."}</p>
          </div>
        </section>
        <div className={styles.stack}>
          <button type="button" className={styles.primary} onClick={() => setLayar("rundown")}>Buka susunan kegiatan pemandu</button>
          <TombolNavigasi href={`/meja/${detail.id}`} arah="maju">Lihat detail Meja</TombolNavigasi>
          {detail.status === "terjadwal" && <button type="button" className={styles.secondary} onClick={() => { setDisimpan(false); setLayar("edit"); }}>Ubah Meja</button>}
          <button type="button" className={styles.secondary} onClick={() => setLayar("qr")}>QR kedatangan</button>
          {detail.status === "terjadwal" && <button type="button" className={styles.secondary} onClick={() => setLayar("batal")}>Batalkan Meja</button>}
          <TombolNavigasi href="/peta" arah="maju">Lihat di Peta</TombolNavigasi>
        </div>
      </div>
    </div>
  );
}
