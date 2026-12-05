import type { ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";

import type { Hypothesis } from "../../lib/experiments";
import type { Tone } from "../../lib/generationState";

const TONE_CLASS: Record<Tone, string> = {
  ok: "text-emerald-700",
  bad: "text-destructive",
  neutral: "text-foreground",
};

type GenerationCardProps = {
  children: ReactNode;
  hypothesis: Hypothesis;
  state: string;
  tone: Tone;
};

/** The card every generation state sits in: the hypothesis, its state text, then the detail. */
export function GenerationCard({ hypothesis, state, tone, children }: GenerationCardProps) {
  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {hypothesis} generation
          </p>
          <p className={`text-sm font-semibold ${TONE_CLASS[tone]}`}>{state}</p>
        </div>
        {children}
      </CardContent>
    </Card>
  );
}
