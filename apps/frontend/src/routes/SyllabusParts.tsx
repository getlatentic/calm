import type { ReactNode } from "react";

export function SyllabusLayout({ children }: { children: ReactNode }) {
  return <div className="flex h-full flex-col bg-muted/50">{children}</div>;
}

export function SyllabusHeader({ title, lede }: { lede: string; title: string }) {
  return (
    <header className="border-b border-border bg-white px-8 py-6">
      <div className="mx-auto max-w-5xl">
        <h1 className="font-display text-2xl font-medium text-foreground">{title}</h1>
        <p className="mt-1 text-muted-foreground">{lede}</p>
      </div>
    </header>
  );
}

export function SyllabusMain({ children }: { children: ReactNode }) {
  return (
    <main className="flex-1 overflow-y-auto p-8">
      <div className="mx-auto max-w-5xl">{children}</div>
    </main>
  );
}

export function CurriculumPanel({
  title,
  term,
  children,
}: {
  children: ReactNode;
  term: string | undefined;
  title: string;
}) {
  return (
    <section className="rounded-xl border border-border bg-white p-6">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-medium text-foreground">{title}</h2>
          {term && <span className="text-sm text-muted-foreground">{term}</span>}
        </div>
      </header>
      {children}
    </section>
  );
}
