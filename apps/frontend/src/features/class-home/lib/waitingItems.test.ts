import { expect, it } from "vitest";

import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { waitingItems } from "./waitingItems";

const week: WeekRow = {
  id: "w4",
  number: 4,
  title: "Fractions",
  startsOn: null,
  current: false,
  waiting: 2,
  lessons: [
    { id: "a", title: "Equivalent fractions", waiting: "Plan to approve" },
    { id: "b", title: "Mixed numbers", waiting: null },
  ],
};

it("lists the notes to review, then each lesson with something waiting", () => {
  expect(waitingItems([week], 6)).toEqual([
    {
      key: "notes",
      title: "6 personalised notes to review",
      detail: "Each learner sees theirs once you approve it",
      href: "/app/pack-reviews",
    },
    { key: "a", title: "Equivalent fractions", detail: "Plan to approve · Week 4", href: "/app/lessons/a" },
  ]);
  expect(waitingItems([week], 0).map((item) => item.key)).toEqual(["a"]);
});
