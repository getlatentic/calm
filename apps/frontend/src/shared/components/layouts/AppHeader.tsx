import { Link } from "@/shared/router";
import { usePathname } from "@/shared/router";
import { Wordmark } from "@/shared/brand/Wordmark";

const OWN_HEADER = new Set(["/", "/home", "/sign-in", "/student", "/study", "/try"]);

const STUDENT_NAV = [{ href: "/learn/pack-runner", title: "Pack Runner" }];

/** App-wide top bar: brand and role nav. One gutter. */
export function AppHeader() {
  const pathname = usePathname();
  // The rater packet view is a focused, chrome-less surface.
  if (/^\/research\/rater\/h[12]\/[^/]+$/.test(pathname)) return null;
  // Inside /research/*, ResearchShell owns the whole top strip (brand + nav
  // + identity + sign-out). Suppressing AppHeader here keeps a single strip.
  if (["/research", "/app", "/admin", "/learn"].some((area) => pathname.startsWith(area))) return null;
  // The public site pages carry their own header.
  if (OWN_HEADER.has(pathname) || pathname.startsWith("/study/") || pathname.startsWith("/try/")) return null;
  const isStudentRoute = pathname.startsWith("/learn");
  const isRaterRoute = pathname.startsWith("/research/rater");
  const role = isStudentRoute ? "student" : "root";
  const navItems = role === "student" ? STUDENT_NAV : [];
  // The Research entry belongs to the landing/hub only. The rater and student
  // persona workspaces stay focused and never cross-link to research — the brand
  // link is always the way back to the hub (where Research lives).
  const showResearchLink = role === "root" && !isRaterRoute;
  const researchActive =
    pathname.startsWith("/research") || pathname.startsWith("/experiments");

  const linkClass = (active: boolean) =>
    `border-b-2 pb-1 transition-colors ${
      active
        ? "border-primary font-medium text-foreground"
        : "border-transparent text-muted-foreground hover:text-foreground"
    }`;

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-3">
        <div className="flex items-center gap-4">
          <Link
            className="font-(family-name:--font-display) text-base font-semibold tracking-[-0.01em] text-foreground no-underline"
            href="/"
          >
            <Wordmark size="sm" />
          </Link>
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
