import type { Slide } from "./slideDeck";

import { SlideThumbnail, ThumbnailCount, ThumbnailList, ThumbnailRow } from "./SlideThumbnailParts";
import { thumbnailViews } from "./thumbnailWindow";

/** A strip of the deck's slides, each a small card with its number and title; the shown one is marked. */
export function SlideThumbnails({
  slides,
  current,
  onSelect,
}: {
  current: number;
  onSelect: (index: number) => void;
  slides: Slide[];
}) {
  return (
    <ThumbnailRow>
      <ThumbnailList>
        {thumbnailViews(slides, current).map((view) => (
          <SlideThumbnail key={view.index} view={view} onSelect={onSelect} />
        ))}
      </ThumbnailList>
      <ThumbnailCount>of {slides.length}</ThumbnailCount>
    </ThumbnailRow>
  );
}
