import type { ReactNode } from "react";

import { Wordmark } from "@/shared/brand/Wordmark";
import { Link } from "@/shared/router";

const HOME_LINK = (
  <Link href="/" className="text-sm font-medium text-muted-foreground no-underline hover:text-foreground">
    Back to home
  </Link>
);

/**
 * The sign-in screens: the logo and, in the corner, a way home or whatever ``corner`` holds; then
 * the form. Below lg the form is centred near the top and ``aside`` is hidden; from lg the form
 * takes the left column and ``aside`` sits beside it.
 */
export function SignInLayout({
  aside,
  corner = HOME_LINK,
  children,
}: {
  aside?: ReactNode;
  corner?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col bg-accent text-foreground">
      <header className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between px-6 sm:px-8">
        <Link href="/" className="no-underline">
          <Wordmark />
        </Link>
        {corner}
      </header>
      <div className="mx-auto grid w-full max-w-[1120px] flex-1 gap-24 px-6 pt-12 pb-16 sm:px-8 lg:grid-cols-[480px_1fr] lg:items-center lg:pt-0">
        <div className="mx-auto flex w-full max-w-[400px] flex-col gap-8 lg:mx-0">{children}</div>
        {aside ? <div className="hidden justify-center lg:flex">{aside}</div> : null}
      </div>
    </main>
  );
}

/** The page heading and the line under it. */
export function SignInHeading({ title, line }: { title: string; line?: string }) {
  return (
    <div className="flex flex-col gap-2 text-center lg:text-left">
      <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.02em] lg:text-[40px]">{title}</h1>
      {line ? <p className="text-base text-muted-foreground">{line}</p> : null}
    </div>
  );
}

/** "or", between two ways to sign in. */
export function SignInDivider() {
  return (
    <div aria-hidden="true" className="flex items-center gap-3 text-sm text-muted-foreground">
      <span className="h-px flex-1 bg-input" />
      or
      <span className="h-px flex-1 bg-input" />
    </div>
  );
}

/** A transparent cut-out picture for ``aside``. */
export function SignInPicture({ src, width, height }: { src: string; width: number; height: number }) {
  return <img src={src} alt="" width={width} height={height} className="max-h-[60dvh] w-auto object-contain" />;
}
