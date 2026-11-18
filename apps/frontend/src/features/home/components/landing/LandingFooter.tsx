import { BRAND, OPEN_DATA_URL } from "@/shared/brand/brand";
import { Wordmark } from "@/shared/brand/Wordmark";
import { Link } from "@/shared/router";

export function LandingFooter() {
  return (
    <footer className="border-t border-(--line)">
      <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center gap-x-6 gap-y-3 px-4 py-8 text-sm text-(--ink-2) sm:px-6">
        <Wordmark />
        <span>{BRAND.expansion}</span>
        <span className="ml-auto flex gap-5">
          <a href={OPEN_DATA_URL} target="_blank" rel="noreferrer" className="text-(--ink-2) hover:text-(--ink)">
            Open data
          </a>
          <Link href="/sign-in" className="text-(--ink-2) hover:text-(--ink)">
            Sign in
          </Link>
        </span>
      </div>
    </footer>
  );
}
