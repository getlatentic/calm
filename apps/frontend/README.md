# Frontend

The Plan-to-Tutor web app: a React single-page app built with Vite.

## Run

```bash
npm run dev           # the app at http://localhost:3000
npm test              # the unit tests (Vitest)
npm run type-check    # ESLint, then TypeScript
npm run build         # the static build in dist/
```

The app calls the API at `VITE_API_BASE_URL`. The default is `http://localhost:8000`.

## Files

```
src/main.tsx       the entry point
src/routes/        the route table
src/features/      one folder per feature: pages, components, hooks, and API calls
src/shared/        the API client, UI components, and hooks that features share
cypress/           the end-to-end tests
public/_redirects  sends every deep link to the app on Cloudflare Pages
```
