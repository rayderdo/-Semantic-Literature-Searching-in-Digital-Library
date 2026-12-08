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


## Current previews
available at /docs/current frontend preview folder.

(right now only the first drafts of the functionality are done, the problem of UX in searching encountered, see below. cannot continue my part untill resolved)

## Current issues

1. Back-end does not support full pagination, it only gives the maximum of 100 results, and so the pagination is done in the front-end within these first 100 results (page offset is 20, so 5 pages is maximum). This is shown as "hey user, there are 100+ results! You can take a look at the top 100 matching results, filtered by citation count (if i remember correctly)! if you want to see more than a 100 results, make your query more precise!" 
This is an issue, but it does not require current solving, because generally no one cares about ore than a 100 results.

## Solved Issues

============================================================
## 05.12.2026 Additional backend requests needed (UX problem of unintuitive searching)
- needs to be resolved by 07.12.2026 for me to continue my frontend part!

Hi [backend dev],

Two small additions to the API would unblock the frontend's
Authors and Works flows. Both are new query parameters on
existing patterns — no schema changes, no changes to existing
endpoint behaviour.

---- 1. Authors by name -------------------------------------

Currently GET /api/authors/{author_id} only accepts an
OpenAlex ID. End users know names, not IDs. Please add:

    GET /api/authors?q=<name substring>&k=<int, default 10, max 100>

Response — array:

    [
      {
        "author_id": "A5030760311",
        "name": "Siddharth Sharma",
        "affiliation": null,
        "works_count": 42,
        "cited_by_count": 1200,
        "h_index": 8
      }
    ]

Implementation notes:
  - Case-insensitive substring match on authors.name:
        WHERE name ILIKE '%' || q || '%'
  - Order by cited_by_count DESC NULLS LAST, name ASC
    (so prominent matches surface first)
  - No match → empty array [], not 404
  - q is required, min length 1, max 500 (consistent with
    /api/search q)

---- 2. Works by title -------------------------------------

Same problem on the Works side: GET /api/works/{work_id}
needs an exact ID. Please extend the existing list endpoint:

    GET /api/works?q=<title substring>&k=<int, default 10, max 100>

Response — array of work objects (same shape as today's
/api/works output): work_id, title, publication_year,
cited_by_count, authors, doi, pdf_url, etc.

Implementation notes:
  - Substring match on works.title:
        WHERE title ILIKE '%' || q || '%'
  - Order by cited_by_count DESC, publication_year DESC
  - If q is OMITTED, keep today's behaviour (most-cited
    works list). If q is PRESENT, run the title search.
    Backward compatible.
  - Existing year_from / year_to filters can apply the same
    way they do today.

---- What does NOT change -----------------------------------

  - GET /api/works/{work_id}              (exact ID lookup)
  - GET /api/works/{work_id}/similar?k=   (unchanged — the k
                                           parameter keeps
                                           working exactly
                                           as today)
  - GET /api/authors/{author_id}
  - GET /api/authors/{author_id}/works?k=&offset=&order=

Frontend flow after these land:
  - User searches a name → we show a list from
    /api/authors?q= → user picks one → we call the existing
    /api/authors/{id} and /api/authors/{id}/works with
    that ID. No change to those two endpoints.
  - Same for works: user types a title → list from
    /api/works?q= → user picks one → we call the existing
    /api/works/{id} and /api/works/{id}/similar?k=.
    The k for similar works is set by the frontend, so
    /similar is untouched.

---- Nice-to-have (not blocking) ----------------------------

GET /api/authors/{author_id} currently returns works_count,
cited_by_count, h_index as null. Populating these from the
authors table would help users pick the right "John Smith"
from a name-search list. Optional.

---- Why ----------------------------------------------------

Without these, the Authors tab requires typing "A5030760311"
and the Works tab requires "W3035035250". That's only usable
if the ID came from somewhere else first. With the two
endpoints above, both tabs become real entry points.
============================================================
