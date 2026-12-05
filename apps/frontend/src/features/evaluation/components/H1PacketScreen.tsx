import { assertNever } from "@/shared/lib/assertNever";

import type { H1Packet } from "../hooks/useRaterPacket";

import { H1PacketIntro } from "./H1PacketIntro";
import { H1PacketWorkspace } from "./H1PacketWorkspace";
import { packetLane } from "./packetLane";
import { H1DrawerContent } from "./RaterPacketDrawerContent";
import { RaterPacketShell } from "./RaterPacketShell";

function H1PacketStage({ packet }: { packet: H1Packet }) {
  switch (packet.stage) {
    case "intro":
      return <H1PacketIntro packet={packet} />;
    case "review":
      return <H1PacketWorkspace packet={packet} />;
    default:
      return assertNever(packet.stage);
  }
}

/** The lesson-match lane: the brief, then the rubric over one candidate revision note. */
export function H1PacketScreen({ packet }: { packet: H1Packet }) {
  return (
    <RaterPacketShell drawerContent={<H1DrawerContent detail={packet.detail} />} lane={packetLane(packet)}>
      <H1PacketStage packet={packet} />
    </RaterPacketShell>
  );
}
