import type { ComponentProps, FormEventHandler, ReactNode } from "react";

export function AskForm({ onSubmit, children }: { onSubmit: FormEventHandler<HTMLFormElement>; children: ReactNode }) {
  return (
    <form onSubmit={onSubmit} className="grid gap-2 rounded-2xl border border-line-2 bg-surface px-3.5 py-3">
      {children}
    </form>
  );
}

export function HiddenLabel({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label className="sr-only" htmlFor={htmlFor}>
      {children}
    </label>
  );
}

export function MessageInput(props: ComponentProps<"textarea">) {
  return <textarea rows={2} className="resize-none bg-transparent text-sm text-ink outline-none placeholder:text-faint" {...props} />;
}

export function SendRow({ children }: { children: ReactNode }) {
  return <div className="flex justify-end">{children}</div>;
}
