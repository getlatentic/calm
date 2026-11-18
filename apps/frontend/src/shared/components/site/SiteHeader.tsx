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
        <Link href="/study" className="ml-auto text-sm text-(--ink-2) no-underline hover:text-(--ink)">
          The study
        </Link>
        <Link
          href="/sign-in"
          className="inline-flex h-11 items-center rounded-md border border-(--line-2) bg-(--surface) px-4 text-sm font-semibold text-(--ink) no-underline hover:border-(--accent)"
        >
          Sign in
        </Link>
      </nav>
    </header>
  );
}
