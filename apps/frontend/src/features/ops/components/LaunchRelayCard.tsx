import { Card } from "@/shared/components/ui/Card";

import type { LaunchRelayStatus } from "../api";
import { readRelayLiveness } from "../services/relayLiveness";

const TONE_DOT = {
  ok: "bg-(--success-ink)",
  warn: "bg-(--accent)",
  danger: "bg-(--danger-ink)",
} as const;

const TONE_TEXT = {
  ok: "text-(--ink)",
  warn: "text-(--ink)",
  danger: "text-(--danger-ink)",
} as const;

/**
 * Whether launches are reaching the worker at all.
 *
 * A launch commits its dispatch intent and publishes nothing, so `ptt-relay.timer` is the
 * only thing that turns it into a Celery message. Without this card a stopped timer is
 * invisible until a teacher notices a pack that never generated.
 *
 * Ages are measured from `fetchedAt` rather than the current instant, so the card reads as
 * of the poll that produced it instead of drifting between renders.
 */
export function LaunchRelayCard({
  relay,
  fetchedAt,
}: {
  relay: LaunchRelayStatus;
  fetchedAt: number;
}) {
  const liveness = readRelayLiveness(relay, fetchedAt);

  return (
    <Card padding="md" className="space-y-2">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-(--muted)">
        Launch relay
      </h2>
      <div className="flex items-center gap-2 text-sm">
        <span className={`inline-block h-2 w-2 rounded-full ${TONE_DOT[liveness.tone]}`} />
        <span className={`font-medium ${TONE_TEXT[liveness.tone]}`}>{liveness.headline}</span>
      </div>
      <p className="text-sm text-(--muted)">{liveness.detail}</p>
    </Card>
  );
}
