# Product Requirement Document (PRD) — "Good Music" Platform

**Document Version:** 1.0.0  
**Project Code:** `music-next`  
**Target Environment:** Edge Runtime (Cloudflare Workers via `@opennextjs/cloudflare`) & Next.js 16  
**Primary Repository:** [package.json](file:///d:/music/package.json) | [wrangler.jsonc](file:///d:/music/wrangler.jsonc)

---

## 1. Executive Summary

**Good Music** is a high-performance, modern music streaming and catalog management platform built on Next.js 16, React 19, and Tailwind CSS v4, deployed serverlessly on Cloudflare Workers. It brings together self-hosted audio catalogs with on-demand music aggregations (JioSaavn, iTunes, Audius), offering instant audio playback, localized experiences (English LTR and Arabic RTL), role-based administration with approval gates, and zero-knowledge secrets management.

---

## 2. Product Objectives & Target Audience

### 2.1 Core Objectives
- **Zero-Latency Music Streaming:** Deliver instant audio playback with multi-source fallback (local catalog, JioSaavn tokenized streams, iTunes previews, Audius).
- **Edge-First Architecture:** Run API endpoints and server-rendered routes on Cloudflare Workers using `@opennextjs/cloudflare` with low Time-To-First-Byte (TTFB).
- **Administrative Control & Governance:** Provide an administrative suite for single & bulk media ingestion (Excel/spreadsheet ingestion), user approval workflows, and role-based permissions.
- **Enterprise-Grade Security:** Ensure zero plaintext secrets in source control using AES-256-GCM envelope encryption (`enc:v1:...`) decoded on-the-fly at runtime via master keys.

### 2.2 Target Audience & Personas
1. **Casual Listeners (Guests & Members):** Stream music across languages, manage favorite tracks, inspect album/artist discographies, and switch playback themes and language settings (English/Arabic).
2. **Curators & Content Managers:** Upload singles and albums, manage artist profiles, and import bulk music libraries using Excel/spreadsheet templates.
3. **Platform Administrators & Superadmins:** Approve new registrations, manage user permissions, monitor system health, inspect API telemetry, and seal platform secrets via in-browser crypto tools.

---

## 3. System Architecture & Tech Stack

```mermaid
graph TD
    User["End User / Browser Client"]
    Admin["Administrator"]

    subgraph Edge ["Cloudflare Workers Edge Network (OpenNext — Client UI)"]
        CF_Worker["Next.js 16 App Router (Pure Client)"]
        ClientCache["30s In-Memory Catalog Cache"]
    end

    subgraph ExternalAPI ["Express API Backend (arun-api)"]
        API["api.arun-m.in/music"]
        MongoDB[("MongoDB Atlas - Primary DB")]
        Upstash[("Upstash Redis - Rate Limit & Cache")]
        ImageKit[("ImageKit - CDN, Audio & Image Media")]
        JioSaavn["JioSaavn / iTunes / Audius"]
        Integrations["Tinybird / Resend / Evolution API"]
    end

    User -->|HTTPS| CF_Worker
    Admin -->|HTTPS| CF_Worker
    CF_Worker --> ClientCache
    User -->|"apiFetch (credentials: include)"| API
    Admin -->|"apiFetch (credentials: include)"| API
    API --> MongoDB
    API --> Upstash
    API --> ImageKit
    API --> JioSaavn
    API --> Integrations
```

### 3.1 Tech Stack Breakdown

| Layer | Technologies / Packages | Details |
|---|---|---|
| **Framework & UI** | Next.js 16 (App Router), React 19, TypeScript 5.7 | Modern React Server Components & Client islands |
| **Styling & Motion** | Tailwind CSS v4, Motion (`motion`), Lucide React, Radix UI | Dark/light themes (`next-themes`), RTL support, fluid micro-interactions |
| **Edge Deployment** | `@opennextjs/cloudflare`, Cloudflare Workers | Node.js compatibility mode, zero-cold-start edge distribution |
| **Database & ODM** | MongoDB Atlas, Mongoose 8.x | Compound indexing, connection reuse, 30-day analytics TTL collections |
| **Caching & In-Memory** | Upstash Redis REST, Node Memory Maps | 30s client-service TTL, sliding window IP rate limiting |
| **Media Processing** | ImageKit, Browser Canvas/WebP compression | Dynamic artwork resizing (500x500), audio upload constraints (25MB audio, 5MB image) |
| **Authentication** | Firebase Authentication (OAuth), Custom HMAC-SHA256 sessions | Signed HTTP-only session cookies, guest session support |
| **Security & Secrets** | WebCrypto API, Node crypto, AES-256-GCM | Master-key envelope encryption for `.env` and `wrangler.jsonc` |

---

## 4. Functional Requirements

### 4.1 Authentication & User Lifecycle Management
- **Google OAuth Sign-In:** Authenticates via Firebase Web SDK; receives ID token and exchanges it with `/api/auth/session` for a signed session cookie.
- **Guest / Demo Mode:** Allows immediate listening (`ALLOW_GUEST_SESSIONS=true`) via `/api/auth/guest` without credential entry.
- **Admin Approval Gate (`status: pending | approved`):**
  - New users sign up with `status: "pending"`.
  - Non-approved users are intercepted by `<PendingApprovalGate />` restricting write and full-streaming capabilities.
  - Administrators review pending accounts in `/admin` (`UsersTable.tsx`) and toggle approval or change roles (`member`, `admin`, `superadmin`).
- **Profile Management:** View authenticated profile (`/profile`), display account statistics, registered email, verification badge, and quick access to favorited tracks.

### 4.2 Unified Music Catalog & Aggregation Engine
- **Multi-Source Ingestion (`musicProviders.ts`):**
  - **Local Catalog:** Stored in MongoDB (`ISong`, `IAlbum`, `IArtist`).
  - **JioSaavn Engine:** Tokenized stream URL resolution (128kbps/320kbps), automatic image upscaling to 500x500, HTML entity cleaning.
  - **iTunes Engine:** Global track search with 30-second AAC previews and 600x600 album artwork.
  - **Audius Fallback:** Decentralized network fallback for catalog redundancy.
- **Search & Filtering:**
  - Full-text search across songs, artists, albums, and categories (`/api/music/search`).
  - Language filtering (English, Hindi, Arabic, Tamil, Punjabi, etc.) and category badges (`MUSIC_CATEGORIES`).
  - Instant filter reset / "Clear Filter" action.

### 4.3 Persistent Audio Playback System (`MusicPlayerContext`)
- **Global Continuous Player:** Docked mini-player and expanded player bar with track thumbnail, title, artist, seekbar, and audio duration.
- **Playback Controls:** Play, pause, scrub/seek, volume control, mute toggle, repeat modes (`off`, `all`, `one`), and shuffle.
- **Active Queue Drawer:** View upcoming tracks, reorder items, append tracks to queue, and remove items from queue.
- **Favorites & Sync:** Toggle favorite status (heart icon); persists to user document in MongoDB (`user.favorites[]`) and syncs to local storage for offline responsiveness.
- **Play Telemetry Tracking:** On playback start, triggers `/api/songs/[id]/play` to increment counter and stream event to Tinybird / MongoDB analytics.

### 4.4 Admin Catalog & Ingestion Suite (`/admin`)
- **System Metrics & KPI Cards:** Real-time metrics for Total Tracks, Total Albums, Total Artists, Total Users, and Aggregate Plays.
- **Single Track Uploader (`MusicUploadModal`):** Direct upload of audio files (MP3/WAV, max 25MB) and album art (JPEG/PNG/WebP, max 5MB) directly to ImageKit with metadata tagging.
- **Bulk Spreadsheet Uploader (`BulkUploadModal`):**
  - Accepts `.xlsx`, `.xls`, `.csv` files.
  - Parses rows using `read-excel-file`.
  - Batch posts up to hundreds of songs simultaneously to `/api/songs/bulk` with validation.
- **CRUD Operations:** Edit track details, assign/change albums and artists, delete tracks (cascading ImageKit file deletion via `fileId`).
- **Secret Box Tool (`/admin/secret-box`):** In-browser zero-knowledge encryption tool powered by WebCrypto to seal credentials before adding them to configuration files.

### 4.5 Observability, Monitoring & Health Suite (`/api-monitor`)
- **System Health Checks (`/api/health`):** Validates database connection latency, auth secrets, admin account counts, and ImageKit availability.
- **Integration Diagnostics (`/api/integrations/health`):** Probes status of Resend, Tinybird, Evolution API (WhatsApp), Upstash Redis, and Monkeytype.
- **Live CRUD Testing (`/api/health/crud`):** Admin-executable smoke tests to verify database read/write throughput in real-time.
- **Security Audit & CSP Reports:** Endpoint `/api/security/csp-report` logging violation reports and security telemetry.

### 4.6 Internationalization & Accessibility (i18n)
- **Bilingual Interface:** Instant switching between English (`en`) and Arabic (`ar`) via `LanguageContext`.
- **RTL Support:** Full right-to-left layout adaptation when switching to Arabic (`dir="rtl"`).
- **Responsive Layout:** Responsive sidebar, bottom player bar, mobile drawer, and adaptive card grids.

---

## 5. Non-Functional Requirements (NFRs)

| Category | Requirement | Implementation Specification |
|---|---|---|
| **Performance** | Page Load & TTFB | Sub-200ms initial response via Cloudflare edge execution and static asset caching. |
| **Audio Latency** | Playback Start | Sub-500ms audio stream start time using cached URLs and CDN distribution. |
| **Availability** | Resilience & Degradation | System gracefully degrades if external providers (Tinybird, Resend, JioSaavn) are unreachable. |
| **Security** | Secrets at Rest | All committed secrets in `wrangler.jsonc` and `.env` sealed with AES-256-GCM (`enc:v1:...`). |
| **Rate Limiting** | DDoS & Abuse Protection | Sliding window IP rate limiter backed by Upstash Redis (with in-memory fallback). |
| **SEO & Sharing** | Metadata & OG Tags | Dynamic OpenGraph tags, responsive favicon/icons, canonical URL generation. |

---

## 6. Data Entities & Schemas

```mermaid
erDiagram
    USER ||--o{ FAVORITE_SONG : saves
    USER {
        string _id PK
        string name
        string email
        string user_id
        string role "admin | member | superadmin"
        string status "pending | approved"
        boolean email_verified
        string[] favorites
        timestamp createdAt
    }

    SONG ||--o| ALBUM : "belongs to"
    SONG }o--|| ARTIST : "performed by"
    SONG {
        string _id PK
        string name
        string imageURL
        string songURL
        string album
        string artist
        string language
        string category
        string fileId
        number playsCount
        timestamp createdAt
    }

    ALBUM {
        string _id PK
        string name
        string imageURL
        string fileId
        timestamp createdAt
    }

    ARTIST {
        string _id PK
        string name
        string imageURL
        string instagram
        string fileId
        timestamp createdAt
    }

    ANALYTICS_EVENT {
        string _id PK
        string event
        string actor_id
        string song_id
        string language
        string provider
        string meta
        timestamp createdAt
    }
```

---

## 7. API Specifications

All `/api/*` endpoints are served by the external **arun-api** Express backend configured via `NEXT_PUBLIC_API_URL` (e.g., `http://localhost:4000/music`, `https://api-dev.arun-m.in/music`, `https://api.arun-m.in/music`). See the `arun-api` repository for full endpoint contracts, authentication middleware, and schemas.

---

## 8. CI/CD Pipeline & Deployment Strategy

```mermaid
flowchart LR
    DevCommit["Push / PR (next-ts, main)"] --> S1["Stage 1: Validate\n(Secret Scan, Typecheck, ESLint)"]
    S1 --> S2["Stage 2: Build\n(OpenNext Cloudflare compilation)"]
    S2 --> S3["Stage 3: Preview Deploy\n(Cloudflare Workers Dev)"]
    S3 --> S4["Stage 4: Smoke Test\n(Health & CRUD probes)"]
    S4 --> S5["Stage 5: Prod Deploy\n(Zero-Downtime Worker Release)"]
```

- **Workflow File:** [.github/workflows/ci-cd.yml](file:///d:/music/.github/workflows/ci-cd.yml)
- **Pipeline Stages:**
  1. **Validate:** Automated secret scanning (`secrets:scan`), WebCrypto AES self-test (`secrets:test`), TypeScript strict checking (`tsc --noEmit`), and ESLint.
  2. **Build:** OpenNext compilation into `.open-next/worker.js` and `.open-next/assets`.
  3. **Dev Deployment:** Automated deploy to development worker environment.
  4. **Smoke & Health Probes:** Queries `/api/health` and `/api/health/crud` to verify edge database connectivity.
  5. **Production Release:** Live rollout to `https://music.arun-m.in` with post-deployment verification.

---

## 9. Success Metrics & Future Roadmap

### 9.1 Key Performance Indicators (KPIs)
- **Performance:** 95th percentile stream start time under 600ms worldwide.
- **Reliability:** 99.9% uptime for `/api/health` and streaming playback.
- **Security:** Zero plaintext secrets in code reviews and CI secret scan passes on 100% of pull requests.
- **Engagement:** Daily active listeners, total tracks played per session, and favorite saves.

### 9.2 Product Roadmap
- **Phase 1 (Current):** Unified multi-provider playback, Excel bulk ingestion, admin approval gates, secret encryption suite, and Arabic/English bilingual UI.
- **Phase 2 (Upcoming):**
  - Custom playlist creation and sharing for members.
  - Synchronized real-time lyrics display during playback.
  - Offline progressive web app (PWA) caching for tracks on mobile devices.
  - Social listening / "Listen Along" collaborative audio rooms.
