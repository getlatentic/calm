import type { EvaluationPacket } from "./experiments";

/** Conditions whose pack has a dedicated researcher preview route. */
const PREVIEWABLE = new Set(["C0", "C1", "C2", "C3"]);

const SHORT_ID_LIMIT = 18;

export type PacketRow = {
  conditionCode: null | string;
  focalCaseType: null | string;
  packetCode: string;
  packetId: string;
  previewHref: null | string;
  shortId: string;
  status: string;
};

/** Friendly truncation of an id like `EPK-xxxxxxxx…` (the full id stays in the title). */
export function shortId(id: string): string {
  if (id.length <= SHORT_ID_LIMIT) {
    return id;
  }
  return `${id.slice(0, 10)}…${id.slice(-4)}`;
}

/** The condition and focal case a packet rates, read from its `export_refs`. */
function readExportRefs(refs: null | Record<string, unknown> | undefined) {
  if (!refs || typeof refs !== "object") {
    return { conditionCode: null, focalCaseType: null };
  }
  const conditionCode = typeof refs.condition_code === "string" ? refs.condition_code : null;
  const focalCaseType = typeof refs.focal_case_type === "string" ? refs.focal_case_type : null;
  return { conditionCode, focalCaseType };
}

function previewHref(base: string | undefined, conditionCode: null | string): null | string {
  if (!base || !conditionCode) {
    return null;
  }
  if (!PREVIEWABLE.has(conditionCode.toUpperCase())) {
    return null;
  }
  return `${base}/${conditionCode.toLowerCase()}`;
}

/** One table row per packet: its names, its condition and focal case, and where its pack previews. */
export function packetRow(packet: EvaluationPacket, experimentBaseHref: string | undefined): PacketRow {
  const { conditionCode, focalCaseType } = readExportRefs(packet.export_refs);
  return {
    packetId: packet.packet_id,
    packetCode: packet.packet_code,
    status: packet.status,
    shortId: shortId(packet.packet_id),
    conditionCode,
    focalCaseType,
    previewHref: previewHref(experimentBaseHref, conditionCode),
  };
}
