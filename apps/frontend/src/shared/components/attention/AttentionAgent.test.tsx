// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { AgentNote } from "@/shared/lib/attention/noteLesson";

import { noteToManifest } from "@/shared/lib/attention/noteLesson";

import { AttentionAgent } from "./AttentionAgent";

const camera = vi.hoisted(() => ({ started: 0 }));
vi.mock("@/shared/lib/gaze/webgazerSensor", () => ({
  CameraError: function CameraError() {},
  WebGazerSensor: function WebGazerSensor() {
    camera.started += 1;
  },
}));

function FakeResizeObserver() {
  return { observe: () => undefined, disconnect: () => undefined };
}

const note: AgentNote = {
  artefact_id: "art-1",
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
      title: "Try it",
      blocks: [{ type: "practice", id: "p1", question: "What is 1/2 of 8?", answer: "4" }],
    },
  ],
};

beforeEach(() => {
  localStorage.clear();
  camera.started = 0;
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function showAgent(onGoToSection = vi.fn()) {
  const content = { current: document.createElement("div") };
  render(
    <AttentionAgent
      content={content}
      currentSectionId="a"
      learnerKey="ada"
      manifest={noteToManifest(note)}
      onGoToSection={onGoToSection}
    />,
  );
  return onGoToSection;
}

async function startWithoutCamera() {
  fireEvent.click(screen.getByRole("button", { name: "Set up" }));
  fireEvent.click(await screen.findByRole("button", { name: "Continue without camera" }));
  fireEvent.click(await screen.findByRole("button", { name: "Start reading" }));
  await screen.findByText(/On · No camera/);
}

it("is off until the learner sets it up, and the camera is not touched without their choice", () => {
  showAgent();
  expect(screen.getByText("Optional. Helps you notice when your attention drifts.")).toBeTruthy();
  expect(screen.queryByTestId("self-caught")).toBeNull();
  expect(camera.started).toBe(0);
});

it("will not turn the camera on until the learner says they are an adult", async () => {
  showAgent();
  fireEvent.click(screen.getByRole("button", { name: "Set up" }));
  fireEvent.click(await screen.findByRole("button", { name: "Use my camera" }));
  expect(camera.started).toBe(0);
  expect(screen.getByRole("alert").textContent).toContain("Tick this first");
});

it("runs without a camera: a reported drift offers support from the note, and a reread sends the learner back", async () => {
  const onGoToSection = showAgent();
  await startWithoutCamera();

  fireEvent.click(screen.getByTestId("self-caught"));
  await screen.findByRole("heading", { name: "What would you like to do next?" });
  expect(screen.getByRole("button", { name: /Reread “Review”/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: /A practice question/ })).toBeTruthy();
  // The noticing pause is offered only after repeated reports of drift the learner had not noticed.
  expect(screen.queryByRole("button", { name: /Notice where your attention goes/ })).toBeNull();
  expect(screen.getByRole("button", { name: /Continue/ })).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: /Reread “Review”/ }));
  expect(onGoToSection).toHaveBeenCalledWith("a");
});

it("keeps what it learned on this device under the learner's own key", async () => {
  showAgent();
  await startWithoutCamera();
  fireEvent.click(screen.getByTestId("self-caught"));
  await screen.findByRole("heading", { name: "What would you like to do next?" });
  await waitFor(() =>
    expect(JSON.parse(localStorage.getItem("calm:attention:profile:ada") ?? "{}")).toMatchObject({ selfCaught: 1 }),
  );
  expect(localStorage.getItem("calm:attention:profile:bo")).toBeNull();
});

it("ends with a summary the learner can read, and offers nothing it has no history for", async () => {
  showAgent();
  await startWithoutCamera();
  fireEvent.click(screen.getByRole("button", { name: "End session" }));
  const review = await screen.findByTestId("session-review");
  expect(review.textContent).toContain("moments you marked");
  expect(review.textContent).toContain("You carried on with the note.");
  expect(screen.queryByRole("region", { name: "Suggestions for next time" })).toBeNull();
});

it("plays recorded gaze without touching the camera, and says it is a recording", async () => {
  showAgent();
  fireEvent.click(screen.getByRole("button", { name: "Set up" }));
  fireEvent.click(await screen.findByTestId("recorded-gaze"));
  expect(await screen.findByText(/plays a recording, not your camera/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Start reading" }));
  await screen.findByText(/On · Recorded gaze, not your camera/);
  expect(camera.started).toBe(0);
});
