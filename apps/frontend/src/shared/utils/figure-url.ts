import { API_BASE_URL } from "@/shared/api/client";

const TEXTBOOK_IMAGE_HOSTS = /electricbookworks\.github\.io|siyavula/;

/**
 * A textbook image URL as the API's copy of it (`/textbook-images/<file>`), which the fetch
 * brings with the textbook. Any other URL is returned unchanged.
 */
export function localFigureSrc(url: string): string {
  if (!TEXTBOOK_IMAGE_HOSTS.test(url)) {
    return url;
  }
  const filename = url.split("/").pop()?.split("?")[0];
  return filename ? `${API_BASE_URL}/textbook-images/${filename}` : url;
}
