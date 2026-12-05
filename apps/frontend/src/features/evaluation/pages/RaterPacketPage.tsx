import { assertNever } from "@/shared/lib/assertNever";

import type { EvaluationHypothesis } from "../types";

import { H1PacketScreen } from "../components/H1PacketScreen";
import { H2PacketScreen } from "../components/H2PacketScreen";
import {
  PacketLoading,
  PacketMissing,
  RestoringWorkspace,
  SignedOutNotice,
} from "../components/RaterPacketMessages";
import { type RaterPacket, useRaterPacket } from "../hooks/useRaterPacket";

type RaterPacketPageProps = {
  hypothesis: EvaluationHypothesis;
  packetId: string;
};

function PacketScreen({ packet }: { packet: RaterPacket }) {
  switch (packet.hypothesis) {
    case "H1":
      return <H1PacketScreen packet={packet} />;
    case "H2":
      return <H2PacketScreen packet={packet} />;
    default:
      return assertNever(packet);
  }
}

/** Renders one blinded H1 or H2 packet inside the dedicated packet app shell. */
export function RaterPacketPage({ hypothesis, packetId }: RaterPacketPageProps) {
  const view = useRaterPacket(hypothesis, packetId);
  switch (view.status) {
    case "loading":
      return <PacketLoading />;
    case "missing":
      return <PacketMissing backHref={view.backHref} />;
    case "ready":
      return <PacketScreen packet={view.packet} />;
    case "restoring":
      return <RestoringWorkspace />;
    case "signed-out":
      return <SignedOutNotice />;
    default:
      return assertNever(view);
  }
}
