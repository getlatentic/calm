/** The renderers of CALM's learning materials, for any React host. */

export { AlignmentThread } from "./alignment/AlignmentThread";
export { ContentBlockRenderer } from "./blocks/ContentBlockRenderer";
export { ExplanationBlock } from "./blocks/ExplanationBlock";
export { type ContentBlock, type LessonStepStructured, type PracticeBlock } from "./blocks/lesson-schema";
export { type DiagnosticItem, type PlanObjective } from "./class-test/class-test-types";
export { ClassTestItems } from "./class-test/ClassTestItems";
export { humaniseMisconceptionCode } from "./class-test/misconception";
export { type ComparePackManifest, type ComparePackStep } from "./compare/compare-types";
export { SectionCompare } from "./compare/SectionCompare";
export { type EngineManifest, type LessonNoteManifest, type Level, type PartField, type Spec } from "./content-types";
export { EngineContentView } from "./engine-content/EngineContentView";
export { fieldsOf, fieldTitle, kindOf, partsFor } from "./engine-content/engineParts";
export { ExamQuestionsView } from "./exam-questions/ExamQuestionsView";
export { type FigureSources, FigureSourcesProvider } from "./figures/FigureSources";
export { TextbookImage } from "./figures/TextbookImage";
export { LessonNoteView } from "./lesson-note/LessonNoteView";
export { type ReviewNoteSection } from "./revision-note/review-note";
export { ReviewNotePager } from "./revision-note/ReviewNotePager";
export { ReviewNoteReader } from "./revision-note/ReviewNoteReader";
export { ReviewNoteSectionCard } from "./revision-note/ReviewNoteSectionCard";
export { RevisionSummary } from "./revision-note/RevisionSummary";
export { SlideDeckView } from "./slides/SlideDeckView";
export { ClassTestText } from "./text/ClassTestText";
export type { ContentLink } from "./text/contentLink";
export type { OnContentLink } from "./text/MarkdownLink";
export { NoteText } from "./text/NoteText";
export { RichText } from "./text/RichText";
