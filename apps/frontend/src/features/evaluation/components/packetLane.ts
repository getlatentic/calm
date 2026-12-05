import type { RaterPacket } from "../hooks/useRaterPacket";
import type { EvaluationHypothesis } from "../types";

/** Where a packet sits in its lane and how to leave it: what the shell, rail and drawer show. */
export type PacketLane = {
  hypothesis: EvaluationHypothesis;
  packetCode: string;
  packetPosition: number | null;
  queueLength: number;
  backHref: string;
};

export function packetLane(packet: RaterPacket): PacketLane {
  return {
    hypothesis: packet.hypothesis,
    packetCode: packet.detail.packet_code,
    packetPosition: packet.position.packetPosition,
    queueLength: packet.position.queueLength,
    backHref: packet.backHref,
  };
}
