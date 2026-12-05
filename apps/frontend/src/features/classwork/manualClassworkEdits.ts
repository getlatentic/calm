import type {
  DeriveMisconceptionsItem,
  DeriveMisconceptionsResponse,
} from "./api/manualClasswork";

import {
  type ClassworkDraft,
  type ClassworkItemDraft,
  emptyClassworkItem,
  MAX_OPTIONS,
  MIN_OPTIONS,
  nextOptionKey,
  type OptionDraft,
} from "./manualClassworkDraft";

const filledOptions = (item: ClassworkItemDraft) => item.options.filter((option) => option.text.trim());

export const appendItem = (draft: ClassworkDraft): ClassworkDraft => ({
  items: [...draft.items, emptyClassworkItem()],
});

export const replaceItem = (
  draft: ClassworkDraft,
  index: number,
  next: ClassworkItemDraft
): ClassworkDraft => ({
  items: draft.items.map((item, i) => (i === index ? next : item)),
});

export const removeItem = (draft: ClassworkDraft, index: number): ClassworkDraft => ({
  items: draft.items.filter((_, i) => i !== index),
});

/** An item a misconception can be derived for: a question, a correct option and two filled options. */
export type DerivableItem = { index: number; item: ClassworkItemDraft; };

export function derivableItems(draft: ClassworkDraft): DerivableItem[] {
  return draft.items
    .map((item, index) => ({ item, index }))
    .filter(
      ({ item }) => item.stem.trim() && item.correctOption && filledOptions(item).length >= 2
    );
}

export const misconceptionRequest = (derivable: DerivableItem[]): DeriveMisconceptionsItem[] =>
  derivable.map(({ item }) => ({
    stem: item.stem,
    options: Object.fromEntries(filledOptions(item).map((option) => [option.key, option.text])),
    correct_option: item.correctOption,
    lesson_objective_id: item.lessonObjectiveId || null,
  }));

/**
 * Merge the suggested codes into the items they were asked for, keeping codes already entered
 *  unless the suggestion names the same option. An item removed since the request is skipped.
 */
export function withSuggestedMisconceptions(
  draft: ClassworkDraft,
  derivable: DerivableItem[],
  response: DeriveMisconceptionsResponse
): ClassworkDraft {
  const items = [...draft.items];
  derivable.forEach(({ index }, sentIndex) => {
    const target = items.at(index);
    if (!target) return;
    const suggested = response.items[sentIndex]?.option_misconceptions ?? {};
    items[index] = {
      ...target,
      distractorMisconceptions: { ...target.distractorMisconceptions, ...suggested },
    };
  });
  return { items };
}

export const canAddOption = (item: ClassworkItemDraft) => item.options.length < MAX_OPTIONS;

export const canRemoveOption = (item: ClassworkItemDraft) => item.options.length > MIN_OPTIONS;

/** A wrong option with some text gets a field for the misconception a learner who picks it holds. */
export const asksMisconception = (item: ClassworkItemDraft, option: OptionDraft) =>
  option.key !== item.correctOption && option.text.trim() !== "";

export const withOptionText = (
  item: ClassworkItemDraft,
  key: string,
  text: string
): ClassworkItemDraft => ({
  ...item,
  options: item.options.map((option) => (option.key === key ? { ...option, text } : option)),
});

export const withMisconception = (
  item: ClassworkItemDraft,
  key: string,
  code: string
): ClassworkItemDraft => ({
  ...item,
  distractorMisconceptions: { ...item.distractorMisconceptions, [key]: code },
});

/** Add an empty option under the next free key; the item is unchanged when every key is taken. */
export function withOptionAdded(item: ClassworkItemDraft): ClassworkItemDraft {
  const key = nextOptionKey(item.options);
  return key ? { ...item, options: [...item.options, { key, text: "" }] } : item;
}

/** Drop an option; the correct mark goes with it when it was the correct one. */
export const withOptionRemoved = (item: ClassworkItemDraft, key: string): ClassworkItemDraft => ({
  ...item,
  options: item.options.filter((option) => option.key !== key),
  correctOption: item.correctOption === key ? "" : item.correctOption,
});
