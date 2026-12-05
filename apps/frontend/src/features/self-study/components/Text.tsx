import type { ReactNode } from "react";

export function HintText({ children }: { children: ReactNode }) {
  return <p className="text-ink-2 text-sm">{children}</p>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  return <p className="text-danger-ink text-sm">{children}</p>;
}

export function SmallHint({ children, role, testId }: { children: ReactNode; role?: "status"; testId?: string }) {
  return (
    <p className="text-ink-2 text-xs" data-testid={testId} role={role}>
      {children}
    </p>
  );
}
