export type FocusSource = "camera" | "recorded";

const OPTIONS: { body: string; isDefault: boolean; source: FocusSource; title: string }[] = [
  {
    source: "camera",
    isDefault: true,
    title: "Live camera",
    body: "It estimates the part of the lesson on which you’re looking and thus it may detect if you’re gazing elsewhere. It only uses these numbers, on this device, and doesn’t save any video. Only for adults.",
  },
  {
    source: "recorded",
    isDefault: false,
    title: "Recorded gaze",
    body: "It replays a recorded session of someone looking at the lesson and gazing elsewhere. Your camera stays off.",
  },
];

/** The ways to follow gaze, with the picked one marked. */
export const focusChoices = (source: FocusSource) =>
  OPTIONS.map((option) => ({ ...option, selected: source === option.source }));

/** What "Start studying" does: open the recorded gaze, open the camera once an adult ticked the box, or point to the box. */
export type FocusStart = "askAdult" | "camera" | "recorded";

export function resolveFocusStart(source: FocusSource, adult: boolean): FocusStart {
  if (source === "recorded") {
    return "recorded";
  }
  return adult ? "camera" : "askAdult";
}

/** The adult box is flagged missing once Start was pressed on the camera choice without it ticked. */
export const adultTickMissing = (source: FocusSource, nudged: boolean, adult: boolean) =>
  source === "camera" && nudged && !adult;
