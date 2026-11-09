// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { SettingsPage } from "./SettingsPage";

const state = vi.hoisted(() => ({
  switchMaterial: vi.fn(),
  switchReplay: vi.fn(),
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
    switchMaterial: state.switchMaterial,
    switchReplay: state.switchReplay,
  }),
}));

afterEach(() => {
  cleanup();
  state.switchMaterial.mockClear();
  state.switchReplay.mockClear();
});

it("lists each optional material, on or off", () => {
  render(<SettingsPage />);

  expect(
    screen.getByRole("switch", { name: "Slides" }).getAttribute("aria-checked"),
  ).toBe("false");
  expect(
    screen
      .getByRole("switch", { name: "Exam questions" })
      .getAttribute("aria-checked"),
  ).toBe("true");
  expect(
    screen.getByText("Off. It is not offered on your lessons."),
  ).toBeTruthy();
});

it("turns a material on from its switch", () => {
  render(<SettingsPage />);

  fireEvent.click(screen.getByRole("switch", { name: "Slides" }));

  expect(state.switchMaterial).toHaveBeenCalledWith({
    type: "slide-deck",
    enabled: true,
  });
});

it("turns the playback of recorded runs on from its own switch", () => {
  render(<SettingsPage />);

  fireEvent.click(
    screen.getByRole("switch", { name: "Play back recorded runs" }),
  );

  expect(state.switchReplay).toHaveBeenCalledWith(true);
});
