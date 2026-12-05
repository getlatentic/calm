import type { useReadingView } from "../hooks/useReadingView";

/** Everything the reading screen draws from: its refs, reading state, actions and check-in text. */
export type ReadingScreen = ReturnType<typeof useReadingView>;
