import type { ReactNode } from "react";

// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, expect, it, vi } from "vitest";

import type { PageFrame } from "../lib/pagesWithPanel";

import { TeacherShell } from "./TeacherShell";

const media = vi.hoisted(() => ({ wide: true }));
vi.mock("@/shared/hooks/useMediaQuery", () => ({ LG_UP: "lg", useMediaQuery: () => media.wide }));
vi.mock("./TeacherSidebar", () => ({ TeacherSidebar: () => <nav>sidebar</nav> }));
vi.mock("./TeacherCrumbs", () => ({ TeacherCrumbs: () => <span>crumbs</span> }));
vi.mock("./GuestSignIn", () => ({ GuestSignIn: () => null }));
vi.mock("@/shared/router", () => ({
  Link: ({ href, children, ...rest }: { children: ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

const strip = (html: string) => html.replace(/\s(id|aria-controls|aria-labelledby|for)="[^"]*"/g, "");
const shot = (session: "loading" | "signed-in" | "signed-out", frame: PageFrame) => {
  const view = render(
    <TeacherShell frame={frame} session={session} userMenu={<button>menu</button>}>
      <p>page</p>
    </TeacherShell>,
  );
  const html = strip(view.container.innerHTML);
  view.unmount();
  return html;
};

it("teacher shell states", () => {
  const states = [
    ["signed-in", "full", true],
    ["signed-in", "own-header", true],
    ["signed-in", "padded", true],
    ["signed-in", "panel", true],
    ["signed-in", "panel", false],
    ["loading", "padded", true],
    ["signed-out", "padded", true],
  ] as const;
  const out = states.map(([session, frame, wide]) => {
    media.wide = wide;
    const html = shot(session, frame);
    return html;
  });
  expect(out).toMatchSnapshot();
});

it("keeps the toggle on the open sidebar, and on its rail once it is closed", () => {
  media.wide = true;
  render(
    <TeacherShell frame="padded" session="signed-in" userMenu={<button>menu</button>}>
      <p>page</p>
    </TeacherShell>,
  );
  expect(screen.queryByRole("button", { name: "Open sidebar" })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Close sidebar" }));
  fireEvent.click(screen.getByRole("button", { name: "Open sidebar" }));

  expect(screen.queryByRole("button", { name: "Open sidebar" })).toBeNull();
  expect(screen.getByRole("button", { name: "Close sidebar" })).toBeTruthy();
});
