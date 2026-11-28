# API Usage & Server Dependency Inventory

Generated during **Phase 1 — Inventory** on branch `chore/api-split` (from tag `pre-api-split`).

---

## 1. Client-Side `/api` Call Sites

### 1.1 `src/services/music.service.ts` (`baseUrl = "/api"`)
All methods below use `fetch(`${this.baseUrl}...`)`:

| Method | Endpoint | HTTP Method | Auth / Credentials | Notes |
|---|---|---|---|---|
| `getSongs(options)` | `/api/songs?search=&category=&language=&sortBy=` | `GET` | None | 30s in-memory TTL cache when unfiltered |
| `getSongById(id)` | `/api/songs/${id}` | `GET` | None | |
| `saveSong(input)` | `/api/songs` | `POST` | Cookie (implicit same-origin) | Admin only; invalidates cache |
| `updateSong(id, input)` | `/api/songs/${id}` | `PUT` | Cookie (implicit same-origin) | Superadmin only; invalidates cache |
| `deleteSong(id, fileId, songId)` | `/api/songs/${id}` (+ `deleteMedia`) | `DELETE` | Cookie (implicit same-origin) | Invalidates cache |
| `getAlbums()` | `/api/albums` | `GET` | None | 30s in-memory TTL cache |
| `saveAlbum(input)` | `/api/albums` | `POST` | Cookie (implicit same-origin) | Admin only; invalidates cache |
| `updateAlbum(id, input)` | `/api/albums/${id}` | `PUT` | Cookie (implicit same-origin) | Superadmin only; invalidates cache |
| `deleteAlbum(id, fileId)` | `/api/albums/${id}` (+ `deleteMedia`) | `DELETE` | Cookie (implicit same-origin) | Invalidates cache |
| `getArtists()` | `/api/artists` | `GET` | None | 30s in-memory TTL cache |
| `saveArtist(input)` | `/api/artists` | `POST` | Cookie (implicit same-origin) | Admin only; invalidates cache |
| `updateArtist(id, input)` | `/api/artists/${id}` | `PUT` | Cookie (implicit same-origin) | Superadmin only; invalidates cache |
| `deleteArtist(id, fileId)` | `/api/artists/${id}` (+ `deleteMedia`) | `DELETE` | Cookie (implicit same-origin) | Invalidates cache |
| `getUsers()` | `/api/users` | `GET` | Cookie (implicit same-origin) | Admin only |
| `updateUserRole(userId, role)` | `/api/users/${userId}/role` | `PUT` | `credentials: "same-origin"` | Admin/Superadmin |
| `updateUserStatus(userId, status)` | `/api/users/${userId}/status` | `PUT` | `credentials: "same-origin"` | Admin/Superadmin |
| `deleteUser(userId)` | `/api/users/${userId}` | `DELETE` | `credentials: "same-origin"` | Admin/Superadmin |
| `getUserFavorites()` | `/api/users/favorites` | `GET` | `credentials: "same-origin"` | |
| `toggleUserFavorite(songId)` | `/api/users/favorites` | `POST` | `credentials: "same-origin"` | |
| `uploadMedia(file, onProgress)` | `/api/media/upload` | `POST` | FormData (no explicit credentials) | Admin only |
| `deleteMedia(fileId)` | `/api/media/delete/${fileId}` | `DELETE` | `credentials: "same-origin"` | Admin only |
| `bulkImportSongs(songs)` | `/api/songs/bulk` | `POST` | Cookie (implicit same-origin) | Needs ≤ 100-row chunking in Stage A |
| `bulkImportArtists(artists)` | `/api/artists/bulk` | `POST` | Cookie (implicit same-origin) | Needs ≤ 100-row chunking in Stage A |
| `bulkImportAlbums(albums)` | `/api/albums/bulk` | `POST` | Cookie (implicit same-origin) | Needs ≤ 100-row chunking in Stage A |
| `searchAggregatedMusic(q, lang, limit)` | `/api/music/search?q=&limit=&language=` | `GET` | None | |
| `getTrendingMusic(language)` | `/api/music/trending?language=` | `GET` | None | |
| `getArtistProfile(idOrName)` | `/api/music/artist/${idOrName}` | `GET` | None | |
| `getAlbumDetails(idOrTitle)` | `/api/music/album/${idOrTitle}` | `GET` | None | |
| `getUserPlaylists(userId)` | `/api/music/playlists?userId=` | `GET` | `credentials: "same-origin"` | |
| `createPlaylist(data)` | `/api/music/playlists` | `POST` | `credentials: "same-origin"` | |
| `updatePlaylist(id, updates)` | `/api/music/playlists` | `PUT` | `credentials: "same-origin"` | |
| `deletePlaylist(id)` | `/api/music/playlists?id=` | `DELETE` | `credentials: "same-origin"` | |

### 1.2 Other Client-Side `fetch()` Sites

| File | Line(s) | Endpoint | Method | Notes |
|---|---|---|---|---|
| `src/features/auth/context/AuthContext.tsx` | 38, 121 | `/api/auth/session` | `GET` | `credentials: "same-origin"`, `cache: "no-store"` |
| `src/features/auth/context/AuthContext.tsx` | 66 | `/api/auth/session` | `POST` | Exchanges Firebase `idToken` for HttpOnly session cookie |
| `src/features/auth/context/AuthContext.tsx` | 112 | `/api/auth/session` | `DELETE` | Sign-out (`keepalive: true`) |
| `src/features/auth/context/AuthContext.tsx` | 89 | `/api/auth/guest` | `POST` | Mints demo guest session |
| `src/features/player/context/MusicPlayerContext.tsx` | 166 | `/api/songs/${trackId}/play` | `PUT` | Fire-and-forget play counter increment |
| `src/lib/firebase.ts` | 54 | `/api/config/firebase` | `GET` | Runtime Firebase public config (`cache: "no-store"`) |
| `src/app/api-monitor/page.tsx` | 143 | `/api/health` | `GET` | 4s timeout via `fetchWithTimeout` |
| `src/app/api-monitor/page.tsx` | 148 | `/api/integrations/health` | `GET` | Appends `?probe=1` when `isAdmin` |
| `src/app/api-monitor/page.tsx` | 155 | `/api/health/crud` | `GET` | Read-only CRUD health probe |
| `src/app/api-monitor/page.tsx` | 224 | `/api/health/crud` | `POST` | Admin-triggered full CRUD write test |

### 1.3 `useSWR`, `sendBeacon`, `<form action>`, `new Audio`
- `useSWR`: None used.
- `navigator.sendBeacon`: None used.
- `<form action>`: None used (all `<form>` tags in `AdminDashboard.tsx`, `TrackTable.tsx`, and `MusicUploadModal.tsx` use React `onSubmit`).
- `new Audio(...)`: Used in `src/features/player/context/MusicPlayerContext.tsx:113` (`const audio = new Audio()`), loading direct stream URLs (`songURL` / `streamUrl` / `previewUrl`) from ImageKit / JioSaavn / iTunes / Audius rather than `/api` routes.

---

## 2. Server Components, Layouts & Proxy

| File | Type | Imports DB / Models / Secrets? | Notes |
|---|---|---|---|
| `src/app/layout.tsx` | Server Component | No | Fonts (`next/font/google`), metadata, client providers only |
| `src/app/library/page.tsx` | Server Component | No | Wraps `<MusicLibrary />` in `<Suspense>` |
| All other `page.tsx` routes | Client Components (`"use client"`) | No | `page.tsx`, `admin/page.tsx`, `admin/secret-box/page.tsx`, `favorites/page.tsx`, `profile/page.tsx`, `album/[id]/page.tsx`, `artist/[id]/page.tsx`, `api-monitor/page.tsx`, `login/page.tsx` |
| `src/proxy.ts` | Next.js 16 Proxy (Middleware) | **Yes** (`@/lib/session`, `@/lib/env`) | Enforces CSP, HSTS, CORS allow-list for `/api/*`, and server-side `/admin` cookie check using `verifySessionToken` + `serverEnv.allowedCorsOrigins` |
| `src/app/api/**` | 29 API Route Handlers | **Yes** | Legacy server routes (kept in Stage A as rollback switch; removed in Stage B) |

---

## 3. Runtime Server Environment & Secrets Reads

- `src/lib/env.ts` — Central `serverEnv` getters (`AUTH_SECRET`, `MONGODB_URI`, `FIREBASE_*`, `IMAGEKIT_*`, `UPSTASH_*`, `RESEND_*`, `TINYBIRD_*`, `EVOLUTION_*`, `ALLOWED_ORIGINS`, `ADMIN_EMAILS`).
- `src/lib/secrets.ts` — `readSecret()` AES-256-GCM decryption using `SECRETS_MASTER_KEY`, `SECRETS_MASTER_KEY_PREVIOUS`, `SECRETS_STRICT`.
- `src/lib/mongodb.ts` — `serverEnv.mongodbUri`, `process.env.MONGODB_DIRECT_URI`, `process.env.MONGODB_DB`.
- `src/lib/session.ts` — `serverEnv.authSecret`, `serverEnv.sessionVersion`, `serverEnv.sessionTtlSeconds`, `serverEnv.isProduction`.
- `src/lib/auth.ts` — `serverEnv.adminEmails`, `serverEnv.firebaseApiKey`.
- `src/lib/imagekit.ts` — `serverEnv.imagekitPrivateKey`, `serverEnv.imagekitPublicKey`, `serverEnv.imagekitUrlEndpoint`.
- `src/lib/upload.ts` — `serverEnv.maxAudioUploadBytes`, `serverEnv.maxImageUploadBytes`.
- `src/lib/rate-limit.ts` & `src/lib/integrations/{upstash,resend,tinybird,evolution,geo,monkeytype}.ts` — Integration keys and hosts.
- `src/lib/musicProviders.ts` — Imports `connectToDatabase`, `SongModel` from `./mongodb`.

---

## 4. CSP Config, `next.config.ts` & `wrangler.jsonc`

### 4.1 `src/proxy.ts` CSP (`buildCsp`)
- `connect-src`: `'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://*.firebaseapp.com https://ik.imagekit.io https://api.imagekit.io`
  - **Stage A update needed:** Must add `https://api.arun-m.in`, `https://api-dev.arun-m.in`, and (in dev) `http://localhost:4000` (or dynamically derived origin from `NEXT_PUBLIC_API_URL`).
- `report-uri`: `/api/security/csp-report` (prod only)
  - **Stage A update needed:** Point to `${NEXT_PUBLIC_API_URL}/api/security/csp-report` when `NEXT_PUBLIC_API_URL` is set.

### 4.2 `next.config.ts`
- `serverExternalPackages: ["mongoose"]` (keep in Stage A; remove in Stage B).
- `images.remotePatterns`: `ik.imagekit.io`, `lh3.googleusercontent.com`, `cdn-icons-png.flaticon.com`, `images.unsplash.com`.
- `rewrites()`: Legacy MERN compatibility rewrites (`/api/songs/getAll` → `/api/songs`, `/auth` → `/api/auth/imagekit`, etc.).

### 4.3 `wrangler.jsonc` `vars`
Currently holds:
- Sealed secrets (`enc:v1:...`): `ADMIN_EMAIL`, `AUTH_SECRET`, `NEXTAUTH_SECRET`, `MONGODB_URI`, `DATABASE_STRING`, `IMAGEKIT_PRIVATE_KEY`, `FIREBASE_WEB_API_KEY`, `UPSTASH_REDIS_REST_TOKEN`, `RESEND_API_KEY`, `TINYBIRD_TOKEN`, `IMAGEKIT_PUBLIC_KEY`.
- Plaintext config: `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_APP_ID`, `UPSTASH_REDIS_REST_URL`, `SESSION_VERSION`, `SESSION_TTL_SECONDS`, `ALLOW_GUEST_SESSIONS`, `ALLOWED_ORIGINS`, `IMAGEKIT_URL_ENDPOINT`, `RESEND_FROM_EMAIL`, `TINYBIRD_URL`.
- **Stage A update needed:** Add `NEXT_PUBLIC_API_URL` to `vars` (and `env.dev.vars`).
