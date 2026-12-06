let csrfToken = "";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function refreshCsrf() {
  const r = await fetch("/api/v1/auth/csrf", {
    credentials: "include",
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok)
    throw new ApiError(r.status, "Could not establish a secure session");
  csrfToken = (await r.json()).token;
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  if (method !== "GET" && !csrfToken) await refreshCsrf();
  const form = body instanceof FormData;
  let r: Response;
  try {
    r = await fetch("/api/v1" + path, {
      method,
      credentials: "include",
      signal: AbortSignal.timeout(
        path.endsWith("/scan") || path.endsWith("/ingest") || path.endsWith("/resolve-products") || path.endsWith("/shopping-lists") || path.endsWith("/compare") || path.endsWith("/recalculate")
          ? 200000
          : 20000,
      ),
      headers: {
        ...(method === "GET" ? {} : { "X-CSRF-TOKEN": csrfToken }),
        ...(body && !form ? { "Content-Type": "application/json" } : {}),
      },
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      0,
      "We could not connect in time. Check your connection and try again.",
    );
  }
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    if (r.status === 403) csrfToken = "";
    throw new ApiError(
      r.status,
      e.message || `Request failed (${r.status}). Please try again.`,
    );
  }
  return r.status === 204 ? (undefined as T) : r.json();
}
