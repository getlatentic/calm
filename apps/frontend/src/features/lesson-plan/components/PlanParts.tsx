import type { ContentBlock } from "@calm/react";
import type { ReactNode, RefObject } from "react";

import { ContentBlockRenderer } from "@calm/react";

import { Stack } from "@/shared/components/ui/Layout";
import { MutedText } from "@/shared/components/ui/Text";

/** One point in a list of the plan, set after a small square. */
export function MarkedItem({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-2 text-sm text-foreground">
      <span aria-hidden="true" className="text-muted-foreground">
        ▪
      </span>
      {children}
    </li>
  );
}

/** The outlined box the steps of a plan are listed in. */
export function StepsBox({ children }: { children: ReactNode }) {
  return <div className="border border-border bg-card">{children}</div>;
}

/** One content block of a step, found by its id. */
export function BlockView({ block }: { block: ContentBlock }) {
  return (
    <div data-block-id={block.id}>
      <ContentBlockRenderer block={block} />
    </div>
  );
}

const CONTENT_CLASS = {
  scrolling: "flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain",
  plain: "flex flex-col gap-6",
} as const;

/** The column a plan's document is set in; `scrolls` lets it scroll within its page. */
export function PlanContent({
  contentRef,
  scrolls = false,
  children,
}: {
  children: ReactNode;
  contentRef: RefObject<HTMLDivElement | null>;
  scrolls?: boolean;
}) {
  const className = CONTENT_CLASS[scrolls ? "scrolling" : "plain"];
  return (
    <div
      ref={contentRef}
      className={className}
      id="lesson-plan-content"
    >
      {children}
    </div>
  );
}

/** Points one under another, close together. */
export function PointList({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col gap-1">{children}</ul>;
}

/** A plan's title with one line under it, and something at the right edge. */
export function TitleBar({
  title,
  subtitle,
  aside,
}: {
  aside: ReactNode;
  subtitle: string;
  title: string;
}) {
  return (
    <header className="flex items-start justify-between gap-4">
      <Stack gap={1}>
        <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
        <MutedText size="xs">{subtitle}</MutedText>
      </Stack>
      {aside}
    </header>
  );
}

/** The heading of a block of the plan, with a control at the right edge. */
export function BlockHeader({ children }: { children: ReactNode }) {
  return (
    <header className="flex items-baseline justify-between gap-4">{children}</header>
  );
}
