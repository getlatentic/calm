import { useEffect, useRef, useState } from "react";

type MathJaxGlobal = {
  startup?: { promise?: Promise<unknown> };
  typesetPromise?: (elements?: Element[]) => Promise<unknown>;
};

const mathJax = (): MathJaxGlobal | undefined => (window as Window & { MathJax?: MathJaxGlobal }).MathJax;

async function typeset(container: HTMLElement): Promise<void> {
  try {
    await mathJax()?.startup?.promise;
    await mathJax()?.typesetPromise?.([container]);
  } catch {
    // The answer stays readable as plain text when MathJax cannot typeset it.
  }
}

/** Whether the learner has asked for the answer, and the box MathJax typesets once it shows. */
export function usePracticeAnswer(answer: string) {
  const [showAnswer, setShowAnswer] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = boxRef.current;
    if (!showAnswer || !container || !mathJax()?.typesetPromise) {
      return;
    }
    void typeset(container);
  }, [showAnswer, answer]);

  return { showAnswer, reveal: () => setShowAnswer(true), boxRef };
}
