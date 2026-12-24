# Curriculum app data

Four JSON files, schema version 1.0.0. Import all four together.

- `curriculum.json`: 13,210 retained topics, 97 source domains, 687 blocks, 99 supplementary tasks (69 labs and 30 awareness tasks). Topics have unique IDs, source labels, optional consolidated details, depth, priority, assigned prompt, advisory prerequisites, track, global order and track order. Gap additions use their learning block as domain context.
- `prompts.json`: 8 original reusable prompt templates and placeholder rendering instructions.
- `dsa.json`: 130 named practice problems, 216 initial attempts (86 review attempts), concept queue and continuation policy.
- `tracks.json`: all four track queues, complete 216-day initial schedule, continuation rules.

## App integration

Use `tracks.firstPassDays` for the initial schedule. For continuation, resolve `queueTopicIds` in each track to `curriculum.topics`, skip completed items, and review advisory prerequisite blocks. The full queue includes every retained topic; no fixed number of continuation days is assumed. Topic `order` is global reference order, `trackOrder` is the independent learning queue. `scheduledDay` is null for continuation. For topic details, use `promptTopic` with the corresponding prompt template. For labs and awareness tasks use `curriculum.tasks`. For daily DSA, resolve `dsaAttemptId` to `dsa.initialAttempts`, then its `problemId` to `dsa.problems`. Store progress externally keyed by stable IDs; all imported `completed` values are false. Do not treat that as a reset instruction.

## Validation and limitations

All four files were parsed back as JSON; topic IDs, track partition, prompt references, block references and initial schedule references were checked. All 13,210 source topics are present once. The first 954 topics follow the existing initial plan; the other 12,256 follow the original block-level order. The original block graph is acyclic, but it is advisory and not a fully reviewed topic-level dependency graph. Promoted topics can precede their original deferred block prerequisites. No new semantic audit or complete new DSA problem bank was performed. The app may generate daily sessions dynamically; this is not a fixed calendar for every topic. No files from the earlier curriculum were edited.
