"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import {
  useTeachingWorkspace,
} from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import type { TeachingWorkspace } from "@/features/teaching-workspace/types";

const TEACHER_NAV = [
  { href: "/research/teacher/lesson-plan", title: "Lesson Plan" },
  { href: "/research/teacher/lesson-preview", title: "Lesson Preview" },
  { href: "/research/teacher/learners", title: "Learners" },
];
const STUDENT_NAV = [{ href: "/research/student/pack-runner", title: "Pack Runner" }];

/** Workspace label without the school — a teacher is scoped to one school. */
const shortWorkspaceLabel = (ws: TeachingWorkspace) =>
  [ws.class_name, ws.subject_name, ws.term].filter(Boolean).join(" · ") || ws.name;

/** The workspace switcher that sits inline in the navbar (teacher routes only). */
function NavWorkspaceSelector() {
  const pathname = usePathname();
  const router = useRouter();
  const { workspaces, currentWorkspace, setWorkspace, isLoading } = useTeachingWorkspace();

  if (isLoading || workspaces.length === 0) return null;

  return (
    <div className="relative">
      <select
        aria-label="Workspace"
        className="appearance-none border border-(--line-2) bg-(--surface) py-1.5 pl-3 pr-8 text-sm text-(--ink) transition-colors focus:border-(--accent) focus:outline-hidden"
        value={currentWorkspace?.id || ""}
        onChange={(event) => {
          const next = workspaces.find((w) => w.id === event.target.value);
          if (!next) return;
          setWorkspace(next);
          if (pathname.startsWith("/research/teacher/lesson-plan")) router.replace("/research/teacher/lesson-plan");
          else if (pathname.startsWith("/research/teacher/lesson-preview")) {
            router.replace("/research/teacher/lesson-preview");
          }
        }}
      >
        {workspaces.map((ws) => (
          <option key={ws.id} value={ws.id}>
            {shortWorkspaceLabel(ws)}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-(--ink-2)">
        ▾
      </span>
    </div>
  );
}

/** App-wide top bar: brand · (teacher workspace switcher) · role nav. One gutter. */
export function AppHeader() {
  const pathname = usePathname();
  // The rater packet view is a focused, chrome-less surface.
  if (/^\/research\/rater\/h[12]\/[^/]+$/.test(pathname)) return null;
  // Inside /research/*, ResearchShell owns the whole top strip (brand + nav
  // + identity + sign-out). Suppressing AppHeader here keeps a single strip.
  if (pathname.startsWith("/research")) return null;
  // The landing pages (``/`` and ``/home``) are self-contained sign-in surfaces
  // with their own brand bar — no global chrome above them.
  if (pathname === "/" || pathname === "/home") return null;
  const isStudentRoute = pathname.startsWith("/research/student");
  const isRaterRoute = pathname.startsWith("/research/rater");
  const role = pathname.startsWith("/research/teacher")
    ? "teacher"
    : isStudentRoute
      ? "student"
      : "root";
  const navItems = role === "teacher" ? TEACHER_NAV : role === "student" ? STUDENT_NAV : [];
  // The Research entry belongs to the landing/hub only. The teacher, rater, and
  // student persona workspaces stay focused and never cross-link to research —
  // the brand link is always the way back to the hub (where Research lives).
  const showResearchLink = role === "root" && !isRaterRoute;
  const researchActive =
    pathname.startsWith("/research") || pathname.startsWith("/experiments");

  const linkClass = (active: boolean) =>
    `border-b-2 pb-1 transition-colors ${
      active
        ? "border-(--accent) font-medium text-(--ink)"
        : "border-transparent text-(--ink-2) hover:text-(--ink)"
    }`;

  return (
    <header className="sticky top-0 z-20 border-b border-(--line) bg-(--bg)">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-3">
        <div className="flex items-center gap-4">
          <Link
            className="font-(family-name:--font-display) text-base font-semibold tracking-[-0.01em] text-(--ink) no-underline"
            href="/"
          >
            Plan-to-Tutor
          </Link>
          {role === "teacher" ? <NavWorkspaceSelector /> : null}
        </div>
        <nav className="flex flex-wrap items-center gap-6 text-sm" aria-label="Primary">
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link key={item.href} href={item.href} className={linkClass(active)}>
                {item.title}
              </Link>
            );
          })}
          {showResearchLink ? (
            <Link href="/research" className={linkClass(researchActive)}>
              Research
            </Link>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
