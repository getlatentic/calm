import type { ReactNode } from "react";

import { ArrowUpRightIcon } from "lucide-react";

import { OPEN_DATA_URL } from "@/shared/brand/brand";
import { Section } from "@/shared/components/site/Section";
import { buttonVariants } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Link } from "@/shared/router";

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

function TeaserGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">{children}</div>;
}

function HeadlineCard({ children }: { children: ReactNode }) {
  return (
    <Card data-reveal className="shadow-(--shadow) [--card-spacing:--spacing(8)]">
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function HeadlineNumber({ children }: { children: string }) {
  return (
    <p
      className="font-serif text-[64px] leading-none font-semibold tracking-[-0.02em] text-foreground"
      data-count={children}
    >
      {children}
    </p>
  );
}

function HeadlineLine({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-lg text-foreground">{children}</p>;
}

function HeadlineCount({ children }: { children: ReactNode }) {
  return <p className="mt-1 text-sm text-muted-foreground">{children}</p>;
}

function HeadlineScope({ children }: { children: ReactNode }) {
  return <p className="mt-6 border-t border-border pt-4 text-sm text-muted-foreground">{children}</p>;
}

function CriteriaList({ children }: { children: ReactNode }) {
  return (
    <ul
      data-reveal
      className="flex flex-col justify-center gap-6 rounded-2xl border border-border bg-card p-8 shadow-(--shadow)"
    >
      {children}
    </ul>
  );
}

function ScoreBar({ share }: { share: number }) {
  return (
    <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
      <span data-bar className="block h-full origin-left rounded-full bg-primary" style={{ width: `${share}%` }} />
    </div>
  );
}

function CriterionRow({ name, share }: { name: string; share: number }) {
  return (
    <li data-testid="criterion-score">
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-[15px] font-semibold text-foreground">{name}</span>
        <span className="font-serif text-xl font-semibold text-foreground">{share}%</span>
      </div>
      <ScoreBar share={share} />
    </li>
  );
}

function TeaserActions({ children }: { children: ReactNode }) {
  return <div className="mt-8 flex flex-wrap gap-3">{children}</div>;
}

export function StudyTeaser() {
  return (
    <Section
      lede="Four expert raters scored CALM's revision notes for six Mathematics lessons on each criterion, from 1 to 5."
      title="Tested and evaluated by experts"
    >
      <TeaserGrid>
        <HeadlineCard>
          <HeadlineNumber>{RATED_HIGH}</HeadlineNumber>
          <HeadlineLine>rated 4 or 5 out of 5</HeadlineLine>
          <HeadlineCount>
            across <span className="font-semibold text-foreground">{RATINGS.toLocaleString("en")}</span> expert ratings
          </HeadlineCount>
          <HeadlineScope>6 lessons · 9 learners · 4 expert raters</HeadlineScope>
        </HeadlineCard>
        <CriteriaList>
          {CRITERIA.map((criterion) => (
            <CriterionRow key={criterion.name} name={criterion.name} share={criterion.share} />
          ))}
        </CriteriaList>
      </TeaserGrid>
      <TeaserActions>
        <Link className={buttonVariants({ size: "lg" })} href="/study">
          Read the study
        </Link>
        <a
          className={buttonVariants({ size: "lg", variant: "outline" })}
          href={OPEN_DATA_URL}
          rel="noreferrer"
          target="_blank"
        >
          Open data
          <ArrowUpRightIcon aria-hidden="true" className="size-4" />
        </a>
      </TeaserActions>
    </Section>
  );
}
