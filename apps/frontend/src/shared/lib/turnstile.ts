/**
 * Cloudflare Turnstile in the browser: the widget that shows a person, not a script, is asking.
 * The page sends the widget's single-use token with its request, and the API checks it.
 */

/** The public key of CALM's Turnstile widget; its secret is the API's TURNSTILE_SECRET. */
export const TURNSTILE_SITEKEY = "0x4AAAAAAGmio3MwUAeHzgUb";

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export type TurnstileOptions = {
  action: string;
  "after-interactive-callback": () => void;
  appearance: "always" | "execute" | "interaction-only";
  "before-interactive-callback": () => void;
  callback: (token: string) => void;
  "error-callback": (code: string) => boolean;
  "expired-callback": () => void;
  sitekey: string;
  theme: "auto" | "dark" | "light";
};

export type Turnstile = {
  remove: (widgetId: string) => void;
  render: (container: HTMLElement, options: TurnstileOptions) => string;
  reset: (widgetId: string) => void;
};

/** The page's window, where Cloudflare's script puts its API once it has run. */
const page: Window & { turnstile?: Turnstile } = window;

let loading: null | Promise<Turnstile> = null;

/** Cloudflare's script, added to the page once; resolves with its API when it has run. */
export function loadTurnstile(): Promise<Turnstile> {
  if (page.turnstile) {
    return Promise.resolve(page.turnstile);
  }
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => (page.turnstile ? resolve(page.turnstile) : reject(new Error("no turnstile")));
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("The check could not load."));
    };
    document.head.appendChild(script);
  });
  return loading;
}
