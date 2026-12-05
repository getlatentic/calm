import { describe, expect, it } from "vitest";

import { commentSummary, formatSavedLabel, saveFooter } from "./ratingSave";

const facts = {
  canSave: true,
  blockedMessage: "Blocked",
  hasSavedRating: false,
  hasUnsavedChanges: false,
  hasNextPacket: false,
  lastSavedAt: null,
};

describe("commentSummary", () => {
  it("names the empty label when no field has text", () => {
    expect(commentSummary({ strengths: "  ", concerns: undefined }, "Optional")).toBe("Optional");
  });

  it("counts the fields with text, singular and plural", () => {
    expect(commentSummary({ strengths: "a" }, "Optional")).toBe("1 comment field added");
    expect(commentSummary({ strengths: "a", recommendation: "b" }, "Optional")).toBe(
      "2 comment fields added"
    );
  });
});

describe("formatSavedLabel", () => {
  it("says nothing was saved without a timestamp", () => {
    expect(formatSavedLabel(null)).toBe("No changes saved yet");
  });

  it("names the time of the save", () => {
    expect(formatSavedLabel("2026-09-27T10:00:00Z")).toMatch(/^Saved at \d/);
  });
});

describe("saveFooter", () => {
  it("offers save, and no next note, before the first save", () => {
    const footer = saveFooter(facts);
    expect(footer.showSave).toBe(true);
    expect(footer.showNext).toBe(false);
    expect(footer.status).toBe("No changes saved yet");
  });

  it("names the save button for what it does next", () => {
    expect(saveFooter(facts).saveLabel).toBe("Save rating");
    expect(saveFooter({ ...facts, hasNextPacket: true }).saveLabel).toBe(
      "Save & open next revision note"
    );
  });

  it("explains what blocks saving before anything else", () => {
    const footer = saveFooter({ ...facts, canSave: false, hasUnsavedChanges: true });
    expect(footer.status).toBe("Blocked");
  });

  it("offers the next note, not save, once saved and clean", () => {
    const footer = saveFooter({ ...facts, hasSavedRating: true, hasNextPacket: true });
    expect(footer.showSave).toBe(false);
    expect(footer.showNext).toBe(true);
    expect(footer.status).toBe("This rating is saved. Open the next revision note when you are ready.");
  });

  it("offers save and save-and-next when a saved rating is edited", () => {
    const footer = saveFooter({
      ...facts,
      hasSavedRating: true,
      hasUnsavedChanges: true,
      hasNextPacket: true,
    });
    expect(footer.showSave).toBe(true);
    expect(footer.showNext).toBe(false);
    expect(footer.status).toBe("Unsaved changes");
  });

  it("shows the save time when saved, clean and there is no next note", () => {
    const footer = saveFooter({
      ...facts,
      hasSavedRating: true,
      lastSavedAt: "2026-09-27T10:00:00Z",
    });
    expect(footer.showSave).toBe(false);
    expect(footer.status).toMatch(/^Saved at /);
  });
});
