import { signInPath } from "@/shared/auth/googleSignIn";

/** What the gate does for the person looking at it. */
export type GateView =
  | { detail: string; kind: "unreachable"; reason: "http" | "network" }
  | { kind: "loading" }
  | { kind: "open" }
  | { kind: "sign-in"; to: string };

export type GateInput = {
  error: unknown;
  isError: boolean;
  isLoading: boolean;
  /** Path and query of the page asked for, so sign-in can come back to it. */
  location: string;
  signedIn: boolean;
};

/**
 * A rejected `fetch()` throws a `TypeError` when the connection is refused (backend down, wrong
 * port, rejected preflight); a request that was made and answered 4xx/5xx arrives as a plain
 * `Error`. The fix differs: restart the backend, or sign in again.
 */
function unreachable(error: unknown): GateView {
  if (error instanceof TypeError) {
    return { kind: "unreachable", reason: "network", detail: error.message || "Could not reach the backend." };
  }
  if (error instanceof Error) {
    return { kind: "unreachable", reason: "http", detail: error.message || "Request failed." };
  }
  return { kind: "unreachable", reason: "http", detail: "Unknown error." };
}

export function gateView(input: GateInput): GateView {
  if (input.isLoading) {
    return { kind: "loading" };
  }
  if (input.signedIn) {
    return { kind: "open" };
  }
  if (!input.isError) {
    return { kind: "sign-in", to: signInPath(input.location) };
  }
  return unreachable(input.error);
}
