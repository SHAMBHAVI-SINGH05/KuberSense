# KubeSense

Kubernetes configuration health & cost analyzer. Paste or upload Kubernetes YAML and get
reliability, security and cost findings, 0–100 scores, an estimated monthly cost, and
AI-written explanations — **before** you deploy.

> KubeSense never executes uploaded YAML and never connects to a Kubernetes cluster.
> All results come from a deterministic rules engine; AI (Groq) only explains them.

## Tech stack
- **Frontend:** React (Vite), Tailwind CSS, React Router, Axios
- **Backend:** Node.js, Express 5, MongoDB Atlas (Mongoose), Zod, JWT (httpOnly cookie), `yaml` parser
- **AI:** Groq API (backend only, optional)
- **Tests:** Jest, Supertest

## Project structure
    client/                React app
    server/src/
      config/              env validation, DB, rule thresholds, scoring formula, pricing
      models/              User, Scan
      routes/ controllers/ HTTP layer
      services/            yamlParser, validationService, scanService, scoringService,
                           costService, aiService, prompts
      rules/               one file per rule + index.js (registry)
      middleware/          auth, validation, rate limits, ownership (loadScan), errors
      utils/               k8s helpers, units, secret detection/masking, finding builder
    server/tests/          unit + API tests, fixtures/rules/<RULE>.bad|good.yaml
    docs/CODE0_LOG.md      Code0 activity log

## Setup
Requirements: Node.js 20+, a MongoDB Atlas cluster.

```bash
# server
cd server
npm install
cp .env.example .env      # then fill in MONGODB_URI, JWT_SECRET (and GROQ_API_KEY for AI)
npm run dev               # http://localhost:5000

# client (second terminal)
cd client
npm install
npm run dev               # http://localhost:5173 (proxies /api to the server)
```

### Environment variables (`server/.env`)
| Name | Required | Purpose |
|---|---|---|
| `MONGODB_URI` | yes | Atlas connection string (database `kubesense`) |
| `JWT_SECRET` | yes | ≥ 32 random characters, signs login tokens |
| `JWT_EXPIRES_IN` | no (`1d`) | login lifetime |
| `CLIENT_ORIGIN` | no (`http://localhost:5173`) | allowed CORS origin |
| `GROQ_API_KEY` | no | enables AI features; without it AI endpoints return 503 |
| `GROQ_MODEL` | no (`llama-3.3-70b-versatile`) | check the current list at console.groq.com/docs/models |
| `AI_TIMEOUT_MS` | no (`15000`) | AI request timeout |

### Tests
```bash
npm --prefix server test
```
API tests use the same Atlas cluster but a separate database (`kubesense_test_<worker>`), which is
emptied after each test. The AI is always mocked — tests never call Groq.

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
| POST | `/api/scans` | `{ yaml, title?, source?: paste\|upload, fileName? }` → scan + save | 201 | 401, 422 (empty/malformed YAML with line/col, no supported kinds) |
| GET | `/api/scans` | history. Query: `search`, `severity`, `minScore`, `maxScore`, `page`, `limit` | 200 | 401, 422 |
| GET | `/api/scans/:id` | one scan with findings | 200 | 401, 404 |
| DELETE | `/api/scans/:id` | delete a scan | 204 | 401, 404 |
| POST | `/api/scans/:id/ai/summary` | AI summary (stored on the scan) | 200 | 404, 422 no findings, 429, 502/503/504 AI problems |
| POST | `/api/scans/:id/findings/:findingId/explain` | AI explanation of one finding | 200 | 404, 429, 502/503/504 |

A user can only see their own scans: another user's scan id returns **404**.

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

Thresholds live in `server/src/config/rules.js`.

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

## Cost estimate
`server/src/config/pricing.js` — **example** prices, always labelled *Estimate*:

    monthly = Σ workloads (CPU request cores × $/core-hour + memory GiB × $/GiB-hour) × replicas × 730 h

Containers without valid requests count as 0 and the estimate is marked *incomplete*.

## Security notes
- Passwords: bcrypt (cost 12). JWT in an httpOnly, SameSite=Strict cookie.
- Rate limits: auth 20 / 15 min per IP; AI 10 / min per user.
- Possible secrets in YAML are replaced by `********` **before** saving and before anything is sent to the AI.
- YAML is parsed as data only (alias-bomb protection, 1 MB body limit, max 50 documents).
- AI output is validated with zod and treated as untrusted text.
