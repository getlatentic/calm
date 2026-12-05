import { useState } from "react";

import { Pager } from "../controls/Pager";
import { EmptyNote } from "../layout/NoteParts";
import { RichText } from "../text/RichText";
import { TikzFigure } from "../figures/TikzFigure";

import { Slide, slideHeading, slidesOf } from "./slideDeck";
import { EngineManifest } from "../content-types";
import { CoverCard, CoverObjectives, CoverPoint, CoverTitle, DeckColumn, PointItem, PointList, SlideCard, SlideTitle, SpeakerNotes } from "./SlideParts";
import { SlideThumbnails } from "./SlideThumbnails";

/** The title slide: the lesson's title, its subject line and what the class will learn. */
function CoverSlide({ slide }: { slide: Slide }) {
  const hasObjectives = slide.objectives.length > 0;
  return (
    <CoverCard>
      <CoverTitle>
        <RichText text={slide.title} breaks={false} />
      </CoverTitle>
      {slide.points.map((point, at) => (
        <CoverPoint key={at}>{point}</CoverPoint>
      ))}
      {hasObjectives && <CoverObjectives items={slide.objectives} />}
    </CoverCard>
  );
}

/** A slide of the lesson: an accent band, a title, large points and its drawing. */
function ContentSlide({ slide }: { slide: Slide }) {
  const hasPoints = slide.points.length > 0;
  return (
    <SlideCard>
      <SlideTitle>
        <RichText text={slide.title} breaks={false} />
      </SlideTitle>
      {hasPoints && (
        <PointList>
          {slide.points.map((point, at) => (
            <PointItem key={at}>
              <RichText text={point} />
            </PointItem>
          ))}
        </PointList>
      )}
      {slide.figure && <TikzFigure source={slide.figure} />}
    </SlideCard>
  );
}

function SlideFace({ slide }: { slide: Slide }) {
  if (slide.cover) return <CoverSlide slide={slide} />;
  return <ContentSlide slide={slide} />;
}

/** One slide as the class sees it, the strip of slides above it and the teacher's notes beneath. */
function DeckPage({ slides, index, onSelect }: { slides: Slide[]; index: number; onSelect: (index: number) => void }) {
  const slide = slides[index];
  const hasNotes = slide.notes !== "";
  return (
    <DeckColumn>
      <SlideThumbnails slides={slides} current={index} onSelect={onSelect} />
      <SlideFace slide={slide} />
      {hasNotes && (
        <SpeakerNotes>
          <RichText text={slide.notes} />
        </SpeakerNotes>
      )}
    </DeckColumn>
  );
}

/** A deck for the teacher's review: one slide at a time as the class sees it, notes beneath. */
export function SlideDeckView({ manifest }: { manifest: EngineManifest }) {
  const slides = slidesOf(manifest);
  const [shown, setShown] = useState(0);
  if (slides.length === 0) {
    return <EmptyNote>This deck has no slides yet.</EmptyNote>;
  }
  return (
    <>
      <Pager
        index={shown}
        onIndexChange={setShown}
        count={slides.length}
        heading={(index) => slideHeading(slides, index)}
      >
        {(index) => <DeckPage slides={slides} index={index} onSelect={setShown} />}
      </Pager>
    </>
  );
}
