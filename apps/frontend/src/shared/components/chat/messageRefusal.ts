import { apiErrorDetail } from "@/shared/api/errorDetail";

/** Why the last message was not taken, in the API's words when it gave any; null when it was taken. */
export function messageRefusal(error: Error | null): null | string {
  if (error === null) {
    return null;
  }
  return apiErrorDetail(error) ?? "The message was refused. Try again.";
}
