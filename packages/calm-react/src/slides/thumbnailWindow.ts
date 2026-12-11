import { type Slide, slideNumber } from "./slideDeck";

const WINDOW = 7;

/** The slides to show: a window of them that keeps the slide being read in view. */
export function windowOf(count: number, current: number): { from: number; to: number } {
  const size = Math.min(WINDOW, count);
  const from = Math.max(0, Math.min(current - Math.floor(size / 2), count - size));
  return { from, to: from + size };
}

/** One thumbnail as it is drawn: the slide, its number or "Cover", and whether it is the one being read. */
export type ThumbnailView = {
  current: boolean;
  index: number;
  /** The small mark in its corner: the slide's number, or "Cover". */
  mark: string;
  /** What a screen reader hears for the thumbnail. */
  name: string;
  slide: Slide;
};

export function thumbnailViews(slides: readonly Slide[], current: number): ThumbnailView[] {
  const { from, to } = windowOf(slides.length, current);
  return slides.slice(from, to).map((slide, at) => {
    const index = from + at;
    const number = slideNumber(slides, index);
    const mark = number === null ? "Cover" : String(number);
    const name = number === null ? `Cover: ${slide.title}` : `Slide ${number}: ${slide.title}`;
    return { index, mark, name, slide, current: index === current };
  });
}
