import { authHeaders } from "@/shared/lib/auth";

const DEFAULT_API_BASE = "http://localhost:8000";

// Baked in at build time by Vite (.env.production / the deploy pipeline).
const configuredBase: unknown = import.meta.env.VITE_API_BASE_URL;
export const API_BASE_URL = typeof configuredBase === "string" ? configuredBase : DEFAULT_API_BASE;

function applyContentType(headers: Headers, options?: RequestInit): void {
  const method = options?.method ?? "GET";
  const hasBody = options?.body != null;

  if (hasBody && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (!hasBody && (method === "GET" || method === "HEAD")) {
    headers.delete("Content-Type");
  }
}

function buildApiHeaders(options?: RequestInit): Headers {
  const headers = new Headers(options?.headers);
  applyContentType(headers, options);
  Object.entries(authHeaders()).forEach(([name, value]) => headers.set(name, value));
  return headers;
}

async function apiRequest(path: string, options?: RequestInit): Promise<Response> {
  const method = options?.method ?? "GET";
  const headers = buildApiHeaders(options);

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    method,
    headers,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed: ${response.status}`);
  }

  return response;
}

export async function apiFetch<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const response = await apiRequest(path, options);
  // A 204 has no body to parse: the request did what it asked, and answers nothing.
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** Fetches a binary API payload while keeping the original response headers. */
export async function apiFetchBlob(
  path: string,
  options?: RequestInit
): Promise<{ blob: Blob; response: Response }> {
  const response = await apiRequest(path, options);
  return {
    blob: await response.blob(),
    response,
  };
}
