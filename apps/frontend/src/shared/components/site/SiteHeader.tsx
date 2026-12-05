import { Wordmark } from "@/shared/brand/Wordmark";
import { buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur">
      <nav aria-label="Primary" className="mx-auto flex h-16 w-full max-w-[1200px] items-center gap-6 px-4 sm:px-6">
        <Link className="no-underline" href="/">
          <Wordmark />
        </Link>
        <a
          className="ml-auto hidden text-sm font-medium text-muted-foreground no-underline hover:text-foreground sm:inline"
          href="/#how-it-works"
        >
          How it works
        </a>
        <Link
          className="ml-auto text-sm font-medium text-muted-foreground no-underline hover:text-foreground sm:ml-0"
          href="/study"
        >
          The study
        </Link>
        <Link className={buttonVariants()} href="/sign-in">
          Sign in
        </Link>
      </nav>
    </header>
  );
}
