import { Wordmark } from "@/shared/brand/Wordmark";
import { Link } from "@/shared/router";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-(--line) bg-(--surface)/95 backdrop-blur">
      <nav
        aria-label="Primary"
        className="mx-auto flex h-16 w-full max-w-[1200px] items-center gap-6 px-4 sm:px-6"
      >
        <Link href="/" className="no-underline">
          <Wordmark />
        </Link>
        <a href="/#how-it-works" className="ml-auto hidden text-sm font-medium text-(--ink-2) no-underline hover:text-(--ink) sm:inline">
          How it works
        </a>
        <Link href="/study" className="ml-auto text-sm font-medium text-(--ink-2) no-underline hover:text-(--ink) sm:ml-0">
          The study
        </Link>
        <Link
          href="/sign-in"
          className="inline-flex h-10 items-center rounded-md bg-(--accent) px-4 text-sm font-semibold text-white no-underline hover:bg-(--accent-bright)"
        >
          Sign in
        </Link>
      </nav>
    </header>
  );
}
