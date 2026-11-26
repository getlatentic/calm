/** What a guest asks for when they open a lesson, as it shows in the chat. */
export const requestFor = (title: string): string => `Help me study ${title.charAt(0).toLowerCase()}${title.slice(1)}`;
