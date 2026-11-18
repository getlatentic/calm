import { Wordmark } from "@/shared/brand/Wordmark";
import { Link } from "@/shared/router";

const SECTIONS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#the-study", label: "The study" },
  { href: "#open-data", label: "Open data" },
];

export function LandingNav() {
  return (
    <header className="sticky top-0 z-20 border-b border-(--line) bg-(--surface)/95 backdrop-blur">
      <nav
        aria-label="Primary"
        className="mx-auto flex h-16 w-full max-w-[1200px] items-center gap-6 px-4 sm:px-6"
      >
        <Link href="/" className="no-underline">
          <Wordmark />
        </Link>
        <ul className="ml-auto hidden items-center gap-6 text-sm md:flex">
          {SECTIONS.map((section) => (
            <li key={section.href}>
              <a href={section.href} className="text-(--ink-2) no-underline hover:text-(--ink)">
                {section.label}
              </a>
            </li>
          ))}
        </ul>
        <Link
          href="/sign-in"
          className="ml-auto inline-flex h-11 items-center rounded-md border border-(--line-2) bg-(--surface) px-4 text-sm font-semibold text-(--ink) no-underline hover:border-(--accent) md:ml-0"
        >
          Sign in
        </Link>
      </nav>
    </header>
  );
}
