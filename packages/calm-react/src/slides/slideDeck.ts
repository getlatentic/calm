import { EngineManifest } from "../content-types";

export type Slide = {
  /** The cover is shown as a title slide: its points are the subject line, then the objectives. */
  cover: boolean;
  figure: null | string;
  notes: string;
  objectives: string[];
  points: string[];
  step: string;
  title: string;
};

type Row = Record<string, unknown>;

const rows = (value: unknown): Row[] =>
  Array.isArray(value) ? value.filter((item): item is Row => typeof item === "object" && item !== null) : [];

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

const coverSlide = (cover: EngineManifest["cover"]): Slide[] =>
  cover?.title
    ? [
        {
          title: cover.title,
          points: cover.subtitle ? [cover.subtitle] : [],
          figure: null,
          notes: "",
          step: "Cover",
          cover: true,
          objectives: cover.objectives,
        },
      ]
    : [];

/** The deck's cover, then every slide in the order it is shown: each step's slides, step after step. */
export function slidesOf(manifest: EngineManifest): Slide[] {
  return [
    ...coverSlide(manifest.cover),
    ...manifest.sections.flatMap((section) =>
      rows(section.part.slides).map((slide) => ({
        title: text(slide.title),
        points: rows(slide.points)
          .map((entry) => text(entry.point))
          .filter(Boolean),
        figure: text(slide.figure) || null,
        notes: text(slide.speaker_notes),
        step: section.label,
        cover: false,
        objectives: [],
      })),
    ),
  ];
}

/**
 * A slide's number, counting the slides that teach: the cover has none, so a deck of a cover and
 * 13 slides reads "13 slides" here as it does on the lesson board.
 */
export const slideNumber = (slides: readonly Slide[], index: number): null | number =>
  slides[index].cover ? null : slides.slice(0, index + 1).filter((slide) => !slide.cover).length;

/** The line above a slide: its place among the slides that teach and the step it belongs to. */
export function slideHeading(slides: readonly Slide[], index: number): string {
  const number = slideNumber(slides, index);
  if (number === null) {
    return "Cover";
  }
  const taught = slides.filter((slide) => !slide.cover).length;
  return `Slide ${number} of ${taught} · ${slides[index].step}`;
}
