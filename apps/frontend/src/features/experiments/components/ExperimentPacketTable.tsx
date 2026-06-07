"use client";

import { EvaluationPacket } from "../lib/experiments";

type ExperimentPacketTableProps = {
  packets: EvaluationPacket[];
};

/**
 * Pull the bits of `export_refs` a researcher actually wants at a glance —
 * which condition this packet rates and (for H2) which focal case it
 * belongs to. The raw blob can carry other keys; we tolerate that by only
 * reading what we need.
 */
function readExportRefs(refs: Record<string, unknown> | null | undefined): {
  conditionCode: string | null;
  focalCaseType: string | null;
} {
  if (!refs || typeof refs !== "object") {
    return { conditionCode: null, focalCaseType: null };
  }
  const conditionCode =
    typeof refs.condition_code === "string" ? refs.condition_code : null;
  const focalCaseType =
    typeof refs.focal_case_type === "string" ? refs.focal_case_type : null;
  return { conditionCode, focalCaseType };
}

/** Friendly truncation of an id like `EPK-xxxxxxxx…` (full id available via `title`). */
function shortId(id: string): string {
  if (id.length <= 18) return id;
  return `${id.slice(0, 10)}…${id.slice(-4)}`;
}

/**
 * Renders evaluation packets exported for the selected execution.
 *
 * Replaces the previous "Research refs" column (which dumped a raw JSON
 * blob into the cell) with structured chips for the two fields researchers
 * actually scan: condition code and focal-case type.
 */
export function ExperimentPacketTable({ packets }: ExperimentPacketTableProps) {
  if (packets.length === 0) {
    return (
      <p className="text-sm text-[color:var(--muted)]">
        No packets have been exported for this execution yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-y-2 text-left text-sm">
        <thead className="text-[color:var(--muted)]">
          <tr>
            <th className="px-3 py-2">Packet</th>
            <th className="px-3 py-2">Status</th>
            <th className="px-3 py-2">Condition</th>
            <th className="px-3 py-2">Focal case</th>
            <th className="px-3 py-2">Primary run</th>
          </tr>
        </thead>
        <tbody>
          {packets.map((packet) => {
            const refs = readExportRefs(packet.export_refs);
            return (
              <tr key={packet.packet_id} className="bg-(--surface)">
                <td className="px-3 py-3">
                  <div
                    className="font-semibold text-[color:var(--ink)]"
                    title={packet.packet_id}
                  >
                    {packet.packet_code}
                  </div>
                  <div
                    className="font-mono text-xs text-[color:var(--muted)]"
                    title={packet.packet_id}
                  >
                    {shortId(packet.packet_id)}
                  </div>
                </td>
                <td className="px-3 py-3 text-[color:var(--muted)]">{packet.status}</td>
                <td className="px-3 py-3">
                  {refs.conditionCode ? (
                    <span className="rounded-none bg-(--accent-soft) px-2.5 py-1 text-xs font-semibold text-(--accent-deep)">
                      {refs.conditionCode}
                    </span>
                  ) : (
                    <span className="text-[color:var(--muted)]">—</span>
                  )}
                </td>
                <td className="px-3 py-3">
                  {refs.focalCaseType ? (
                    <span className="rounded-none border border-(--line) px-2.5 py-1 text-xs font-medium text-[color:var(--ink-2)]">
                      {refs.focalCaseType}
                    </span>
                  ) : (
                    <span className="text-[color:var(--muted)]">—</span>
                  )}
                </td>
                <td
                  className="px-3 py-3 font-mono text-xs text-[color:var(--muted)]"
                  title={packet.primary_condition_run_id}
                >
                  {shortId(packet.primary_condition_run_id)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
