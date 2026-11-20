import type { ReactNode } from "react";

import { Wordmark } from "@/shared/brand/Wordmark";
import { Link } from "@/shared/router";

import { SkyGround } from "./SkyGround";

export type SignInArt = { src: string; width: number; height: number };

/**
 * graspy's sign-in screen: the sky, the logo, the form, and beside it from lg a transparent cut-out
 * picture or, with ``aside``, CALM's own cards. ``aside`` shows from lg only.
 */
export function SignInLayout({
  art,
  aside,
  children,
}: {
  art?: SignInArt;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center justify-center gap-8 overflow-x-hidden bg-(--sky) px-5 py-8 text-(--ink) sm:px-10 lg:grid lg:grid-cols-2 lg:grid-rows-[1fr_auto_1fr] lg:gap-x-16 lg:gap-y-0 lg:px-20">
      <SkyGround />
      <Link href="/" className="no-underline lg:absolute lg:start-20 lg:top-14">
        <Wordmark size="lg" />
      </Link>
      {art ? (
        <img
          src={art.src}
          alt=""
          width={art.width}
          height={art.height}
          className="max-h-[28dvh] w-auto object-contain lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:max-h-[64dvh] lg:self-center lg:justify-self-center"
        />
      ) : null}
      {aside ? (
        <div className="hidden lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:flex lg:items-center lg:justify-center">
          {aside}
        </div>
      ) : null}
      <div className="flex w-full max-w-sm flex-col gap-6 lg:col-start-1 lg:row-start-2 lg:max-w-md">{children}</div>
    </main>
  );
}

/** The heading and the line under it, centred on a phone and to the left from lg. */
export function SignInHeading({ title, line }: { title: string; line?: string }) {
  return (
    <div className="flex flex-col gap-2 text-center lg:gap-3 lg:text-start">
      <h1 className="text-balance text-3xl font-semibold tracking-[-0.02em] lg:text-5xl">{title}</h1>
      {line ? <p className="text-pretty lg:text-lg">{line}</p> : null}
    </div>
  );
}
