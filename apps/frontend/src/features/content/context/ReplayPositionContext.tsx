import { createContext, ReactNode, useContext, useState } from "react";

/** How far a replay has played and how fast, so coming back to it carries on from there. */
export type ReplayPosition = { shown: number; playing: boolean; speed: 1 | 2 };

/** Replays remembered at once; the one left alone longest is forgotten first. */
export const REMEMBERED = 50;

export type ReplayPositions = {
  recall: (contentId: string) => ReplayPosition | undefined;
  remember: (contentId: string, position: ReplayPosition) => void;
};

/** A position store that holds at most `limit` replays, the most recently kept last. */
export function replayPositions(limit = REMEMBERED): ReplayPositions {
  const kept = new Map<string, ReplayPosition>();
  return {
    recall: (contentId) => kept.get(contentId),
    remember: (contentId, position) => {
      kept.delete(contentId);
      kept.set(contentId, position);
      if (kept.size > limit) kept.delete(kept.keys().next().value as string);
    },
  };
}

const ReplayPositionContext = createContext<ReplayPositions | null>(null);

/** Keeps replay positions for the whole session, above the routes, so leaving a page keeps them. */
export function ReplayPositionProvider({ children }: { children: ReactNode }) {
  const [positions] = useState(() => replayPositions());
  return (
    <ReplayPositionContext value={positions}>{children}</ReplayPositionContext>
  );
}

export function useReplayPositions(): ReplayPositions {
  const positions = useContext(ReplayPositionContext);
  if (!positions) {
    throw new Error("useReplayPositions needs a ReplayPositionProvider");
  }
  return positions;
}
