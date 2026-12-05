import { describe, expect, it } from "vitest";

import { materialState } from "./materialState";

describe("materialState", () => {
  it("is a draft until a version is approved", () => {
    expect(materialState({ approvedVersion: null, newestVersion: 2 })).toBe("v2 · draft");
  });

  it("says a newer version waits", () => {
    expect(materialState({ approvedVersion: 1, newestVersion: 3 })).toBe("v1 approved · v3 waiting");
  });

  it("is approved when the newest is the approved one", () => {
    expect(materialState({ approvedVersion: 2, newestVersion: 2 })).toBe("v2 approved");
  });
});
