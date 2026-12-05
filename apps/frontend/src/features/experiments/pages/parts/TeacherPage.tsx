import type { ReactNode } from "react";

/** The narrow centred column every teacher lesson page sits in. */
export function TeacherPage({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-6 py-8">{children}</main>
  );
}
