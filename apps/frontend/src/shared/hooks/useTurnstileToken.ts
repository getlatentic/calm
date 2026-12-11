import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

import { loadTurnstile, type Turnstile, TURNSTILE_SITEKEY } from "@/shared/lib/turnstile";

type Widget = { api: Turnstile; id: string };

type Handlers = {
  onAsking: (asking: boolean) => void;
  onProblem: (problem: string) => void;
  onToken: (token: string) => void;
};

/** One hidden widget in ``container``: it asks the visitor to click only if Cloudflare must. */
function renderWidget(api: Turnstile, container: HTMLElement, action: string, handlers: Handlers): Widget {
  const id = api.render(container, {
    sitekey: TURNSTILE_SITEKEY,
    action,
    appearance: "interaction-only",
    theme: "light",
    callback: handlers.onToken,
    "before-interactive-callback": () => handlers.onAsking(true),
    "after-interactive-callback": () => handlers.onAsking(false),
    "error-callback": () => {
      handlers.onProblem("The check did not pass. Try again.");
      return true;
    },
    "expired-callback": () => api.reset(id),
  });
  return { api, id };
}

/**
 * Renders the Turnstile widget into ``container`` for ``action`` and calls ``onToken`` with each
 * token it gives. ``asking`` holds while the widget waits for the visitor to click it. A token is
 * used once: ``renew`` asks for another.
 */
export function useTurnstileToken(
  container: RefObject<HTMLElement | null>,
  action: string,
  onToken: (token: string) => void,
) {
  const [problem, setProblem] = useState<null | string>(null);
  const [asking, setAsking] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const widget = useRef<null | Widget>(null);
  const latestOnToken = useRef(onToken);
  useEffect(() => {
    latestOnToken.current = onToken;
  });

  useEffect(() => {
    let gone = false;
    const handlers = {
      onAsking: setAsking,
      onProblem: setProblem,
      onToken: (token: string) => latestOnToken.current(token),
    };
    loadTurnstile()
      .then((api) => {
        if (!gone && container.current) {
          widget.current = renderWidget(api, container.current, action, handlers);
        }
      })
      .catch((error: unknown) => {
        if (!gone) {
          setProblem(error instanceof Error ? error.message : String(error));
        }
      });
    return () => {
      gone = true;
      widget.current?.api.remove(widget.current.id);
      widget.current = null;
    };
  }, [action, attempt, container]);

  const renew = useCallback(() => {
    setProblem(null);
    if (widget.current) {
      widget.current.api.reset(widget.current.id);
    } else {
      setAttempt((count) => count + 1);
    }
  }, []);

  return { asking, problem, renew };
}
