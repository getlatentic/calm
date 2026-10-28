import { Pager } from "@/shared/components/renderer/Pager";
import { RichText } from "@/shared/components/renderer/RichText";
import { TikzFigure } from "@/shared/components/renderer/TikzFigure";

import { slidesOf } from "../slideDeck";
import { EngineManifest } from "../types";

/** A deck for the teacher's review: one slide at a time as the class sees it, notes beneath. */
export function SlideDeckView({ manifest }: { manifest: EngineManifest }) {
  const slides = slidesOf(manifest);
  if (slides.length === 0) {
    return (
      <p className="text-sm text-(--muted)">This deck has no slides yet.</p>
    );
  }
  return (
    <Pager
      count={slides.length}
      heading={(index) =>
        `Slide ${index + 1} of ${slides.length} · ${slides[index].step}`
      }
    >
      {(index) => {
        const slide = slides[index];
        return (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <article className="relative max-h-[60dvh] overflow-y-auto overscroll-contain rounded-2xl border border-(--line) bg-white p-8 md:max-h-none md:min-h-0 md:flex-1">
              <h2 className="text-2xl font-semibold text-(--ink)">
                {slide.title}
              </h2>
              {slide.points.length > 0 ? (
                <ul className="mt-5 space-y-3">
                  {slide.points.map((point, at) => (
                    <li key={at} className="flex gap-3 text-lg text-(--ink)">
                      <span aria-hidden className="text-(--accent-deep)">
                        •
                      </span>
                      <div className="prose prose-lg max-w-none">
                        <RichText text={point} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
              {slide.figure ? <TikzFigure source={slide.figure} /> : null}
            </article>
            <section
              aria-label="Speaker notes"
              className="max-h-36 shrink-0 overflow-y-auto overscroll-contain rounded-2xl border border-(--line) bg-(--surface) p-4"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--muted)">
                Speaker notes
              </p>
              <div className="prose prose-sm mt-1 max-w-none text-(--ink-2)">
                <RichText text={slide.notes} />
              </div>
            </section>
          </div>
        );
      }}
    </Pager>
  );
}
