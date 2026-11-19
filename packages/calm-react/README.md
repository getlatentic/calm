# @calm/react

The renderers of CALM's learning materials, for any React host: rich text with maths, figures, the lesson note, the slide deck, the class test, the exam questions, the revision note, the section compare and the alignment thread.

A renderer takes what it shows as props. It imports no router, no query client and nothing of the app, and ESLint refuses an import that would. The host fetches the material and says where it serves figures:

```tsx
import { FigureSourcesProvider, SlideDeckView } from "@calm/react";

<FigureSourcesProvider
  sources={{
    tikz: (id) => `${api}/figures/${id}.svg`, // id is the SHA-256 of the drawing's source
    textbookImage: (url) => url,              // where a textbook image is loaded from
  }}
>
  <SlideDeckView manifest={deck} />
</FigureSourcesProvider>;
```

Without `tikz`, a TikZ drawing shows its caption instead.

## Styling

The renderers are styled with Tailwind 4 utilities and read the host's CSS variables: `--accent`, `--accent-bright`, `--accent-deep`, `--accent-soft`, `--bg`, `--faint`, `--growth-ink`, `--ink`, `--ink-2`, `--line`, `--line-2`, `--muted`, `--success-ink`, `--success-tint`, `--sunken`, `--surface`, `--surface-raised` and `--surface-sunken`. A host that uses Tailwind adds the package to its sources, and imports KaTeX's stylesheet:

```css
@import "tailwindcss";
@source "../node_modules/@calm/react/src";
@import "katex/dist/katex.min.css";
```

## Installing

The package is TypeScript source. React, KaTeX, react-markdown, its remark and rehype plugins, and tailwind-merge are peer dependencies. A Vite host linked to the package resolves them from itself with `resolve.dedupe`, as `apps/frontend/vite.config.ts` does.

```bash
npm run type-check   # ESLint, with the import rules, and tsc
npm test             # Vitest
```

Design: [docs/core-library.md](../../docs/core-library.md).
