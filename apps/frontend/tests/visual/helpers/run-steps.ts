import type { Locator, Page } from "@playwright/test";

import type { Step, Target } from "../data/interactions";

import { clickReadOnly } from "./read-only";

export type Capture = (state: string, fit: boolean) => Promise<void>;

const locate = (page: Page, target: Target): Locator =>
  ("button" in target
    ? page.getByRole("button", { name: target.button })
    : page.getByText(target.text, { exact: true })
  )
    .filter({ visible: true })
    .first();

export async function runStep(page: Page, step: Step, capture: Capture): Promise<void> {
  if ("click" in step) {
    return clickReadOnly(locate(page, step.click));
  }
  if ("hover" in step) {
    return locate(page, step.hover).hover();
  }
  if ("press" in step) {
    return page.keyboard.press(step.press);
  }
  return capture(step.capture, step.fit ?? false);
}

/** Runs the steps in order; a step starts only after the one before it has finished. */
export const runSteps = (page: Page, steps: readonly Step[], capture: Capture): Promise<void> =>
  steps.reduce<Promise<void>>((done, step) => done.then(() => runStep(page, step, capture)), Promise.resolve());
