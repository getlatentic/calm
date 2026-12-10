import { useRef, useState } from "react";

import { EngineManifest } from "../content-types";
import { Pager } from "../controls/Pager";
import { TikzFigure } from "../figures/TikzFigure";
import { EmptyNote } from "../layout/NoteParts";
import { assertNever } from "../lib/assertNever";
import { RichText } from "../text/RichText";
import { Slide, slideHeading, slidesOf } from "./slideDeck";
import {
  ContentCanvas,
  CoverCanvas,
  CoverObjectives,
  CoverPoint,
  CoverTitle,
  DeckColumn,
  FigureArea,
  PointItem,
  PointList,
  SideBySide,
  SlideBody,
  SlideFrame,
  SlideStage,
  SlideTitle,
  SpeakerNotes,
} from "./SlideParts";
import { slideLayout } from "./slideStage";
import { SlideThumbnails } from "./SlideThumbnails";
import { useCanvasScale, useTextFit } from "./useSlideFit";

function Points({ points }: { points: readonly string[] }) {
  return (
    <PointList>
      {points.map((point, at) => (
        <PointItem key={at}>
          <RichText text={point} />
        </PointItem>
      ))}
    </PointList>
  );
}

function Drawing({ source }: { source: string }) {
  return (
    <FigureArea>
      <TikzFigure fill source={source} />
    </FigureArea>
  );
}

/** Under the title: the points, the drawing, or the points beside the drawing. */
function SlideContent({ slide }: { slide: Slide }) {
  const layout = slideLayout(slide);
  const figure = slide.figure ?? "";
  switch (layout) {
    case "cover":
    case "points":
      return <Points points={slide.points} />;
    case "figure":
      return (
        <>
          <Points points={slide.points} />
          <Drawing source={figure} />
        </>
      );
    case "points-and-figure":
      return (
        <SideBySide>
          <Points points={slide.points} />
          <Drawing source={figure} />
        </SideBySide>
      );
    default:
      return assertNever(layout);
  }
}

/** The title slide: the lesson's title, its subject line and what the class will learn. */
function CoverSlide({ slide }: { slide: Slide }) {
  const hasObjectives = slide.objectives.length > 0;
  return (
    <CoverCanvas fit={1}>
      <CoverTitle>
        <RichText breaks={false} text={slide.title} />
      </CoverTitle>
      {slide.points.map((point, at) => (
        <CoverPoint key={at}>{point}</CoverPoint>
      ))}
      {hasObjectives && <CoverObjectives items={slide.objectives} />}
    </CoverCanvas>
  );
}

/** A slide of the lesson: an accent edge, a title, and its points and drawing, sized to fit. */
function ContentSlide({ slide }: { slide: Slide }) {
  const body = useRef<HTMLDivElement>(null);
  const fit = useTextFit(body);
  return (
    <ContentCanvas fit={fit}>
      <SlideTitle>
        <RichText breaks={false} text={slide.title} />
      </SlideTitle>
      <SlideBody body={body}>
        <SlideContent slide={slide} />
      </SlideBody>
    </ContentCanvas>
  );
}

/** One slide on its 16:9 canvas, scaled to the room it has. */
function SlideScreen({ slide, index }: { index: number; slide: Slide }) {
  const stage = useRef<HTMLDivElement>(null);
  const scale = useCanvasScale(stage);
  const face = slide.cover ? <CoverSlide slide={slide} /> : <ContentSlide key={index} slide={slide} />;
  return (
    <SlideStage stage={stage}>
      <SlideFrame scale={scale}>{face}</SlideFrame>
    </SlideStage>
  );
}

/** One slide as the class sees it, the strip of slides above it and the teacher's notes beneath. */
function DeckPage({ slides, index, onSelect }: { index: number; onSelect: (index: number) => void; slides: Slide[] }) {
  const slide = slides[index];
  const hasNotes = slide.notes !== "";
  return (
    <DeckColumn>
      <SlideThumbnails current={index} slides={slides} onSelect={onSelect} />
      <SlideScreen index={index} slide={slide} />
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
    <Pager
      count={slides.length}
      heading={(index) => slideHeading(slides, index)}
      index={shown}
      onIndexChange={setShown}
    >
      {(index) => <DeckPage index={index} slides={slides} onSelect={setShown} />}
    </Pager>
  );
}
