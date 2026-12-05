import type { ReactNode } from "react";

import { MutedText } from "@/shared/components/ui/Text";

export function EditorLayout({ children }: { children: ReactNode }) {
  return <div className="space-y-6">{children}</div>;
}

export function EditingNotice({ children }: { children: ReactNode }) {
  return <p className="bg-accent px-4 py-3 text-sm text-primary">{children}</p>;
}

/** A block of the editor; `ruled` sets it off from the one above with a rule. */
export function EditorSection({ ruled = false, children }: { children: ReactNode; ruled?: boolean }) {
  const className = ruled ? "space-y-3 border-t border-border pt-5" : "space-y-3";
  return <section className={className}>{children}</section>;
}

export function NoObjectives() {
  return (
    <MutedText className="italic" size="xs">
      No objectives.
    </MutedText>
  );
}
