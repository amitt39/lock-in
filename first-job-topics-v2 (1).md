# LOCK IN: first job syllabus

Target: junior full-stack developer at a startup, by end of April 2027.
Time: about 4 hours a day (about 3 on full-stack, 1 on DSA).

**A topic is done when you can** explain it in your own words, use it without AI, and fix it when it breaks.

## Now

### 1. Web basics
- HTML: document structure, semantic tags, links, images
- Forms: input types, labels, native validation, submission
- Accessibility: keyboard use, alt text, focus
- CSS: selectors, cascade, specificity, box model, units
- Layout: Flexbox, Grid, positioning, z-index
- Responsive: mobile-first, media queries, fluid sizing
- Tailwind: utilities, breakpoints, dark mode
- **Build:** a responsive page with a validated form

### 2. JavaScript
- Types, coercion, `==` vs `===`, value vs reference, shallow and deep copy
- Functions, callbacks, scope, hoisting, closures, `this`
- Arrays (`map`, `filter`, `reduce`, `find`, `sort`), objects, destructuring, spread
- Prototypes, classes, ES modules
- Event loop, promises, `async`/`await`, `Promise.all`
- `fetch`, HTTP errors, cancellation, race conditions
- DOM, events, bubbling, delegation, storage
- Debounce and throttle
- **Build:** a search box that calls an API and ignores stale results

### 3. Tools and TypeScript
- Git: commit, branch, merge, rebase, conflicts, pull requests
- npm, package.json, DevTools, breakpoints
- Types, interfaces, unions, narrowing
- Generics, utility types, `unknown` vs `any`
- **Build:** convert the search app to strict TypeScript

### 4. React and Next.js
- Components, props, state, lists and keys
- Effects, cleanup, refs, custom hooks
- Forms, loading, error and empty states
- Re-rendering and when to memoize
- Context, TanStack Query
- Next.js: routing, layouts, server and client components, data fetching, caching
- **Build:** a dashboard with filters and pagination

### 5. Backend
- HTTP: methods, status codes, headers, cookies, CORS
- Node.js: event loop, files, environment variables, streams (basics)
- Express: routing, middleware, central error handling
- REST design, pagination, validation with Zod
- **Build:** a CRUD API with validation and errors

### 6. Database
- SQL: CRUD, joins, grouping, subqueries, CTEs
- Schema design, relationships, keys, constraints, normalization
- Indexes, `EXPLAIN`, transactions, N+1 queries
- Migrations and one ORM (Prisma or Drizzle)
- **Build:** connect your API to PostgreSQL

### 7. Auth and security
- Password hashing with a library, sessions, JWT, secure cookies, OAuth basics
- Roles and ownership checks
- SQL injection, XSS, CSRF, secrets, rate limiting
- **Build:** users can access only their own data

### 8. Shipping
- Unit, API and one end-to-end test
- Docker basics, GitHub Actions
- Deployment, logs, error monitoring, rollback
- **Build:** deploy the full app with tests running in CI

### 9. DSA (daily, alongside everything)
- Big O
- Arrays, strings, hashing
- Two pointers, sliding window, binary search
- Stacks, queues, linked lists
- Recursion, trees, graph BFS and DFS
- Heaps, basic dynamic programming

## Later (after you can build a full app)

### 10. Startup extras
- LLM APIs, streaming, structured output, tool calling, basic RAG
- System design basics: caching, queues, load balancing, scaling

## Goals checklist (not daily study topics)

### 11. Job proof
- [ ] One deployed project with real users
- [ ] README with setup, demo and known limits
- [ ] Explain the architecture and trade-offs out loud
- [ ] One-page resume and clean GitHub profile
- [ ] Start applying in February
- [ ] Message founders directly with relevant work
