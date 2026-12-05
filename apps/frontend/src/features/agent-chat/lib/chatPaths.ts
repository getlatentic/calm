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

/** The address parameter that opens a lesson chat with something already asked of the agent. */
export const ASK = "ask";

/** A chat about the whole lesson, whose agent makes and changes any of its materials. */
export const lessonChatsPath = (lessonPeriodId: string, chatId?: string): string => {
  const chats = `/app/lessons/${encodeURIComponent(lessonPeriodId)}/chats`;
  return chatId ? `${chats}/${encodeURIComponent(chatId)}` : chats;
};

/** The lesson's chats, started with `request` said to the agent in a new chat. */
export const lessonChatAsking = (lessonPeriodId: string, request: string): string =>
  `${lessonChatsPath(lessonPeriodId)}?${ASK}=${encodeURIComponent(request)}`;

/** What a lesson's chat is about when it is about the whole lesson, not one thing to make. */
export const LESSON_ABOUT = "lesson";

/** Where a lesson's row in the list of chats opens: the chat about what was talked of last. */
export const classChatPath = (lessonPeriodId: string, about?: string): string =>
  about === LESSON_ABOUT ? lessonChatsPath(lessonPeriodId) : lessonChatPath(lessonPeriodId, about);

/** Whether `pathname` is the row's chat: the page itself, or, for the lesson's chats, one of them. */
export const isRowOpen = (pathname: string, href: string): boolean =>
  pathname === href || (href.endsWith("/chats") && pathname.startsWith(`${href}/`));

/** Whether the page is a lesson's chat, which keeps the class around it rather than the lesson. */
export const isChatPath = (pathname: string): boolean =>
  /^\/app\/lessons\/[^/]+\/(chat|chats)(\/[^/]+)?\/?$/.test(pathname);

/** Where a lesson's chat keeps what she said in it for the tab: one place per lesson and type. */
export const chatStoreKey = (lessonId: string, type: string = PLAN_TYPE): string =>
  type === PLAN_TYPE ? `calm.chat.${lessonId}` : `calm.chat.${lessonId}.${type}`;
