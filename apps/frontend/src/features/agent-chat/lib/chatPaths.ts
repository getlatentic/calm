/** A lesson's chat with the agent: her request, the agent at work, and the plan beside it. */
export const lessonChatPath = (lessonPeriodId: string): string =>
  `/app/lessons/${encodeURIComponent(lessonPeriodId)}/chat`;

/** Whether the page is a lesson's chat, which keeps the class around it rather than the lesson. */
export const isChatPath = (pathname: string): boolean => /^\/app\/lessons\/[^/]+\/chat\/?$/.test(pathname);
