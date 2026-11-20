// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";

const published = vi.hoisted(() => ({ imported: false }));

vi.mock("@/shared/router", () => ({
  Link: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>,
}));
vi.mock("../hooks/useInvestigations", () => ({
  useInvestigationPage: () => ({
    query: { data: { items: [], total: 0, page: 1, page_size: 50 }, isLoading: false, isError: false },
    page: 1,
    setPage: () => undefined,
  }),
  usePublishedStudy: () => ({
    data: { investigation_id: "INV-STUDY-2026-09", imported: published.imported },
  }),
}));

import { ResearchLandingPage } from "./ResearchLandingPage";

afterEach(cleanup);

const MISSING = /experiment data was not fetched/;

it("says the study is not loaded when the server has no experiment data", () => {
  published.imported = false;
  render(<ResearchLandingPage />);
  expect(screen.getByText(MISSING)).toBeTruthy();
});

it("says nothing about the data when the study is loaded", () => {
  published.imported = true;
  render(<ResearchLandingPage />);
  expect(screen.queryByText(MISSING)).toBeNull();
});
