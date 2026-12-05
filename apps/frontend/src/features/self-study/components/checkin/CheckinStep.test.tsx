import type { Session } from "@calm/attention";

// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";

import { strategyInNote } from "@/features/self-study/hooks/useReadingCompanion";
import { readCheckins } from "@/shared/lib/attention/checkinRecords";
import { createAttentionAgent } from "@/shared/lib/attention/createAttentionAgent";
import { noteToManifest } from "@/shared/lib/attention/noteLesson";

import { CheckinStep } from "./CheckinStep";

const manifest = noteToManifest({
  artefact_id: "note-1",
  plan_version_id: "plan-1",
  subtopic: "Fractions",
  steps: [
    {
      step_id: "a",
      title: "Review",
      blocks: [{ type: "explanation", id: "e1", content: "A fraction is part of a whole." }],
    },
    {
      step_id: "b",
      title: "Example",
      blocks: [
        {
          type: "worked_example",
          id: "w1",
          problem: "Compare 2/3 and 3/4.",
          steps: [{ label: "Step 1", content: "Use twelfths." }],
          final_answer: "3/4 is greater.",
        },
      ],
    },
  ],
});

beforeEach(() => localStorage.clear());

/** A session reading the note with no sensor, as a learner who asked for help would have. */
function readingSession(): Session {
  const { session } = createAttentionAgent(manifest, "test-learner");
  session.begin();
  session.declineSensor();
  session.startLesson();
  return session;
}

function draw(session: Session) {
  const { overlay } = session.getState();
  if (overlay === null) {
    return null;
  }
  return render(
    <CheckinStep
      context={{ label: "Refocus 1", rows: [], where: null, sectionIds: ["a", "b"] }}
      overlay={overlay}
      session={session}
    />,
  );
}

it("asking for help offers what the note holds, and tapping one applies it at once", () => {
  const session = readingSession();
  session.selfCaught();
  draw(session);

  expect(screen.getByText("What would help you get back to studying?")).toBeTruthy();
  fireEvent.click(screen.getByText("Show me a worked example"));

  const chosen = session.recorder.events.filter((event) => event.kind === "strategy_selected");
  expect(chosen).toHaveLength(1);
  expect(session.getState().overlay).toBeNull();
});

it("the chosen example is marked in its section until the learner says they have finished it", () => {
  const session = readingSession();
  session.selfCaught();
  const { overlay } = session.getState();
  if (overlay?.kind !== "support") {
    throw new Error("expected support options");
  }
  const workedExample = overlay.options.find((option) => option.support === "worked_example");
  if (workedExample === undefined) {
    throw new Error("expected a worked-example option");
  }
  session.chooseSupport(workedExample);

  const latest = () => readCheckins(session.recorder.events).done.at(-1);
  expect(strategyInNote(latest(), manifest, false)).toMatchObject({
    support: "worked_example",
    sectionId: "b",
    finished: false,
  });

  session.finishStrategy();
  expect(session.getState().overlay?.kind).toBe("reflection");
  draw(session);
  fireEvent.click(screen.getByText("Yes"));
  expect(latest()?.outcome).toMatchObject({ kind: "chose", helped: "yes" });
  expect(strategyInNote(latest(), manifest, false)?.finished).toBe(true);
});
