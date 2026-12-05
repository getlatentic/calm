import { describe, expect, it } from "vitest";

import type { EvaluationPacket } from "./experiments";

import { packetRow, shortId } from "./packetRow";

const packet = (export_refs: null | Record<string, unknown>) =>
  ({ packet_id: "EPK-123", packet_code: "P1", status: "ready", export_refs }) as EvaluationPacket;

describe("shortId", () => {
  it("keeps short ids and truncates long ones", () => {
    expect(shortId("EPK-123")).toBe("EPK-123");
    expect(shortId("EPK-0123456789abcdefgh")).toBe("EPK-012345…efgh");
  });
});

describe("packetRow", () => {
  it("links a previewable condition under the base href", () => {
    const row = packetRow(packet({ condition_code: "C1", focal_case_type: "weak" }), "/r/e1");
    expect(row.previewHref).toBe("/r/e1/c1");
    expect(row.conditionCode).toBe("C1");
    expect(row.focalCaseType).toBe("weak");
  });

  it("has no link without a base, a condition, or a previewable condition", () => {
    expect(packetRow(packet({ condition_code: "C1" }), undefined).previewHref).toBeNull();
    expect(packetRow(packet({}), "/r/e1").previewHref).toBeNull();
    expect(packetRow(packet({ condition_code: "C9" }), "/r/e1").previewHref).toBeNull();
  });

  it("ignores missing or non-string refs", () => {
    expect(packetRow(packet(null), "/r").conditionCode).toBeNull();
    expect(packetRow(packet({ condition_code: 3 }), "/r").conditionCode).toBeNull();
  });
});
