import { API_BASE_URL } from "@/shared/api/client";
import { authHeaders } from "@/shared/lib/auth";

/**
 * POST a multipart form with the caller's credential. apiFetch sets a JSON Content-Type,
 * which would break the multipart boundary, so forms go through here.
 */
export async function postForm<T>(path: string, form: FormData): Promise<T> {
  const headers = new Headers(authHeaders());
  const response = await fetch(`${API_BASE_URL}${path}`, { method: "POST", body: form, headers });
  if (!response.ok) {
    throw new Error((await response.text()) || `Request failed: ${response.status}`);
  }
  return (await response.json()) as T;
}
