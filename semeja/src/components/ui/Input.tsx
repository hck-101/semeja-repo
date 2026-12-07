import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

const kelasKotak =
  "w-full border-2 border-line bg-white px-3.5 text-sm text-ink shadow-pixel-kecil placeholder:text-muted/60 focus:outline-2 focus:outline-offset-2 focus:outline-peach";

type PropsField = { label: string; error?: string; ikon?: ReactNode; children: ReactNode };

// Pembungkus: label di atas, ikon di kanan kotak, pesan error di bawah
function Field({ label, error, ikon, children }: PropsField) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-white">{label}</span>
      <span className="relative block">
        {children}
        {ikon && <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink">{ikon}</span>}
      </span>
      {error && <span className="mt-1.5 block text-xs text-blush">{error}</span>}
    </label>
  );
}

type PropsInput = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; ikon?: ReactNode };

// Kotak isian satu baris, misal Mapel atau Topik
export function Input({ label, error, ikon, className = "", ...props }: PropsInput) {
  return (
    <Field label={label} error={error} ikon={ikon}>
      <input className={`h-12 ${ikon ? "pr-11" : ""} ${kelasKotak} ${className}`} {...props} />
    </Field>
  );
}

type PropsPilihan = SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string; ikon?: ReactNode };

// Dropdown, misal pilih aktivitas segmen
export function Pilihan({ label, error, ikon, className = "", ...props }: PropsPilihan) {
  return (
    <Field label={label} error={error} ikon={ikon}>
      <select className={`h-12 appearance-none pr-11 ${kelasKotak} ${className}`} {...props} />
    </Field>
  );
}

type PropsAreaTeks = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string };

// Isian beberapa baris, misal Patokan
export function AreaTeks({ label, error, className = "", ...props }: PropsAreaTeks) {
  return (
    <Field label={label} error={error}>
      <textarea className={`min-h-24 py-3 ${kelasKotak} ${className}`} {...props} />
    </Field>
  );
}
