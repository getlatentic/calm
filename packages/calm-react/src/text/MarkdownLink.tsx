import type { ReactNode } from "react";

import { type ContentLink, contentLinkOf } from "./contentLink";

/** What the page does with a link to content the agent saved; without it, such a link is plain text. */
export type OnContentLink = (link: ContentLink) => void;

const LINK = "font-medium text-primary underline underline-offset-2 hover:no-underline";

/**
 * A link in markdown. One to saved content is a button the page acts on, since a browser cannot
 * open it; any other opens in a new tab.
 */
export function MarkdownLink({
  href = "",
  children,
  onContentLink,
}: {
  children?: ReactNode;
  href?: string;
  onContentLink?: OnContentLink;
}) {
  const link = contentLinkOf(href);
  if (link === null) {
    return (
      <a className={LINK} href={href} rel="noreferrer" target="_blank">
        {children}
      </a>
    );
  }
  if (onContentLink === undefined) {
    return <>{children}</>;
  }
  return (
    <button className={`${LINK} cursor-pointer`} type="button" onClick={() => onContentLink(link)}>
      {children}
    </button>
  );
}
