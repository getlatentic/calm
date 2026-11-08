import { describe, expect, it } from "vitest";

import { replayPositions } from "./ReplayPositionContext";

const at = (shown: number) => ({ shown, playing: true, speed: 1 as const });

describe("replayPositions", () => {
  it("gives back the position kept for a replay, and nothing for one never kept", () => {
    const positions = replayPositions();
    positions.remember("AT-1", at(40));

    expect(positions.recall("AT-1")).toEqual(at(40));
    expect(positions.recall("AT-2")).toBeUndefined();
  });

  it("forgets the replay left alone longest once it holds more than its limit", () => {
    const positions = replayPositions(2);
    positions.remember("AT-1", at(1));
    positions.remember("AT-2", at(2));
    positions.remember("AT-1", at(3));
    positions.remember("AT-3", at(4));

    expect(positions.recall("AT-2")).toBeUndefined();
    expect(positions.recall("AT-1")).toEqual(at(3));
    expect(positions.recall("AT-3")).toEqual(at(4));
  });
});
