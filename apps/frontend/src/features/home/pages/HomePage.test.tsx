// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import HomePage from "./HomePage";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const api = vi.hoisted(() => ({ fetchAuthMe: vi.fn() }));
const auth = vi.hoisted(() => ({ setAuthCode: vi.fn(), clearAuthCode: vi.fn() }));

vi.mock("@/shared/router", () => ({ useRouter: () => router }));
vi.mock("@/shared/api/auth", () => api);
vi.mock("@/shared/lib/auth", () => auth);
vi.mock("@/shared/hooks/useAuthMe", () => ({
  useAuthMe: () => ({ data: { role: "anonymous" } }),
  useRefreshAuthMe: () => vi.fn(),
}));

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const OBJECTIVE = "Convert improper fractions to mixed fractions and vice versa";

it("names CALM and shows one objective carried through all four stages", () => {
  render(<HomePage />);

  expect(screen.getByText("CALM")).toBeTruthy();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Learning materials that keep to the lesson plan.",
  );
  expect(screen.getAllByText(OBJECTIVE)).toHaveLength(4);
  expect(screen.getAllByText("Approved by the teacher")).toHaveLength(3);
  expect(screen.getByRole("link", { name: "Open data on Hugging Face" }).getAttribute("href")).toBe(
    "https://huggingface.co/collections/tosinamuda/calm-datasets",
  );
});

it("opens the workspace for a recognised code", async () => {
  api.fetchAuthMe.mockResolvedValue({ role: "teacher" });
  render(<HomePage />);

  fireEvent.change(screen.getByLabelText("Access code"), { target: { value: " teacher-1 " } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/research"));
  expect(auth.setAuthCode).toHaveBeenCalledWith("teacher-1");
  expect(auth.clearAuthCode).not.toHaveBeenCalled();
});

it("says so and forgets the code when it is not recognised", async () => {
  api.fetchAuthMe.mockResolvedValue({ role: "anonymous" });
  render(<HomePage />);

  fireEvent.change(screen.getByLabelText("Access code"), { target: { value: "wrong" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

  expect((await screen.findByRole("alert")).textContent).toBe("That access code isn't recognised.");
  expect(auth.clearAuthCode).toHaveBeenCalled();
  expect(router.push).not.toHaveBeenCalled();
});
