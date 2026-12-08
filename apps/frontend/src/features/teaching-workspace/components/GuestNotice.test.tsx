// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { GuestNotice } from "./GuestNotice";

const auth = vi.hoisted(() => ({ me: { role: "teacher", is_guest: true } }));
vi.mock("@/shared/hooks/useAuthMe", () => ({ useAuthMe: () => ({ data: auth.me }) }));
vi.mock("@/shared/api/client", () => ({ API_BASE_URL: "https://api.example/api" }));

it("tells a guest their class is for a day, with a way to sign in", () => {
  render(<GuestNotice />);

  expect(screen.getByTestId("guest-notice").textContent).toContain("Sign in with Google");
});

it("shows nothing to a teacher who signed in", () => {
  auth.me = { role: "teacher", is_guest: false };
  render(<GuestNotice />);

  expect(screen.queryByTestId("guest-notice")).toBeNull();
});
