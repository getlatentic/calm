import type { ReactNode } from "react";

// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { SidebarProvider, useSidebar } from "@/shared/components/ui/sidebar";

import { useFoldSidebarBeside } from "./useFoldSidebarBeside";

const media = vi.hoisted(() => ({ wide: true }));
vi.mock("@/shared/hooks/useMediaQuery", () => ({ LG_UP: "lg", useMediaQuery: () => media.wide }));

const wrapper = ({ children }: { children: ReactNode }) => <SidebarProvider>{children}</SidebarProvider>;

function renderFold(hasBoard: boolean) {
  return renderHook(
    (props: { hasBoard: boolean }) => {
      useFoldSidebarBeside(props.hasBoard);
      return useSidebar().open;
    },
    { initialProps: { hasBoard }, wrapper },
  );
}

beforeEach(() => {
  media.wide = true;
});

it("folds the sidebar while the board is beside the chat, and opens it when the board goes", () => {
  const view = renderFold(true);
  expect(view.result.current).toBe(false);
  view.rerender({ hasBoard: false });
  expect(view.result.current).toBe(true);
});

it("leaves the sidebar open on a screen where the board is a tab", () => {
  media.wide = false;
  const view = renderFold(true);
  expect(view.result.current).toBe(true);
});

it("leaves the sidebar open when the lesson has no board", () => {
  const view = renderFold(false);
  expect(view.result.current).toBe(true);
});
