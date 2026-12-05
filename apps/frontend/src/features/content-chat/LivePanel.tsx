import type { ReactNode } from "react";

const DOT_COLOUR = { stopped: "bg-destructive", running: "animate-pulse bg-primary" } as const;
const FOOTER_COLOUR = { stopped: "text-destructive", running: "text-muted-foreground" } as const;

const stateOf = (stopped: boolean) => (stopped ? "stopped" : "running");

export function StatusDot({ stopped }: { stopped: boolean }) {
  const className = `h-2 w-2 rounded-full ${DOT_COLOUR[stateOf(stopped)]}`;
  return <span aria-hidden className={className} />;
}

export function ThreadPanel({ children }: { children: ReactNode }) {
  return (
    <section aria-label="The agent at work" className="flex flex-col gap-3">
      {children}
    </section>
  );
}

export function StatusHeading({ children }: { children: ReactNode }) {
  return <p className="flex items-center gap-2 text-sm font-semibold text-foreground">{children}</p>;
}

export function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <section
      aria-label="The agent at work"
      className="flex max-h-[30rem] min-h-[12rem] flex-col border border-border bg-card"
    >
      {children}
    </section>
  );
}

export function PanelHeader({ children }: { children: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">{children}</header>
  );
}

export function PanelTitle({ stopped, children }: { children: ReactNode; stopped: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <StatusDot stopped={stopped} />
      <h3 className="text-sm font-semibold text-foreground">{children}</h3>
    </div>
  );
}

export function PanelBody({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col px-4 py-3">{children}</div>;
}

export function WorkEmpty() {
  return <p className="text-sm text-muted-foreground">Starting the agent…</p>;
}

export function PanelFooter({ stopped, children }: { children: ReactNode; stopped: boolean }) {
  const className = `border-t border-border px-4 py-2 text-xs ${FOOTER_COLOUR[stateOf(stopped)]}`;
  return <footer className={className}>{children}</footer>;
}

export function PanelClock({ children }: { children: ReactNode }) {
  return <span className="text-xs text-muted-foreground">{children}</span>;
}
