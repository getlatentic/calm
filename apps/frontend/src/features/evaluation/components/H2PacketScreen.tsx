import { assertNever } from "@/shared/lib/assertNever";

import type { H2Packet } from "../hooks/useRaterPacket";

import { H2PackDialogs } from "./H2PackDialogs";
import { H2PacketIntro } from "./H2PacketIntro";
import { H2RubricForm } from "./H2RubricForm";
import { packetLane } from "./packetLane";
import { H2DrawerContent } from "./RaterPacketDrawerContent";
import { RaterPacketShell } from "./RaterPacketShell";

function H2PacketStage({ packet }: { packet: H2Packet }) {
  const { detail } = packet;
  switch (packet.stage) {
    case "intro":
      return <H2PacketIntro packet={packet} />;
    case "review":
      return (
        <H2RubricForm
          detail={detail}
          isSaving={packet.isSaving}
          nextPacketHref={packet.nextPacketHref}
          onOpenPacketBrief={packet.reopenBrief}
          onSubmit={packet.save}
        />
      );
    default:
      return assertNever(packet.stage);
  }
}

/** The learner-comparison lane: the brief, then the section rubric over the blinded candidates. */
export function H2PacketScreen({ packet }: { packet: H2Packet }) {
  const { detail } = packet;
  return (
    <>
      <RaterPacketShell
        drawerContent={<H2DrawerContent detail={detail} onOpenCandidatePack={packet.openPack} />}
        lane={packetLane(packet)}
      >
        <H2PacketStage packet={packet} />
      </RaterPacketShell>
      <H2PackDialogs detail={detail} openPackId={packet.openPackId} onClose={packet.closePack} />
    </>
  );
}
