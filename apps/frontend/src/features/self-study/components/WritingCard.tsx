import { SmallHint } from "./Text";
import { WritingBar, WritingPanel, WritingTitle } from "./WritingCardParts";

/**
 * While a lesson is written for the first time. It comes all at once when done, and is kept, so
 * later visitors open it straight away.
 */
export function WritingCard() {
  return (
    <WritingPanel>
      <WritingTitle>Writing this lesson</WritingTitle>
      <SmallHint>It isn’t written yet, so it’s being written now. It takes about a minute.</SmallHint>
      <WritingBar />
    </WritingPanel>
  );
}
