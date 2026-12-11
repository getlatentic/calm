import { expect, it } from "vitest";

import { frameOf, hasPanel } from "./pagesWithPanel";

it("fills the frame for the class landing and a lesson's home", () => {
  expect(hasPanel("/app/lessons")).toBe(true);
  expect(hasPanel("/app/lessons/abc")).toBe(true);
});

it("pads the forms that reuse a plan or a note", () => {
  expect(hasPanel("/app/lessons/abc/evidence")).toBe(true);
  expect(hasPanel("/app/lessons/abc/evidence/S-1")).toBe(true);
  expect(hasPanel("/app/lessons/abc/plan/new")).toBe(true);
  expect(hasPanel("/app/lessons/abc/plan/import")).toBe(false);
  expect(hasPanel("/app/lessons/abc/plan/write")).toBe(false);
  expect(hasPanel("/app/lessons/abc/reuse-plan")).toBe(false);
  expect(hasPanel("/app/lessons/abc/reuse-note")).toBe(false);
});

it("fills the frame for an opened plan, not for the generator or manual entry", () => {
  expect(hasPanel("/app/lesson-plan/LP-1")).toBe(true);
  expect(hasPanel("/app/lesson-plan/new")).toBe(false);
  expect(hasPanel("/app/lesson-plan/manual")).toBe(false);
});

it("fills the frame for a material", () => {
  expect(hasPanel("/app/content/C-1")).toBe(true);
  expect(hasPanel("/app/pack-reviews/A-1")).toBe(true);
  expect(hasPanel("/app/pack-reviews")).toBe(true);
});

it("fills the frame for the class's learners and one learner, not for the form to add one", () => {
  expect(hasPanel("/app/learners")).toBe(true);
  expect(hasPanel("/app/learners/ST-1")).toBe(true);
  expect(hasPanel("/app/learners/ST-1/progress")).toBe(true);
  expect(hasPanel("/app/learners/ST-1/elsewhere")).toBe(false);
  expect(hasPanel("/app/learners/new")).toBe(false);
});

it("pads the pages that have no panel yet", () => {
  expect(hasPanel("/app/lesson-plan")).toBe(false);
});

it("a lesson's chat, about its plan or a material, fills the frame alone", () => {
  expect(frameOf("/app/lessons/abc/chat")).toBe("full");
  expect(frameOf("/app/lessons/abc/chat/slide-deck")).toBe("full");
  expect(frameOf("/app/lessons/abc")).toBe("panel");
  expect(frameOf("/app/lesson-plan")).toBe("padded");
});

it("the chats about a whole lesson fill the frame and carry their own header", () => {
  expect(frameOf("/app/lessons/abc/chats")).toBe("own-header");
  expect(frameOf("/app/lessons/abc/chats/RVT-1")).toBe("own-header");
});
