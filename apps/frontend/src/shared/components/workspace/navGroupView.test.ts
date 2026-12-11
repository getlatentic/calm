import { HouseIcon } from "lucide-react";
import { describe, expect, it } from "vitest";

import { groupViews } from "./navGroupView";

const items = [{ label: "Plan" }];

describe("groupViews", () => {
  it("folds a folded group that has a heading", () => {
    const [view] = groupViews([{ heading: "Archive", items, folded: true }]);
    expect(view).toMatchObject({ kind: "folded", key: "Archive" });
  });

  it("opens a folded group that has no heading", () => {
    const [view] = groupViews([{ items, folded: true }]);
    expect(view).toMatchObject({ kind: "open", key: 0, hasHeading: false });
  });

  it("keys an open group by its heading, else by its position", () => {
    const views = groupViews([{ heading: "Classes", items }, { items }]);
    expect(views[0]).toMatchObject({ kind: "open", key: "Classes", hasHeading: true });
    expect(views[1]).toMatchObject({ kind: "open", key: 1, hasHeading: false });
  });

  it("keeps a group on the rail only when every row has an icon", () => {
    const [pages, lessons] = groupViews([
      { items: [{ label: "Home", icon: HouseIcon }] },
      { heading: "This week", items: [{ label: "Home", icon: HouseIcon }, { label: "Fractions" }] },
    ]);
    expect(pages).toMatchObject({ onRail: true });
    expect(lessons).toMatchObject({ onRail: false });
  });
});
