/** The public address of self-study pages. The API keeps its own `/self-study` prefix. */
export const TRY_HOME = "/try";
/** The scripted look-away test for measuring the panel's accuracy. Not linked from the site. */
export const LOOK_AWAY_TEST = `${TRY_HOME}/look-away-test`;

/** Where a session opens; a guided one offers recorded gaze as its single next step. */
export const sessionPath = (sessionId: string, guided = false) =>
  `${TRY_HOME}/${sessionId}${guided ? "?guided=1" : ""}`;
