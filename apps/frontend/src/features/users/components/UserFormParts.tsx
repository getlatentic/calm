import type { ReactNode } from "react";

import { Label } from "@/shared/components/ui/label";

export function PageTop({ children }: { children: ReactNode }) {
  return <div className="flex shrink-0 flex-col gap-4">{children}</div>;
}

export function UserFormLayout({
  onSubmit,
  children,
}: {
  children: ReactNode;
  onSubmit: (event: React.FormEvent) => void;
}) {
  return (
    <form className="space-y-4 border border-border bg-card p-5" onSubmit={onSubmit}>
      {children}
    </form>
  );
}

export function FieldGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 md:grid-cols-2">{children}</div>;
}

export function FormField({
  id,
  label,
  children,
  help,
}: {
  children: ReactNode;
  help?: ReactNode;
  id: string;
  label: string;
}) {
  const showHelp = Boolean(help);
  return (
    <div className="space-y-1">
      <Label className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase" htmlFor={id}>
        {label}
      </Label>
      {children}
      {showHelp && <span className="block text-xs text-muted-foreground">{help}</span>}
    </div>
  );
}

export function Help({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}

export function FormError({ children }: { children: ReactNode }) {
  return <p className="text-sm text-destructive">{children}</p>;
}

export function FormActions({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-3">{children}</div>;
}
