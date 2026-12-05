import type { ReactNode } from "react";

export function ErrorPageLayout({ children }: { children: ReactNode }) {
  return <main className="mx-auto max-w-md px-4 py-20 text-sm text-muted-foreground">{children}</main>;
}

export function NotFoundLayout({ children }: { children: ReactNode }) {
  return <main className="mx-auto max-w-md py-20 text-center text-sm text-muted-foreground">{children}</main>;
}

export function NoticeTitle({ children }: { children: ReactNode }) {
  return <h1 className="mb-2 text-lg font-semibold text-foreground">{children}</h1>;
}

export function NoticeLink({ href, children }: { children: ReactNode; href: string; }) {
  return (
    <a className="font-semibold text-primary underline" href={href}>
      {children}
    </a>
  );
}

export function ErrorActions({ children }: { children: ReactNode }) {
  return <div className="mb-8 flex items-center gap-4">{children}</div>;
}

export function ErrorDetails({ children }: { children: ReactNode }) {
  return (
    <pre className="mt-2 overflow-x-auto whitespace-pre-wrap border border-border bg-muted p-3 font-mono text-xs text-foreground">
      {children}
    </pre>
  );
}

export function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted">
      <div className="text-muted-foreground animate-pulse">Loading...</div>
    </div>
  );
}
