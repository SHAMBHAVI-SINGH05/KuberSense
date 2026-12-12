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
