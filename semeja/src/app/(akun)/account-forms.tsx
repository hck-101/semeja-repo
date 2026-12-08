"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { z } from "zod";
import { BuatProfilBody, type Minat } from "@/contracts/akun";
import styles from "./account.module.css";

type Credentials = { email: string; password: string };
type Registration = Credentials & { profil: BuatProfilBody };
type Interest = z.infer<typeof Minat>;
type RegisterErrors = { tanggalLahir?: string; minat?: string; form?: string };

function getCredentials(values: FormData): Credentials {
  return {
    email: String(values.get("email") ?? "").trim(),
    password: String(values.get("password") ?? ""),
  };
}

function isAdult(date: string) {
  const [year, month, day] = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date()).split("-").map(Number);
  const [birthYear, birthMonth, birthDay] = date.split("-").map(Number);
  const birthdayHasPassed = month > birthMonth || (month === birthMonth && day >= birthDay);
  return year - birthYear - Number(!birthdayHasPassed) >= 18;
}

function CredentialsFields({ registration = false }: { registration?: boolean }) {
  return (
    <>
      <label className={styles.field}>
        Email
        <input name="email" type="email" autoComplete="email" placeholder="nara@contoh.id" required />
      </label>
      <label className={styles.field}>
        Kata sandi
        <input name="password" type="password" autoComplete={registration ? "new-password" : "current-password"} required />
      </label>
    </>
  );
}

export function MasukForm({ onSubmit }: { onSubmit: (data: Credentials) => void }) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(getCredentials(new FormData(event.currentTarget)));
  }

  return (
    <form className={styles.form} method="post" onSubmit={handleSubmit}>
      <CredentialsFields />
      <div className={styles.actions}>
        <button type="submit" className={styles.submit}>Masuk</button>
        <Link href="/daftar" className={styles.textLink}>Buat akun baru</Link>
      </div>
    </form>
  );
}

export function DaftarForm({ minat, onSubmit }: { minat: Interest[]; onSubmit: (data: Registration) => void }) {
  const [errors, setErrors] = useState<RegisterErrors>({});

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const tanggalLahir = String(values.get("tanggalLahir") ?? "");
    const minatIds = values.getAll("minatIds");
    const nextErrors: RegisterErrors = {};

    if (!isAdult(tanggalLahir)) nextErrors.tanggalLahir = "Pendaftaran tersedia untuk usia 18 tahun ke atas.";
    if (minatIds.length === 0) nextErrors.minat = "Pilih minimal satu minat untuk melanjutkan.";

    const profil = BuatProfilBody.safeParse({
      nama: String(values.get("nama") ?? "").trim(),
      username: String(values.get("username") ?? "").trim(),
      tanggalLahir,
      pendidikan: String(values.get("pendidikan") ?? "").trim() || undefined,
      bio: String(values.get("bio") ?? "").trim() || undefined,
      minatIds,
    });

    if (nextErrors.tanggalLahir || nextErrors.minat) {
      setErrors(nextErrors);
      const firstInvalid = form.querySelector<HTMLInputElement>(
        nextErrors.tanggalLahir ? '[name="tanggalLahir"]' : '[name="minatIds"]',
      );
      firstInvalid?.focus();
      return;
    }

    if (!profil.success) {
      setErrors({ form: "Periksa kembali nama, username, dan pilihan minat." });
      return;
    }

    setErrors({});
    onSubmit({ ...getCredentials(values), profil: profil.data });
  }

  return (
    <form className={styles.form} method="post" onSubmit={handleSubmit}>
      <div className={styles.fields}>
        <label className={styles.field}>
          Nama
          <input name="nama" autoComplete="name" placeholder="Nara Putri" maxLength={60} required />
        </label>
        <label className={styles.field}>
          Username
          <input
            name="username"
            autoComplete="username"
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
        <CredentialsFields registration />
        <div className={styles.field}>
          <label htmlFor="account-birth-date">Tanggal lahir (18+)</label>
          <input
            id="account-birth-date"
            name="tanggalLahir"
            type="date"
            autoComplete="bday"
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
      <fieldset className={styles.interests} aria-describedby={errors.minat ? "account-interest-error" : undefined}>
        <legend>Minat belajar (minimal 1)</legend>
        <div className={styles.chips}>
          {minat.map(({ id, nama }) => (
            <label key={id} className={styles.chip}>
              <input
                type="checkbox"
                name="minatIds"
                value={id}
                aria-describedby={errors.minat ? "account-interest-error" : undefined}
                onChange={() => setErrors(current => ({ ...current, minat: undefined }))}
              />
              <span>{nama}</span>
            </label>
          ))}
        </div>
        {errors.minat && <p className={styles.error} id="account-interest-error" role="alert">{errors.minat}</p>}
      </fieldset>
      <label className={styles.field}>
        Bio (opsional)
        <textarea name="bio" rows={3} maxLength={160} placeholder="Ceritakan apa yang sedang kamu pelajari." />
      </label>
      {errors.form && <p className={styles.error} role="alert">{errors.form}</p>}
      <div className={styles.actions}>
        <button type="submit" className={styles.submit}>Daftar</button>
        <Link href="/masuk" className={styles.textLink}>Sudah punya akun? Masuk</Link>
      </div>
    </form>
  );
}

const minatContoh: Interest[] = [
  { id: "10000000-0000-4000-8000-000000000001", nama: "English" },
  { id: "10000000-0000-4000-8000-000000000002", nama: "Matematika" },
  { id: "10000000-0000-4000-8000-000000000003", nama: "UTBK" },
  { id: "10000000-0000-4000-8000-000000000004", nama: "Desain UI" },
];

export function PratinjauMasukForm() {
  const router = useRouter();
  return <MasukForm onSubmit={() => router.push("/")} />;
}

export function PratinjauDaftarForm() {
  const router = useRouter();
  return <DaftarForm minat={minatContoh} onSubmit={() => router.push("/")} />;
}
