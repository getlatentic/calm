import type { ReactNode } from "react";

export function HintText({ children }: { children: ReactNode }) {
  return <p className="text-sm text-ink-2">{children}</p>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  return <p className="text-sm text-danger-ink">{children}</p>;
}

export function SmallHint({ children, role, testId }: { children: ReactNode; role?: "status"; testId?: string }) {
  return (
    <p className="text-xs text-ink-2" role={role} data-testid={testId}>
      {children}
    </p>
  );
}
