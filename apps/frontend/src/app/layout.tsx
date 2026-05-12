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
  const isReviewPackWorkspace = pathname.startsWith(
    "/teacher/create-post-class-review-pack"
  );
  const teacherNav = isReviewPackWorkspace
    ? [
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
        {
          href: "/teacher/create-post-class-review-pack",
          title: "Review Packs",
          subtitle: "Phase 3",
        },
      ]
    : [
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
              <header className="sticky top-0 z-20 border-b border-[color:var(--line)] bg-[rgba(247,242,234,0.92)] backdrop-blur-[18px]">
                <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-3">
                  <div className="flex items-center gap-3">
                    <Link
                      className="font-[family:var(--font-display)] text-[1.05rem] font-bold tracking-[0.02em] text-[color:var(--ink)] no-underline"
                      href="/"
                    >
                      Plan-to-Tutor
                    </Link>
                    <span className="text-[11px] uppercase tracking-[0.16em] text-[color:var(--muted)]">
                      Workspace
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {navItems.length > 0 && (
                      <nav
                        className="flex flex-wrap items-center gap-1.5"
                        aria-label="Primary"
                      >
                        {navItems.map((item) => {
                          const active =
                            pathname === item.href ||
                            pathname.startsWith(`${item.href}/`);
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-semibold transition ${
                                active
                                  ? "bg-[color:var(--accent-soft)] text-[color:var(--accent-deep)]"
                                  : "text-[color:var(--ink)] hover:bg-white/70"
                              }`}
                            >
                              {item.title}
                              <span className="text-[10px] uppercase tracking-[0.18em] text-[color:var(--muted)]">
                                {item.subtitle}
                              </span>
                            </Link>
                          );
                        })}
                      </nav>
                    )}
                    {showResearchLink && (
                      <Link
                        href="/research"
                        className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                          researchActive
                            ? "bg-[color:var(--accent-soft)] text-[color:var(--accent-deep)]"
                            : "border border-[color:var(--line)] text-[color:var(--ink)] hover:border-[color:var(--accent)]"
                        }`}
                      >
                        Research
                      </Link>
                    )}
                  </div>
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
