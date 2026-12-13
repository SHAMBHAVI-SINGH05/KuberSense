# Production deployment

This guide deploys the existing app as a Vercel frontend with an API rewrite to Render. The browser
uses the Vercel origin for `/api` requests, so the existing HttpOnly, Secure, `SameSite=Strict`
cookie remains same-site. The Vercel rewrite destination is set to
`https://kubesense-api.onrender.com`; confirm that exact hostname in Render after creating the
service. If Render assigns a different hostname, update `client/vercel.json` to match before the
Vercel deployment.

## 1. Configure MongoDB Atlas

1. In the Atlas project, select or create the cluster and database `kubesense`.
2. Create a database user with `readWrite` access scoped to `kubesense`. This is separate from your
   Atlas website login.
3. In Network Access, add the outbound IP ranges shown for the Render service region. Avoid
   `0.0.0.0/0`; if broad shared ranges are not acceptable, use a Render dedicated outbound IP option.
4. Copy the Atlas application connection string. Keep it private and enter it only in Render as
   `MONGODB_URI`. Do not add it to this repository or Vercel.

No database migration or production data deletion is part of deployment preparation. The app's
Mongoose models may create their declared indexes when used.

## 2. Create the Render backend

1. In Render, create a Blueprint from this repository and choose the branch you intend to deploy.
   Render reads [`render.yaml`](render.yaml): service root `server`, `npm ci`, `npm start`, and
   `/api/health` as its health check.
2. Render uses the `PORT` it assigns. The server binds to `0.0.0.0` and Node.js 22 is selected by
   the `server/package.json` engine range.
3. In the Render service's Environment page, fill the Blueprint's unsynced values:
   - `MONGODB_URI`: the private Atlas connection string for the `kubesense` database.
   - `JWT_SECRET`: a new random value of at least 32 characters. Do not reuse a development or test secret.
   - `CLIENT_ORIGIN`: the exact production Vercel origin, for example `https://your-project.vercel.app`.
   - `GROQ_API_KEY`: optional for scans, required for AI features. Store it only on Render.
4. `NODE_ENV`, `JWT_EXPIRES_IN`, `GROQ_MODEL`, and `AI_TIMEOUT_MS` have production values in the
   Blueprint. The app defaults are `1d`, `openai/gpt-oss-120b`, and `15000` ms for the latter three.
5. After the first service is created, confirm its public `onrender.com` hostname matches the
   destination in `client/vercel.json`.

Render's single trusted ingress hop is configured in Express for client IP handling. Do not change
it to `trust proxy: true`; that would trust client supplied forwarding chains and weaken IP-based
rate limiting.

## 3. Create the Vercel frontend

1. Import the same GitHub repository as a Vercel project.
2. Set **Root Directory** to `client` and the framework to Vite. Use `npm ci` for install,
   `npm run build` for build, and `dist` as output.
3. Set the Vercel environment variable `VITE_API_URL` to `/api` for Production, Preview, and
   Development as needed. It is a public path, not a secret.
4. [`client/vercel.json`](client/vercel.json) forwards `/api/*` to the Render backend and serves
   `index.html` for frontend routes. The Vite development proxy remains local and is not used by
   the production build.

## Environment variable reference

| Name | Service | Required | Notes |
|---|---|---:|---|
| `NODE_ENV` | Render | Yes | Set to `production` for secure cookies. |
| `PORT` | Render | Platform | Render assigns it; do not hardcode a port. |
| `MONGODB_URI` | Render | Yes | Atlas connection string; private. |
| `JWT_SECRET` | Render | Yes | Random, at least 32 characters; private. |
| `CLIENT_ORIGIN` | Render | Yes | Exact Vercel production origin. |
| `GROQ_API_KEY` | Render | Optional | Required only for AI explanations and summaries; private. |
| `JWT_EXPIRES_IN` | Render | Optional | Defaults to `1d`. |
| `GROQ_MODEL` | Render | Optional | Defaults to `openai/gpt-oss-120b`. |
| `AI_TIMEOUT_MS` | Render | Optional | Defaults to `15000`. |
| `VITE_API_URL` | Vercel | Yes | Set to `/api`; the rewrite forwards it to Render. It is embedded in frontend output and must not contain secrets. |

Never put `MONGODB_URI`, `JWT_SECRET`, or `GROQ_API_KEY` in Vercel variables, frontend files,
GitHub Actions, or committed `.env` files.

## Verify and update

After you choose to deploy, check `https://<render-host>/api/health` returns HTTP 200 with
`{"status":"ok","ready":true,"db":"connected"}`. Then open the Vercel site and verify
registration, login, a YAML scan, report/history access, and AI behavior if the Groq key is set.
Check Render logs if the API is unhealthy, Atlas rejects the connection, or AI is unavailable.

To redeploy, update the connected branch and let Vercel and Render build their respective project
roots. If the Render hostname changes, update `client/vercel.json` and redeploy the frontend.
