import { ArrowUpRightIcon } from "lucide-react";

import { OPEN_DATA_URL } from "@/shared/brand/brand";
import { Section } from "@/shared/components/site/Section";
import { Link } from "@/shared/router";
import { Card } from "@/shared/components/ui/card";
import { buttonVariants } from "@/shared/components/ui/button";

/**
 * Part 1 of the study: every answered rating (1,212 of 1,224 cells) from the canonical results
 * workbook, sheet 10_P1_Raw. A rating counts when it is 4 or 5 on the 1 to 5 scale.
 */
const RATINGS = 1212;
const RATED_HIGH = "90.8%";
const CRITERIA = [
  { name: "Matches the curriculum objective", share: 92.1 },
  { name: "Follows the teacher's lesson plan", share: 87.4 },
  { name: "Instructional quality", share: 92.8 },
];

export function StudyTeaser() {
  return (
    <Section
      title="Tested and evaluated by experts"
      lede="Four expert raters scored CALM's revision notes for six Mathematics lessons on each criterion, from 1 to 5."
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <Card data-reveal className="p-8 shadow-(--shadow)">
          <p
            data-count={RATED_HIGH}
            className="font-serif text-[64px] font-semibold leading-none tracking-[-0.02em] text-(--ink)"
          >
            {RATED_HIGH}
          </p>
          <p className="mt-3 text-lg text-(--ink)">rated 4 or 5 out of 5</p>
          <p className="mt-1 text-sm text-(--ink-2)">
            across{" "}
            <span className="font-semibold text-(--ink)">
              {RATINGS.toLocaleString("en")}
            </span>{" "}
            expert ratings
          </p>
          <p className="mt-6 border-t border-(--line) pt-4 text-sm text-(--ink-2)">
            6 lessons · 9 learners · 4 expert raters
          </p>
        </Card>
        <ul
          data-reveal
          className="flex flex-col justify-center gap-6 rounded-2xl border border-(--line) bg-(--surface) p-8 shadow-(--shadow)"
        >
          {CRITERIA.map((criterion) => (
            <li key={criterion.name} data-testid="criterion-score">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-[15px] font-semibold text-(--ink)">
                  {criterion.name}
                </span>
                <span className="font-serif text-xl font-semibold text-(--ink)">
                  {criterion.share}%
                </span>
              </div>
              <div
                aria-hidden="true"
                className="mt-2 h-2 overflow-hidden rounded-full bg-(--sunken)"
              >
                <span
                  data-bar
                  className="block h-full origin-left rounded-full bg-(--accent)"
                  style={{ width: `${criterion.share}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/study"
          className={buttonVariants({ size: "lg" })}
        >
          Read the study
        </Link>
        <a
          href={OPEN_DATA_URL}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ size: "lg", variant: "outline" })}
        >
          Open data
          <ArrowUpRightIcon aria-hidden="true" className="size-4" />
        </a>
      </div>
    </Section>
  );
}
