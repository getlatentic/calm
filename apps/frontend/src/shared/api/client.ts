const DEFAULT_API_BASE = "http://localhost:8000";
import { getAuthCode } from "@/features/personalization/lib/auth";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? DEFAULT_API_BASE;

export async function apiFetch<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const method = options?.method ?? "GET";
  const headers = new Headers(options?.headers);
  const hasBody = options?.body != null;

  if (hasBody && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (!hasBody && (method === "GET" || method === "HEAD")) {
    headers.delete("Content-Type");
  }

  // Inject Auth Header
  const token = getAuthCode();
  if (token) {
    headers.set("x-teacher-code", token);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    method,
    headers,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed: ${response.status}`);
  }

  return (await response.json()) as T;
}
