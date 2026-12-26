# LOCK IN daily learning engine

## Goal

Open Today, see what to do, and manually check each task off when it is done. Full-Stack is the main track for the four-month job-readiness goal. The existing curriculum stays available in All topics.

## Current scope

- Open Today directly after sign-in. There is no skills check, placement questionnaire, or timer.
- Today uses the task-selection agent on dates without a saved checklist. Every unfinished learning track contributes one task, and Tech news joins them when an eligible article is available. AI Concepts follows the first unchecked topic in module order.
- DSA assigns one concept or pattern per open day in practice-roadmap order. The learner studies on Striver, practices on LeetCode, and checks off the assigned topic manually.
- Every task in Today refers to a predefined item in All topics. Tech news is a recurring roadmap item with a new article attached when available. The read check belongs to that day, outside permanent topic progress.
- Tech news selects one recent story you haven’t seen from practical Full-Stack and AI articles. The picked story and its manual read status are saved per account and date. Today saves the remaining learning tasks when the feed loads successfully without an eligible story. With no active slots, Today saves an empty checklist without calling the model.
- Save one checklist per account and local date when a plan is first generated. Reopening the same day restores that checklist instead of picking different tasks.
- Save manual completion and undo. Share curriculum completion with All topics and keep separate records for exercises and other checklist tasks.

## Build order

1. [x] Define the base checklist and its order.
2. [x] Add private daily plan storage with one saved plan per account and date.
3. [x] Show saved plans on Today and persist manual checkboxes.
4. [x] Generate a one-topic AI Concepts checklist and share its completion with All topics.
5. [x] Define the junior Full-Stack path, from HTML foundations through deploying and explaining an authenticated application.
6. [x] Connect those selection rules to Today so it can create a checklist when the day has no saved plan.

History lists saved prior checklists and news by date with their recorded statuses. It includes only extras completed on their assignment date. Carry-forward beyond the existing concept progression, detailed DSA progression, and project and interview scheduling are deferred. Keep Today focused on the current checklist while the first task-selection rules are settled.

## Full-Stack roadmap

The [ordered roadmap](../data/full-stack-learning-path.json) maps all 36 Full-Stack modules. Today assigns one of the 162 required Full-Stack topics or one of two Core CS prerequisites, using the same manual checkmark as All topics.

The first nine steps lead to **Build a Contact Form with Native Validation**. HTML Document Structure and Attributes both follow Introduction to HTML. Forms requires both and unlocks Input Types, Labels, and Form Submission. Native Form Validation requires Input Types and Form Submission. The exercise requires Labels and Native Form Validation.

**Fetch more** stops at the exercise until it is checked, even if the batch has space left. Once the required checklist and latest batch are complete, the next fetch resumes in roadmap order with Semantic HTML. Existing checkmarks still count, and saved assignments stay in place.

1. HTML and accessible forms
2. CSS and responsive layouts
3. Web fundamentals and Git
4. JavaScript fundamentals
5. DOM, asynchronous JavaScript, and browser requests
6. Project tooling and TypeScript
7. Node.js, HTTP, and Express
8. REST APIs, validation, and error handling
9. Relational data and PostgreSQL
10. React, forms, and local state
11. Authentication, authorization, and web security
12. Application testing
13. Deployment and operations
14. Full-Stack project and walkthrough

The agent follows the first unfinished required step. When a prerequisite is missing, the agent follows that dependency until it finds a topic the learner can start. For example, Today offers **What is the Relational Model?** before PostgreSQL tables and columns, and **Why Indexing Improves Query Performance** before PostgreSQL indexes. Existing checkmarks count across subjects.

| After the required unit | Optional topics |
|---|---|
| CSS and responsive layouts | Tailwind CSS, after learning plain CSS. |
| Relational data and PostgreSQL | Prisma or Drizzle for data access. MongoDB as an alternate datastore. Redis and caching once the uncached API works. |
| React, forms, and local state | Advanced React, Redux Toolkit, Zustand, TanStack Query, React Hook Form, or Next.js. These build on basic React and ordinary forms. |
| Authentication, authorization, and web security | File storage and uploads, WebSockets and real-time communication. |
| Deployment and operations | Background jobs and queues, performance optimization, monorepos and alternate tooling. |
| Full-Stack project and walkthrough | Interview-specific questions and timed drills. |

Unlisted lessons in the main modules are extra practice or reference after the related unit. For example, advanced JavaScript internals follow JavaScript fundamentals, deeper rendering and workers follow the browser unit, and advanced SQL and profiling follow the database unit. Today only assigns steps listed in the required units and the prerequisites they use.

## Verify the task selection agent

Run `npm run dev:agent` with Node.js 22 or later. It starts a separate server on `127.0.0.1:4174`. Use `LOCK_IN_AGENT_HOST` and `LOCK_IN_AGENT_PORT` to override the bind address.

Send `POST /api/task-selection` with the signed-in user’s Supabase access token in the `Authorization: Bearer` header and a JSON body such as `{"date":"2026-12-26"}`. Supply the user’s local calendar date. The server verifies the session and uses its identity to read progress and news history. The response contains the active learning tasks and an eligible news article when available, with app-resolved titles and available links. Selection is read-only. [Supabase user verification](https://supabase.com/docs/reference/javascript/auth-getuser)

Set these variables for the server process or in the gitignored `.env.local` file.

| Variable | Value |
|---|---|
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | The project's URL and publishable key. The existing `VITE_SUPABASE_*` values also work. |
| `LOCK_IN_FULL_STACK_PATH_FILE` | Optional override for the [default Full-Stack path](../data/full-stack-learning-path.json). Use ordered `units` with `id` and `steps`, or a flat array of steps. Each step has `topicId` and a `prerequisites` array of earlier topic IDs. Use `[]` for a step with no prerequisites. A step marked `prerequisiteOnly: true` is assigned when required by a later step. Cross-subject entries are limited to the Core CS prerequisites supported by the save function. |
| `LOCK_IN_MODEL_ENDPOINT` | Full URL of a Chat Completions-compatible endpoint with strict JSON Schema support. |
| `LOCK_IN_MODEL_NAME`, `LOCK_IN_MODEL_API_KEY` | Model identifier and server-side credential. |

The agent reports `MISSING_CANDIDATES` if an unfinished learning track has no eligible task. A news feed failure remains retryable. The server determines the active slots before each model request, including the news slot only when it has an eligible article. Only eligible IDs, titles, and curriculum progress counts go to the model. Invalid selections get one retry. [Chat Completions structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=chat)

## Run Today with the agent

Apply the Supabase migrations through `supabase/migrations/20261226000007_contact_form_milestone.sql` before deploying. The plan save function stores zero to three roadmap entries and the news decision in one transaction, including the article when there is one. Requests for the same account and date reopen the saved checklist. Older saved days retain their existing tasks and news.

After a non-empty checklist is complete, **Fetch more** calls an authenticated Supabase function for up to four Full-Stack roadmap topics. It stops at the first unmet prerequisite. The database stores these assignments separately, checks the caller's saved progress and news, and serializes requests for the same day. Checking an extra uses the ordinary topic completion, so future plans use the same ordered queue. History shows extras checked on their assignment date in the local time zone used at fetch. Extras use the default roadmap catalog seeded from `data/full-stack-learning-path.json`. When that roadmap changes, update the catalog in a new migration.

Unchecking an extra keeps it on Today. **Return to roadmap** removes today's assignment and clears its same-day All topics checkmark in one transaction. Fetch more can offer the topic again in prerequisite order. Each assignment gets a new ID so a delayed retry cannot remove a later assignment of the same topic.

Run `npm run dev:agent` and `npm run dev` locally. Vite proxies `/api/today-plan` and the read-only `/api/task-selection` endpoint to the local agent. Use the same `LOCK_IN_AGENT_PORT` for both processes if you override the default port.

In production, run `node server/index.js` on a Node host with the Supabase and model environment variables above. Route the frontend’s same-origin `POST /api/today-plan` to that server and forward its `Authorization` header. A static frontend needs this proxy or rewrite from its hosting platform. Keep the Groq key in the Node host’s environment. The separate `/api/task-selection` endpoint can still be used for read-only verification.

## Saved learning goal

[Migration 20261226000008](../supabase/migrations/20261226000008_learning_goals.sql) adds one optional goal per account. Open **Learning goal** while signed in and choose **Save goal** to confirm the suggested wording or your edits. The target date starts blank and is only a planning target.

For each future milestone proposal, call `await readLearningGoal(client, userId)` from [learningGoalStore.js](../src/learning/learningGoalStore.js) with the authenticated client and its verified user ID. Each call reads the current row and returns `{ targetRole, primaryGoal, targetDate }`. The date is a `YYYY-MM-DD` string or `null`. A missing row returns `null` for the whole goal. Read failures throw so a reviewer can distinguish them from an unset goal.

The form-to-database transition remains a separate roadmap rule. Goal edits leave milestones, daily selection, checkmarks and History unchanged.
