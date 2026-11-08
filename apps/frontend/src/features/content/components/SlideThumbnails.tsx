import type { Slide } from "../slideDeck";

/** A strip of the deck's slides, each a small card with its number and title; the shown one is marked. */
export function SlideThumbnails({
  slides,
  current,
  onSelect,
}: {
  slides: Slide[];
  current: number;
  onSelect: (index: number) => void;
}) {
  return (
    <ol
      aria-label="Slides"
      className="hidden max-h-[70dvh] w-40 shrink-0 flex-col gap-2 overflow-y-auto overscroll-contain md:flex"
    >
      {slides.map((slide, index) => (
        <li key={index}>
          <button
            type="button"
            aria-label={`Slide ${index + 1}: ${slide.title}`}
            aria-current={index === current ? "true" : undefined}
            onClick={() => onSelect(index)}
            className={`flex aspect-video w-full flex-col justify-between rounded-md border p-2 text-left ${
              slide.cover ? "bg-(--accent-deep) text-white" : "bg-white text-(--ink)"
            } ${index === current ? "border-(--accent) ring-2 ring-(--accent)" : "border-(--line)"}`}
          >
            <span className="text-[10px] font-semibold opacity-70">{index + 1}</span>
            <span className="line-clamp-2 text-xs font-semibold">{slide.title}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
