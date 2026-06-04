"use client";

import { EvaluationPacket } from "../lib/experiments";

type ExperimentPacketTableProps = {
  packets: EvaluationPacket[];
};

/** Renders evaluation packets exported for the selected execution. */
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
            <th className="px-3 py-2">Primary run</th>
            <th className="px-3 py-2">Research refs</th>
          </tr>
        </thead>
        <tbody>
          {packets.map((packet) => (
            <tr key={packet.packet_id} className="rounded-2xl bg-(--surface)">
              <td className="px-3 py-3">
                <div className="font-semibold text-[color:var(--ink)]">{packet.packet_code}</div>
                <div className="text-xs text-[color:var(--muted)]">{packet.packet_id}</div>
              </td>
              <td className="px-3 py-3 text-[color:var(--muted)]">{packet.status}</td>
              <td className="px-3 py-3 text-[color:var(--muted)]">
                {packet.primary_condition_run_id}
              </td>
              <td className="px-3 py-3 text-[color:var(--muted)]">
                {packet.export_refs ? JSON.stringify(packet.export_refs) : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
