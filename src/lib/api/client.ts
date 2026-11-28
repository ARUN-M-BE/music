const BASE = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

export const isRemoteApi = BASE.length > 0;
export const apiBaseUrl = BASE;

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: unknown
  ) {
    const msg =
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof (body as { message?: unknown }).message === "string"
        ? (body as { message: string }).message
        : `API ${status}`;
    super(msg);
    this.name = "ApiError";
  }
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {}
): Promise<T> {
  if (!BASE) {
    throw new Error(
      "NEXT_PUBLIC_API_URL is not configured. Set it to your Express Music API base URL (e.g. http://localhost:4000/music)."
    );
  }
  const { timeoutMs = 10_000, headers, body, signal, ...rest } = init;
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const res = await fetch(`${BASE}${path}`, {
    ...rest,
    body,
    credentials: "include",
    headers: {
      Accept: "application/json",
      "X-Requested-With": "fetch",
      ...(body && !isForm ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    signal: signal ?? AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}

/**
 * Server-side variant for anonymous, cacheable GETs in Server Components.
 * Always catches and degrades gracefully to `null`.
 */
export async function apiFetchPublic<T>(
  path: string,
  options: { revalidate?: number; tags?: string[]; timeoutMs?: number } = {}
): Promise<T | null> {
  const { revalidate = 60, tags, timeoutMs = 5_000 } = options;
  if (!BASE && typeof window === "undefined") {
    return null;
  }

  try {
    const res = await fetch(`${BASE}${path}`, {
      headers: {
        Accept: "application/json",
        "X-Requested-With": "fetch",
      },
      next: { revalidate, ...(tags ? { tags } : {}) },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const text = await res.text();
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
}
