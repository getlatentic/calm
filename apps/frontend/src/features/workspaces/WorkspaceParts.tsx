import type { ReactNode } from "react";

import { CardContent } from "@/shared/components/ui/card";

const STACK_GAP = { 2: "gap-2", 3: "gap-3", 4: "gap-4", 5: "gap-5", 6: "gap-6" } as const;

export function Stack({ gap, children }: { children: ReactNode; gap: keyof typeof STACK_GAP; }) {
  return <div className={`flex flex-col ${STACK_GAP[gap]}`}>{children}</div>;
}

export function InlineRow({ children }: { children: ReactNode }) {
  return <div className="flex gap-2">{children}</div>;
}

export function CenteredRow({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-2">{children}</div>;
}

export function BoxedList({ label, children }: { children: ReactNode; label?: string; }) {
  return (
    <ul aria-label={label} className="flex flex-col divide-y rounded-lg border">
      {children}
    </ul>
  );
}

export function ListRow({ children }: { children: ReactNode }) {
  return <li className="flex items-center justify-between gap-3 px-4 py-3">{children}</li>;
}

export function InviteRow({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-2 text-sm text-muted-foreground">
      {children}
    </li>
  );
}

export function RowText({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-col">{children}</div>;
}

export function MemberName({ children }: { children: ReactNode }) {
  return <span className="truncate text-sm font-medium text-foreground">{children}</span>;
}

export function ItemName({ children }: { children: ReactNode }) {
  return <span className="truncate text-sm text-foreground">{children}</span>;
}

export function ItemDetail({ children }: { children: ReactNode }) {
  return <span className="truncate text-sm text-muted-foreground">{children}</span>;
}

export function Truncated({ children }: { children: ReactNode }) {
  return <span className="truncate">{children}</span>;
}

export function StatusLabel({ children }: { children: ReactNode }) {
  return <span className="shrink-0 text-xs text-muted-foreground">{children}</span>;
}

export function SmallHeading({ children }: { children: ReactNode }) {
  return <h3 className="text-sm font-medium text-foreground">{children}</h3>;
}

export function MutedNote({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function BlockLabel({ children }: { children: ReactNode }) {
  return <span className="text-sm font-medium">{children}</span>;
}

export function LinkNotice({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 rounded-lg border bg-muted p-3">{children}</div>;
}

export function NoticeText({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}

export function LinkText({ children }: { children: ReactNode }) {
  return <code className="min-w-0 flex-1 truncate text-xs text-foreground">{children}</code>;
}

export function SubjectRow({ children }: { children: ReactNode }) {
  return <li className="flex flex-col gap-2 px-4 py-3">{children}</li>;
}

export function ReadOnlySubjectRow({ children }: { children: ReactNode }) {
  return <li className="flex items-baseline justify-between gap-3 px-4 py-3">{children}</li>;
}

export function TeacherChoices({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-x-4 gap-y-1.5">{children}</div>;
}

export function TeacherChoice({ children }: { children: ReactNode }) {
  return <span className="flex items-center gap-1.5">{children}</span>;
}

export function SubjectName({ children }: { children: ReactNode }) {
  return <span className="text-sm text-foreground">{children}</span>;
}

export function ClassCardBody({ children }: { children: ReactNode }) {
  return <CardContent className="flex flex-col gap-5">{children}</CardContent>;
}

export function InviteLayout({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-background px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-[440px] flex-col gap-6">{children}</div>
    </main>
  );
}

export function InviteHeading({ children }: { children: ReactNode }) {
  return <h1 className="text-[32px] font-semibold tracking-[-0.02em] text-foreground">{children}</h1>;
}

export function InviteText({ children }: { children: ReactNode }) {
  return <p className="text-sm text-foreground">{children}</p>;
}
