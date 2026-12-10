import { useMutation } from "@tanstack/react-query";
import { type RefObject, useRef, useState } from "react";

import { draftingAt } from "@/features/class-home/lib/homeAsk";
import { apiFetch } from "@/shared/api/client";
import { apiErrorDetail } from "@/shared/api/errorDetail";
import { useRefreshAuthMe } from "@/shared/hooks/useAuthMe";
import { useTurnstileToken } from "@/shared/hooks/useTurnstileToken";
import { setSessionToken } from "@/shared/lib/auth";
import { usePathname, useRouter } from "@/shared/router";

import { openingStage, type OpeningStage, SLOW_CHECK_MS } from "../lib/openingStatus";
import { useWaitedLong } from "./useWaitedLong";

/** The Turnstile action the API expects for a guest class. */
export const GUEST_ACTION = "guest_teacher";

type GuestSession = { session_token: string };

/** How the free class stands, what the visitor has typed meanwhile, and how to try again. */
export type GuestClassView = {
  draft: string;
  retry: () => void;
  stage: OpeningStage;
  type: (text: string) => void;
};

/** What the visitor has typed; a ref too, so the class opening later reads the latest. */
function useDraft() {
  const typed = useRef("");
  const [draft, setDraft] = useState("");
  const type = (text: string) => {
    typed.current = text;
    setDraft(text);
  };
  return { draft, typed, type };
}

/**
 * Opens a free class for the visitor once the Turnstile widget in ``check`` shows a person is
 * there. The words typed meanwhile go into the address, for the class's Home to put in its box,
 * before the visitor is signed in and that Home replaces this one on the same page.
 */
export function useGuestTeacher(check: RefObject<HTMLElement | null>, onOpened: () => void): GuestClassView {
  const router = useRouter();
  const pathname = usePathname();
  const refreshAuthMe = useRefreshAuthMe();
  const { draft, typed, type } = useDraft();
  const open = useMutation({
    mutationFn: (token: string) =>
      apiFetch<GuestSession>("/auth/guest-teacher", {
        method: "POST",
        body: JSON.stringify({ turnstile_token: token }),
      }),
    onSuccess: ({ session_token }) => {
      setSessionToken(session_token);
      router.replace(draftingAt(pathname, typed.current));
      onOpened();
      refreshAuthMe();
    },
  });
  const turnstile = useTurnstileToken(check, GUEST_ACTION, (token) => open.mutate(token));
  const [attempt, setAttempt] = useState(0);
  const slow = useWaitedLong(SLOW_CHECK_MS, attempt);
  const retry = () => {
    setAttempt((count) => count + 1);
    open.reset();
    turnstile.renew();
  };
  const problem = open.error ? (apiErrorDetail(open.error) ?? "The class did not open.") : turnstile.problem;
  const stage = openingStage({ problem, asking: turnstile.asking, opened: open.isSuccess, slow });
  return { stage, draft, type, retry };
}
