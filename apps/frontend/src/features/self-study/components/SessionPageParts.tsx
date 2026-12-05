import type { ReactNode, Ref } from "react";

export function PageMessage({ children }: { children: ReactNode }) {
  return <p className="p-6 text-sm text-ink-2">{children}</p>;
}

export function PreparingLayout({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col">{children}</div>;
}

export function RetryBox({ children }: { children: ReactNode }) {
  return <div className="grid justify-items-start gap-3">{children}</div>;
}

export function RetryMessage({ children }: { children: ReactNode }) {
  return <p className="text-sm text-ink">{children}</p>;
}

export function ReadingLayout({ viewRef, children }: { children: ReactNode; viewRef: Ref<HTMLDivElement>; }) {
  return (
    <div ref={viewRef} className="flex min-h-0 flex-1 flex-col lg:flex-row">
      {children}
    </div>
  );
}

export function PanelBox({ boxRef, children }: { boxRef: Ref<HTMLDivElement>; children: ReactNode }) {
  return <div ref={boxRef}>{children}</div>;
}
