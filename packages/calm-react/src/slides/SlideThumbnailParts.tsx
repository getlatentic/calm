import type { ReactNode } from "react";

import type { ThumbnailView } from "./thumbnailWindow";

export function ThumbnailRow({ children }: { children: ReactNode }) {
  return <div className="hidden shrink-0 items-center gap-2 md:flex">{children}</div>;
}

export function ThumbnailList({ children }: { children: ReactNode }) {
  return (
    <ol aria-label="Slides" className="flex gap-2">
      {children}
    </ol>
  );
}

export function ThumbnailCount({ children }: { children: ReactNode }) {
  return <span className="text-xs text-muted-foreground">{children}</span>;
}

/** One slide as a small card: its number and title, marked when it is the one being read. */
export function SlideThumbnail({ view, onSelect }: { view: ThumbnailView; onSelect: (index: number) => void }) {
  const { number, current, index } = view;
  const { title, cover } = view.slide;
  const fill = cover ? "bg-primary text-white" : "bg-white text-foreground";
  const edge = current ? "border-2 border-foreground" : "border-border";
  const ariaCurrent = current ? "true" : undefined;
  return (
    <li>
      <button
        type="button"
        aria-label={`Slide ${number}: ${title}`}
        aria-current={ariaCurrent}
        onClick={() => onSelect(index)}
        className={`flex h-14 w-24 flex-col justify-between border p-1.5 text-left ${fill} ${edge}`}
      >
        <span className="text-[9px] font-semibold opacity-70">{number}</span>
        <span className="line-clamp-2 text-[9px] font-semibold leading-tight">{title}</span>
      </button>
    </li>
  );
}
