import type { ReactNode } from "react";

/** The teacher's own words, on the right. */
export function TeacherMessage({ children }: { children: ReactNode }) {
  return (
    <p data-chat="ask" className="max-w-[80%] self-end rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-sm text-primary-foreground">
      {children}
    </p>
  );
}

/** What the agent says or does, beside its mark. */
export function AgentMessage({ children, part }: { children: ReactNode; part?: string }) {
  return (
    <div data-chat={part} className="flex items-start gap-2.5">
      <span aria-hidden="true" className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-accent text-[11px] font-bold text-accent-foreground">
        C
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2 text-sm text-foreground">{children}</div>
    </div>
  );
}
