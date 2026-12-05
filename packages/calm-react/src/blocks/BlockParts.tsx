import type { ReactNode, Ref } from "react";

const TITLE_TONE = {
  primary: "text-primary",
  foreground: "text-foreground",
};

export function BlockTitle({ tone, children }: { children: ReactNode; tone: keyof typeof TITLE_TONE; }) {
  return <div className={`mb-3 font-bold uppercase tracking-wider ${TITLE_TONE[tone]} text-xs`}>{children}</div>;
}

export function WorkedExampleCard({ children }: { children: ReactNode }) {
  return <div className="my-6 rounded-lg border-l-4 border-primary bg-muted p-5">{children}</div>;
}

export function ProblemText({ children }: { children: ReactNode }) {
  return <div className="prose prose-sm mb-4 font-medium text-foreground">{children}</div>;
}

export function ExampleSteps({ children }: { children: ReactNode }) {
  return <div className="space-y-3">{children}</div>;
}

export function ExampleStep({ number, children }: { children: ReactNode; number: number; }) {
  return (
    <div className="flex gap-3">
      <div className="shrink-0 flex h-6 w-6 items-center justify-center rounded-none bg-accent text-xs font-bold text-primary">{number}</div>
      <div className="prose prose-sm text-muted-foreground">{children}</div>
    </div>
  );
}

export function FinalAnswer({ children }: { children: ReactNode }) {
  return (
    <div className="mt-4 border-t border-border pt-3">
      <span className="font-bold text-foreground">Answer: </span>
      <div className="inline-block font-mono text-primary align-middle prose prose-sm max-w-none">{children}</div>
    </div>
  );
}

export function PracticeCard({ boxRef, children }: { boxRef: Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <div ref={boxRef} className="my-6 border-t border-border pt-5">
      {children}
    </div>
  );
}

export function QuestionText({ children }: { children: ReactNode }) {
  return <div className="prose prose-sm mb-4 text-foreground">{children}</div>;
}

export function AnswerBox({ children }: { children: ReactNode }) {
  return (
    <div className="rounded bg-accent p-3 text-sm text-primary animate-in fade-in">
      <span className="font-bold">Answer: </span>
      <div className="inline-block align-middle prose prose-sm max-w-none">{children}</div>
    </div>
  );
}

export function CheckAnswerButton({ onCheck }: { onCheck: () => void }) {
  return (
    <button
      className="rounded-md bg-card px-4 py-2 text-sm font-medium text-foreground border border-border hover:bg-muted transition-colors"
      onClick={onCheck}
    >
      Check Answer
    </button>
  );
}

export function Hints({ hints, children }: { children: (hint: string) => ReactNode; hints: readonly string[]; }) {
  return (
    <div className="mt-4 text-xs text-muted-foreground">
      <details>
        <summary className="cursor-pointer hover:underline">Need a hint?</summary>
        <ul className="mt-2 list-disc pl-4 space-y-1">
          {hints.map((hint, idx) => (
            <li key={idx}>{children(hint)}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}

export function VisualCard({ children }: { children: ReactNode }) {
  return <div className="my-6 flex flex-col items-center justify-center rounded-lg border border-border bg-muted p-6">{children}</div>;
}

export function MissingImage({ children }: { children: ReactNode }) {
  return <div className="flex h-32 w-full items-center justify-center rounded bg-muted text-muted-foreground/70">{children}</div>;
}

export function VisualCaption({ children }: { children: ReactNode }) {
  return <div className="mt-2 text-sm text-muted-foreground italic prose prose-sm max-w-none">{children}</div>;
}
