# Testing report

This report records checks that were run in the current workspace. A test file existing in the
repository does not mean it has passed; statuses below reflect actual execution only.

## Executed checks

| Check | Purpose | Result | Status | Limitation |
|---|---|---|---|---|
| `npm test -- --runInBand` (from `server/`, `TEST_MONGODB_URI=mongodb://127.0.0.1:27017/kubesense_ci`) | Run backend unit and API tests against a temporary local MongoDB 8.0 container. | 15 suites passed; 186 tests passed; 0 failed. | Passed | AI calls are mocked. The MongoDB container is local and disposable. |
| `npm test` (from `client/`) | Test real page behavior for auth, YAML editing/upload, scan submission, report scores and findings filters, history search, and API errors/retry. | 1 test file passed; 9 tests passed; 0 failed. | Passed | Network/API calls and the CodeMirror widget are mocked; page state and user interactions are exercised. |
| `npm run build` (from `client/`) | Compile the React/Vite client for production. | Vite 6.4.6 transformed 799 modules and completed the build. | Passed | A successful build does not verify browser workflows or connectivity to a deployed API. |
| `npm ci` (from `server/`) | Verify the backend lockfile install used in CI. | Completed successfully. | Passed | npm reported 18 moderate dependency advisories; none were automatically changed. |

## CI configuration

`.github/workflows/ci.yml` now runs on pushes and pull requests. It starts a disposable MongoDB 8.0
service, runs the complete backend suite, runs the frontend suite, and builds the client with Node.js
22. The workflow has not yet run on GitHub, so its status is **not verified**.

## Not run

| Check | Purpose | Status | Reason |
|---|---|---|---|
| GitHub Actions run | Verify test installation and execution in GitHub's hosted runner. | Not run | Requires a push or pull request; no workflow result is claimed. |
| `npm ci` (from `client/`) | Verify the frontend lockfile install used in CI. | Failed on this Windows workspace | npm hit `EPERM` while unlinking a locked `lightningcss` native binary. A subsequent `npm install` restored the client dependencies and its tests/build passed. Linux GitHub runner behavior remains to be verified by Actions. npm reported 6 dependency advisories; none were automatically changed. |
| Live deployment and full browser end-to-end workflow | Verify production registration, scans, AI, and persistence in a live app. | Not run | Deployment is outside this task and no live URL is documented. |

## Current coverage notes

The backend has unit test files for YAML parsing, rules, scoring, cost estimation, units, masking,
AI behavior, rate limiting, feature helpers, and test database safety. It also has API test files for
auth, scans, health, and additional features.

## Database safety

`server/tests/setupEnv.js` does not load `.env` and clears `MONGODB_URI`. Database tests require an
explicit `TEST_MONGODB_URI`. `server/tests/helpers/db.js` rejects Atlas (`mongodb+srv`) and all
non-loopback hosts before connecting, rejects non-test database names in the URI, forces a
worker-specific `kubesense_test_<worker>` database, and uses a direct local connection. Cleanup
checks the active host and database name immediately before clearing or dropping data. The same
local-only URI is provided by the CI MongoDB service.

The API suite initially exposed a MongoDB driver/Jest runtime-adapter issue. Supplying Node's OS
runtime adapter to the test connection fixed it; the complete suite then passed. The upstream issue
tracks this Jest behavior and documents the same workaround: [MongoDB NODE-7832](https://jira.mongodb.org/browse/NODE-7832).

## Recommended next steps

1. Push changes or open a pull request and inspect the actual GitHub Actions result.
2. Add browser-level end-to-end tests if live application verification is needed.
