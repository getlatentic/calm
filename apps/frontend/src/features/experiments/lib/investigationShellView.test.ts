import { describe, expect, it } from "vitest";

import type { InvestigationDetail } from "./experiments";

import { resolveInvestigationShell, studyTabs } from "./investigationShellView";

const study = (status: string) => ({ status }) as InvestigationDetail;

describe("resolveInvestigationShell", () => {
  it("loads before it fails", () => {
    expect(resolveInvestigationShell({ isLoading: true, isError: true, data: undefined }).kind).toBe("loading");
  });
  it("is not found on an error or no data", () => {
    expect(resolveInvestigationShell({ isLoading: false, isError: true, data: study("active") }).kind).toBe("notFound");
    expect(resolveInvestigationShell({ isLoading: false, isError: false, data: undefined }).kind).toBe("notFound");
  });
  it("is ready, and says when the study ended", () => {
    expect(resolveInvestigationShell({ isLoading: false, isError: false, data: study("ended") })).toMatchObject({
      kind: "ready",
      ended: true,
    });
    expect(resolveInvestigationShell({ isLoading: false, isError: false, data: study("active") })).toMatchObject({
      ended: false,
    });
  });
  it("hides the description and the end action, and adds the walkthrough, once ended", () => {
    const ended = resolveInvestigationShell({
      isLoading: false,
      isError: false,
      data: { status: "ended", description: "d" } as InvestigationDetail,
    });
    expect(ended).toMatchObject({ kind: "ready", description: null, canEnd: false });
    const running = resolveInvestigationShell({
      isLoading: false,
      isError: false,
      data: { status: "active", description: "d" } as InvestigationDetail,
    });
    expect(running).toMatchObject({ kind: "ready", description: "d", canEnd: true });
    if (ended.kind !== "ready" || running.kind !== "ready") {
      throw new Error("expected ready");
    }
    expect(ended.tabs.map((tab) => tab.label)).toEqual(["Overview", "Results", "Walkthrough"]);
    expect(running.tabs.map((tab) => tab.label)).toEqual(["Overview", "Results"]);
  });
});

describe("studyTabs", () => {
  const tabs = [
    { slug: "", label: "Overview" },
    { slug: "/results", label: "Results" },
  ];
  it("activates Overview only on the study's own path", () => {
    expect(studyTabs(tabs, "/s/1", "/s/1").map((tab) => tab.active)).toEqual([true, false]);
    expect(studyTabs(tabs, "/s/1", "/s/1/results/x").map((tab) => tab.active)).toEqual([false, true]);
  });
  it("prefixes the base to each href", () => {
    expect(studyTabs(tabs, "/s/1", "/s/1")[1].href).toBe("/s/1/results");
  });
});
