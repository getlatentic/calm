/** The content type a lesson's own chat is about: its plan. */
const PLAN_TYPE = "lesson-plan";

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

/** The place of a chat not yet stored: it is stored when its first message is sent. */
export const DRAFT_CHAT = "new";

/** A chat about the whole lesson, whose agent makes and changes any of its materials. */
export const lessonChatsPath = (lessonPeriodId: string, chatId?: string): string => {
  const chats = `/app/lessons/${encodeURIComponent(lessonPeriodId)}/chats`;
  return chatId ? `${chats}/${encodeURIComponent(chatId)}` : chats;
};

/** A lesson's chat, `chatId` or its latest, opened with `request` said to the agent. */
export const lessonChatAsking = (lessonPeriodId: string, request: string, chatId?: string): string =>
  `${lessonChatsPath(lessonPeriodId, chatId)}?${ASK}=${encodeURIComponent(request)}`;

/** Whether the page is one of the chats about a whole lesson, which carry their own header. */
export const isLessonChatsPath = (pathname: string): boolean =>
  /^\/app\/lessons\/[^/]+\/chats(\/[^/]+)?\/?$/.test(pathname);

/** Whether the page is a lesson's chat, which keeps the class around it rather than the lesson. */
export const isChatPath = (pathname: string): boolean =>
  /^\/app\/lessons\/[^/]+\/(chat|chats)(\/[^/]+)?\/?$/.test(pathname);

/** Where a lesson's chat keeps what she said in it for the tab: one place per lesson and type. */
export const chatStoreKey = (lessonId: string, type: string = PLAN_TYPE): string =>
  type === PLAN_TYPE ? `calm.chat.${lessonId}` : `calm.chat.${lessonId}.${type}`;
