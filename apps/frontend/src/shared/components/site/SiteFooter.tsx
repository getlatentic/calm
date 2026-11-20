import { BRAND } from "@/shared/brand/brand";
import { Wordmark } from "@/shared/brand/Wordmark";
import { Link } from "@/shared/router";

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center gap-x-6 gap-y-3 px-4 py-8 text-sm text-muted-foreground sm:px-6">
        <Wordmark />
        <span>{BRAND.expansion}</span>
        <span className="ml-auto flex gap-5">
          <Link href="/study" className="text-muted-foreground hover:text-foreground">
            The study
          </Link>
          <Link href="/sign-in" className="text-muted-foreground hover:text-foreground">
            Sign in
          </Link>
        </span>
      </div>
    </footer>
  );
}
