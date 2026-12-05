import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

import { type CompactScoreOption, scaleEnds, scoreChoices, selectedLabel } from "../services/compactScore";

type CompactScoreFieldProps = {
  description?: string;
  label: string;
  onChange: (nextValue: number | string) => void;
  options: CompactScoreOption[];
  value: number | string | undefined;
};

function FieldBox({ children }: { children: ReactNode }) {
  return <div className="space-y-2 rounded-none border border-border bg-white px-3 py-2.5">{children}</div>;
}

function FieldHeading({
  label,
  description,
  selected,
}: {
  description?: string;
  label: string;
  selected: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-semibold text-foreground">{label}</p>
        {description && <p className="text-xs leading-5 text-muted-foreground">{description}</p>}
      </div>
      <span className="shrink-0 rounded-none bg-muted px-2.5 py-1 text-[11px] font-semibold text-primary">
        {selected}
      </span>
    </div>
  );
}

function ScoreButtons({ children }: { children: ReactNode }) {
  return <div className="flex gap-1.5">{children}</div>;
}

function ScaleEnds({ start, end }: { end: string; start: string; }) {
  return (
    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
      <span>{start}</span>
      <span>{end}</span>
    </div>
  );
}

/** Renders a compact discrete ordinal scale for dense rating sidebars. */
export function CompactScoreField({
  label,
  description,
  value,
  options,
  onChange,
}: CompactScoreFieldProps) {
  const choices = scoreChoices(options, value);
  const ends = scaleEnds(options);

  return (
    <FieldBox>
      <FieldHeading
        description={description}
        label={label}
        selected={selectedLabel(options, value)}
      />

      <ScoreButtons>
        {choices.map(({ option, isSelected, variant }) => (
          <Button
            key={String(option.value)}
            aria-label={option.label}
            className={cn(
              "h-auto min-w-0 flex-1 rounded-none px-0 py-2 text-sm font-semibold",
              isSelected && "border-primary",
            )}
            variant={variant}
            onClick={() => onChange(option.value)}
          >
            {String(option.value)}
          </Button>
        ))}
      </ScoreButtons>

      {ends && <ScaleEnds end={ends.end} start={ends.start} />}
    </FieldBox>
  );
}
