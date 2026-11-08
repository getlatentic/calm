/** Teacher pages built on `WorkspacePage`: they fill the frame and carry their own padding. */
const PAGES_WITH_PANEL = [/^\/research\/teacher\/lessons\//];

export const hasPanel = (pathname: string): boolean => PAGES_WITH_PANEL.some((page) => page.test(pathname));
