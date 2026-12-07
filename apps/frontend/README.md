# Frontend

The CALM web app: a React single-page app built with Vite.

## Run

```bash
npm run dev           # the app at http://localhost:3000
npm test              # the unit tests (Vitest)
npm run type-check    # ESLint, then TypeScript
npm run build         # the static build in dist/
```

The app calls the API at `VITE_API_BASE_URL`. The default is `http://localhost:8000`.

## End-to-end tests

The Cypress specs drive the real app, API, database, job runner and model.
`everyday_path` takes a new lesson from no plan to a student reading their own revision note.
`research_path` then runs H2, exports the packets, and has a rater score one.
`demo_lesson` plays one study lesson through the app. `mcp_app_view` needs the run that `everyday_path` leaves.

```bash
npm run e2e    # everyday_path and research_path
```

Run `demo_lesson` and `mcp_app_view` with `--spec`.

Start the backend and the app first. For a local backend on port 8000, set `CYPRESS_API_URL=http://localhost:8000`.
The specs sign in as the seeded personas `teacher-1`, `researcher`, `rater-1` and `student-1` to `student-3`, with the access codes the backend seed writes to `apps/backend/.seed-codes.json`. For another stack, set `CYPRESS_TEACHER_CODE`, `CYPRESS_RESEARCHER_CODE`, `CYPRESS_RATER_CODE` and `CYPRESS_STUDENT_CODES`.

| Variable                | Sets                               | Default                                    |
| ----------------------- | ---------------------------------- | ------------------------------------------ |
| `CYPRESS_BASE_URL`      | The app address                    | `http://localhost:3000`                    |
| `CYPRESS_API_URL`       | The API address                    | `http://localhost:8010`                    |
| `CYPRESS_LESSON_ID`     | The lesson for `everyday_path`     | A random lesson that no experiment studies |
| `CYPRESS_EXPERIMENT_ID` | The experiment for `research_path` | The experiment that `everyday_path` made   |

## Visual regression tests

Playwright photographs every route, as every role, at 1440 px (`desktop`) and 390 px (`mobile`).
It also photographs menus, the sidebar, the syllabus and dialog openers, and each page while its API hangs and after it fails.
The suite is read-only. It clicks no control that writes, and it aborts any request that is not a read and fails the test.

```bash
npm run visual          # compare the app at VISUAL_BASE_URL with the committed baselines
npm run visual:update   # replace the baselines: only from a known-good commit, see below
npm run visual:report   # open the HTML report of the last run
```

The routes and roles are in `tests/visual/data/routes.ts`. The pages open records of the seeded development database (`tests/visual/data/seed-ids.ts`). Roles sign in as the seeded personas (`teacher-1`, `researcher`, `admin`, `student-1`, `rater-1`), with the codes in `apps/backend/.seed-codes.json`.

| Variable                 | Sets                                                                      | Default                 |
| ------------------------ | ------------------------------------------------------------------------- | ----------------------- |
| `VISUAL_BASE_URL`        | The app address                                                           | `http://localhost:3000` |
| `VISUAL_API_URL`         | The API address that the loading and failed states block                  | `http://localhost:8010` |
| `VISUAL_BROWSER_CHANNEL` | An installed browser, such as `chrome`, in place of Playwright's Chromium | Playwright's Chromium   |

### Baselines

A baseline is a picture of a known-good build. Make baselines from a known-good commit and never from the code under test, because a change that breaks a page would then become the baseline for that page.

```bash
git worktree add --detach ../baseline <known-good-commit>
cd ../baseline && npm install && npm run dev --workspace @app/frontend -- --port 3101 --strictPort
# in the code under test:
VISUAL_BASE_URL=http://localhost:3101 npm run visual:update
git add tests/visual/__screenshots__
```

To check a refactor, serve the refactored code on another port and compare:

```bash
VISUAL_BASE_URL=http://localhost:3102 npm run visual
```

A failed test writes the expected, actual and diff images to `playwright-visual-results/` and to the report.
Read each diff. Update a baseline only when the new picture is the intended one.

The pixel limit for one picture is `NOISE_FLOOR_PIXELS` in `playwright.visual.config.ts`.
A page that differs between two captures of the same build gets its own limit in `tests/visual/data/tolerances.ts`.

### CI

Baselines and CI must use the same browser build, the same fonts and the same Playwright version (`@playwright/test` in `package.json`).
Make the baselines and run CI in the same image, and do not set `VISUAL_BROWSER_CHANNEL`:

```bash
docker run --rm --ipc=host -v "$PWD":/work -w /work \
  -e CI=1 -e VISUAL_BASE_URL=http://host.docker.internal:3102 \
  mcr.microsoft.com/playwright:v<version>-noble npm run visual --workspace @app/frontend
```

Raise the image tag together with `@playwright/test` and regenerate all baselines in the same change.
The committed baselines were made with a locally installed Chrome. Regenerate them in this image before CI relies on them.

## Files

```
src/main.tsx       the entry point
src/routes/        the route table
src/features/      one folder per feature: pages, components, hooks, and API calls
src/shared/        the API client, UI components, and hooks that features share
cypress/           the end-to-end tests
tests/visual/      the visual regression tests and their baselines
public/_redirects  sends every deep link to the app on Cloudflare Pages
```
