import { Wordmark } from "@/shared/brand/Wordmark";
import { Link } from "@/shared/router";
import { buttonVariants } from "@/shared/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur">
      <nav
        aria-label="Primary"
        className="mx-auto flex h-16 w-full max-w-[1200px] items-center gap-6 px-4 sm:px-6"
      >
        <Link href="/" className="no-underline">
          <Wordmark />
        </Link>
        <a href="/#how-it-works" className="ml-auto hidden text-sm font-medium text-muted-foreground no-underline hover:text-foreground sm:inline">
          How it works
        </a>
        <Link href="/study" className="ml-auto text-sm font-medium text-muted-foreground no-underline hover:text-foreground sm:ml-0">
          The study
        </Link>
        <Link
          href="/sign-in"
          className={buttonVariants()}
        >
          Sign in
        </Link>
      </nav>
    </header>
  );
}
