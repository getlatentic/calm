import { describe, expect, it } from "vitest";

import type { Decision } from "./policy";

import manifestJson from "./fixtures/lesson.manifest.json";
import { parseManifest } from "./lesson";
import { supportOptions } from "./support";

const manifest = parseManifest(manifestJson);
const catalog = { materialVersion: manifest.approvedMaterialVersion, actions: manifest.actions };
const none: Decision = { mode: "S2", recommendations: [], continueAlwaysAvailable: true };

describe("support options", () => {
  it("offers reread, worked example, practice and continue, and recommends the reread", () => {
    const options = supportOptions(manifest, catalog, { sectionId: "s2", decision: none });
    expect(options.map((o) => o.support)).toEqual(["reread_section", "worked_example", "practice", "continue"]);
    expect(options.filter((o) => o.recommended).map((o) => o.support)).toEqual(["reread_section"]);
  });

  it("always includes continue, and never recommends it", () => {
    const bare = { ...catalog, actions: [] };
    const options = supportOptions(manifest, bare, { sectionId: "s2", decision: none });
    expect(options.map((o) => o.support)).toEqual(["continue"]);
    expect(options[0]?.recommended).toBe(false);
  });

  it("leaves out an option whose approved action was withdrawn", () => {
    const withdrawn = {
      ...catalog,
      actions: catalog.actions.map((a) => (a.kind === "practice" ? { ...a, status: "withdrawn" as const } : a)),
    };
    expect(
      supportOptions(manifest, withdrawn, { sectionId: "s2", decision: none }).map((o) => o.support),
    ).not.toContain("practice");
  });

  it("recommends practice when the policy found an unresolved error", () => {
    const decision: Decision = {
      mode: "S2",
      continueAlwaysAvailable: true,
      recommendations: [{ kind: "offer_alternative_practice", sectionId: "s2", reason: "x", evidence: [] }],
    };
    expect(supportOptions(manifest, catalog, { sectionId: "s2", decision }).find((o) => o.recommended)?.support).toBe(
      "practice",
    );
  });

  it("offers the noticing scaffold only when the policy recommends it", () => {
    expect(supportOptions(manifest, catalog, { sectionId: "s2", decision: none }).map((o) => o.support)).not.toContain(
      "noticing",
    );
    const decision: Decision = {
      mode: "S2",
      continueAlwaysAvailable: true,
      recommendations: [{ kind: "offer_noticing_support", actionId: "noticing-1", reason: "x", evidence: [] }],
    };
    expect(supportOptions(manifest, catalog, { sectionId: "s2", decision }).map((o) => o.support)).toContain(
      "noticing",
    );
  });
});
