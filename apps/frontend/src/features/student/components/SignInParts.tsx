import type { FormEventHandler, ReactNode } from "react";

import { Label } from "@/shared/components/ui/label";

export function FormStack({
  onSubmit,
  children,
}: {
  children: ReactNode;
  onSubmit: FormEventHandler<HTMLFormElement>;
}) {
  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit}>
      {children}
    </form>
  );
}

export function FieldLabel({ label, children }: { children: ReactNode; label: string }) {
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

export function FieldHint({ id, children }: { children: ReactNode; id: string }) {
  return (
    <span className="text-xs text-muted-foreground" id={id}>
      {children}
    </span>
  );
}

export function TeacherNote({ children }: { children: ReactNode }) {
  return <p className="text-center text-sm text-muted-foreground lg:text-left">{children}</p>;
}
