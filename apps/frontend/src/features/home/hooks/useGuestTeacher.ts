import { useMutation } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { apiErrorDetail } from "@/shared/api/errorDetail";
import { useRefreshAuthMe } from "@/shared/hooks/useAuthMe";
import { setSessionToken } from "@/shared/lib/auth";
import { useRouter } from "@/shared/router";

export const GUEST_HOME = "/app/home";

type GuestSession = { session_token: string };

/** Opens a guest class: a teacher account of the visitor's own, signed in for a day. */
export function useGuestTeacher() {
  const router = useRouter();
  const refreshAuthMe = useRefreshAuthMe();
  const open = useMutation({
    mutationFn: () => apiFetch<GuestSession>("/auth/guest-teacher", { method: "POST" }),
    onSuccess: ({ session_token }) => {
      setSessionToken(session_token);
      refreshAuthMe();
      router.replace(GUEST_HOME);
    },
  });
  const problem = open.error ? (apiErrorDetail(open.error) ?? "The guest class did not open. Try again.") : null;
  const busy = open.isPending || open.isSuccess;
  const label = busy ? "Opening your class…" : "Open a guest class";
  return { start: () => open.mutate(), busy, label, problem };
}
