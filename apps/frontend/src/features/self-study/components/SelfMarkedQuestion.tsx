import { useState } from "react";

import { RichText } from "@calm/react";

import { Button } from "@/shared/components/ui/button";
import type { CheckQuestion } from "@/features/self-study/api/selfStudy";

/** What a learner says about their own go at an open question. */
export type SelfMark = "right" | "wrong" | "unsure";

/**
 * An open question from the lesson's classwork: the learner works it out, opens the model
 * answer, and says whether they got it. Nothing is typed, so nothing is judged by a machine.
 */
export function SelfMarkedQuestion({ question, onMark }: { question: CheckQuestion; onMark: (mark: SelfMark) => void }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="grid gap-3">
      <div className="text-[15px] font-medium text-ink">
        <RichText text={question.stem} />
      </div>
      {shown ? (
        <>
          <div className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent-deep">
            <span className="font-semibold">Answer: </span>
            <RichText text={question.answer ?? ""} />
          </div>
          <p className="text-sm text-ink-2">Did you get it?</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => onMark("unsure")}>
              Not sure
            </Button>
            <Button size="sm" variant="outline" onClick={() => onMark("wrong")}>
              Not quite
            </Button>
            <Button size="sm" onClick={() => onMark("right")}>
              I got it
            </Button>
          </div>
        </>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-ink-2">Work it out on paper or in your head.</p>
          <Button size="sm" onClick={() => setShown(true)}>
            Show the answer
          </Button>
        </div>
      )}
    </div>
  );
}
