# LOCK IN daily learning engine

## Goal

Open Today, see what to do, and manually check each task off when it is done. Full-Stack is the main track for the four-month job-readiness goal. The existing curriculum stays available in All topics.

## Current scope

- Open Today directly after sign-in. There is no skills check, placement questionnaire, or timer.
- Today currently assigns one AI Concepts topic from the curriculum. It picks the first unchecked topic in module order. An unfinished topic returns on the next open day. Completing it leaves the current day’s checklist in place, and the next open day advances.
- DSA assigns one concept per open day, starting with programming basics and then arrays. The learner checks it off after two different independent Easy solves on their chosen platform. Practice Problems in All topics are optional.
- Every task in Today refers to a predefined item in All topics. Tech news is a recurring roadmap item with a new article attached when available. The read check belongs to that day, outside permanent topic progress.
- Tech news selects one recent story you haven’t seen from practical Full-Stack and AI articles. The picked story and its manual read status are saved per account and date.
- Save one checklist per account and local date when a plan is first generated. Reopening the same day restores that checklist instead of picking different tasks.
- Save manual completion and undo. Share curriculum completion with All topics and keep separate records for exercises and other checklist tasks.

## Build order

1. [x] Define the base checklist and its order.
2. [x] Add private daily plan storage with one saved plan per account and date.
3. [x] Show saved plans on Today and persist manual checkboxes.
4. [x] Generate a one-topic AI Concepts checklist and share its completion with All topics.
5. [ ] Decide how to choose the first Full-Stack tasks and how existing completions guide the next eligible Full-Stack step. The first milestone is an interactive form. Required prerequisites block a task and recommended prerequisites guide its order.
6. [ ] Connect those selection rules to Today so it can create a checklist when the day has no saved plan.

History lists saved prior checklists and news by date with their recorded statuses. Carry-forward beyond the existing concept progression, extra batches, detailed DSA progression, and project and interview scheduling are deferred. Keep Today focused on the current checklist while the first task-selection rules are settled.
