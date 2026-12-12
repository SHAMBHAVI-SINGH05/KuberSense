# Code0 (CodeZero) Activity Log

Draft entries written with Code-Zero's help. The "What I independently verified"
section of each entry is written by me alone.

---

## Activity 1 – Architecture planning

**Date:** 2026-12-12

**What I asked:**
Inspect the empty project folder and propose an architecture for KubeSense (MERN + AI):
folder structure, dependencies, MongoDB models, milestones, likely challenges, and the
open questions I needed to decide.

**What Code0 suggested:**
- A single Express backend (no microservices) with a pipeline:
  YAML parser → kind validation → rules engine → scoring → cost estimate → secret masking → save.
- One file per rule, each a pure function, so every rule can be unit-tested with a good and a bad YAML.
- The rules engine decides results; AI only explains them and runs on separate requests,
  so scanning works even when AI is down.
- Models: User, Scan (findings embedded), Policy (later). Every query filtered by owner.
- JWT in an httpOnly cookie, CodeMirror editor, no multer, mongodb-memory-server for tests.
- Questions for me: AI provider, YAML parser, and the state of the repo.

**My decisions:**
- AI provider: **Groq** (Code0 had suggested Gemini; I chose Groq).
- YAML parser: **`yaml`**, because it gives line/column numbers.
- I created the Git repo and GitHub remote myself.

**What was changed:**
A plan with milestones M0–M8 (MUST) and S1–S3 (SHOULD) was submitted and approved in
CodeZero. No code was written in this activity.

**Outcome:**
An agreed architecture and build order; work starts at M0 (project setup).

### What I independently verified
<!-- To be written by me -->

---

## Activity 2 – Database design (part 1: User model)

**Date:** 2026-12-13

**What I asked:**
Build authentication (register, login, logout, protected routes) and design the User model.

**What Code0 suggested:**
- `User` with `name`, `email` (unique index, lowercased, trimmed), `passwordHash` and timestamps.
- Store only a bcrypt hash. `passwordHash` has `select: false`, so normal queries never load it,
  and a `toJSON` transform removes it from every API response as a second safety net.
- Validate input twice: zod at the API edge (422 with per-field messages) and Mongoose at the database.
- JWT stored in an httpOnly, SameSite=Strict cookie that expires together with the token (1 day).
- The same "Invalid email or password" message for an unknown email and a wrong password.
- The Scan model (part 2) comes in M5 and will reference `User` with ownership checks.

**What was changed:**
`server/src/models/User.js`, auth validators/middleware/controller/routes, `cookie-parser` and
`express-rate-limit` wired in; client `AuthContext`, `ProtectedRoute`, Login and Register pages.

**Outcome:**
13/13 server tests pass (`npm --prefix server test`); client builds.

### What I independently verified
<!-- To be written by me -->

---

## Activity 4 – Debugging a real error: test database would not start

**Date:** 2026-12-13

**What happened:**
The new auth tests used `mongodb-memory-server` (a throwaway MongoDB started by the tests).
Every database test failed with:
`MongooseServerSelectionError: Missing required sub-document 'driver' in the client metadata document`.
Health and rate-limit tests (no database) still passed.

**How Code0 investigated:**
- Checked which MongoDB binary was downloaded: **8.3.16** (the library's default, a short-lived
  "rapid release"), and which driver was installed: **mongodb 7.9.1** (via Mongoose 9).
- Read the driver's source (`node_modules/mongodb/lib/cmap/handshake/client_metadata.js`):
  it always sends the `driver` field, which pointed at a server/driver incompatibility rather
  than our code. The same driver connected fine to Atlas.
- A web search found no exact match, so the cause remained a hypothesis.
- Tried pinning MongoDB **8.0.4** (long-term support). Its Windows download is 740 MB and the
  test hook timed out halfway, leaving a partial file in `D:\mongodb-binaries`.

**My decision:**
Use a separate database on my Atlas cluster for tests instead of downloading 740 MB.

**What was changed:**
- `tests/helpers/db.js`: connects to Atlas with a forced database name `kubesense_test_<worker>`,
  refuses to run unless the name contains `_test_`, empties collections after each test and drops
  the test database at the end.
- `tests/setupEnv.js`: reads `.env` into a separate object, so the app code inside tests can never
  pick up the real database URL. This also fixed a bug in the first version, where
  `delete process.env.MONGODB_URI` was undone by dotenv reloading `.env`.

**Outcome:**
13/13 tests pass in about 36 s. The root cause of the 8.3.16 error was **not** confirmed;
we worked around it.

### What I independently verified
<!-- To be written by me -->

---

## Activity 3 – Rules engine planning and implementation

**Date:** 2026-12-13

**What I asked:**
Complete the backend with all required features: YAML parsing, the rules engine, scoring,
cost estimate, scan history API and the AI summary/explanation.

**What Code0 suggested:**
- Pipeline as one pure function (`scanService.analyzeYaml`): parse → classify kinds → run rules →
  score → estimate cost → mask secrets. No database or AI inside it, so it is easy to test.
- The `yaml` package's node tree gives each finding a line number; when a field is missing,
  the finding points to the nearest parent that exists (where the user would add it).
- One file per rule. Each rule declares `id`, `category`, `severity`, `appliesTo` (kinds) and a
  `check()` that returns only what varies; `makeFinding()` builds the full finding shape.
  `rules/index.js` is the single registry.
- Severity nuance instead of "everything is a vulnerability": e.g. SEC-001 is Medium when the user
  is unknown ("may run as root") and High when root is explicit; SEC-005 grades hostPath by path.
- Scoring: per-severity penalties, a per-rule cap, weighted categories, and a cap on the overall
  score when a Critical finding exists — all in `config/scoring.js`, documented in the README.
- Secrets are masked by character position, so formatting and line numbers stay the same.
- The AI gets only findings plus the one masked resource snippet, must answer in JSON, is validated
  with zod, is retried once on bad output, and fails with clear 502/503/504 errors.

**What was changed:**
15 rule files, parser/validation/scan/scoring/cost/AI services, Scan model, scan and AI routes,
a bad and a good fixture per rule, and unit + API tests. README documents the API and formula.

**Outcome:**
`npm --prefix server test`: 11 suites, 120/120 tests pass.

### What I independently verified
<!-- To be written by me -->
