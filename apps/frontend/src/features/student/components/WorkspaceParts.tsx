import type { ReactNode } from "react";

export function HomeMain({ children }: { children: ReactNode }) {
  return (
    <main
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pt-6 pb-12 sm:px-6 sm:pt-10"
      data-testid="student-home"
    >
      {children}
    </main>
  );
}

export function ToDoStack({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-6">{children}</div>;
}

export function NotesSection({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="notes-heading" className="flex flex-col gap-2">
      <h2 className="text-sm font-medium text-muted-foreground" id="notes-heading">
        Revision notes to read
      </h2>
      {children}
    </section>
  );
}
