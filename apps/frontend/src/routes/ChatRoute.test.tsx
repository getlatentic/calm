// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";

import type { TurnstileOptions } from "@/shared/lib/turnstile";

import { ChatRoute } from "./ChatRoute";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const api = vi.hoisted(() => ({ fetch: vi.fn() }));
const auth = vi.hoisted(() => ({
  setSessionToken: vi.fn(),
  me: { role: "anonymous" } as undefined | { role: string },
  loading: false,
  listeners: new Set<() => void>(),
}));

/** The server now knows the visitor as ``role``, as the refetched ``/auth/me`` would say. */
const becomeSignedIn = (role: string) => {
  auth.me = { role };
  auth.listeners.forEach((listener) => listener());
};
const widget = vi.hoisted(() => ({
  options: null as null | TurnstileOptions,
  render: vi.fn(),
  reset: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("@/shared/router", () => ({
  useRouter: () => router,
  usePathname: () => "/app/chat",
  useSearchParams: () => new URLSearchParams("draft=slides%20on"),
}));
vi.mock("@/shared/api/client", () => ({ API_BASE_URL: "https://api.example/api", apiFetch: api.fetch }));
vi.mock("@/shared/lib/auth", () => ({ setSessionToken: auth.setSessionToken }));
vi.mock("@/shared/hooks/useAuthMe", async () => {
  const { useSyncExternalStore } = await import("react");
  const subscribe = (listener: () => void) => {
    auth.listeners.add(listener);
    return () => auth.listeners.delete(listener);
  };
  return {
    useAuthMe: () => ({ data: useSyncExternalStore(subscribe, () => auth.me), isLoading: auth.loading }),
    useRefreshAuthMe: () => () => {},
  };
});
vi.mock("@/shared/lib/turnstile", () => ({
  TURNSTILE_SITEKEY: "site-key",
  loadTurnstile: () => Promise.resolve(widget),
}));
vi.mock("@/features/teaching-workspace/components/TeacherShell", () => ({
  TeacherShell: ({ children, session }: { children: React.ReactNode; session: string }) => (
    <div data-session={session} data-testid="teacher-shell">
      {children}
    </div>
  ),
}));
vi.mock("./shell/ResearchShell", () => ({
  ResearchShell: ({ children }: { children: React.ReactNode }) => <div data-testid="member-frame">{children}</div>,
}));
vi.mock("@/features/class-home/pages/ClassHomePage", () => ({
  ClassHomePage: ({ loading }: { loading: React.ReactNode }) => (
    <>
      <p>The class's Home</p>
      {loading}
    </>
  ),
}));

function Page({ client }: { client: QueryClient }) {
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/app/chat"]}>
        <Routes>
          <Route element={<ChatRoute />} path="/app/chat" />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

/** The widget, once rendered, says a person passed and hands over ``token``. */
const pass = async (token: string) => {
  await waitFor(() => expect(widget.options).not.toBeNull());
  widget.options?.callback(token);
};

const newClient = () => new QueryClient({ defaultOptions: { mutations: { retry: false } } });

const GUEST_CLASS = {
  class_name: "JSS1",
  subject_name: "Mathematics",
  term: "First Term",
  scheme: {
    id: "t",
    course_id: "c",
    term: "First Term",
    year: "2026",
    weeks: [
      {
        id: "w1",
        week_number: 1,
        title: "Whole Numbers - 1",
        objectives: null,
        term_class_subject_id: "t",
        lesson_periods: [
          {
            id: "p1",
            period_number: 1,
            scheme_of_work_id: "w1",
            subtopic_id: null,
            subtopic_title: null,
            title: "Millions",
          },
        ],
      },
    ],
  },
};

/** The API: the guest class to show, and each attempt to open one, in turn. */
const answer = (...openings: (() => Promise<unknown>)[]) => {
  api.fetch.mockImplementation((path: string) => {
    if (path === "/auth/guest-teacher/class") {
      return Promise.resolve(GUEST_CLASS);
    }
    const next = openings.shift();
    return next ? next() : Promise.resolve({ session_token: "guest-token" });
  });
};

const sendOff = () => screen.getByRole("button", { name: "Make it" }).getAttribute("aria-disabled") === "true";
const status = () => screen.getByTestId("guest-teacher-status").textContent;

beforeEach(() => {
  vi.clearAllMocks();
  auth.me = { role: "anonymous" };
  auth.loading = false;
  widget.options = null;
  widget.render.mockImplementation((_container: HTMLElement, options: TurnstileOptions) => {
    widget.options = options;
    return "widget-1";
  });
});

it("shows Home in the teacher's frame, then the class's Home on the same page, keeping what was typed", async () => {
  answer();
  render(<Page client={newClient()} />);

  expect(screen.getByRole("heading", { name: "What would you like to prepare?" })).toBeTruthy();
  expect(await screen.findByText("JSS1 Mathematics, First Term")).toBeTruthy();
  expect(screen.getByTestId("teach-week").textContent).toContain("Week 1 · Whole Numbers - 1");
  expect(screen.getByTestId("home-idea").getAttribute("aria-disabled")).toBe("true");
  expect(screen.getByTestId("teacher-shell").dataset.session).toBe("loading");
  expect(status()).toBe("Getting your free day ready…");
  fireEvent.change(screen.getByLabelText("What do you want to make?"), { target: { value: "slides on" } });
  expect(sendOff()).toBe(true);
  await pass("token-1");

  await waitFor(() => expect(auth.setSessionToken).toHaveBeenCalledWith("guest-token"));
  expect(api.fetch).toHaveBeenCalledWith("/auth/guest-teacher", {
    method: "POST",
    body: JSON.stringify({ turnstile_token: "token-1" }),
  });
  expect(widget.options).toMatchObject({ action: "guest_teacher", appearance: "interaction-only", theme: "light" });
  expect(router.replace).toHaveBeenCalledWith("/app/chat?draft=slides%20on");
  expect(status()).toBe("Opening your class…");

  act(() => becomeSignedIn("teacher"));
  expect(screen.getByText("The class's Home")).toBeTruthy();
  expect((screen.getByLabelText("What do you want to make?") as HTMLTextAreaElement).value).toBe("slides on");
  expect(screen.getByText("Opening your class…")).toBeTruthy();
  expect(screen.getByTestId("teacher-shell").dataset.session).toBe("signed-in");
  expect(screen.queryByTestId("member-frame")).toBeNull();
});

it("keeps send off throughout, and asks for the click only when Cloudflare wants one", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  answer();
  render(<Page client={newClient()} />);
  await waitFor(() => expect(widget.options).not.toBeNull());

  act(() => {
    vi.advanceTimersByTime(8000);
  });
  expect(status()).toBe("Still getting it ready…");
  expect(sendOff()).toBe(true);

  act(() => widget.options?.["before-interactive-callback"]());
  expect(status()).toBe("Tick the box to show you're a person.");
  expect(sendOff()).toBe(true);
  vi.useRealTimers();
});

it("says why when the class did not open, and tries again with a fresh token", async () => {
  answer(() => Promise.reject(new Error(JSON.stringify({ detail: "Guest classes are full for today." }))));
  render(<Page client={newClient()} />);

  await pass("token-1");
  const problem = await screen.findByRole("alert");
  expect(problem.textContent).toBe("Guest classes are full for today.");
  expect(router.replace).not.toHaveBeenCalled();

  fireEvent.click(screen.getByTestId("guest-teacher-retry"));
  expect(widget.reset).toHaveBeenCalledWith("widget-1");
  widget.options?.callback("token-2");

  await waitFor(() => expect(auth.setSessionToken).toHaveBeenCalledWith("guest-token"));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(router.replace).toHaveBeenCalledWith("/app/chat");
  expect(api.fetch).toHaveBeenLastCalledWith("/auth/guest-teacher", {
    method: "POST",
    body: JSON.stringify({ turnstile_token: "token-2" }),
  });
});

it("gives someone already signed in their own Home in the workspace's frame, and opens no guest", () => {
  auth.me = { role: "teacher" };
  render(<Page client={newClient()} />);

  expect(screen.getByTestId("member-frame")).toBeTruthy();
  expect(screen.getByText("The class's Home")).toBeTruthy();
  expect(widget.render).not.toHaveBeenCalled();
});

it("waits to know who is visiting before running the check", () => {
  auth.me = undefined;
  auth.loading = true;
  render(<Page client={newClient()} />);

  expect(screen.queryByTestId("guest-teacher-check")).toBeNull();
});
