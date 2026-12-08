// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import TeachPage from "./TeachPage";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const api = vi.hoisted(() => ({ fetch: vi.fn() }));
const auth = vi.hoisted(() => ({ setSessionToken: vi.fn(), me: { role: "anonymous" } }));

vi.mock("@/shared/router", () => ({
  useRouter: () => router,
  Link: ({ href, children }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));
vi.mock("@/shared/api/client", () => ({ API_BASE_URL: "https://api.example/api", apiFetch: api.fetch }));
vi.mock("@/shared/lib/auth", () => ({ setSessionToken: auth.setSessionToken }));
vi.mock("@/shared/hooks/useAuthMe", () => ({
  useAuthMe: () => ({ data: auth.me }),
  useRefreshAuthMe: () => () => {},
}));

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <TeachPage />
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  auth.me = { role: "anonymous" };
});

it("opens a guest class, keeps its session and goes to the class's home", async () => {
  api.fetch.mockResolvedValue({ session_token: "guest-token" });
  renderPage();

  fireEvent.click(screen.getByTestId("guest-teacher-start"));

  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/app/home"));
  expect(api.fetch).toHaveBeenCalledWith("/auth/guest-teacher", { method: "POST" });
  expect(auth.setSessionToken).toHaveBeenCalledWith("guest-token");
});

it("says why when the guest class did not open", async () => {
  api.fetch.mockRejectedValue(new Error(JSON.stringify({ detail: "Guest classes are full for today." })));
  renderPage();

  fireEvent.click(screen.getByTestId("guest-teacher-start"));

  const problem = await screen.findByTestId("guest-teacher-error");
  expect(problem.textContent).toBe("Guest classes are full for today.");
  expect(router.replace).not.toHaveBeenCalled();
});

it("sends someone already signed in straight to their class", () => {
  auth.me = { role: "teacher" };
  renderPage();

  expect(router.replace).toHaveBeenCalledWith("/app/home");
});
