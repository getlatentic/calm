import type { ReactNode } from "react";

import { Wordmark } from "@/shared/brand/Wordmark";
import { Link } from "@/shared/router";

import {
  SignInAside,
  SignInBody,
  SignInColumn,
  SignInHeadingBox,
  SignInPage,
  SignInRule,
  SignInTopBar,
} from "./SignInParts";

const HOME_LINK = (
  <Link className="text-sm font-medium text-muted-foreground no-underline hover:text-foreground" href="/">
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
  children: ReactNode;
  corner?: ReactNode;
}) {
  const hasAside = Boolean(aside);
  return (
    <SignInPage>
      <SignInTopBar>
        <Link className="no-underline" href="/">
          <Wordmark />
        </Link>
        {corner}
      </SignInTopBar>
      <SignInBody>
        <SignInColumn>{children}</SignInColumn>
        {hasAside && <SignInAside>{aside}</SignInAside>}
      </SignInBody>
    </SignInPage>
  );
}

/** The page heading and the line under it. */
export function SignInHeading({ title, line }: { line?: string; title: string }) {
  const hasLine = Boolean(line);
  return (
    <SignInHeadingBox>
      <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.02em] lg:text-[40px]">{title}</h1>
      {hasLine && <p className="text-base text-muted-foreground">{line}</p>}
    </SignInHeadingBox>
  );
}

/** "or", between two ways to sign in. */
export function SignInDivider() {
  return (
    <div aria-hidden="true" className="flex items-center gap-3 text-sm text-muted-foreground">
      <SignInRule />
      or
      <SignInRule />
    </div>
  );
}

/** A transparent cut-out picture for ``aside``. */
export function SignInPicture({ src, width, height }: { height: number; src: string; width: number }) {
  return <img alt="" className="max-h-[60dvh] w-auto object-contain" height={height} src={src} width={width} />;
}
