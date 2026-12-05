// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";

import { TeacherShell } from "./TeacherShell";

const media = vi.hoisted(() => ({ wide: true }));
vi.mock("@/shared/hooks/useMediaQuery", () => ({ LG_UP: "lg", useMediaQuery: () => media.wide }));
vi.mock("./TeacherSidebar", () => ({ TeacherSidebar: () => <nav>sidebar</nav> }));
vi.mock("./TeacherCrumbs", () => ({ TeacherCrumbs: () => <span>crumbs</span> }));
vi.mock("@/shared/router", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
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
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  }));
});
afterEach(cleanup);

const strip = (html: string) => html.replace(/\s(id|aria-controls|aria-labelledby|for)="[^"]*"/g, "");
const shot = (session: "loading" | "signed-in" | "signed-out", frame: "full" | "panel" | "padded") =>
  strip(
    render(
      <TeacherShell session={session} frame={frame} userMenu={<button>menu</button>}>
        <p>page</p>
      </TeacherShell>,
    ).container.innerHTML,
  );

it("teacher shell states", () => {
  const states = [
    ["signed-in", "full", true],
    ["signed-in", "padded", true],
    ["signed-in", "panel", true],
    ["signed-in", "panel", false],
    ["loading", "padded", true],
    ["signed-out", "padded", true],
  ] as const;
  const out = states.map(([session, frame, wide]) => {
    media.wide = wide;
    const html = shot(session, frame);
    cleanup();
    return html;
  });
  expect(out).toMatchSnapshot();
});
