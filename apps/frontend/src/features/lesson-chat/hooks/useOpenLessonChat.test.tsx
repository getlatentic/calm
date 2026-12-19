import type { ReactNode } from "react";

// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import type { LessonChat } from "../api/lessonChats";

import { useOpenLessonChat } from "./useOpenLessonChat";

const mocks = vi.hoisted(() => ({
  chats: [] as LessonChat[],
  replace: vi.fn(),
  start: vi.fn(),
}));
vi.mock("../api/lessonChats", async (original) => ({
  ...(await original<typeof import("../api/lessonChats")>()),
  listLessonChats: () => Promise.resolve(mocks.chats),
  startLessonChat: mocks.start,
}));
vi.mock("@/shared/router", () => ({
  useRouter: () => ({ replace: mocks.replace }),
  useSearchParams: () => new URLSearchParams(),
}));

const chat = (id: string, title: null | string): LessonChat => ({
  chat_id: id,
  title,
  created_by: null,
  created_at: "2026-12-18T10:00:00Z",
  last_at: "2026-12-18T10:00:00Z",
  materials: [],
  working: false,
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
});

it("opens a new chat that is not stored when the lesson has no chat with anything in it", async () => {
  mocks.chats = [chat("RVT-1", null)];
  renderHook(() => useOpenLessonChat("L1", null), { wrapper });
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/app/lessons/L1/chats/new"));
  expect(mocks.start).not.toHaveBeenCalled();
});

it("opens the latest chat that has something in it", async () => {
  mocks.chats = [chat("RVT-1", "Slides"), chat("RVT-2", "Quiz"), chat("RVT-3", null)];
  renderHook(() => useOpenLessonChat("L1", null), { wrapper });
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/app/lessons/L1/chats/RVT-2"));
});
