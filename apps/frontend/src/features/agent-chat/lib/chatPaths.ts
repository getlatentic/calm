/** A lesson's chat with the agent: her request, the agent at work, and the plan beside it. */
export const lessonChatPath = (lessonPeriodId: string): string =>
  `/app/lessons/${encodeURIComponent(lessonPeriodId)}/chat`;
