# KubeSense

[![CI](https://github.com/SHAMBHAVI-SINGH05/KuberSense/actions/workflows/ci.yml/badge.svg)](https://github.com/SHAMBHAVI-SINGH05/KuberSense/actions/workflows/ci.yml)

**Find reliability, security and cost problems in Kubernetes YAML before you deploy it.**

KubeSense is a full-stack (MERN) web application. Paste or upload a Kubernetes configuration and it
reports what is risky, which line it is on, how to fix it, a health score, and an estimated monthly
cost. Optional AI explains the results in plain language.

> KubeSense never runs uploaded YAML and never connects to a cluster. A deterministic rules engine
> makes every decision; the AI only explains the results.

**Live demo:** [KubeSense on Vercel](https://client-lake-alpha-83.vercel.app)

**Contents:** [The problem](#the-problem) · [Features](#features) · [Example result](#example-result) ·
[Screenshots](#screenshots) · [Technologies](#technologies-used) · [Architecture](#application-architecture) ·
[Production deployment](#production-deployment) · [Setup](#setup-and-installation) · [Running the app](#running-the-application) ·
[Code0 experience](#ai-development-experience-code0) · [API](#api) · [Rules](#rules) ·
[Scoring](#scoring-formula) · [Cost estimate](#cost-estimate) · [Limitations](#known-limitations)

## The problem

Kubernetes accepts many configurations that are valid but unsafe: a single replica, no health checks,
a privileged container, a password in plain text, or no resource requests. These often show up only as
an outage, a security incident or an unexpected bill. KubeSense finds them while they are still a text file.

## Features

### Main features

- **Context-aware rules engine.** 15 rules cover reliability, security and cost. Severity depends on
  context: mounting `docker.sock` is more serious than mounting an ordinary host path, and replica
  checks apply only to Deployments and StatefulSets. Every finding points to a line in the file.
- **Fix Studio.** Choose fixes, see a side-by-side comparison, and get the new score from a real
  re-scan of the changed YAML. Fixes are marked *Low risk* or *Check first*. Values that only the
  developer can know, such as health-check paths and CPU sizes, are never guessed.
- **Policies and deploy gate.** Set your own limits, switch rules off, and define what "ready to
  deploy" means: minimum score, no critical or high issues, and a monthly budget. Every new scan
  gets a clear pass or fail.
- **Compare scans.** See what was fixed, what is new and what is still open between two versions,
  with the change in score and cost.
- **Cost planner.** Change replicas, CPU and memory to see the monthly and yearly difference before
  editing any YAML.
- **AI that explains, not decides.** A summary, explanations of single findings, and follow-up
  questions about a report. The AI receives the engine's findings and cannot change scores. Replies
  are checked against a schema, and everything else works without AI.
- **Secret masking.** Likely credentials are replaced with `********` before anything is saved or
  sent to the AI, including passwords inside URLs, command options and unsupported resource kinds.

### Pages

| Page | What it is for |
|---|---|
| Dashboard | Average health, score trend, issues by severity, most common problems |
| Workloads | Every scanned Deployment, StatefulSet and Pod, with its latest score, history and cost |
| New scan | Editor with syntax colours, file upload, three examples, clickable syntax errors |
| Report | Scores, gate result, findings with filters, cost, AI help, PDF export |
| Fix Studio | Choose, preview, download or save fixes |
| History | Search, filter, delete, or pick two scans to compare |
| Compare | Differences between two scans |
| Cost planner | What-if cost calculations |
| Policies | Deploy gate, limits and rule switches |
| Rules library | All 15 rules with a tested bad and good example |
| Settings | Light or dark theme, own prices, profile, password |

Accounts are separate: users can open only their own scans. The layout also works on phones.

## Example result

This is the actual engine output for the app's **Web app with common mistakes** example (a one-replica `nginx:latest`
Deployment with a hard-coded password, plus a Service):

| Overall | Security | Reliability | Cost | Estimated cost |
|---|---|---|---|---|
| **78 (Good)** | 76 | 65 | 100 | $6.53 / month |

| Severity | Rule | Line | Finding |
|---|---|---|---|
| High | SEC-006 | 23 | Possible hard-coded credential in `DB_PASSWORD` (value masked) |
| Medium | REL-001 | 7 | Only 1 replica |
| Medium | REL-002 | 17 | Missing liveness probe |
| Medium | REL-003 | 17 | Missing readiness probe |
| Medium | SEC-001 | 17 | Container may run as root |
| Medium | REL-004 | 18 | Image uses the `latest` tag |
| Medium | REL-005 | 24 | No CPU or memory limits |
| Low | SEC-003 | 17 | Privilege escalation is not disabled |

After applying the four available fixes in Fix Studio, the score rises to **90** and the issues drop
from 8 to 4. The estimate rises to $13.07, because the app now runs two replicas.

## Screenshots

**Dashboard**
![Dashboard with average health, score trend and common problems](docs/screenshots/dashboard.png)

**Scan report**
![Scan report with scores, deploy gate, cost and findings](docs/screenshots/report.png)

**Fix Studio**
![Fix Studio with selected fixes, new score and side-by-side YAML](docs/screenshots/fix-studio.png)

**Compare scans**
![Comparison of a scan before and after fixes](docs/screenshots/compare.png)

**Cost planner**
![Cost planner with current and planned monthly cost](docs/screenshots/cost-planner.png)

## Technologies used

| Area | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS, React Router, Axios, CodeMirror, Recharts, jsdiff |
| Backend | Node.js, Express 5, Zod, `yaml` parser |
| Database | MongoDB Atlas, Mongoose |
| Security | JWT in an httpOnly cookie, bcryptjs, Helmet, express-rate-limit |
| AI | Groq API (optional, called only from the backend) |
| Testing | Jest, Supertest, Vitest, React Testing Library |

## Application architecture

```mermaid
flowchart LR
    UI["React app"] -->|"REST API + login cookie"| API["Express API<br/>auth, validation, rate limits"]
    API --> Parse
    subgraph Pipeline["Scan pipeline (no database or AI)"]
        Parse["Parse YAML"] --> Kinds["Check kinds"] --> Rules["Run 15 rules"] --> Score["Score"] --> Cost["Estimate cost"] --> Gate["Deploy gate"] --> Mask["Mask secrets"]
    end
    Mask --> DB[("MongoDB")]
    DB -.->|"saved findings, on request"| AI["Groq AI"]
    AI -.->|"checked JSON"| UI
```

Key decisions:

- **The scan is one pure function.** It uses no database or AI, so it is predictable and easy to test.
- **Each rule is its own file** with a failing and a passing YAML example. New rules are added to one registry.
- **Fix Studio reuses the scan.** Fixes are applied to a copy, which goes through the same pipeline, so
  the "after" score is measured and not guessed.
- **AI runs in a separate request,** so a slow or unavailable AI service cannot block a scan.
- **Ownership is part of the database query.** Another user's scan returns 404, which does not reveal that it exists.

## Production deployment

The production frontend is available at [client-lake-alpha-83.vercel.app](https://client-lake-alpha-83.vercel.app).
Vercel serves the React application and rewrites `/api/*` requests to the Render Express API. This keeps
browser API requests on the frontend origin and preserves the existing HttpOnly, Secure,
`SameSite=Strict` authentication cookie. MongoDB Atlas stores application data; Groq is called only by
the backend for optional AI explanations.

The live health check at [`/api/health`](https://client-lake-alpha-83.vercel.app/api/health) was
verified to return HTTP 200 with the API ready and MongoDB connected. Its CORS response allows the
production Vercel origin. The frontend SPA route fallback was also checked. These checks confirm
availability and readiness; they do not replace signing in and exercising the app in a browser.

For hosting setup, production environment variables, and redeployment instructions, see
[DEPLOY.md](DEPLOY.md). Keep `MONGODB_URI`, `JWT_SECRET`, and `GROQ_API_KEY` private in Render's
environment settings; do not put backend secrets in Vercel or commit them to the repository.

### Project structure

```text
client/src/
  api/  components/  context/  hooks/  pages/  utils/
server/
  src/
    config/        environment, database, rule thresholds, scoring, pricing, gate
    models/        User, Scan
    routes/        URL definitions
    controllers/   request and response handling
    services/      parsing, scanning, scoring, cost, gate, fixes, compare, AI
    rules/         reliability/, security/, cost/ and the rule registry
    middleware/    login, validation, rate limits, ownership, errors
    validators/    request schemas
    utils/         Kubernetes helpers, units, secret masking
  tests/           unit tests, API tests, YAML fixtures
docs/CODE0_LOG.md     Code0 activity log
docs/HOW_IT_WORKS.md  plain-language guide to the code
```

## Setup and installation

**You need:** Node.js 22 (the version used in development), a MongoDB Atlas cluster, and optionally a
[Groq API key](https://console.groq.com/keys).

```bash
git clone https://github.com/SHAMBHAVI-SINGH05/KuberSense.git
cd KuberSense
npm --prefix server install
npm --prefix client install
cp server/.env.example server/.env
```

Then edit `server/.env`:

| Name | Required | Purpose |
|---|---|---|
| `MONGODB_URI` | yes | Atlas connection string (database `kubesense`) |
| `JWT_SECRET` | yes | Random string of at least 32 characters that signs login tokens |
| `JWT_EXPIRES_IN` | no (`1d`) | How long a login lasts |
| `PORT` | no (`5000`) | API port; the client's development proxy expects 5000 |
| `CLIENT_ORIGIN` | no (`http://localhost:5173`) | Frontend address allowed to call the API |
| `GROQ_API_KEY` | no | Turns on AI features; without it they show an error message and scanning still works |
| `GROQ_MODEL` | no (`openai/gpt-oss-120b`) | Any model from [Groq's current list](https://console.groq.com/docs/models) |
| `AI_TIMEOUT_MS` | no (`15000`) | AI request timeout in milliseconds |

Generate a `JWT_SECRET` with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

`.env` is ignored by Git. Never commit real keys.

## Running the application

Use two terminals, both in the project root:

```bash
npm --prefix server run dev    # terminal 1: API on http://localhost:5000
npm --prefix client run dev    # terminal 2: app on http://localhost:5173
```

Open <http://localhost:5173>, register, choose an example on the **New scan** page, then click **Scan YAML**.

**Run the tests:** start a disposable local MongoDB service (or use Docker), then set the explicit
test-only URI. The backend helper accepts loopback MongoDB hosts only and always uses a
`kubesense_test_<worker>` database; it never falls back to `MONGODB_URI` or reads the app's `.env`.

```powershell
$env:TEST_MONGODB_URI = 'mongodb://127.0.0.1:27017/kubesense_ci'
npm --prefix server test -- --runInBand
npm --prefix client test
```

The full backend suite has 186 tests; all passed locally against a temporary MongoDB 8.0 container.
The frontend suite exercises login and registration, YAML editing/upload and scan submission,
report scores and severity filters, history search, and API error/retry behavior. AI calls are mocked.

**Build the frontend:**

```bash
npm --prefix client run build
```

**Latest verified checks:** backend 186/186 tests passed, frontend 9/9 tests passed, and the
frontend production build passed. See the [testing report](docs/testing.md) for test scope and
limitations. The [latest GitHub Actions run](https://github.com/SHAMBHAVI-SINGH05/KuberSense/actions/runs/49117416672)
for the pushed production API URL change completed successfully.

## AI development experience: Code0

I used the **Code0 VS Code extension** during development, from planning through debugging. These are the
main tasks; the [Code0 activity log](docs/CODE0_LOG.md) has the details.

| # | Task | How Code0 helped | Outcome |
|---|---|---|---|
| 1 | **Architecture planning** | Proposed the single-backend design, scan pipeline, data models and milestones | An agreed build plan. I chose Groq, although Code0 had suggested Gemini |
| 2 | **Authentication and User model** | Suggested storing only bcrypt hashes, httpOnly cookies, and the same error for an unknown email and a wrong password | Register, login, logout and protected routes |
| 3 | **Rules engine and scan backend** | Planned and implemented one file per rule, line-number lookup, scoring, cost estimates, masking and AI validation | 15 rules, with a failing and a passing YAML example for each |
| 4 | **Debugging the test database** | Compared MongoDB and driver versions, read the driver source and tried another version | The root cause was not confirmed. I chose a separate Atlas test database, which solved the practical problem |

I also used Claude Code as an additional assistant. It built the Dashboard, Workloads, Fix Studio, Compare,
Cost planner, Policies, Rules library and Settings pages with their APIs, restyled the interface, extended
secret masking, and drafted this README. That work is not counted as Code0 activity.

## API

All responses are JSON. Errors always look like `{ "error": { "message": "...", "details": [...] } }`.
Scan routes require the auth cookie set by register/login.

| Method | Path | Description | Success | Errors |
|---|---|---|---|---|
| GET | `/api/health` | API + DB status | 200 | |
| POST | `/api/auth/register` | `{ name, email, password }` → creates user, sets cookie | 201 | 409 email taken, 422, 429 |
| POST | `/api/auth/login` | `{ email, password }` → sets cookie | 200 | 401, 422, 429 |
| POST | `/api/auth/logout` | clears cookie | 204 | |
| GET | `/api/auth/me` | current user | 200 | 401 |
| PATCH | `/api/auth/me` | `{ name }` → change name | 200 | 401, 422 |
| PUT | `/api/auth/password` | `{ currentPassword, newPassword }` | 204 | 401, 422, 429 |
| POST | `/api/scans` | `{ yaml, title?, source?: paste\|upload\|fix, fileName? }` → scan + save | 201 | 401, 422 (empty/malformed YAML with line/col, no supported kinds) |
| GET | `/api/scans` | history. Query: `search`, `severity`, `minScore`, `maxScore`, `page`, `limit` | 200 | 401, 422 |
| GET | `/api/scans/:id` | one scan with findings | 200 | 401, 404 |
| DELETE | `/api/scans/:id` | delete a scan | 204 | 401, 404 |
| GET | `/api/scans/compare?base=&target=` | fixed, new and open issues between two scans | 200 | 401, 404, 422 |
| GET | `/api/scans/:id/fixes` | available fixes, and findings that need a person | 200 | 401, 404 |
| POST | `/api/scans/:id/fixes/preview` | `{ findingIds }` → changed YAML and re-scan result; saves nothing | 200 | 401, 404, 422 |
| POST | `/api/scans/:id/ai/summary` | AI summary (stored on the scan) | 200 | 401, 404, 422 no findings, 429, 502/503/504 AI problems |
| POST | `/api/scans/:id/findings/:findingId/explain` | AI explanation of one finding | 200 | 401, 404, 429, 502/503/504 |
| POST | `/api/scans/:id/ai/ask` | `{ question, history? }` → answer based on the scan | 200 | 401, 404, 422, 429, 502/503/504 |
| GET | `/api/dashboard` | totals, averages, trend, common problems | 200 | 401 |
| GET | `/api/workloads` | latest state of each workload | 200 | 401 |
| GET | `/api/rules` | all rules with examples | 200 | 401 |
| GET | `/api/settings` | the user's settings and the defaults | 200 | 401 |
| PUT | `/api/settings/policy` | `{ thresholds, disabledRules, gate }` | 200 | 401, 422 |
| PUT | `/api/settings/pricing` | `{ cpuPerCoreHour, memoryPerGiBHour }` | 200 | 401, 422 |

## Supported kinds

Deployment, Pod, StatefulSet, Service, ConfigMap, Namespace. Other kinds are listed as
*unsupported* in the scan result instead of failing (a file with only unsupported kinds returns 422).

## Rules

| ID | Category | Default severity | Checks |
|---|---|---|---|
| REL-001 | Reliability | Medium (Low if 0) | Deployment/StatefulSet replicas missing or < 2 |
| REL-002 | Reliability | Medium | container without livenessProbe |
| REL-003 | Reliability | Medium | container without readinessProbe |
| REL-004 | Reliability | Medium (High if no image) | `latest` or missing image tag |
| REL-005 | Reliability | Medium | missing CPU/memory limits |
| SEC-001 | Security | Medium "may run as root" / High "runs as root" | runAsNonRoot / runAsUser |
| SEC-002 | Security | Critical | `privileged: true` |
| SEC-003 | Security | High (Low if not set) | allowPrivilegeEscalation |
| SEC-004 | Security | High | hostNetwork / hostPID / hostIPC |
| SEC-005 | Security | Critical/High/Medium by path | hostPath volumes (docker.sock, /etc, …) |
| SEC-006 | Security | High (Medium in ConfigMap) | possible hard-coded credentials (values masked) |
| COST-001 | Cost | Medium | missing or invalid CPU/memory requests |
| COST-002 | Cost | Medium | CPU request > 4 cores per container |
| COST-003 | Cost | Medium | memory request > 8 GiB per container |
| COST-004 | Cost | Low | total requests × replicas > 16 cores or 32 GiB |

Default thresholds live in `server/src/config/rules.js`. Each user can change them on the Policies page.

## Scoring formula

Configured in `server/src/config/scoring.js`.

1. Each category (Reliability, Security, Cost) starts at **100**.
2. Each finding subtracts a penalty: **Critical 30, High 15, Medium 7, Low 2**.
3. Findings of the same rule are grouped; one rule's total penalty is capped at
   **2 × its highest single penalty** (so one repeated issue can't zero a score alone).
4. Category scores are floored at 0.
5. **Overall = 0.40 × Security + 0.35 × Reliability + 0.25 × Cost**, rounded.
6. If any **Critical** finding exists, Overall is capped at **60**.
7. Grade: ≥ 90 Excellent, ≥ 75 Good, ≥ 50 Fair, otherwise Poor.

This is KubeSense's own measure, not an official Kubernetes standard.

## Cost estimate

`server/src/config/pricing.js` holds **example** prices: $0.0316 per CPU core-hour and $0.0042 per GiB-hour.
Each user can enter their own prices in Settings.

```text
monthly = Σ workloads (CPU request cores × $/core-hour + memory GiB × $/GiB-hour) × replicas × 730 h
```

Containers without valid requests count as 0 and the estimate is marked *incomplete*. Real bills also
depend on node types, discounts, storage and network use.

## Security notes

- Passwords are hashed with bcrypt (cost 12). The login token is in an httpOnly, SameSite=Strict cookie.
- Rate limits: 20 auth attempts per 15 minutes per IP, and 10 AI requests per minute per user.
- YAML is read only as data, with limits on aliases, request size (1 MB) and documents (50).
- AI replies are validated and displayed as plain text.

## Known limitations

- **Secret masking works by pattern, so it can miss something.** Examples are secrets under an ordinary
  name, in comments, in image names, or after short options such as `-p`. Remove real credentials before scanning.
- Fix Studio works on the masked copy, so hidden values must be put back after downloading.
- Fixes are refused for YAML that shares the changed value through an alias.
- The Workloads page uses the latest 200 scans.
- Only the six supported kinds are checked; CronJobs, Jobs and DaemonSets are not.

## Planned improvements

- More resource kinds, such as CronJob and DaemonSet
- Policies shared by a team
- Running scans automatically in a CI pipeline
