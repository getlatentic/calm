# UI / UX

The frontend screens, by role. The code is in `apps/frontend/src/`: `routes/` for the route table, `features/` for pages, and `shared/` for shared components. Generation flows: [revision-note-generation.md](revision-note-generation.md).

## Stack

| Concern              | Library                                           |
| -------------------- | ------------------------------------------------- |
| Build and dev server | Vite                                              |
| UI                   | React 19                                          |
| Routing              | React Router 7                                    |
| Server data          | TanStack Query (React Query)                      |
| Forms                | react-hook-form with zod                          |
| Styles               | Tailwind 4                                        |
| Components           | shadcn on Base UI, in `src/shared/components/ui/` |
| Maths and markdown   | react-markdown, remark-math, rehype-katex         |
| Rich-text editing    | TipTap                                            |
| Charts               | Recharts                                          |

- Each feature has its own folder under `src/features/`, with `api`, `hooks`, `components` and `pages` as it needs them.
- Code that two or more features use goes in `src/shared/`.
- Controls come from the kit in `src/shared/components/ui/`: `Button`, `Input`, `Textarea`, `Checkbox`, `RadioGroup`, `Switch`, `Select` (`OptionSelect` and `Picker` for a list of options), `Collapsible`, `Dialog`, `Sheet`, `Tabs`, `ToggleGroup`, `Card` and `Badge`. They are shadcn components on Base UI, copied into the repo and styled with the graspy tokens in `src/styles/globals.css`. Add another with `npx shadcn@latest add <name>` from `apps/frontend`, then run `python3 scripts/graspy_tokens.py src/shared/components/ui/<name>.tsx`, which maps its colour classes to the graspy tokens and imports `cn` from `src/shared/lib/utils.ts`, and remove the `cn` package the CLI adds (`npm uninstall cn --workspace @app/frontend`).
- In a test, open a Select and choose an option with `pickOption` from `src/shared/testing/pickOption.ts`.

## Sign-in and roles

- `/` is the landing page. A teacher signs in at `/sign-in` with Google. The browser goes to Google through the API and comes back to `/sign-in/done`, which trades a one-time code for a session and opens the page the visitor asked for. The first sign-in makes the person a teacher with a workspace of their own. A sign-in that does not finish comes back to `/sign-in` with a message.
- A learner signs in at `/student` with the student ID and password on the card their teacher gave them. The first sign-in asks for a new password, and nothing else opens until it is set.
- Researchers, raters and admins sign in with Google too. An admin adds them on the Users page by email and role; Google sign-in opens the account of that email, in its role.
- An access code is only for a study account, a seeded local account, or a plugin and the MCP server. The browser keeps it as `access_code`.
- `/app/setup` sets up a class. A teacher with no class goes there first: they pick a curriculum, name the class and pick the term they teach now. The class then opens on its lessons.
- `/invites/:token` is an invitation into a workspace: the person signs in with the Google account it names, and joins.
- A signed-in user goes to `/research`. That page shows the home for the user's role.
- `ResearchRoleGuard` stops a user from opening a page that belongs to another role. The backend enforces the same rules.

| Area                                                | Roles                         |
| --------------------------------------------------- | ----------------------------- |
| `/app/*`                                            | `teacher`, `research_manager` |
| `/learn/*`                                          | `student`, `research_manager` |
| `/research/rater/*`                                 | `rater`, `research_manager`   |
| `/admin/schools/*`, `/admin/learners`, `/admin/ops` | `admin`, `research_manager`   |
| every other `/research/*` page                      | `research_manager`            |

## Teacher

The teacher opens **Lessons**, picks a week and a lesson, and works through the lesson home. The lesson home has three groups: **Plan**, **Class materials** and **For each learner**. Each row shows its status and the next action.

```
make plan ─▶ approve plan ─▶ class materials (lesson note, slides, revision note, class test), each approved
          ─▶ class evidence (students answer, or the teacher imports class results)
          ─▶ personalised notes ─▶ approve each note
```

| Task                                                                         | Route                                                    |
| ---------------------------------------------------------------------------- | -------------------------------------------------------- |
| Ask the agent, and see what waits for my review                              | `/app/home`                                              |
| Set up a class from a curriculum (workspace owner)                           | `/app/setup`                                             |
| Pick a week and a lesson                                                     | `/app/lessons`                                           |
| Open one lesson's home                                                       | `/app/lessons/:lessonPeriodId`                           |
| Chat with the agent about the lesson plan                                    | `/app/lessons/:lessonPeriodId/chat`                      |
| Chat with the agent about one material made from the plan                    | `/app/lessons/:lessonPeriodId/chat/:type`                |
| Chat about the whole lesson, its materials beside the chat                   | `/app/lessons/:lessonPeriodId/chats`, `…/chats/:chatId`  |
| Make the lesson plan with the agent                                          | `/app/lessons/:lessonPeriodId/plan/new`                  |
| Import a plan document                                                       | `/app/lessons/:lessonPeriodId/plan/import`               |
| Write a plan by hand                                                         | `/app/lessons/:lessonPeriodId/plan/write`                |
| Reuse an existing plan                                                       | `/app/lessons/:lessonPeriodId/reuse-plan`                |
| Reuse an existing lesson note                                                | `/app/lessons/:lessonPeriodId/reuse-note`                |
| See class evidence, import class results, make learners' notes               | `/app/lessons/:lessonPeriodId/evidence`                  |
| See one learner's result on the lesson                                       | `/app/lessons/:lessonPeriodId/evidence/:studentId`       |
| My account, and how I sign in                                                | `/app/settings/account`                                  |
| Switch materials on or off for my lessons                                    | `/app/settings/preferences`                              |
| A workspace's members, classes and plugins                                   | `/app/settings/workspaces/:workspaceId/:tab`             |
| See subtopics that need a lesson plan                                        | `/app/to-do`                                             |
| Open the list of lessons to prepare                                          | `/app/experiment-plans`                                  |
| Open every lesson, finished ones too                                         | `/app/experiment-plans/all`                              |
| Work through one lesson's checklist                                          | `/app/experiment-plans/:experimentId`                    |
| Review and accept the lesson plan                                            | `/app/experiment-plans/:experimentId/plan`               |
| Enter a lesson plan by hand                                                  | `/app/experiment-plans/:experimentId/manual`             |
| Reuse an existing lesson plan                                                | `/app/experiment-plans/:experimentId/reuse`              |
| Enter the lesson's classwork by hand                                         | `/app/experiment-plans/:experimentId/classwork`          |
| Enter students' results for them: per question, as marked work, or as scores | `/app/experiment-plans/:experimentId/responses`          |
| Review a lesson plan                                                         | `/app/lesson-plan/:planId`                               |
| Review any content: approve it, or revise it by instruction                  | `/app/content/:contentId`                                |
| Review the class test                                                        | `/app/diagnostics/:planVersionId`                        |
| Review learners' personalised notes, waiting and approved                    | `/app/pack-reviews`, `/app/pack-reviews/:artefactId`     |
| Read a lesson's revision note                                                | `/app/lesson-preview`, `/app/lesson-preview/:artefactId` |
| Manage the class roster                                                      | `/app/learners`, `/app/learners/:learnerId`              |
| Print the class's sign-in cards                                              | `/app/learners/sign-in-cards`                            |
| Browse the scheme of work                                                    | `/app/syllabus`                                          |

- Each teacher page has a right panel with two tabs: **Agent** (a chat about the page) and **Needs you** (the decisions on the page). Drag the panel edge to change its width. The app keeps the width for the next visit.
- While the agent writes a plan, the page shows **Writing the plan**. The objectives and steps appear as the agent writes them.
- **Needs you** shows **Approve the plan?** with the plan's checks, and **Reject**, **Ask for changes** and **Approve**. Approving also makes the class test.
- **Edit** opens the plan for hand edits. **Save edits** saves them as a new version.
- After the agent changes the plan, a banner shows the version and the changed steps. **Compare** shows the old and new text. **Undo** restores the previous version.
- Select text in the plan to get **Ask the agent about this** or **Edit this by hand**. The request goes to the agent chat with the selected text.
- **History** lists every version. **What changed** shows the changes of one version.
- The checklist shows the next step and links to the screen for it. The steps are in `features/experiments/services/lessonPrep.ts`.
- The study conditions run in the background. The teacher never sees a condition code.
- Classwork that is not multiple choice is entered as **Marked work** on the results page. The teacher enters the classwork's questions once, with the model answer and the objective each checks. Then, for each student, they mark each question correct, incorrect or not marked, and add the student's working and, for an incorrect one, the mistake it shows. A question not marked counts for nothing. The marks give the objective's score and the missed questions' evidence, the same way a student's answers to a class test do, so the learner's band and note follow from them. `POST /assessments/exit-assessment/{planVersionId}/responses/manual` takes them as `marked_work`.

## Student

| Task                                                 | Route                          |
| ---------------------------------------------------- | ------------------------------ |
| Sign in with my student ID                           | `/student`                     |
| See my lessons, by subject                           | `/learn`                       |
| See one lesson's stages: test, survey, revision note | `/learn/lesson/:planVersionId` |
| Take the class test, then the survey                 | `/learn/exit-assessment`       |
| Read an approved revision note                       | `/learn/pack-runner`           |

- The test shows all questions as one numbered list.
- The survey opens after the student submits the answers. It groups its items by objective ("About Objective N").
- The reader shows one section at a time.

## Self-study

Anyone with the link studies a published lesson as a guest, with no account. The guest picks a lesson, reads its class note one section at a time, and asks about a section; the answer comes from that section alone. A lesson with no class note gets one written first, while the guest waits. With the camera on, the attention helper (`@calm/attention`) offers check-ins while the guest reads. A guided start shows the same flow on recorded gaze.

| Task                                                              | Route                                                |
| ----------------------------------------------------------------- | ---------------------------------------------------- |
| Pick a lesson, or open an earlier session                         | `/try`                                               |
| Read the note and ask about it                                    | `/try/:sessionId` (`?guided=1` for the guided start) |
| The scripted look-away test of the helper's accuracy (not linked) | `/try/look-away-test`                                |

## Rater

Raters rate blinded packets. A packet never shows a condition code.

| Task                                                      | Route                                                    |
| --------------------------------------------------------- | -------------------------------------------------------- |
| Rater home                                                | `/research/rater`                                        |
| Rate H1 packets (the C0–C3 notes of one lesson)           | `/research/rater/h1`, `/research/rater/h1/:packetId`     |
| Rate H2 packets (a base note against a personalized note) | `/research/rater/h2`, `/research/rater/h2/:packetId`     |
| Score source-grounding audit items                        | `/research/rater/audit`, `/research/rater/audit/:itemId` |

Rubric dimensions: the pre-registration, which is not in this repository.

## Researcher

The `research_manager` role sees a tab rail: Studies, Experiments, Setup, Plugins, Ops.

| Task                          | Route                                                                                                                |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Studies                       | `/research`, `/research/investigations`, `/research/investigations/new`, `/research/investigations/:investigationId` |
| Plugins and generators        | `/research/plugins`, `/research/plugins/generators`                                                                  |
| Study results and walkthrough | `/research/investigations/:investigationId/results`, `…/walkthrough`                                                 |
| Experiments                   | `/research/experiments`, `/research/experiments/new`                                                                 |
| Experiments by hypothesis     | `/research/h1`, `/research/h2`                                                                                       |
| Experiments by scheme of work | `/research/story`                                                                                                    |
| School setup and users        | `/admin/schools`, `/admin/schools/school/new`, `/admin/schools/:schoolId/{details,classes,learners}`, `/admin/users` |
| Learner directory             | `/admin/learners`                                                                                                    |
| Job queue and recovery        | `/admin/ops`                                                                                                         |

One experiment has these tabs under `/research/experiments/:experimentId`:

| Tab      | Path                             | Shows                                   |
| -------- | -------------------------------- | --------------------------------------- |
| Overview | (none)                           | study context and readiness             |
| H1 setup | `/h1`                            | conditions C0–C4                        |
| H2 setup | `/h2`, `/h2/learners/:learnerId` | P0 and P1, and one learner's two notes  |
| Test     | `/run`                           | an end-to-end test run                  |
| Live     | `/live`                          | the event stream of a running test      |
| Raters   | `/raters`                        | rater assignments                       |
| Results  | `/results`                       | rater statistics and progress           |
| Story    | `/story`                         | the journey of each learner             |
| Compare  | `/compare`                       | C0–C3 side by side, and base against P1 |

Other experiment pages: `/lesson-plan`, `/assessment`, and `/:conditionCode` for the note of one condition.

## Admin

| Task                             | Route             |
| -------------------------------- | ----------------- |
| Users                            | `/admin/users`    |
| Schools, workspaces and learners | `/admin/schools`  |
| Study roster                     | `/admin/learners` |

## Pages outside `/research`

| Route                                                      | Page                                                                    |
| ---------------------------------------------------------- | ----------------------------------------------------------------------- |
| `/`, `/home`                                               | the home page                                                           |
| `/sign-in`, `/sign-in/done`                                | sign-in with Google, with a link to the learners' sign-in at `/student` |
| `/invites/:token`                                          | join a workspace                                                        |
| `/study`, `/study/stories/:experimentId`                   | the research study, and one experiment's story                          |
| `/lesson-plan`, `/lesson-plan/new`, `/lesson-plan/:planId` | redirects to the teacher's lesson-plan pages under `/app`               |

Older URLs such as `/experiments/*`, `/learners` and `/pack-runner` redirect into `/research`. See `src/routes/redirects.tsx`.

## Shared content renderer

`@calm/react` (`packages/calm-react`) renders lesson plans and revision notes with the same components.

| Component               | Renders                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------ |
| `ContentBlockRenderer`  | one block, by `block.type`: `explanation`, `worked_example`, `practice`, `visual`    |
| `VisualBlock`           | an `image` from the local figure cache (remote URL as fallback), or a `diagram_tikz` |
| `TikzFigure`            | a TikZ drawing as an SVG that the backend draws (`/figures/<id>.svg`)                |
| `RichText`              | markdown and maths                                                                   |
| `ReviewNoteSectionCard` | the sections of a revision note                                                      |
| `ReviewNoteReader`      | a revision note, one section at a time, with Previous and Next                       |

## Code

| Concern               | Path                                                                |
| --------------------- | ------------------------------------------------------------------- |
| Route table           | `apps/frontend/src/routes/`                                         |
| Role guard            | `apps/frontend/src/shared/components/layouts/ResearchRoleGuard.tsx` |
| Role homes            | `apps/frontend/src/features/home/pages/ResearchHome.tsx`            |
| Feature modules       | `apps/frontend/src/features/`                                       |
| Shared renderer       | `packages/calm-react/src/`                                          |
| Run and test commands | `apps/frontend/README.md`                                           |
