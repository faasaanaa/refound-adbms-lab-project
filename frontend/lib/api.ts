const API_BASE = "/api";
const TOKEN_KEY = "refound.session";

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

export function getToken() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function saveToken(token: string) {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  if (typeof window !== "undefined") window.localStorage.removeItem(TOKEN_KEY);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();

  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE}${path}`, { ...init, headers }).catch((error: unknown) => {
    if (init.signal?.aborted) throw error;
    throw new ApiError("Refound could not reach the server. Please try again.", 503);
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const fallback = response.status >= 500
      ? "Refound is temporarily unavailable. Check that the backend and MongoDB are running."
      : "The request could not be completed.";
    throw new ApiError(payload.message || fallback, response.status);
  }

  return payload as T;
}
