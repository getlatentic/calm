// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { SettingsPage } from "./SettingsPage";

const state = vi.hoisted(() => ({
  switchMaterial: vi.fn(),
  switchReplay: vi.fn(),
  addPlugin: vi.fn(),
  library: [
    {
      folder: "flashcards",
      description: "Flashcards on each objective.",
      version: "1.0.0",
      adds: ["Flashcards"],
      installed: false,
    },
    {
      folder: "homework",
      description: "Homework.",
      version: "1.0.0",
      adds: ["Homework"],
      installed: true,
    },
  ],
  preferences: {
    materials: [
      { type: "slide-deck", label: "Slides", enabled: false },
      { type: "exam-questions", label: "Exam questions", enabled: true },
    ],
    replay_runs: false,
  },
}));

vi.mock("./usePreferences", () => ({
  usePreferences: () => ({
    preferences: state.preferences,
    isLoading: false,
    isError: false,
    isSaving: false,
    library: state.library,
    adding: null,
    addFailed: false,
    addPlugin: state.addPlugin,
    switchMaterial: state.switchMaterial,
    switchReplay: state.switchReplay,
  }),
}));

afterEach(() => {
  cleanup();
  state.switchMaterial.mockClear();
  state.switchReplay.mockClear();
  state.addPlugin.mockClear();
});

it("lists each optional material, on or off", () => {
  render(<SettingsPage />);

  expect(screen.getByRole("button", { name: "Turn on Slides" })).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Turn off Exam questions" }),
  ).toBeTruthy();
  expect(screen.getByText("Off: not offered on your lessons")).toBeTruthy();
});

it("turns a material on", () => {
  render(<SettingsPage />);

  fireEvent.click(screen.getByRole("button", { name: "Turn on Slides" }));

  expect(state.switchMaterial).toHaveBeenCalledWith({
    type: "slide-deck",
    enabled: true,
  });
});

it("turns the playback of recorded runs on", () => {
  render(<SettingsPage />);

  fireEvent.click(
    screen.getByRole("button", { name: "Turn on playing back recorded runs" }),
  );

  expect(state.switchReplay).toHaveBeenCalledWith(true);
});

it("offers the plugins on hand that are not added, and adds one", () => {
  render(<SettingsPage />);

  expect(screen.getByText("Flashcards on each objective.")).toBeTruthy();
  expect(screen.queryByText("Homework.")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Add Flashcards" }));

  expect(state.addPlugin).toHaveBeenCalledWith("flashcards");
});
