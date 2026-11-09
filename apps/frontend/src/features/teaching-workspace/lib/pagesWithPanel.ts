/** Teacher pages built on `WorkspacePage`: they fill the frame and carry their own padding. */
const PAGES_WITH_PANEL = [
  /^\/research\/teacher\/lessons\//,
  // An opened plan; "new" and "manual" are the generator and the manual entry.
  /^\/research\/teacher\/lesson-plan\/(?!new$|manual)[^/]+$/,
];

export const hasPanel = (pathname: string): boolean => PAGES_WITH_PANEL.some((page) => page.test(pathname));
