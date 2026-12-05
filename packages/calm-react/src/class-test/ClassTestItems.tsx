import type { ReactElement } from "react";

import type { DiagnosticItem, PlanObjective } from "./class-test-types";

import { Pager } from "../controls/Pager";
import { Tag } from "../controls/Tag";
import { assertNever } from "../lib/assertNever";
import { ClassTestText } from "../text/ClassTestText";
import {
  EmptyTest,
  ItemCard,
  ItemDivider,
  ItemHeader,
  ItemList,
  ItemStem,
  ItemTitle,
  MisconceptionNote,
  ObjectiveHeading,
  ObjectivePage,
  OptionKey,
  OptionList,
  OptionRow,
  PagedItem,
} from "./ClassTestParts";
import { classTestView, itemKey, itemTitle, objectiveHeading, optionViews } from "./classTestView";

function DiagnosticItemBody({
  item,
  index,
  objectives,
  showObjective = true,
}: {
  index: number;
  item: DiagnosticItem;
  objectives: PlanObjective[];
  showObjective?: boolean;
}) {
  return (
    <>
      <ItemHeader>
        <ItemTitle>
          {itemTitle({ item, index, objectives, showObjective })}
        </ItemTitle>
        <Tag tone="outline">{item.difficulty}</Tag>
      </ItemHeader>
      <ItemStem>
        <ClassTestText text={item.stem} />
      </ItemStem>

      <OptionList>
        {optionViews(item).map((option) => (
          <OptionRow key={option.key} correct={option.correct}>
            <OptionKey>{option.key}.</OptionKey>
            <ClassTestText text={option.text} />
            {option.correct && <Tag tone="success">correct</Tag>}
            {option.hasMisconception && <MisconceptionNote>↳ {option.misconception}</MisconceptionNote>}
          </OptionRow>
        ))}
      </OptionList>
    </>
  );
}

/** The class test as a teacher reviews it: each item with its answer key and distractor tags. */
export function ClassTestItems({
  items,
  objectives,
  paged = false,
}: {
  items: DiagnosticItem[];
  /** The lesson plan's objectives, which each question names. */
  objectives: PlanObjective[];
  /** One objective's questions at a time, filling the height it is given, for the review page. */
  paged?: boolean;
}): ReactElement {
  const view = classTestView(items, paged);
  switch (view.kind) {
    case "empty":
      return <EmptyTest>No diagnostic items yet for this lesson — generate the assessment to start.</EmptyTest>;
    case "list":
      return (
        <ItemList>
          {items.map((item, index) => (
            <ItemCard key={itemKey(item, index)}>
              <DiagnosticItemBody index={index} item={item} objectives={objectives} />
            </ItemCard>
          ))}
        </ItemList>
      );
    case "paged":
      return (
        <Pager count={view.groups.length} label="Objective">
          {(page) => (
            <ObjectivePage>
              <ObjectiveHeading>{objectiveHeading(objectives, view.groups[page].objectiveId)}</ObjectiveHeading>
              <ItemDivider>
                {view.groups[page].entries.map(({ item, index }) => (
                  <PagedItem key={itemKey(item, index)}>
                    <DiagnosticItemBody index={index} item={item} objectives={objectives} showObjective={false} />
                  </PagedItem>
                ))}
              </ItemDivider>
            </ObjectivePage>
          )}
        </Pager>
      );
    default:
      return assertNever(view);
  }
}
