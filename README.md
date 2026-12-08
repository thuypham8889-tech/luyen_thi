# Học nghề · 한국 자격증 학습

Next.js App Router web app for studying Korean vocational certification exams in Vietnamese and Korean.

## Local setup

1. Install Node.js 20.9 or later to run the app. `npm run test:study` requires Node.js 22.18 or later for built-in TypeScript stripping.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Apply the SQL files in `supabase/migrations/` to the Supabase project in order.
5. Start the app with `npm run dev`.

The public Supabase anon key is intended for browser use; never put a service-role key in `NEXT_PUBLIC_*` variables. Google sign-in also requires enabling the Google provider in Supabase Auth and adding the app URL plus `/auth/callback` to the allowed redirect URLs.

## Checks and production

- `npm run typecheck`
- `npm run test:study`
- `npm run build`
- `npm start`

The installable web app uses a standalone, portrait manifest and app icons. It does not cache exam data for offline use; a network connection is required to fetch certificates and questions.

The product requirements currently live at [`PRD.md`](./PRD.md).
