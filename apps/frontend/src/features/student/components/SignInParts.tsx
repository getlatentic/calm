import type { FormEventHandler, ReactNode } from "react";

import { Label } from "@/shared/components/ui/label";

export function FormStack({ onSubmit, children }: { onSubmit: FormEventHandler<HTMLFormElement>; children: ReactNode }) {
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {children}
    </form>
  );
}

export function FieldLabel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Label className="flex flex-col items-stretch gap-2 font-normal">
      <span className="text-sm font-semibold text-foreground">{label}</span>
      {children}
    </Label>
  );
}

export function FieldGroup({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2">{children}</div>;
}

export function FieldHint({ id, children }: { id: string; children: ReactNode }) {
  return (
    <span id={id} className="text-xs text-muted-foreground">
      {children}
    </span>
  );
}

export function TeacherNote({ children }: { children: ReactNode }) {
  return <p className="text-center text-sm text-muted-foreground lg:text-left">{children}</p>;
}
