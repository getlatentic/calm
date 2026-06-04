"use client";

import "./globals.css";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { QueryProvider } from "@/shared/providers/QueryProvider";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const isRaterPacketRoute = /^\/rater\/h[12]\/[^/]+$/.test(pathname);
  const isStudentRoute = pathname.startsWith("/student");
  const role = pathname.startsWith("/teacher")
    ? "teacher"
    : isStudentRoute
    ? "student"
    : "root";
  const teacherNav = [
    {
      href: "/teacher/lesson-plan",
      title: "Lesson Plan",
      subtitle: "Phase 1",
    },
    {
      href: "/teacher/lesson-preview",
      title: "Lesson Preview",
      subtitle: "Phase 2",
    },
    { href: "/teacher/learners", title: "Learners", subtitle: "Phase 3" },
  ];
  const studentNav = [
    { href: "/student/pack-runner", title: "Pack Runner", subtitle: "Start" },
  ];
  const navItems =
    role === "teacher" ? teacherNav : role === "student" ? studentNav : [];
  const showResearchLink = !isStudentRoute;
  const researchActive =
    pathname.startsWith("/research") || pathname.startsWith("/experiments");

  return (
    <html lang="en">
      <body>
        <QueryProvider>
          <div className="min-h-screen flex flex-col">
            {!isRaterPacketRoute ? (
              <header className="sticky top-0 z-20 border-b border-(--line) bg-(--bg)">
                <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-3">
                  <div className="flex items-baseline gap-3">
                    <Link
                      className="font-(family-name:--font-display) text-base font-semibold tracking-[-0.01em] text-(--ink) no-underline"
                      href="/"
                    >
                      Plan-to-Tutor
                    </Link>
                    <span className="text-[11px] uppercase tracking-[0.16em] text-(--faint)">
                      Workspace
                    </span>
                  </div>
                  <nav className="flex flex-wrap items-center gap-6 text-sm" aria-label="Primary">
                    {navItems.map((item) => {
                      const active =
                        pathname === item.href || pathname.startsWith(`${item.href}/`);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`border-b-2 pb-1 transition-colors ${
                            active
                              ? "border-(--accent) font-medium text-(--ink)"
                              : "border-transparent text-(--ink-2) hover:text-(--ink)"
                          }`}
                        >
                          {item.title}
                        </Link>
                      );
                    })}
                    {showResearchLink && (
                      <Link
                        href="/research"
                        className={`border-b-2 pb-1 transition-colors ${
                          researchActive
                            ? "border-(--accent) font-medium text-(--ink)"
                            : "border-transparent text-(--ink-2) hover:text-(--ink)"
                        }`}
                      >
                        Research
                      </Link>
                    )}
                  </nav>
                </div>
              </header>
            ) : null}
            <div className="flex-1">{children}</div>
          </div>
        </QueryProvider>
      </body>
    </html>
  );
}
