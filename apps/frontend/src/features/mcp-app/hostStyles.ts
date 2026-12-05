import type { McpUiStyleVariableKey, McpUiStyles } from "@modelcontextprotocol/ext-apps/app-bridge";

/** The app's own tokens, under the names an MCP App reads, so the view matches the page. */
const STYLE_VARIABLES: Partial<Record<McpUiStyleVariableKey, string>> = {
  "--color-background-primary": "--surface",
  "--color-background-secondary": "--sunken",
  "--color-text-primary": "--ink",
  "--color-text-secondary": "--ink-2",
  "--color-border-primary": "--line",
  "--color-text-info": "--accent-deep",
  "--color-text-success": "--success-ink",
  "--font-sans": "--font-body",
};

export function hostStyles(): McpUiStyles {
  const root = getComputedStyle(document.documentElement);
  const set = Object.entries(STYLE_VARIABLES)
    .map(([name, source]) => [name, root.getPropertyValue(source).trim()] as const)
    .filter(([, value]) => value);
  // A variable the app does not set is absent, which a view reads as undefined.
  return Object.fromEntries(set) as McpUiStyles;
}
