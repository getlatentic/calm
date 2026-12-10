// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { GuestSignIn } from "./GuestSignIn";

const auth = vi.hoisted(() => ({ me: { role: "teacher", is_guest: true } }));
vi.mock("@/shared/hooks/useAuthMe", () => ({ useAuthMe: () => ({ data: auth.me }) }));
vi.mock("@/shared/api/client", () => ({ API_BASE_URL: "https://api.example/api" }));

it("offers a guest a way to keep their work", () => {
  render(<GuestSignIn />);

  expect(screen.getByTestId("guest-sign-in").textContent).toBe("Sign in to keep your work");
});

it("shows nothing to a teacher who signed in", () => {
  auth.me = { role: "teacher", is_guest: false };
  render(<GuestSignIn />);

  expect(screen.queryByTestId("guest-sign-in")).toBeNull();
});
