# Frontend — Katya

## Overview
Browser-based interface for the Semantic Literature Search system. Connects to the FastAPI backend on `http://localhost:8000` and lets users search papers semantically, view work details, explore similar works, and browse authors.

Currently added project_structure.txt (04.12.2026). It is not important, can be deleted.

## Tech Stack
- React 18 (JavaScript / JSX — no TypeScript)
- Vite (build tool and dev server, running on port 3000)
- Plain `fetch` for HTTP, React's `useState` / `useEffect` for state (no Redux)
- Plain CSS (no CSS framework for now)

## How to Run
1. Make sure the backend is running on `http://localhost:8000` (see main README).
2. Open a second terminal:
   cd frontend
   npm install
   npm run dev

## Pages & Endpoints   (table: page → which API endpoint it calls)
Page	Endpoint(s) used
Home / Search	GET /api/search?q=&k=&year_from=&year_to=&rerank=
Work Detail	GET /api/works/{work_id}, GET /api/works/{work_id}/similar?k=
Author Detail	GET /api/authors/{author_id}, GET /api/authors/{author_id}/works?k=&offset=&order=
Popular Works (home fallback)	GET /api/works?k=&year_from=&year_to=
Status indicators	GET /api/health, GET /api/ready

## Design Decisions    (why Vite, why no Redux, port config, etc.)
- Vite instead of Create React App — faster dev server, smaller footprint.
- Plain JavaScript + JSX — no TypeScript tooling.
- No state manager — useState / useEffect are sufficient.
- Fixed port 3000 — backend CORS allows exactly http://localhost:3000. vite.config.js sets port: 3000, strictPort: true.
- All fetch calls live in src/api/client.js — single place to change the API base URL or add endpoints.
- API base URL hardcoded — http://localhost:8000 for now; .env is a possible later refinement.

## Future Work         (what's not built yet)

**Still TO DO:**
- Figure out if we leave just this 1000-works dataset (that is currently only in our WeChat group, as I understand), or if we make the same .dump with the embeddings for all 25000 works.
- How an outsider (like the Professor) will be able to run our project.
   -The set-up process needs to be optimized, like providing a detailed script with instructions, that will do all the downloading (and work around the problems that may be encountered)
