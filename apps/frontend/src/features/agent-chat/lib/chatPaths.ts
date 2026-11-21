/** The content type a lesson's own chat is about: its plan. */
export const PLAN_TYPE = "lesson-plan";

/**
 * A lesson's chat with the agent about one thing to make: its plan, or a material made from the
 * approved plan, such as `slide-deck`.
 */
export const lessonChatPath = (lessonPeriodId: string, type: string = PLAN_TYPE): string => {
  const lesson = `/app/lessons/${encodeURIComponent(lessonPeriodId)}/chat`;
  return type === PLAN_TYPE ? lesson : `${lesson}/${encodeURIComponent(type)}`;
};

/** Whether the page is a lesson's chat, which keeps the class around it rather than the lesson. */
export const isChatPath = (pathname: string): boolean => /^\/app\/lessons\/[^/]+\/chat(\/[^/]+)?\/?$/.test(pathname);

/** Where a lesson's chat keeps what she said in it for the tab: one place per lesson and type. */
export const chatStoreKey = (lessonId: string, type: string = PLAN_TYPE): string =>
  type === PLAN_TYPE ? `calm.chat.${lessonId}` : `calm.chat.${lessonId}.${type}`;
