# How KubeSense works

A plain-language guide to the code, for anyone who needs to understand or present it.

## 1. What happens when you click "Scan YAML"

1. `client/src/pages/NewScan.jsx` sends `POST /api/scans` with the text. The browser adds the login cookie.
2. `middleware/auth.js` checks the cookie and loads the user. No valid cookie: **401**.
3. `middleware/validate.js` checks the request's shape with Zod. Wrong shape: **422**.
4. `controllers/scan.controller.js` calls `analyzeYaml()` and saves the result.
5. The browser opens `/scans/:id` and shows the report.

The important part is `analyzeYaml()` in `services/scanService.js`. It is a **pure function**: the same input
always gives the same output, and it never touches the database or the AI.

| Step | File | Job |
|---|---|---|
| Parse | `services/yamlParser.js` | Text → objects, with line numbers for errors |
| Check kinds | `services/validationService.js` | Separates resources we scan from ones we don't |
| Rules | `rules/*` | Each rule returns the problems it finds |
| Score | `services/scoringService.js` | Starts at 100 and subtracts penalties |
| Cost | `services/costService.js` | Requests × replicas × price × 730 hours |
| Gate | `services/gateService.js` | Pass or fail, using the user's policy |
| Mask | `utils/mask.js` | Replaces secrets with `********` before saving |

## 2. How a rule works

A rule is one small file with an `id`, a `severity`, the kinds it `appliesTo`, and a `check()` function.
`check()` returns a list of problems; an empty list means everything is fine. To add a rule, create the
file, add one line to `rules/index.js`, an example to `rules/examples.js`, and a bad and a good test file.

## 3. The feature pages

**Dashboard** (`insightsService.getDashboard`). MongoDB calculates the averages and totals itself. This is
called **aggregation**. `$match` keeps only the user's scans, and `$facet` runs several calculations in one
query. The browser receives one small result instead of every scan.

**Workloads** (`insightsService.getWorkloads`). Reads scans from newest to oldest. The first time a workload
appears is its latest state; later appearances only add to its score history.

**Fix Studio** (`fixCatalog.js` and `fixService.js`). `fixCatalog` lists every fix KubeSense can make.
`fixService` applies the chosen ones to a *copy* of the parsed YAML, prints it, and scans it again. That is
why the new score is real. Parsed YAML is edited instead of plain text, so comments survive and the
structure stays correct.

**Compare** (`compareService.js`). Two findings are the same issue if the rule, resource and container
match. Line numbers are ignored, because adding one line at the top would move every other line.

**Policies and Settings** (`settingsService.js`). Only the user's own choices are stored on the User
document. `getSettings()` puts them on top of the defaults. Old reports never change, because each scan
stores its own results.

**Cost planner** (`CostPlanner.jsx`). Runs in the browser, so numbers change instantly. It uses the same
formula as the server.

**Ask AI** (`aiService.answerQuestion`). The AI has no memory, so each question is sent with the scan's
findings and the last six messages. The reply must be JSON in an exact shape. Rule IDs that are not in the
scan are removed.

## 4. How the frontend is organised

| Folder | Job |
|---|---|
| `api/` | One function per server request |
| `pages/` | One file per screen |
| `components/` | Reusable parts; `ui.jsx` has the small ones |
| `hooks/useFetch.js` | Loading, error and data states for every page |
| `context/` | Values the whole app needs: the user, the theme, notifications |
| `index.css` | Colours by role ("surface", "ink"). Dark mode only changes the values |

Pages are loaded with `lazy()`, so the login page does not download the editor and charts.

## 5. What MongoDB stores

- **users**: name, email, password hash, settings.
- **scans**: owner, masked YAML, findings, scores, cost, gate result, AI summary.

Findings are stored *inside* the scan (**embedded**) because a report always needs them together.

## 6. Security decisions

| Decision | Reason |
|---|---|
| Login token in an httpOnly cookie | Scripts in the page cannot read it |
| Every query includes the user's ID | Changing an ID in the URL cannot show someone else's scan |
| 404 for another user's scan | 403 would confirm that the scan exists |
| Mask before saving | A leaked database would not contain the detected secrets |
| Limit on YAML aliases | A tiny file could otherwise expand to gigabytes |
| AI replies checked with Zod | AI output is untrusted input |

## 7. Practice questions

<details><summary>Why doesn't the AI find the problems itself?</summary>

It can give a different answer each time and can invent issues. Rules are repeatable, testable and work
offline. AI is good at explaining, so that is its only job.
</details>

<details><summary>Why can applying fixes make the cost go up?</summary>

Going from one replica to two doubles the reserved CPU and memory. Reliability often costs money, and the
app shows that instead of hiding it.
</details>

<details><summary>Why is the overall score limited to 60 when there is a critical issue?</summary>

Otherwise good reliability and cost scores could hide a dangerous setting, such as a privileged container.
</details>

<details><summary>Why doesn't KubeSense add a health check for you?</summary>

The path and port depend on the app. A wrong liveness probe makes Kubernetes restart a healthy app again
and again, which is worse than having none.
</details>

<details><summary>What would you improve next?</summary>

Support more kinds (CronJob, DaemonSet), share policies within a team, and run the scan automatically in a
CI pipeline.
</details>
