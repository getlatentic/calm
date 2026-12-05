import { expect, it } from "vitest";

import { type GateInput, gateView } from "./gateView";

const base: GateInput = { isLoading: false, isError: false, error: null, signedIn: false, location: "/research?x=1" };

it("waits while the sign-in is being checked, even for a failing check", () => {
  expect(gateView({ ...base, isLoading: true, isError: true })).toEqual({ kind: "loading" });
});

it("lets a signed-in person through, even when a refresh failed", () => {
  expect(gateView({ ...base, signedIn: true, isError: true, error: new Error("x") })).toEqual({ kind: "open" });
});

it("sends a signed-out visitor to sign in, returning to the page asked for", () => {
  const view = gateView(base);
  expect(view.kind).toBe("sign-in");
  expect(view.kind === "sign-in" && view.to).toContain(encodeURIComponent("/research?x=1"));
});

it("tells a refused connection from an answered failure", () => {
  expect(gateView({ ...base, isError: true, error: new TypeError("Failed to fetch") })).toEqual({
    kind: "unreachable",
    reason: "network",
    detail: "Failed to fetch",
  });
  expect(gateView({ ...base, isError: true, error: new Error("HTTP 500") })).toEqual({
    kind: "unreachable",
    reason: "http",
    detail: "HTTP 500",
  });
  expect(gateView({ ...base, isError: true, error: "odd" })).toEqual({
    kind: "unreachable",
    reason: "http",
    detail: "Unknown error.",
  });
});
