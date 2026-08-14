import { describe, expect, it } from "vitest";

import type { LaunchRelayStatus } from "../api";
import { readRelayLiveness } from "./relayLiveness";

const NOW = Date.parse("2026-08-14T12:00:00Z");

function status(overrides: Partial<LaunchRelayStatus> = {}): LaunchRelayStatus {
  return {
    last_success_at: null,
    last_error_at: null,
    oldest_pending_age_seconds: null,
    ...overrides,
  };
}

function agoIso(seconds: number): string {
  return new Date(NOW - seconds * 1000).toISOString();
}

describe("readRelayLiveness", () => {
  it("reads a recent pass with an empty outbox as healthy", () => {
    const liveness = readRelayLiveness(status({ last_success_at: agoIso(5) }), NOW);

    expect(liveness.state).toBe("healthy");
    expect(liveness.tone).toBe("ok");
    expect(liveness.detail).toContain("Nothing is waiting");
  });

  it("separates a stopped timer from a failing relay", () => {
    const stopped = readRelayLiveness(
      status({ last_success_at: agoIso(3 * 3600), oldest_pending_age_seconds: 7200 }),
      NOW,
    );
    const failing = readRelayLiveness(
      status({
        last_success_at: agoIso(3600),
        last_error_at: agoIso(5),
        oldest_pending_age_seconds: 1800,
      }),
      NOW,
    );

    expect(stopped.state).toBe("stalled");
    expect(failing.state).toBe("failing");
  });

  it("treats a relay that has never completed a pass as down", () => {
    const liveness = readRelayLiveness(status({ oldest_pending_age_seconds: 60 }), NOW);

    expect(liveness.state).toBe("never-run");
    expect(liveness.tone).toBe("danger");
  });

  it("warns while the relay is up but a launch is still queued behind it", () => {
    const liveness = readRelayLiveness(
      status({ last_success_at: agoIso(5), oldest_pending_age_seconds: 120 }),
      NOW,
    );

    expect(liveness.state).toBe("healthy");
    expect(liveness.tone).toBe("warn");
    expect(liveness.detail).toContain("2m");
  });
});
