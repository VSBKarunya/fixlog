# FixLog

FixLog is a small maintenance request tracker for college facilities, labs and classrooms. Scattered messages about broken equipment, plumbing or electrical issues are difficult to follow. FixLog allows a reporter to describe an issue, a maintenance coordinator to prioritise and assign it, and staff to preserve a timestamped work history until the issue is resolved.

[Interactive browser demo](https://vsbkarunya.github.io/fixlog/) · [Automated test results](https://github.com/VSBKarunya/fixlog/actions/runs/50529634359)

The hosted demo uses fictional records and browser storage. The local MERN setup below uses the actual Express API and MongoDB.

## What it does

- Create a request with title, location, reporter, description, category and priority.
- Search the queue by title, location, request ID, category or assignee, and filter by status and priority.
- Show live counts of open, in-progress, urgent and recently resolved requests.
- Assign staff, update priorities, record progress, resolve an issue and reopen it if it recurs.
- Require an assignee for in-progress work and a note for resolution or reopening.
- Protect concurrent updates with a record version and preserve an append-only history of changes.

## Technology and architecture

React 19 and Vite provide the interface. Node.js 24 and Express 4 provide JSON APIs. The MongoDB 6 driver persists ticket documents in MongoDB 8. Lucide supplies interface icons. Node's built-in test runner and Playwright cover rules, APIs, persistence and browser workflows.

```mermaid
flowchart LR
  UI[React interface] --> API[Express JSON API]
  API --> Rules[Shared validation rules]
  API --> Repo[MongoDB repository]
  Repo --> DB[(MongoDB tickets)]
```

| Path | Responsibility |
|---|---|
| `src/App.jsx` | Queue, filters, new request and detail forms |
| `src/api.js` | HTTP requests and failure messages |
| `shared/tickets.js` | Input validation, lifecycle and event construction |
| `server/app.js` | Express routing and HTTP error handling |
| `server/repository.js` | MongoDB storage, query and atomic conditional updates |
| `test/` | Unit, HTTP, demo and MongoDB integration tests |
| `browser-smoke.mjs` | End-to-end browser test against MongoDB |
| `docs/` | Interactive static demonstration generated from React |

A ticket document has an ObjectId, reporting fields, status, priority, assignee, version, timestamps and history array. Each update compares the submitted version, atomically sets changed fields, increments the version and pushes one history event. If another user updates the ticket first, the API returns a conflict. This prevents a stale update from silently overwriting work.

## Run locally

Requirements: Node 22.12+ (24 recommended), npm, and MongoDB or Docker.

```sh
npm ci
cp .env.example .env
docker compose up -d db
npm run build
npm start
```

Open http://127.0.0.1:3002. If MongoDB is already running, skip Docker and set `MONGODB_URI` in `.env`. Use `npm run dev:api` and `npm run dev` in separate terminals for development. The Vite proxy reads `PORT` from `.env`.

The browser-only demo can be built using `npm run build:demo`, then served from `docs/` with any static web server. It starts with six fictional records and persists edits in browser storage. To preview without the database, use `npm exec vite -- --mode demo --host 127.0.0.1`. The full API version uses MongoDB.

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Database readiness |
| GET | `/api/tickets` | All outstanding and up to 200 recent resolved tickets |
| POST | `/api/tickets` | Validate and create a request (201) |
| PATCH | `/api/tickets/:id` | Apply a lifecycle update with a version (200 or 409) |

The POST payload contains `title`, `location`, `reporter`, `description`, `category` and `priority`. PATCH accepts `version`, `status`, `priority`, `assignee` and `note`. Invalid inputs return 400, unsupported content types 415, missing records 404 and stale updates 409.

## Tests and demonstration

```sh
npm test
TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test
npm run build
npx playwright install chromium
TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm run test:browser
```

The supplied browser test exercises creating, assigning, resolving and reloading a request with a temporary MongoDB database. CI is configured to start MongoDB and run all tests. Locally, eight tests passed and the MongoDB test was skipped because the database and driver were unavailable. The interactive demo was also manually exercised in Chrome, including reporting, assignment, resolution and activity history. Production and demo builds succeeded. The [first public CI run](https://github.com/VSBKarunya/fixlog/actions/runs/50529634359) completed successfully, including the MongoDB integration and browser smoke tests.

## Known limitations

This is a small single-workspace prototype. It has no authentication, notifications, attachments or separate organisations. Keep the database and application local if using real names. The resolved list is limited to the most recent 200 records, while outstanding work remains visible. The static demo is device-local and cannot coordinate updates across users. The API and in-memory demo both use the same validation rules.

## Code0 development experience

A read-only Code0 VS Code extension review was performed during assisted development. The new local project was not indexed and the initial repository-scoped lookup selected an earlier workspace, so that lookup was stopped. A fresh chat received exact FixLog code excerpts and was instructed to review only those excerpts. The following results were checked against source and tests.

| Activity | Code0 feedback | Independent verification and outcome |
|---|---|---|
| Lifecycle rules | Confirmed that assignment is required for in-progress work and that resolution/reopening need notes. Suggested making the boolean expression clearer and testing the HTTP rejection. | Split the condition into named `resolving` and `reopening` values. The rule tests and HTTP 400 test verify rejection of unassigned progress. |
| Atomic database updates | Explained that `findOneAndUpdate` with `_id` and version prevents two updates from both succeeding, and suggested concurrent requests with the same base version. | Verified `$inc` and `$push` occur within the conditional write. A local HTTP test sends ten concurrent updates, asserts one succeeds and nine return 409, and verifies one new history event. A separate real-MongoDB test checks persistence and the same race; it requires MongoDB. |
| React update and conflict handling | Warned that a stale version may keep an old draft on screen and recommended visible recovery plus disabled submission while pending. | The existing form catches errors and prevents duplicate submissions. Added an explicit conflict message explaining that refresh replaces the draft, preserving the user's ability to copy notes first. Verified the successful update and history workflow in the browser demo. |

These activities describe the extension-assisted development review. Karunya should repeat the exercises in the candidate's own Code0 session and explain the implementation during the assessment.
