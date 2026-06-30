import { API_BASE_URL, apiFetchBlob } from "@/shared/api/client";
import { getAuthCode } from "@/shared/lib/auth";

export type UploadedAttachment = {
  attachment_id: string;
  url: string;
  content_type: string;
};

/**
 * Upload a provenance image (multipart). Uses raw fetch rather than apiFetch
 * because apiFetch forces an application/json Content-Type, which corrupts the
 * multipart boundary. The auth header is still injected.
 */
export async function uploadAttachment(file: File, kind: string): Promise<UploadedAttachment> {
  const form = new FormData();
  form.append("file", file);
  form.append("kind", kind);
  const headers = new Headers();
  const token = getAuthCode();
  if (token) headers.set("x-teacher-code", token);
  const response = await fetch(`${API_BASE_URL}/attachments`, {
    method: "POST",
    body: form,
    headers,
  });
  if (!response.ok) {
    throw new Error((await response.text()) || `Upload failed: ${response.status}`);
  }
  return (await response.json()) as UploadedAttachment;
}

/** Fetch an attachment's bytes (auth-gated) as an object URL for an <img>. */
export async function fetchAttachmentObjectUrl(attachmentId: string): Promise<string> {
  const { blob } = await apiFetchBlob(`/attachments/${encodeURIComponent(attachmentId)}`);
  return URL.createObjectURL(blob);
}
