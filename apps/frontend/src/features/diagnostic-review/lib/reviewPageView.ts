export type ReviewPageInput = {
  lessonTitle: string | undefined;
  itemCount: number;
  planVersionId: string;
  canSubmit: boolean;
  isLoading: boolean;
};

export type ReviewPageView = {
  subtitle: string | undefined;
  generateLabel: string;
  generateDisabled: boolean;
  chatCanSubmit: boolean;
  showItems: boolean;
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
