import { withFractionsAsMath } from "../text/fractionMarkup";
import { RichText } from "../text/RichText";

/** Slide text with each fraction set as maths, written as the note writes it or in LaTeX alike. */
export function SlideText({ text, breaks = true }: { breaks?: boolean; text: string }) {
  return <RichText breaks={breaks} prepare={withFractionsAsMath} text={text} />;
}
