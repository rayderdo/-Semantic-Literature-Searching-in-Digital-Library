# Frontend — Katya

## Overview
Browser-based interface for the Semantic Literature Search system.
Connects to the FastAPI backend on `http://localhost:8000` and lets users
search papers semantically, view work details, explore similar works, and
browse authors.

> `project_structure.txt` was added 04.12.2026 — not important, can be deleted.

## Tech Stack
- React 18 (JavaScript / JSX — no TypeScript)
- Vite (dev server + build; `port: 3000`, `strictPort: true`)
- Plain `fetch` (all in `src/api/client.js`)
- State via `useState` / `useEffect` / `useMemo` / `useRef` — no Redux, no
  state library
- Plain CSS with design tokens in `src/styles/typography.css` — no framework

## How to Run
1. Backend on `http://localhost:8000` (see main README).
2. `cd frontend && npm install && npm run dev` → `http://localhost:3000`.

Port 3000 is strict — the dev server fails if the port is taken.

## What's Built

**Two modes, switched by bookmark tabs:**

**Explore** (three subsections, one expanded at a time):
- Similarity searching — query + year range, AI reranker toggle,
  "Best matches only" toggle (client-side filter, 80% of best match's score).
- Popular papers — year range.
- Popular authors — year range + live min-citations filter (client-side).

**Search specific** (two subsections, each independently collapsible):
- Paper title — live search (400 ms debounce) → suggestion list → details +
  similar papers. Option: similar-results k (5–100).
- Author name — live search → suggestion list → details + their papers.
  Option: sort order (recency / citations).

**Cross-cutting:**
- Deep links `?view=paper&id=` / `?view=author&id=` open Search specific with
  both subsections collapsed and details fetched.
- Sticky header (IntersectionObserver on a zero-height sentinel).
- Pagination: 20 per page, capped at 100 items per query (client-side over the
  returned set).
- Loading indicators; slow-query message after 5 s (reranker-specific copy
  when `rerank` was set).
- AbortControllers on every live search and every submit — cancel-previous,
  cancel-on-unmount.
- Footer sticks to viewport bottom on short pages (sibling of `<main>` inside
  `#root` flex column).

## Pages & Endpoints

| View | Endpoint(s) |
|---|---|
| Explore → Similarity search | `GET /api/search?q=&k=&year_from=&year_to=&rerank=` |
| Explore → Popular papers | `GET /api/works?k=&year_from=&year_to=` |
| Explore → Popular authors | `GET /api/authors?k=&year_from=&year_to=` |
| Search specific → Paper title (live) | `GET /api/works?q=&k=` |
| Search specific → Paper details | `GET /api/works/{work_id}` + `GET /api/works/{work_id}/similar?k=` |
| Search specific → Author name (live) | `GET /api/authors?q=&k=` |
| Search specific → Author details | `GET /api/authors/{author_id}` + `GET /api/authors/{author_id}/works?k=&offset=&order=` |
| Deep link | `?view=paper&id=` / `?view=author&id=` (same details calls) |

## Design Decisions

- **Vite** instead of CRA — faster dev server, smaller footprint.
- **Port 3000 strict** — backend CORS allows exactly `http://localhost:3000`;
  `vite.config.js` sets `port: 3000, strictPort: true`.
- **Plain JS + JSX** — no TypeScript tooling.
- **No state manager** — `App.jsx` holds all state; components below are
  presentational.
- **All `fetch` lives in `src/api/client.js`** — single place to change
  API base URL or add endpoints. Base URL hardcoded to
  `http://localhost:8000`; `.env` is a possible later refinement.
- **Refactored structure (15.12.2026)** — original single-file `App.jsx`
  (~950 lines) + monolithic `controls.css` (~500 lines) split into:
  - `App.jsx` — state + layout
  - `components/` — `Header`, `Footer`, `Cards`, `PagedList`, `Spinner`, `UI`
  - `styles/` — `typography`, `controls`, `header`, `footer` (by concern)
  - Custom hooks for search were considered and rejected — would only forward
    ~15–20 setters per hook, worse than the current shape.
- **AbortControllers everywhere** — every live search effect and every submit
  path creates its own. `runSubmitForTab` calls `abortAllPending()` first to
  cancel other tabs. `request()` preserves `AbortError` so cancel vs failure
  is distinguishable.
- **`EMPTY_ARRAY` constant** — used for every empty-list fallback in
  `PagedList` items, so the page doesn't reset on every render when a list is
  empty (`PagedList` resets page on `items` reference change).
- **Client-side filters** — "Best matches only" (`SIMILARITY_THRESHOLD_RATIO`
  = 0.8) and "min citations" run in the frontend because they toggle on
  already-loaded results. If they ever need to be server-side, that's a
  backend change.
- **Sticky header via sentinel** — zero-height sentinel immediately after the
  inline header; moving it breaks the scroll trigger.
- **Footer as sibling of `<main>`** — `#root` flex column, `main` `flex: 1`;
  footer sticks to bottom on short pages. Moving it inside `<main>` breaks
  this.
- **Two mobile breakpoints** — 670 px (header + typography) and 530 px
  (footer). Different collapse points on purpose.
- **Favicon** — `public/favicon.svg` (APSS wordmark, accent color), linked
  from `index.html`.

## Future Work

- Confirm final dataset: 1,000-paper set (currently in the WeChat group) vs.
  the 25,000-paper set with embeddings.

- Optimize outsider setup — a single script that handles download + import
  for the Professor to run without the team's help.

- If API ever supports full pagination, update `PagedList` accordingly.
Back-end does not support full pagination, it only gives the maximum of 100 results, and so the pagination is done in the front-end within these first 100 results (page offset is 20, so 5 pages is maximum). This is shown as "hey user, there are 100+ results! You can take a look at the top 100 matching results, filtered by citation count (if i remember correctly)! if you want to see more than a 100 results, make your query more precise!" 
This is an issue, but it does not require current solving, because generally no one cares about ore than a 100 results.