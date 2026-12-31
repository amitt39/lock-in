# Daily learning engine

All topics follows the [first-job syllabus](../first-job-topics-v2%20%281%29.md). Now contains the eight Full-Stack modules and the parallel DSA track. The eight Build checkpoints require the preceding material in their modules. Startup extras appear under Later and become eligible for Today and Fetch more after the Shipping build. Job proof has its own checklist. Its checkmarks use the same per-account storage and never enter the daily selector.

A new learning day starts at 4:00 AM in the browser’s time zone. Today opens the saved checklist for that day or asks Render to create it. Supabase picks one unchecked topic per available track in syllabus order. Existing days, including retired lessons and saved news, are reopened from their saved rows. Today, Fetch more and All topics share topic checkmarks. Old standalone checklist tasks retain their original daily checkmarks.

Complete the required checklist to unlock each Fetch more choice. A track with an unfinished extra pauses its own fetches. Returning an extra removes its assignment and its checkmark for that learning day, if present. An unfinished extra can come up on a later day. History shows an extra if it was completed on the learning day it was assigned.

## Run locally

Use a disposable Supabase project or a local Supabase stack. Supply its URL and publishable key as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for Vite. Render accepts the same values as `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. The server listens on `LOCK_IN_AGENT_HOST` and `LOCK_IN_AGENT_PORT` when set. Start it with `npm run dev:agent` and the frontend with `npm run dev`.

Run `npm test`, `npm run lint`, and `npm run build`. In a disposable database, the historical SQL tests exercise their corresponding functions through migration `20261226000016`. Apply `20261226000017` next and run `supabase/tests/first_job_syllabus.sql` to test the current behavior. The SQL fixtures roll back their data. The old and new migrations are preserved in order.

## Release

Migration `20261226000017` adds the fixed selector and removes the reviewer’s write endpoints while retaining existing account rows. Apply it before switching Render to the new API and then rolling out Vercel. Keep the Vercel rewrite for `POST /api/today-plan`. Deploy the release commit with the scheduled reviewer workflow removed. Account resets are scoped and run separately after review.
