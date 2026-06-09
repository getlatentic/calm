"use client";

import Link from "next/link";

import { EvaluationHypothesis, EvaluationPacketQueueItem } from "../types";

type RaterQueueTableProps = {
  hypothesis: EvaluationHypothesis;
  packets: EvaluationPacketQueueItem[];
};

/** Renders the H1 or H2 packet queue for a named rater. */
export function RaterQueueTable({ hypothesis, packets }: RaterQueueTableProps) {
  if (packets.length === 0) {
    return (
      <p className="text-sm text-[color:var(--muted)]">
        No {hypothesis} revision notes are ready for review yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-y-2 text-left text-sm">
        <thead className="text-[color:var(--muted)]">
          <tr>
            <th className="px-3 py-2">Revision note</th>
            <th className="px-3 py-2">Progress</th>
            <th className="px-3 py-2">Action</th>
          </tr>
        </thead>
        <tbody>
          {packets.map((packet) => (
            <tr key={packet.evaluation_packet_id} className="rounded-2xl bg-(--surface)">
              <td className="px-3 py-3">
                <div className="font-semibold text-[color:var(--ink)]">{packet.packet_code}</div>
                <div className="text-xs text-[color:var(--muted)]">{packet.status}</div>
              </td>
              <td className="px-3 py-3 text-[color:var(--muted)]">
                {packet.rating ? "Scored" : "Not scored yet"}
              </td>
              <td className="px-3 py-3">
                <Link
                  className="text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
                  href={`/research/rater/${hypothesis.toLowerCase()}/${packet.evaluation_packet_id}`}
                >
                  Open
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
