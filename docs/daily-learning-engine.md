# LOCK IN daily learning engine

## Goal

Open Today, see what to do, and manually check each task off when it is done. Full-Stack is the main track for the four-month job-readiness goal. The existing curriculum stays available in All topics.

## Current scope

- Open Today directly after sign-in. There is no skills check, placement questionnaire, or timer.
- Today uses the task-selection agent on dates without a saved checklist. Every active learning track contributes one task, and Tech news joins them when an eligible article is available. AI Concepts follows the first unchecked topic in module order.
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

The [curriculum catalog](../data/full-stack-learning-path.json) maps all 36 Full-Stack modules. All topics remains available for independent study. Today and Fetch more use only the active milestone for the signed-in account. The nine-step contact form milestone is approved for everyone.

The first nine steps lead to **Build a Contact Form with Native Validation**. HTML Document Structure and Attributes both follow Introduction to HTML. Forms requires both and unlocks Input Types, Labels, and Form Submission. Native Form Validation requires Input Types and Form Submission. The exercise requires Labels and Native Form Validation.

The authenticated `read_full_stack_milestone()` function follows approved proposals only after every step of the predecessor is checked. When several successors name the current milestone, it follows the earliest approval with all declared predecessors complete, breaking ties by proposal ID. A missing or pending successor pauses new Full-Stack assignments. DSA, AI Concepts and eligible news continue as usual.

On a new day the agent offers the first unchecked step in milestone order. **Fetch more** can only add topics from that same active milestone per request. A later fetch can enter an approved successor once the current milestone, required checklist and latest batch are complete. For the [ten-step HTTP server proposal](../scripts/fixtures/http-server.json), Client-Server Architecture comes first. The final exercise requires Functions even when all other prerequisites are checked.

### Reference curriculum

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

An approved milestone uses catalog IDs and lists each prerequisite earlier in the milestone or in a declared predecessor. It can add requirements to the catalog prerequisites. For example, a milestone covering PostgreSQL tables and columns must include **What is the Relational Model?** first. Existing checkmarks count across subjects.

| After the required unit | Optional topics |
|---|---|
| CSS and responsive layouts | Tailwind CSS, after learning plain CSS. |
| Relational data and PostgreSQL | Prisma or Drizzle for data access. MongoDB as an alternate datastore. Redis and caching once the uncached API works. |
| React, forms, and local state | Advanced React, Redux Toolkit, Zustand, TanStack Query, React Hook Form, or Next.js. These build on basic React and ordinary forms. |
| Authentication, authorization, and web security | File storage and uploads, WebSockets and real-time communication. |
| Deployment and operations | Background jobs and queues, performance optimization, monorepos and alternate tooling. |
| Full-Stack project and walkthrough | Interview-specific questions and timed drills. |

Unlisted lessons in the main modules are extra practice or reference after the related unit. For example, advanced JavaScript internals follow JavaScript fundamentals, deeper rendering and workers follow the browser unit, and advanced SQL and profiling follow the database unit. The catalog alone does not unlock a milestone.

## Verify the task selection agent

Run `npm run dev:agent` with Node.js 22 or later. It starts a separate server on `127.0.0.1:4174`. Use `LOCK_IN_AGENT_HOST` and `LOCK_IN_AGENT_PORT` to override the bind address.

Send `POST /api/task-selection` with the signed-in user’s Supabase access token in the `Authorization: Bearer` header and a JSON body such as `{"date":"2026-12-26"}`. Supply the user’s local calendar date. The server verifies the session and uses its identity to read progress and news history. The response contains the active learning tasks and an eligible news article when available, with app-resolved titles and available links. Selection is read-only. [Supabase user verification](https://supabase.com/docs/reference/javascript/auth-getuser)

Set these variables for the server process or in the gitignored `.env.local` file.

| Variable | Value |
|---|---|
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | The project's URL and publishable key. The existing `VITE_SUPABASE_*` values also work. |
| `LOCK_IN_FULL_STACK_PATH_FILE` | Optional agent-side catalog validation override. It must contain the active milestone IDs. The signed-in account’s milestone still determines eligibility and order. |
| `LOCK_IN_MODEL_ENDPOINT` | Full URL of a Chat Completions-compatible endpoint with strict JSON Schema support. |
| `LOCK_IN_MODEL_NAME`, `LOCK_IN_MODEL_API_KEY` | Model identifier and server-side credential. |

The agent reports `MISSING_CANDIDATES` if an unfinished learning track has no eligible task. A news feed failure remains retryable. The server determines the active slots before each model request, including the news slot only when it has an eligible article. Only eligible IDs, titles, and curriculum progress counts go to the model. Invalid selections get one retry. [Chat Completions structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=chat)

## Run Today with the agent

Apply migrations through [20261226000010](../supabase/migrations/20261226000010_approved_full_stack_milestones.sql), including the proposal storage migration first. The plan save function stores zero to three roadmap entries and the news decision in one transaction, including the article when there is one. Requests for the same account and date reopen the saved checklist. Older saved days retain their existing tasks and news.

After a non-empty checklist is complete, **Fetch more** calls an authenticated Supabase function for up to four Full-Stack roadmap topics. It stops at the first unmet prerequisite. The database stores these assignments separately, checks the caller's saved progress and news, and serializes requests for the same day. Checking an extra uses the ordinary topic completion, so future plans use the same ordered queue. History shows extras checked on their assignment date in the local time zone used at fetch. The database rechecks the first eligible Full-Stack ID (including its absence) before saving a new checklist. Approval, topic checks and assignments share a per-account transaction lock. If eligibility changes while selection is running, the save rejects the stale result. Today reopens a winning plan or offers a retry. Keep the SQL topic catalog aligned with `data/full-stack-learning-path.json` in future migrations.

Unchecking an extra keeps it on Today. **Return to roadmap** removes today's assignment and clears its same-day All topics checkmark in one transaction. Fetch more can offer the topic again in prerequisite order. Each assignment gets a new ID so a delayed retry cannot remove a later assignment of the same topic. Reopening a predecessor blocks new successor tasks while preserving saved tasks, extras and unrelated checkmarks.

Run `npm run dev:agent` and `npm run dev` locally. Vite proxies `/api/today-plan` and the read-only `/api/task-selection` endpoint to the local agent. Use the same `LOCK_IN_AGENT_PORT` for both processes if you override the default port.

In production, run `node server/index.js` on a Node host with the Supabase and model environment variables above. Route the frontend’s same-origin `POST /api/today-plan` to that server and forward its `Authorization` header. A static frontend needs this proxy or rewrite from its hosting platform. Keep the Groq key in the Node host’s environment. The separate `/api/task-selection` endpoint can still be used for read-only verification.

## Local milestone preview

Run `npm run preview:milestones` to validate the [two fixtures](../scripts/milestones.js) and print four scenarios. Each scenario shows a new Today checklist, then simulates checking every required item before Fetch more. The preview uses in-memory checkmarks and a sample article. It needs no credentials or network access.

- `npm run preview:milestones -- --through 9` checks all nine contact form steps and pauses Full-Stack.
- `npm run preview:milestones -- --through 9 --approve-successor` opens **Understand a browser request** for that run.
- Use `--through 0` to `--through 14` for consecutive checkmarks, repeat `--checked <topic-id>` for individual All topics checkmarks, and use `--no-news` to simulate an empty feed.

The command simulates approval in memory. It never reads or changes account approvals. Each milestone ends when every step, including its final exercise, is checked.

## Saved learning goal

[Migration 20261226000008](../supabase/migrations/20261226000008_learning_goals.sql) adds one optional goal per account. Open **Learning goal** while signed in and choose **Save goal** to confirm the suggested wording or your edits. The target date starts blank and is only a planning target.

For each future milestone proposal, call `await readLearningGoal(client, userId)` from [learningGoalStore.js](../src/learning/learningGoalStore.js) with the authenticated client and its verified user ID. Each call reads the current row and returns `{ targetRole, primaryGoal, targetDate }`. The date is a `YYYY-MM-DD` string or `null`. A missing row returns `null` for the whole goal. Read failures throw so a reviewer can distinguish them from an unset goal.

The form-to-database transition remains a separate roadmap rule. Goal edits leave milestones, daily selection, checkmarks and History unchanged.

## Review milestone proposals locally

[Migration 20261226000009](../supabase/migrations/20261226000009_milestone_proposals.sql) adds isolated proposal storage. It does not seed accounts. A proposal keeps the original content and ordered steps. Approval sets the account's approval time once. Saved plans and assignments stay in place.

1. Use a disposable local Supabase instance with the repository migrations applied through `20261226000010`. Create a confirmed test user in local Supabase Auth. Use its local API URL and publishable key for Vite, even if your usual `.env.local` points to a hosted project.
2. Start a separate development server. The example uses the default local Supabase port and an unused agent port so it cannot reach your usual agent. Replace the placeholder with the local publishable key.

   ```sh
   VITE_SUPABASE_URL=http://127.0.0.1:54321 \
   VITE_SUPABASE_PUBLISHABLE_KEY='<local publishable key>' \
   LOCK_IN_AGENT_PORT=1 npm run dev -- --host 127.0.0.1 --port 5179 --strictPort
   ```

3. Open `http://127.0.0.1:5179` and sign in with the disposable account. A new account without a checklist may show a Today retry while the agent is offline. **Proposals** still works independently. On narrow screens, use the clipboard icon.
4. Choose **Proposals → Import server draft**. The development-only importer checks the [reviewed ten-step draft](../scripts/fixtures/http-server.json) against the contact form predecessor with the existing validator. Check that the last exercise requires Functions. Repeat the import and confirm one pending proposal.
5. Choose **Approve**, refresh, and reopen **Proposals**. Reimporting the same draft retains **Approved**. A second account starts with no proposals. To test a failed save, take the browser offline before approval, reconnect, and retry **Approve**.

Run `npm test` for client and agent checks. With PostgreSQL connection settings pointing to a disposable migrated database, run these commands from the repository root. The SQL files roll back their test data. The concurrency specs use PostgreSQL’s `isolationtester` and clean up their test users. Check the output for errors and a waiting writer in each permutation.

```sh
for suite in supabase/tests/*.sql; do psql -X -v ON_ERROR_STOP=1 -f "$suite" || break; done
isolationtester < supabase/tests/approval_selection.spec
isolationtester < supabase/tests/return_fetch.spec
```

## Scheduled milestone reviewer

The GitHub Actions workflow runs daily at 00:30 UTC (06:00 in India) and can also be run manually from the default branch. It uses the configured account's current saved Learning goal and Full-Stack checkmarks. It skips before reaching the model if the account has no saved goal, already has a pending or approved successor for its current milestone, or another review is in progress. The next review becomes eligible when the approved successor becomes current.

The reviewer uses the same curriculum and validator as the local preview. It derives prerequisite order from the approved catalog and asks the model to choose a practical exercise and any essential supporting topics. It saves only a pending proposal, which appears in **Proposals**. Review its learning order and exercise before approving it. Scheduled runs never approve proposals. A database lease and a final eligibility check prevent retries, goal edits, and intervening manual proposals from publishing a stale draft.

### Enable the production schedule

1. Apply [migration 20261226000011](../supabase/migrations/20261226000011_scheduled_milestone_reviewer.sql) after 20261226000010.
2. Create a GitHub Actions environment named `milestone-reviewer` and restrict deployments to the default branch. Set environment variables `SUPABASE_URL`, `LOCK_IN_REVIEWER_ACCOUNT_ID` (the exact Supabase user UUID), `LOCK_IN_MODEL_ENDPOINT`, and `LOCK_IN_MODEL_NAME`. Set environment secrets `LOCK_IN_REVIEWER_SUPABASE_KEY` (a backend-only Supabase secret key) and `LOCK_IN_MODEL_API_KEY`.
3. Set repository variable `LOCK_IN_REVIEWER_ENABLED` to `true` once the workflow is on the default branch. Run **Review next LOCK IN milestone** manually and check the status. Expect `pending_saved` or a skip reason such as `successor_exists`. To pause automatic runs, set the repository variable to `false`.

For a one-off run, use `npm run review:milestone` with the same environment variables. This command can save a pending draft in the configured database. Use a disposable account for testing. The database test `supabase/tests/scheduled_milestone_reviewer.sql` rolls back its fixtures.

### Portfolio learning transition

Before drafting past the PostgreSQL milestone, the reviewer waits until all its
steps are checked, including **Connect Node.js to PostgreSQL**. Checking off that
exercise confirms the independent save-and-verify workflow. Checking only the
exercise early does not advance the reviewer, and removing a checkmark during a
review prevents it from saving a draft.

The next review drafts **Feedback Tracker: Submit and view saved feedback** as
a pending milestone. Future proposals use the same project and the saved goal.
The normal approval and duplicate-proposal rules still apply. This requires
[migration 20261226000013](../supabase/migrations/20261226000013_portfolio_reviewer_transition.sql).
