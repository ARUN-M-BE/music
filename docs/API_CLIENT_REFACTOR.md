# Next.js Pure API Client Refactor & Production-Readiness Prompt

Refactor this Next.js project to work as a pure API client against our external REST API (`NEXT_PUBLIC_API_URL`) with immediate public-site updates for all admin CRUD and appearance/theme changes, and make it production-ready:

1. **Pure API Client Architecture (No Local DB / No Server Actions)**
   - Remove any embedded database (`server/`, `lib/db/`, Drizzle ORM, `pg`, NextAuth, Server Actions, and legacy `app/api/*` routes except `/api/revalidate`).
   - Route all public reads through a cached server helper (`lib/api/public.ts` with `getPublic()`, in-isolate TTL cache, in-flight deduplication, and `invalidatePublicCache()`).
   - Route all admin reads through `lib/api/server-admin.ts` / `lib/api/server-reads.ts` (forwarding cookies with `cache: "no-store"`).
   - Route all client-side admin mutations through `lib/api/client.ts` (`apiFetch` with `Authorization: Bearer <token>` stored in `localStorage` + `credentials: "include"`), `lib/api/admin.ts`, `lib/api/mutations.ts`, and `lib/api/design-mutations.ts`.
   - Handle `401` responses in mutation wrappers by clearing the stored token and redirecting to `/admin/login?callbackUrl=...`.

2. **Make Admin & Appearance Changes Reflect Immediately on Public Pages**
   - Add a shared `bustPublicCache()` helper in `lib/api/client.ts` and `await` it after every successful mutation in `safeCall()`, `safeDesignCall()`, and media upload/delete handlers.
   - Update `app/api/revalidate/route.ts` (`POST /api/revalidate`) to:
     - Authorize via either the admin `Authorization: Bearer <token>` (verified against `/api/auth/me`) or `x-revalidate-secret`.
     - Call `invalidatePublicCache()` to clear the in-isolate cache.
     - Expire all relevant Next.js cache tags immediately using `revalidateTag(tag, { expire: 0 })` (not `"max"` stale-while-revalidate).
     - Call `revalidatePath("/", "layout")` and any dynamic public detail paths.
   - Ensure admin appearance/design reads bypass the isolate cache (`fresh: true`), sync client state when `publishedId` updates after publish/rollback, and clear visitor theme override cookies when the admin saves a default palette.

3. **Clean Up Unused Code & Env Vars**
   - Remove unused legacy packages from `package.json`, dead imports, unused files, and stale DB/auth environment variables from `.env.local` (keep only `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL`, and `REVALIDATE_SECRET`).
   - Normalize any API payload shape differences (e.g., paginated `{ items }` lists, settings as object vs array, dashboard stats fields).

4. **Debug & Verify End-to-End**
   - Fix any runtime, 404, hydration, or auth redirect-loop errors.
   - Run `npm run typecheck`, `npm run lint`, and `npm run build` and verify 0 errors.
   - Smoke test the production server: verify public pages return `200`, admin login returns a token, `POST /api/revalidate` returns `200`, and admin/appearance changes reflect immediately on the public site.
