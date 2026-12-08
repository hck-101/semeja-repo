// Halaman `/grup/:id` (Dev 2, Server Component): hanya pengalih ke detail Grup di `/grup?grup=:id`.
// Dibutuhkan karena tautan notifikasi Grup (src/lib/notifikasi-teks.ts) memakai bentuk `/grup/<id>`,
// sedangkan detail Grup dirender oleh halaman `/grup` berdasarkan query `grup`.
import { redirect } from "next/navigation";
import { Suspense } from "react";

/**
 * Baca id lalu alihkan. `redirect()` melempar, jadi komponen ini tidak pernah merender apa pun.
 * @param params Segmen dinamis `id` dari URL.
 */
async function AlihkanKeGrup({ params }: PageProps<"/grup/[id]">): Promise<never> {
  const { id } = await params;
  redirect(`/grup?grup=${encodeURIComponent(id)}`);
}

/**
 * Halaman pengalih. params dibaca di dalam Suspense (sama seperti halaman Buka Meja)
 * supaya halaman tetap bisa di-prerender sebagian (cacheComponents).
 */
export default function GrupIdPage(props: PageProps<"/grup/[id]">) {
  return (
    <Suspense fallback={<p role="status">Membuka Grup…</p>}>
      <AlihkanKeGrup {...props} />
    </Suspense>
  );
}
