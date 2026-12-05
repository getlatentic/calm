import type { ReactNode } from "react";

export function SignInPage({ children }: { children: ReactNode }) {
  return <main className="flex min-h-dvh flex-col bg-accent text-foreground">{children}</main>;
}

export function SignInTopBar({ children }: { children: ReactNode }) {
  return (
    <header className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between px-6 sm:px-8">
      {children}
    </header>
  );
}

export function SignInBody({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-[1120px] flex-1 gap-24 px-6 pt-12 pb-16 sm:px-8 lg:grid-cols-[480px_1fr] lg:items-center lg:pt-0">
      {children}
    </div>
  );
}

export function SignInColumn({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex w-full max-w-[400px] flex-col gap-8 lg:mx-0">{children}</div>;
}

export function SignInAside({ children }: { children: ReactNode }) {
  return <div className="hidden justify-center lg:flex">{children}</div>;
}

export function SignInHeadingBox({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 text-center lg:text-left">{children}</div>;
}

export function SignInRule() {
  return <span className="h-px flex-1 bg-input" />;
}
