import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";

import { BackLink, MutedText, TextLink } from "./Text";

/** The narrow page around a lesson plan under review, with a way back to the lesson list. */
export function PlanReviewLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-6 py-8">
      <BackLink href="/app/experiment-plans" className="self-start">
        ← Back to your lessons
      </BackLink>
      {children}
    </main>
  );
}

/** The title bar of the plan editor. */
export function EditorHeader() {
  return (
    <header className="flex items-center justify-between border-b border-border pb-3">
      <h3 className="text-base font-semibold text-foreground">Editing the plan</h3>
      <span className="text-xs text-muted-foreground">
        Edits save as a new draft you can still refine or accept.
      </span>
    </header>
  );
}

/** The buttons above the plan: revise it in chat, or edit it by hand. */
export function PlanToolbar({ chat, onEdit }: { chat: ReactNode; onEdit: () => void }) {
  return (
    <div className="flex justify-end gap-2">
      {chat}
      <Button size="sm" variant="secondary" onClick={onEdit}>
        Edit the plan
      </Button>
    </div>
  );
}

/** The requirements the plan does not meet yet. */
export function UnmetRequirements({ items }: { items: readonly string[] }) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold text-foreground">Not yet met</h2>
      <MutedText>Ask the agent in the chat to fix these, or accept the plan as it is.</MutedText>
      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function AcceptMessage({ isAccepted }: { isAccepted: boolean }) {
  if (isAccepted) {
    return (
      <p className="text-sm font-medium text-foreground">
        Accepted — study packs are now preparing for your students.
      </p>
    );
  }
  return (
    <p className="text-sm text-foreground">
      Once accepted, the plan locks in and study packs start preparing for your
      students.
    </p>
  );
}

/** The bar kept at the foot of the screen: what accepting does, the accept button, and the way back. */
export function AcceptBar({
  experimentId,
  isAccepted,
  accepting,
  onAccept,
}: {
  experimentId: string;
  isAccepted: boolean;
  accepting: boolean;
  onAccept: () => void;
}) {
  const canAccept = !isAccepted;
  return (
    <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 border border-primary/40 bg-accent px-4 py-3">
      <AcceptMessage isAccepted={isAccepted} />
      <div className="flex items-center gap-3">
        {canAccept && (
          <Button isLoading={accepting} onClick={onAccept}>
            Accept the plan
          </Button>
        )}
        <TextLink href={`/app/experiment-plans/${experimentId}`}>Back to lesson</TextLink>
      </div>
    </div>
  );
}
