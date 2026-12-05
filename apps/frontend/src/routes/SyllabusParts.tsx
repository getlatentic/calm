import type { ReactNode } from "react";

export function SyllabusLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col h-full bg-muted/50">{children}</div>;
}

export function SyllabusHeader({ title, lede }: { lede: string; title: string; }) {
  return (
    <header className="px-8 py-6 bg-white border-b border-border">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-2xl font-display font-medium text-foreground">{title}</h1>
        <p className="text-muted-foreground mt-1">{lede}</p>
      </div>
    </header>
  );
}

export function SyllabusMain({ children }: { children: ReactNode }) {
  return (
    <main className="flex-1 overflow-y-auto p-8">
      <div className="max-w-5xl mx-auto">{children}</div>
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
    <section className="bg-white rounded-xl border border-border p-6">
      <header className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-medium text-foreground">{title}</h2>
          {term && <span className="text-sm text-muted-foreground">{term}</span>}
        </div>
      </header>
      {children}
    </section>
  );
}
