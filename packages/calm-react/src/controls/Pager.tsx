import type { ReactNode } from "react";

import { isFirstIndex, isLastIndex, nextIndex, pagerTitle, previousIndex } from "./pageIndex";
import { PagerBar, PagerBody, PagerButtons, PagerLabel, PagerLayout } from "./PagerParts";
import { StepButton } from "./StepButton";
import { useKeptIndex } from "./useKeptIndex";

/**
 * One part at a time: a "Section X of Y" line with Previous and Next above the part, so the
 * controls stay in reach however long the part is. With one part there are no controls. The page
 * can keep the index (`index`, `onIndexChange`); otherwise the pager keeps its own.
 *
 * In a column that has a fixed height the part fills what is left, so it can scroll in its card.
 */
export function Pager({
  count,
  label = "Section",
  heading,
  index: controlled,
  onIndexChange,
  children,
}: {
  children: (index: number) => ReactNode;
  count: number;
  /** Replaces "Section X of Y" for the part shown. */
  heading?: (index: number) => string;
  index?: number;
  label?: string;
  onIndexChange?: (index: number) => void;
}) {
  const { index, goTo } = useKeptIndex({ count, controlled, onChange: onIndexChange });
  if (count === 0) {
    return null;
  }
  const hasControls = count > 1;
  const title = pagerTitle({ index, count, label, heading });
  const atFirst = isFirstIndex(index);
  const atLast = isLastIndex(index, count);
  return (
    <PagerLayout>
      {hasControls && (
        <PagerBar>
          <PagerLabel>{title}</PagerLabel>
          <PagerButtons>
            <StepButton disabled={atFirst} size="sm" variant="back" onClick={() => goTo(previousIndex(index))}>
              Previous
            </StepButton>
            <StepButton disabled={atLast} size="sm" variant="forward" onClick={() => goTo(nextIndex(index, count))}>
              Next
            </StepButton>
          </PagerButtons>
        </PagerBar>
      )}
      <PagerBody>{children(index)}</PagerBody>
    </PagerLayout>
  );
}
