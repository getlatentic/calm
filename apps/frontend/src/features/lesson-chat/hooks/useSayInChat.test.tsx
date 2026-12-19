import type { ReactNode } from "react";

// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { useSayInChat } from "./useSayInChat";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  send: vi.fn(),
  start: vi.fn(),
}));
vi.mock("../api/lessonChats", async (original) => ({
  ...(await original<typeof import("../api/lessonChats")>()),
  sendLessonMessage: mocks.send,
  startLessonChat: mocks.start,
}));
vi.mock("@/shared/router", () => ({ useRouter: () => ({ replace: mocks.replace }) }));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);
const queue = { addQueued: vi.fn(), dropQueued: vi.fn() };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.start.mockResolvedValue({ chat_id: "RVT-new" });
  mocks.send.mockResolvedValue({ waiting: 0 });
});

it("stores a new chat with its first message, then opens it", async () => {
  const { result } = renderHook(() => useSayInChat("L1", null, queue), { wrapper });
  await act(() => result.current.say("Make slides", []));
  expect(mocks.start).toHaveBeenCalledOnce();
  expect(mocks.send).toHaveBeenCalledWith("L1", "RVT-new", "Make slides", []);
  expect(mocks.replace).toHaveBeenCalledWith("/app/lessons/L1/chats/RVT-new");
});

it("says into a chat already stored without storing another", async () => {
  const { result } = renderHook(() => useSayInChat("L1", "RVT-1", queue), { wrapper });
  await act(() => result.current.say("Hello", []));
  expect(mocks.start).not.toHaveBeenCalled();
  expect(mocks.send).toHaveBeenCalledWith("L1", "RVT-1", "Hello", []);
  expect(mocks.replace).not.toHaveBeenCalled();
});

it("drops the waiting message and does not open the chat when the message is refused", async () => {
  mocks.send.mockRejectedValue(new Error("no"));
  const { result } = renderHook(() => useSayInChat("L1", null, queue), { wrapper });
  await act(() => result.current.say("Hi", []).catch(() => undefined));
  expect(queue.dropQueued).toHaveBeenCalledWith("Hi");
  expect(mocks.replace).not.toHaveBeenCalled();
});
