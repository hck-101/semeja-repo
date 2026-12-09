"use client";

import { type AuthError, isAuthRetryableFetchError, isAuthWeakPasswordError } from "@supabase/supabase-js";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { EditorMinat } from "@/components/akun/EditorMinat";
import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import { BuatProfilBody, NamaMinatProfil, ProfilSaya } from "@/contracts/akun";
import { AkunApiError, pesanKonfigurasiAkun, requestAkun, tujuanSetelahMasuk } from "@/lib/akun-client";
import { getSupabasePendaftaran, supabase } from "@/lib/supabase";
import { cukupUsia } from "@/lib/tanggal-lahir";
import { useSesiAkun } from "../akun-session";
import styles from "./account.module.css";

type Credentials = { email: string; password: string };
type Registration = Credentials & { profil: BuatProfilBody };
type RegisterErrors = { tanggalLahir?: string; minat?: string; form?: string };

function tujuanSetelahDaftar(status: "berhasil" | "verifikasi") {
  const params = new URLSearchParams({ daftar: status });
  const next = tujuanSetelahMasuk();
  if (next !== "/") params.set("next", next);
  return `/masuk?${params}`;
}

/**
 * Membaca jenis karakter wajib dari pesan Supabase, misalnya
 * "...at least one character of each: abc...xyz, ABC...XYZ, 0123456789".
 */
function jenisKarakterWajib(message: string): string {
  // Pemisahnya ", " (koma + spasi), karena kumpulan simbol sendiri berisi koma tanpa spasi.
  const daftar = message.split(/each:\s*/i)[1]?.split(", ") ?? [];
  const jenis = daftar.map((set) => {
    if (/^[a-z]+\.?$/.test(set)) return "huruf kecil";
    if (/^[A-Z]+\.?$/.test(set)) return "huruf besar";
    if (/^[0-9]+\.?$/.test(set)) return "angka";
    return "simbol";
  });
  return jenis.length > 0 ? jenis.join(", ") : "kombinasi huruf, angka, dan simbol yang diwajibkan";
}

/**
 * Menerjemahkan error Supabase saat daftar menjadi pesan yang menyebut penyebabnya.
 * Aturan kata sandi diatur di dashboard Supabase, jadi batas panjangnya dibaca dari pesan error-nya.
 */
function pesanGagalDaftar(error: AuthError): string {
  if (isAuthWeakPasswordError(error)) {
    const minimal = error.message.match(/at least (\d+)/i)?.[1];
    const alasan: string[] = [];
    if (error.reasons.includes("length")) alasan.push(minimal ? `minimal ${minimal} karakter` : "lebih panjang");
    if (error.reasons.includes("characters")) alasan.push(`berisi ${jenisKarakterWajib(error.message)}`);
    if (alasan.length > 0) return `Kata sandi harus ${alasan.join(" dan ")}.`;
    if (error.reasons.includes("pwned")) return "Kata sandi ini pernah terungkap dalam kebocoran data. Gunakan kata sandi lain yang lebih unik.";
    return "Kata sandi belum memenuhi ketentuan keamanan.";
  }
  // Fetch gagal (offline / URL Supabase salah) tidak punya error.code.
  if (isAuthRetryableFetchError(error)) return "Tidak dapat terhubung ke server. Periksa koneksi internet, lalu coba lagi.";

  switch (error.code) {
    case "over_email_send_rate_limit":
      return "Batas pengiriman surel konfirmasi tercapai. Tunggu sebelum mencoba daftar lagi.";
    case "over_request_rate_limit":
      return "Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.";
    case "user_already_exists":
    case "email_exists":
      return "Alamat surel ini sudah terdaftar. Silakan masuk.";
    case "email_address_invalid":
      return "Alamat surel tidak dapat digunakan. Gunakan alamat surel lain yang aktif.";
    case "email_address_not_authorized":
      return "Alamat surel ini belum diizinkan untuk menerima surel pendaftaran.";
    case "signup_disabled":
    case "email_provider_disabled":
      return "Pendaftaran akun baru sedang ditutup.";
    case "captcha_failed":
      return "Verifikasi keamanan gagal. Muat ulang halaman, lalu coba lagi.";
    case "validation_failed":
      return "Alamat surel atau kata sandi belum valid. Periksa kembali isinya.";
    default:
      return "Pendaftaran akun belum berhasil. Coba lagi nanti.";
  }
}

function getCredentials(values: FormData): Credentials {
  return {
    email: String(values.get("email") ?? "").trim(),
    password: String(values.get("password") ?? ""),
  };
}

function CredentialsFields({ registration = false }: { registration?: boolean }) {
  return (
    <>
      <label className={styles.field}>
        Alamat surel
        <input name="email" type="email" autoComplete={registration ? "off" : "email"} placeholder="nara@contoh.id" required />
      </label>
      <label className={styles.field}>
        Kata sandi
        <input name="password" type="password" autoComplete={registration ? "new-password" : "current-password"} required />
      </label>
    </>
  );
}

function MasukForm({ onSubmit, sibuk, gagal }: { onSubmit: (data: Credentials) => void; sibuk: boolean; gagal: string }) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(getCredentials(new FormData(event.currentTarget)));
  }

  return (
    <form className={styles.form} method="post" onSubmit={handleSubmit}>
      <CredentialsFields />
      {gagal && <p className={styles.error} role="alert">{gagal}</p>}
      <div className={styles.actions}>
        <button type="submit" className={styles.submit} disabled={sibuk}>{sibuk ? "Sedang masuk…" : "Masuk"}</button>
        <Link href="/daftar" className={styles.textLink}>Buat akun baru</Link>
      </div>
    </form>
  );
}

function DaftarForm({ onSubmit, lengkapi, sudahMasuk, sibuk, gagal }: {
  onSubmit: (data: Registration, onBerhasil: () => void) => void;
  lengkapi: boolean;
  sudahMasuk: boolean;
  sibuk: boolean;
  gagal: string;
}) {
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [minat, setMinat] = useState<string[]>([]);
  const [sedangMengubahMinat, setSedangMengubahMinat] = useState(false);
  const tombolTambahMinat = useRef<HTMLButtonElement>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sibuk || sedangMengubahMinat) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const tanggalLahir = String(values.get("tanggalLahir") ?? "");
    const daftarMinat = NamaMinatProfil.min(1, "Tambahkan minimal satu minat untuk melanjutkan.").safeParse(minat);
    const nextErrors: RegisterErrors = {};

    if (!cukupUsia(tanggalLahir)) nextErrors.tanggalLahir = "Pendaftaran tersedia untuk usia 18 tahun ke atas.";
    if (!daftarMinat.success) nextErrors.minat = daftarMinat.error.issues[0].message;

    const profil = BuatProfilBody.safeParse({
      nama: String(values.get("nama") ?? "").trim(),
      username: String(values.get("username") ?? "").trim(),
      tanggalLahir,
      pendidikan: String(values.get("pendidikan") ?? "").trim() || undefined,
      bio: String(values.get("bio") ?? "").trim() || undefined,
      minatNama: daftarMinat.data,
    });

    if (nextErrors.tanggalLahir || nextErrors.minat) {
      setErrors(nextErrors);
      const firstInvalid = nextErrors.tanggalLahir
        ? form.querySelector<HTMLInputElement>('[name="tanggalLahir"]')
        : tombolTambahMinat.current;
      firstInvalid?.focus();
      return;
    }

    if (!profil.success) {
      setErrors({ form: "Periksa kembali nama, nama pengguna, dan minat belajar." });
      return;
    }

    setErrors({});
    onSubmit({ ...getCredentials(values), profil: profil.data }, () => {
      form.reset();
      setMinat([]);
    });
  }

  return (
    <form className={styles.form} method="post" autoComplete="off" onSubmit={handleSubmit}>
      <div className={styles.fields}>
        <label className={styles.field}>
          Nama
          <input name="nama" placeholder="Nara Putri" maxLength={60} required />
        </label>
        <label className={styles.field}>
          Nama pengguna
          <input
            name="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="nara"
            minLength={3}
            maxLength={20}
            pattern="[a-z0-9_.]{3,20}"
            title="3–20 huruf kecil, angka, titik, atau garis bawah"
            required
          />
        </label>
        {!lengkapi && <CredentialsFields registration />}
        <div className={styles.field}>
          <label htmlFor="account-birth-date">Tanggal lahir (18+)</label>
          <input
            id="account-birth-date"
            name="tanggalLahir"
            type="date"
            aria-invalid={Boolean(errors.tanggalLahir)}
            aria-describedby={errors.tanggalLahir ? "account-birth-error" : undefined}
            onChange={() => setErrors(current => ({ ...current, tanggalLahir: undefined }))}
            required
          />
          {errors.tanggalLahir && <p className={styles.error} id="account-birth-error" role="alert">{errors.tanggalLahir}</p>}
        </div>
        <label className={styles.field}>
          Pendidikan terakhir (opsional)
          <input name="pendidikan" placeholder="SMA / sederajat" maxLength={60} />
        </label>
      </div>
      <EditorMinat
        minat={minat}
        sibuk={sibuk}
        error={errors.minat}
        tombolTambahRef={tombolTambahMinat}
        onStatusEdit={setSedangMengubahMinat}
        onUbah={(berikutnya) => {
          setMinat(berikutnya);
          setErrors(current => ({ ...current, minat: undefined }));
        }}
      />
      <label className={styles.field}>
        Biografi (opsional)
        <textarea name="bio" rows={3} maxLength={160} placeholder="Ceritakan hal yang sedang Anda pelajari." />
      </label>
      {errors.form && <p className={styles.error} role="alert">{errors.form}</p>}
      {gagal && <p className={styles.error} role="alert">{gagal}</p>}
      <div className={styles.actions}>
        <button type="submit" className={styles.submit} disabled={sibuk || sedangMengubahMinat}>
          {sibuk ? "Menyimpan…" : lengkapi ? "Simpan profil" : "Daftar"}
        </button>
        {!sudahMasuk && (lengkapi
          ? <TombolNavigasi href="/masuk">Ke halaman masuk</TombolNavigasi>
          : <Link href="/masuk" className={styles.textLink}>Sudah memiliki akun? Masuk</Link>)}
      </div>
    </form>
  );
}

export function AkunMasuk() {
  const router = useRouter();
  const statusDaftar = useSearchParams().get("daftar");
  const session = useSesiAkun();
  const [sibuk, setSibuk] = useState(false);
  const [gagal, setGagal] = useState("");
  if (!supabase) return <p className={styles.error} role="alert">{pesanKonfigurasiAkun}</p>;
  if (session === undefined) return <p role="status">Memuat formulir…</p>;

  async function masuk(credentials: Credentials) {
    if (!supabase || sibuk) return;
    setSibuk(true);
    setGagal("");
    try {
      const { error } = await supabase.auth.signInWithPassword(credentials);
      if (error) {
        setGagal(error.code === "email_not_confirmed"
          ? "Konfirmasi surel terlebih dahulu, lalu coba masuk lagi."
          : error.code === "invalid_credentials" ? "Alamat surel atau kata sandi tidak sesuai." : "Belum dapat masuk. Coba lagi.");
        return;
      }
      router.replace(tujuanSetelahMasuk());
    } catch {
      setGagal("Belum dapat masuk. Coba lagi.");
    } finally {
      setSibuk(false);
    }
  }
  return (
    <>
      {statusDaftar === "berhasil" && <p role="status">Pendaftaran berhasil. Silakan masuk.</p>}
      {statusDaftar === "verifikasi" && <p role="status">Periksa surel untuk mengonfirmasi akun, lalu masuk.</p>}
      <MasukForm onSubmit={masuk} sibuk={sibuk} gagal={gagal} />
    </>
  );
}

export function AkunDaftar() {
  const router = useRouter();
  const session = useSesiAkun();
  const [sibuk, setSibuk] = useState(false);
  const [gagal, setGagal] = useState("");
  const [tokenPendaftaran, setTokenPendaftaran] = useState<string>();

  async function daftar({ profil, email, password }: Registration, onBerhasil: () => void) {
    if (!supabase || sibuk) return;
    setSibuk(true);
    setGagal("");
    try {
      let token = session?.access_token ?? tokenPendaftaran;
      if (!token) {
        const pendaftaran = getSupabasePendaftaran();
        if (!pendaftaran) return;
        const result = await pendaftaran.auth.signUp({
          email, password,
          options: { emailRedirectTo: new URL("/masuk", window.location.origin).href },
        });
        if (result.error) {
          setGagal(pesanGagalDaftar(result.error));
          return;
        }
        token = result.data.session?.access_token;
        if (!token) {
          onBerhasil();
          router.replace(tujuanSetelahDaftar("verifikasi"));
          return;
        }
        setTokenPendaftaran(token);
      }
      await requestAkun("/api/profile", ProfilSaya, { token, method: "POST", body: profil });
      onBerhasil();
      setTokenPendaftaran(undefined);
      router.replace(session ? tujuanSetelahMasuk() : tujuanSetelahDaftar("berhasil"));
    } catch (error) {
      setGagal(error instanceof AkunApiError ? error.message : "Profil belum tersimpan. Coba lagi.");
    } finally {
      setSibuk(false);
    }
  }

  if (!supabase) return <p className={styles.error} role="alert">{pesanKonfigurasiAkun}</p>;
  if (session === undefined) return <p role="status">Memuat formulir…</p>;
  return (
    <DaftarForm
      onSubmit={daftar}
      lengkapi={Boolean(session || tokenPendaftaran)}
      sudahMasuk={Boolean(session)}
      sibuk={sibuk}
      gagal={gagal}
    />
  );
}
