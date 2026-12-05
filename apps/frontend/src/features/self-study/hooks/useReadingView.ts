import { useRef } from "react";

import type { StudySession } from "@/features/self-study/api/selfStudy";

import { canRefocus, checkinHeading } from "@/features/self-study/services/readingScreen";

import { answerRows, sectionName, START_LABEL } from "../components/checkin/copy";
import { useLessonReading } from "./useLessonReading";
import { useReadingActions } from "./useReadingActions";

/** Everything the reading screen draws from: the refs its panes hang on, the reading state and actions, and what the check-in says. */
export function useReadingView(session: StudySession, guided: boolean) {
  const view = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const panelBox = useRef<HTMLDivElement>(null);
  const chat = useRef<HTMLElement>(null);
  const launcher = useRef<HTMLDivElement>(null);
  const data = useRef<HTMLElement>(null);
  const reading = useLessonReading(session, guided, { view, pane, chat, data });
  const actions = useReadingActions(reading);
  const { state, checkins, openCheckin, sectionIds } = reading;

  return {
    viewRef: view,
    paneRef: pane,
    panelRef: panelBox,
    chatRef: chat,
    launcherRef: launcher,
    dataRef: data,
    reading,
    actions,
    refocusable: canRefocus(state),
    replay: state.sensor.kind === "replay",
    reflecting: state.overlay?.kind === "reflection",
    heading: checkinHeading(START_LABEL[reading.stepStart], checkins.length, openCheckin !== null),
    rows: openCheckin === null ? [] : answerRows(openCheckin),
    where: sectionName(sectionIds, openCheckin?.sectionId ?? null),
  };
}
