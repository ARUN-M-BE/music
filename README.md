# Good Music (`music-next`)

Client-only Next.js 16 + TypeScript + Tailwind CSS v4 music streaming frontend, deployed on Cloudflare Workers via `@opennextjs/cloudflare` and backed by the **arun-api** Express service.

## Two-Project Architecture

- **Frontend (`music-next`):** Next.js 16 App Router UI, Clerk authentication, persistent audio player (`MusicPlayerContext`), Excel bulk spreadsheet parser (`read-excel-file`), bilingual English/Arabic RTL (`LanguageContext`), and the in-browser Secret Box (`/admin/secret-box`).
- **Backend (`arun-api`):** Express API serving `/music/api/*` (MongoDB, JioSaavn/iTunes/Audius aggregation, ImageKit signing, Upstash Redis rate limiting, Tinybird, Resend, Evolution API, and health probes).

## Environment Configuration

Set the public API base URL and Clerk publishable key in `.env` (or `.env.local`):

```env
NEXT_PUBLIC_API_URL=http://localhost:4000/music
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
```

- **Local:** `http://localhost:4000/music`
- **Dev:** `https://api-dev.arun-m.in/music`
- **Prod:** `https://api.arun-m.in/music`

## Local Development & Verification

```bash
# Terminal 1: Express API
cd arun-api && npm run dev        # :4000

# Terminal 2: Next.js Client
cd music-next && npm run dev      # :3000

# Quality & Security Gates
npm run typecheck
npm run lint
npm run secrets:scan
npm run secrets:test
npm run build
```
