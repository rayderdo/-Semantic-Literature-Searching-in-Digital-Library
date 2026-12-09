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

09.12.2026

1. There is some problem with database, where works are not connected with the authors properly (author's work count is null, whereas he has works and they are searchable in the Author tab.) For example, A5036808970 Ibomoiye Domor Mienye has 2 works (W4296079469, A5036808970) but his work count is Null

2. There is a problem with requesting Author's works: the returned JSON-array idoesn't have all authors listed (like in regular work-search query). It misleads the user to think that the author they searched is the only one author of the work, whereas it is not true. Example: if you search works of "author_id": "A5036808970", this work will show up "work_id": "W4296079469", but it actually has more than 1 author.

============================================================
Hi [backend dev],

Two small API inconsistencies from the frontend side — both
are join/aggregate gaps in existing endpoints, not schema
issues. Data is already in the DB (works, work_authors).

---- 1. /api/authors/{id} returns null stats ----------------

Currently:
  GET /api/authors/A5036808970
  -> { "author_id": "A5036808970",
       "name": "Ibomoiye Domor Mienye",
       "affiliation": "University of Johannesburg",
       "works_count": null,
       "cited_by_count": null,
       "h_index": null }

But the same author HAS works (visible at
/api/authors/A5036808970/works). The fields are simply
not being computed by the endpoint.

Please populate them:

  works_count    = COUNT of rows in work_authors for this author
  cited_by_count = SUM(works.cited_by_count) for all works
                   this author is linked to
  h_index        = h-index computed from the citation
                   distribution of this author's works
                   (largest N where Nth most-cited paper
                   has >= N citations)

All three are cheap subqueries on the existing tables
(works, work_authors). No schema change needed.

---- 2. /api/authors/{id}/works omits `authors` -------------

Currently /api/works/{id} returns:
  { ..., "authors": [
      { "id": "A5036808970", "name": "Ibomoiye Domor Mienye",
        "affiliation": "University of Johannesburg", "position": 1 },
      { "id": "A5091303313", "name": "Yanxia Sun",
        "affiliation": "University of Johannesburg", "position": 2 }
    ] }

But /api/authors/{id}/works returns each work WITHOUT
the "authors" array — making it look like the searched
author is the sole author of the paper, when it isn't.

Fix: apply the same LEFT JOIN work_authors + authors
to the works SELECT in this endpoint, and assemble the
authors array per work, ordered by position — same
pattern as /api/works/{id} already uses.

Response shape stays otherwise identical.

---- 3. Popular authors list --------------------------------

There is currently no way to get "top authors by citations".
The author search endpoint (/api/authors?q=) requires q,
so the frontend can't show a default popular-authors list
on the Popular tab.

Requested behavior — mirror /api/works exactly:

  - GET /api/authors?k=<int, default 10, max 100>
      q is OMITTED → return the top-k authors ordered by
      cited_by_count DESC (NULLs last), name ASC.

  - GET /api/authors?q=<substring>&k=<int>
      q is PRESENT → current behavior (name search,
      ordered by cited_by_count DESC). Unchanged.

Same response object shape in both cases (author_id, name,
affiliation, works_count, cited_by_count, h_index). Only
difference is which query runs.

When q is omitted, the SQL is roughly:

  SELECT a.author_id, a.name, a.affiliation,
         COUNT(wa.work_id)        AS works_count,
         SUM(w.cited_by_count)    AS cited_by_count
  FROM authors a
  JOIN work_authors wa ON wa.author_id = a.author_id
  JOIN works w        ON w.work_id   = wa.work_id
  GROUP BY a.author_id, a.name, a.affiliation
  ORDER BY cited_by_count DESC NULLS LAST, a.name ASC
  LIMIT :k

(h_index is computed the same way as in the fix for
/api/authors/{id}.)

Note this only produces meaningful results once Issue 1
is fixed — otherwise every author has cited_by_count null
and the ordering degenerates.

---- Note: Issue 1 also affects /api/authors?q= ------------

The same null-stats problem applies to the name-search
endpoint. It currently claims to "order by citation count
highest first", but since cited_by_count is null for every
row, ordering is effectively arbitrary. Whichever aggregate
query you write for /api/authors/{id}, please apply it to
/api/authors?q= as well so the results are consistently
ordered and the frontend list shows real citation counts
instead of 0 for every match.

---- 4. Please don't modify the frontend/ folder ----------

Frontend files (everything under frontend/) are being
actively developed on branch frontend/katya-ui. If you
need to test a new API endpoint while working on this:

  - Use Swagger UI at http://localhost:8000/docs, or
  - Use curl / Postman / Python REPL directly against
    http://localhost:8000, or
  - If you really want a UI test, build it on a separate
    branch (e.g. backend/testing-scratch) and DO NOT merge
    it to main.

Please don't commit to frontend/src/* from your working
branch — it causes merge conflicts with the ongoing
frontend work and I end up reverting it anyway. Thanks!

---- Why both matter ----------------------------------------

- (1) Users see "null" for works / citations / h-index on
  every author profile. Looks broken.
- (2) Users viewing an author's works conclude they are
  the sole author of every paper — misleading on a
  bibliography interface.

Neither requires schema changes or re-ingestion. Both are
isolated to the two endpoints above.

============================================================

(not big problems:)

3. Back-end does not support full pagination, it only gives the maximum of 100 results, and so the pagination is done in the front-end within these first 100 results (page offset is 20, so 5 pages is maximum). This is shown as "hey user, there are 100+ results! You can take a look at the top 100 matching results, filtered by citation count (if i remember correctly)! if you want to see more than a 100 results, make your query more precise!" 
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
