import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

const kelasKotak =
  "w-full border border-ink bg-cream px-3 text-[15px] text-ink placeholder:text-muted/70 focus:outline-2 focus:outline-offset-1 focus:outline-peach lg:border-garis-input";

type PropsField = { label: string; error?: string; ikon?: ReactNode; children: ReactNode };

// Label di atas (krem di latar gelap, gelap di dalam Panel desktop), ikon di kanan, error di bawah
function Field({ label, error, ikon, children }: PropsField) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-bold text-(--warna-label,var(--color-cream))">{label}</span>
      <span className="relative block">
        {children}
        {ikon && <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink">{ikon}</span>}
      </span>
      {error && <span className="mt-1 block text-xs font-bold text-peach lg:text-merah">{error}</span>}
    </label>
  );
}

type PropsInput = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; ikon?: ReactNode };

// Isian satu baris, misal Mata pelajaran
export function Input({ label, error, ikon, className = "", ...props }: PropsInput) {
  return (
    <Field label={label} error={error} ikon={ikon}>
      <input className={`h-10 lg:h-11 ${ikon ? "pr-10" : ""} ${kelasKotak} ${className}`} {...props} />
    </Field>
  );
}

type PropsPilihan = SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string; ikon?: ReactNode };

// Dropdown, misal aktivitas segmen
export function Pilihan({ label, error, ikon, className = "", ...props }: PropsPilihan) {
  return (
    <Field label={label} error={error} ikon={ikon}>
      <select className={`h-10 appearance-none pr-10 lg:h-11 ${kelasKotak} ${className}`} {...props} />
    </Field>
  );
}

type PropsAreaTeks = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string };

// Isian beberapa baris, misal Patokan
export function AreaTeks({ label, error, className = "", ...props }: PropsAreaTeks) {
  return (
    <Field label={label} error={error}>
      <textarea className={`min-h-[86px] py-2.5 ${kelasKotak} ${className}`} {...props} />
    </Field>
  );
}
