import { describe, expect, it } from "vitest";

import type { SourceAuditItemDetail, SourceAuditQueueItem } from "../types";

import {
  citedSourceSuffix,
  figureAlt,
  objectiveText,
  queueItemObjective,
  queueItemSourceRef,
  sourceExcerptText,
} from "./auditDisplay";

const detail = (patch: Partial<SourceAuditItemDetail>) => patch as SourceAuditItemDetail;
const queueItem = (patch: Partial<SourceAuditQueueItem>) => patch as SourceAuditQueueItem;

describe("auditDisplay", () => {
  it("falls back from objective text to the objective id to a dash", () => {
    expect(objectiveText(detail({ objective_text: "Add", lesson_objective_id: "o1" }))).toBe("Add");
    expect(objectiveText(detail({ objective_text: null, lesson_objective_id: "o1" }))).toBe("o1");
    expect(objectiveText(detail({ objective_text: null, lesson_objective_id: null }))).toBe("—");
  });

  it("describes a figure with its caption or a default", () => {
    expect(figureAlt("Cell")).toBe("Cell");
    expect(figureAlt(null)).toBe("Cited textbook figure");
  });

  it("brackets the source record id only when there is one", () => {
    expect(citedSourceSuffix(detail({ source_record_id: "r1" }))).toBe("(r1)");
    expect(citedSourceSuffix(detail({ source_record_id: null }))).toBe("");
  });

  it("says when the source snippet is missing", () => {
    expect(sourceExcerptText(detail({ source_excerpt: null }))).toMatch(/unavailable/);
    expect(sourceExcerptText(detail({ source_excerpt: "x" }))).toBe("x");
  });

  it("labels queue items with fallbacks", () => {
    expect(queueItemObjective(queueItem({ objective_text: null }))).toBe("Objective —");
    expect(queueItemSourceRef(queueItem({ source_ref: null }))).toBe("—");
    expect(queueItemSourceRef(queueItem({ source_ref: "p4" }))).toBe("p4");
  });
});
