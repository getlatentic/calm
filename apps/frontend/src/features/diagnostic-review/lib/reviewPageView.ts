export type ReviewPageInput = {
  canSubmit: boolean;
  isLoading: boolean;
  itemCount: number;
  lessonTitle: string | undefined;
  planVersionId: string;
};

export type ReviewPageView = {
  chatCanSubmit: boolean;
  generateDisabled: boolean;
  generateLabel: string;
  showItems: boolean;
  subtitle: string | undefined;
};

export function reviewPageView(input: ReviewPageInput): ReviewPageView {
  const hasItems = input.itemCount > 0;
  return {
    subtitle: input.lessonTitle ? `Lesson: ${input.lessonTitle}` : undefined,
    generateLabel: hasItems ? "Regenerate items" : "Generate diagnostic",
    generateDisabled: !input.planVersionId,
    chatCanSubmit: input.canSubmit && hasItems,
    showItems: !input.isLoading,
  };
}
