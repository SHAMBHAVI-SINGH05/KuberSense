# KubeSense

Kubernetes configuration health & cost analyzer. Paste or upload Kubernetes YAML and get
reliability, security and cost findings, 0–100 scores, an estimated monthly cost, and
AI-written explanations — **before** you deploy.

> KubeSense never executes uploaded YAML and never connects to a Kubernetes cluster.
> All results come from a deterministic rules engine; AI (Groq) only explains them.

## Tech stack
- **Frontend:** React (Vite), Tailwind CSS, React Router, Axios, CodeMirror, Recharts
- **Backend:** Node.js, Express, MongoDB Atlas (Mongoose), Zod, JWT (httpOnly cookie)
- **AI:** Groq API (backend only)
- **Tests:** Jest, Supertest

## Project structure
    client/   React app
    server/   Express API, rules engine, services, tests
    docs/     Assessment notes (CODE0_LOG.md)

## Status
🚧 In progress. Setup instructions, API docs and the scoring formula will be added as each part is built.
