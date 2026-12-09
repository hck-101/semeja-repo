import type { Metadata } from "next";
import { Suspense } from "react";
import { AkunMasuk } from "../account-forms";
import { AccountScreen } from "../account-screen";

export const metadata: Metadata = { title: "Masuk" };

export default function MasukPage() {
  return (
    <AccountScreen page="masuk">
      <Suspense fallback={<p role="status">Memuat formulir…</p>}>
        <AkunMasuk />
      </Suspense>
    </AccountScreen>
  );
}
