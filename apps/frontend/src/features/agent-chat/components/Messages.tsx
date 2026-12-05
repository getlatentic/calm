import type { ReactNode } from "react";

/** The teacher's own words, on the right. */
export function TeacherMessage({ children }: { children: ReactNode }) {
  return (
    <p
      className="max-w-[80%] self-end rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-sm text-primary-foreground"
      data-chat="ask"
    >
      {children}
    </p>
  );
}

/** What the agent says or does: plain text across the thread, set apart from her bubbles by place alone. */
export function AgentMessage({ children, part }: { children: ReactNode; part?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 text-sm text-foreground" data-chat={part}>
      {children}
    </div>
  );
}
