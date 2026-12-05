import type { ReactNode } from "react";

import { Eyebrow } from "@/features/evaluation/components/Eyebrow";

export function PreviewPage({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-[48rem] p-6 md:p-8">{children}</div>;
}

export function PreviewHeader({ label, action }: { action: ReactNode; label: string; }) {
  return (
    <header className="mb-6 flex items-center justify-between gap-3">
      <Eyebrow size="small" tone="primary">
        {label}
      </Eyebrow>
      {action}
    </header>
  );
}

export function NotFoundPage({ title, children }: { children: ReactNode; title: string; }) {
  return (
    <div className="mx-auto max-w-[40rem] p-8 text-center">
      <h1 className="text-xl font-semibold text-foreground">{title}</h1>
      {children}
    </div>
  );
}
