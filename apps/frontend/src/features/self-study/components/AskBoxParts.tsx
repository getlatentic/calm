import type { ComponentProps, FormEventHandler, ReactNode } from "react";

export function AskForm({ onSubmit, children }: { children: ReactNode; onSubmit: FormEventHandler<HTMLFormElement>; }) {
  return (
    <form className="grid gap-2 rounded-2xl border border-line-2 bg-surface px-3.5 py-3" onSubmit={onSubmit}>
      {children}
    </form>
  );
}

export function HiddenLabel({ htmlFor, children }: { children: ReactNode; htmlFor: string; }) {
  return (
    <label className="sr-only" htmlFor={htmlFor}>
      {children}
    </label>
  );
}

export function MessageInput(props: ComponentProps<"textarea">) {
  return <textarea className="resize-none bg-transparent text-sm text-ink outline-none placeholder:text-faint" rows={2} {...props} />;
}

export function SendRow({ children }: { children: ReactNode }) {
  return <div className="flex justify-end">{children}</div>;
}
