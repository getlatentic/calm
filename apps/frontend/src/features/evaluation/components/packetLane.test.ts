import { describe, expect, it } from "vitest";

import type { RaterPacket } from "../hooks/useRaterPacket";

import { packetLane } from "./packetLane";

describe("packetLane", () => {
  it("takes the lane, code, queue place and way back from the packet", () => {
    const packet = {
      hypothesis: "H2",
      backHref: "/rate/h2",
      detail: { packet_code: "P-7" },
      position: { packetPosition: 2, queueLength: 5 },
    } as unknown as RaterPacket;
    expect(packetLane(packet)).toEqual({
      hypothesis: "H2",
      packetCode: "P-7",
      packetPosition: 2,
      queueLength: 5,
      backHref: "/rate/h2",
    });
  });
});
