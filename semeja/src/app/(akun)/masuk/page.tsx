import type { Metadata } from "next";
import { PratinjauMasukForm } from "../account-forms";
import { AccountScreen } from "../account-screen";

export const metadata: Metadata = { title: "Masuk" };

export default function MasukPage() {
  return (
    <AccountScreen page="masuk">
      <PratinjauMasukForm />
    </AccountScreen>
  );
}
