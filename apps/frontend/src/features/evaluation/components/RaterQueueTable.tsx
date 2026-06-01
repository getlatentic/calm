"use client";

import Link from "next/link";

import { useDownloadWorksheet } from "../hooks/useEvaluation";
import { EvaluationHypothesis, EvaluationPacketQueueItem } from "../types";

type RaterQueueTableProps = {
  hypothesis: EvaluationHypothesis;
  packets: EvaluationPacketQueueItem[];
  raterId?: string;
};

/** Renders the H1 or H2 packet queue for a named rater, with offline-worksheet download. */
export function RaterQueueTable({ hypothesis, packets, raterId }: RaterQueueTableProps) {
  const download = useDownloadWorksheet(hypothesis, raterId);

  if (packets.length === 0) {
    return (
      <p className="text-sm text-[color:var(--muted)]">
        No {hypothesis} packets are ready for review yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-y-2 text-left text-sm">
        <thead className="text-[color:var(--muted)]">
          <tr>
            <th className="px-3 py-2">Packet</th>
            <th className="px-3 py-2">Progress</th>
            <th className="px-3 py-2">Action</th>
          </tr>
        </thead>
        <tbody>
          {packets.map((packet) => (
            <tr key={packet.evaluation_packet_id} className="rounded-2xl bg-white/90">
              <td className="px-3 py-3">
                <div className="font-semibold text-[color:var(--ink)]">{packet.packet_code}</div>
                <div className="text-xs text-[color:var(--muted)]">{packet.status}</div>
              </td>
              <td className="px-3 py-3">
                <span
                  className={
                    packet.rating
                      ? "inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700"
                      : "inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-700"
                  }
                >
                  {packet.rating ? "Scored" : "Not scored yet"}
                </span>
              </td>
              <td className="px-3 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    className="text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
                    href={`/rater/${hypothesis.toLowerCase()}/${packet.evaluation_packet_id}`}
                  >
                    {packet.rating ? "Review" : "Score"}
                  </Link>
                  <button
                    type="button"
                    onClick={() => download.mutate(packet.evaluation_packet_id)}
                    disabled={!raterId || download.isPending}
                    className="text-sm font-medium text-[color:var(--muted)] transition hover:text-[color:var(--ink)] disabled:opacity-50"
                  >
                    Worksheet PDF
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
