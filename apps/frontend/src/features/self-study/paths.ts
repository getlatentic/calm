/** The public address of self-study pages. The API keeps its own `/self-study` prefix. */
export const TRY_HOME = "/try";

/** Where a session opens; a guided one offers recorded gaze as its single next step. */
export const sessionPath = (sessionId: string, guided = false) =>
  `${TRY_HOME}/${sessionId}${guided ? "?guided=1" : ""}`;
