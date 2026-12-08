import type { Metadata } from "next";
import { AkunDaftar } from "../account-forms";
import { AccountScreen } from "../account-screen";

export const metadata: Metadata = { title: "Daftar" };

export default function DaftarPage() {
  return (
    <AccountScreen page="daftar">
      <AkunDaftar />
    </AccountScreen>
  );
}
