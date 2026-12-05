import type { ReactNode } from "react";

import { Label } from "@/shared/components/ui/label";

export const FIELD_CLASS = "h-auto rounded-none px-3 py-2 text-sm text-foreground";
const LABEL_CLASS = "text-xs font-semibold text-muted-foreground";

export function SetupLayout({ children }: { children: ReactNode }) {
  return <main className="mx-auto flex w-full max-w-[480px] flex-col gap-6 px-4 py-10 sm:px-6">{children}</main>;
}

export function SetupHeading({ title, lede }: { lede: string; title: string; }) {
  return (
    <header className="flex flex-col gap-2">
      <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-foreground">{title}</h1>
      <p className="text-sm text-muted-foreground">{lede}</p>
    </header>
  );
}

export function FieldStack({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2">{children}</div>;
}

export function FieldLabel({ htmlFor, children }: { children: ReactNode; htmlFor: string; }) {
  return (
    <Label className={LABEL_CLASS} htmlFor={htmlFor}>
      {children}
    </Label>
  );
}

export function WrappingLabel({ title, children }: { children: ReactNode; title: string; }) {
  return (
    <Label className="flex flex-col items-stretch gap-2 leading-normal font-normal">
      <span className={LABEL_CLASS}>{title}</span>
      {children}
    </Label>
  );
}

export function TermLegend({ children }: { children: ReactNode }) {
  return <legend className={LABEL_CLASS}>{children}</legend>;
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}
