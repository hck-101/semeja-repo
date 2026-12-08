# Semeja

## Setup

1. `npm i` (di folder `semeja/`)
2. `cp .env.example .env`, lalu isi kunci Supabase (minta ke Dev 5).
3. `npm run dev` → cek http://localhost:3000/api/health

**Membuat endpoint:** pakai helper di `src/lib/api.ts`.

```ts
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import { BlokirBody } from "@/contracts";

export const POST = handle(async (req) => {
  const user = await requireUser(req); // 401 / 403 PROFILE_INCOMPLETE
  const body = await parseBody(req, BlokirBody); // 400 VALIDATION_FAILED
  // ... query pakai sequelize dari "@/lib/db" (ADR-0014); supabaseAdmin hanya untuk Auth, Storage, Realtime
  return ok({ userId: body.userId }, 201);
});
// error bisnis: throw new HttpError("BLOCKED")
```

**Database (Sequelize → Postgres Supabase):** isi `DATABASE_URL` di `.env`. Login, upload, dan realtime tetap pakai Supabase.

- Buat migrasi: `npm run db:new -- <fitur>` → file di `db/migrations/`
- Jalankan: `npm run db:migrate` · batalkan terakhir: `npm run db:migrate:undo`
- Enum bersama sudah ada di `db/migrations/20261206000000-fondasi.cjs`. Pakai nama enum itu di kolom, contoh `type: "peran_grup"`, bukan `DataTypes.ENUM` (itu membuat enum baru).
- Query di endpoint: `import { sequelize } from "@/lib/db"`. Model taruh di `src/models/`.

---

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
