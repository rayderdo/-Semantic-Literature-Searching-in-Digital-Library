# Academic Papers: Semantic Search — Frontend

A React 19 + Vite single-page app for semantic literature search, talking to
the FastAPI backend at `http://localhost:8000`.

For the rest of the system:

- [Backend API](../api/README.md)
- [Database + ingestion](../docs/dev_readmes/README_JulietteINGESTIONandDATABASE.md)
- [Embeddings + search](../docs/dev_readmes/README_MapleEMBEDDINGandSEARCH.md)

This file covers only the frontend: what it does, how it's structured, and
why design decisions were made.

---

## Quick start

Use Node.js 22.13 or a later 22.x release and start the [backend on port 8000](../docs/setup-guide.md#start-the-application).

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:3000`.

Port 3000 is **strict** (`strictPort: true`) — the dev server fails instead
of picking another port. Free 3000 first.

| Command           | What it does                  |
| ----------------- | ----------------------------- |
| `npm run dev`     | Dev server on port 3000       |
| `npm run build`   | Production build → `dist/`    |
| `npm run preview` | Serve the production build    |

If requests show *"Cannot reach the API server…"*, the backend isn't up on
port 8000.

---

## What the app does

The app has two top-level **modes**, switched by bookmark-style tabs at the
top of the page.

### Explore

Three subsections. Exactly one is expanded at a time; the other two collapse
to a "minimized header" (title + hint + chevron).

1. **Similarity searching** — natural-language query, returns the k most
   semantically similar papers. Options:
   - year range (`yearFrom`, `yearTo`),
   - **Use AI reranker** — slower, re-scores the top 100 candidates,
   - **Best matches only** — client-side filter (see below).
2. **Popular papers** — most-cited papers, optional year range.
3. **Popular authors** — most-cited authors, optional year range, plus a
   client-side **min citations** filter.

A single **Search** button at the bottom submits the currently expanded
subsection. One click = one request. If the query is empty in the similarity
panel, `handleSubmit` auto-switches to Popular papers.

### Search specific

Two subsections. Unlike Explore, **both** can be collapsed at once — that's
how deep links land (see *Deep links* below).

1. **Papers** — type a paper title; live search (400 ms debounce) returns
   suggestions. Clicking one fetches the paper's details and its similar
   papers. Options: **Similar results** count (k, 5–100), clamped on blur.
2. **Authors** — type a name; live search; clicking one fetches details and
   their papers. Options: **Sorting order** (recency / citations).

When a suggestion is selected, the suggestion list is hidden
(`setWorkResults(null)` / `setAuthorResults(null)`) and the detail panel
appears. Typing again clears the selection
(`setWorkSelected(null)` inside the input's `onChange`).

### Pagination

Explore result lists use `PagedList` (`PAGE_SIZE = 20` per page,
`FETCH_LIMIT = 100` cap). Author papers and "Similar papers" render directly
below `SIMILAR_PAGINATE_FROM = 21` similar results, then switch to `PagedList`
for larger sets.

### Deep links

`?view=paper&id=<work_id>` and `?view=author&id=<author_id>`:

- opens Search specific,
- collapses **both** subsections (`specificSubMode = null`),
- pre-selects the id so details fetch immediately.

The literal ids `"undefined"` and `"null"` are rejected (broken links sometimes
contain them); the app falls back to Explore.

No URL rewriting is done afterwards — deep links are read-only.

---

## Design decisions

### Two modes instead of one page

Explore and Search specific solve different problems: "I have a question"
vs. "I know exactly which paper or author I want". The backend endpoints
differ too (`/api/search` vs `/api/works?q=`), so keeping them as separate
modes keeps submit logic and abort handling per-mode instead of branching
everywhere.

### Client-side filters

Two filters are applied after the API responds:

- **Best matches only** (Explore → similarity search): keep only results
  with `routes.dense.score ≥ 0.8 × best_similarity`. Threshold constant is
  `SIMILARITY_THRESHOLD_RATIO` in `App.jsx`.
- **Min citations** (Explore → popular authors): filter the fetched list
  live. Backend returns top-k regardless.

Both are frontend-only because the backend would need extra query parameters
for values the user changes while looking at already-loaded results. If they
ever need to become server-side, that's a backend change.

### Abort everything

Every live search effect and every submit path creates its own
`AbortController`. This was added specifically because stale responses were
overwriting newer results (typing fast, switching tabs mid-request).

- Live searches (paper title, author name): effect cleanup calls
  `controller.abort()`. `finally` only clears loading if the signal was
  **not** aborted.
- Explore submit: `abortAllPending()` runs first, cancelling all previous
  submit tabs. The submit button is disabled while the current tab's
  in-flight params match the form (`currentParamsMatchInFlight`), so a
  re-submit of the same params is blocked — editing the form re-enables it.
- On unmount, all submit controllers are aborted.

The `request()` wrapper in `client.js` preserves `AbortError` so callers can
distinguish a cancelled request from a real failure.

### Slow-query messages

`SlowMessage` appears after a 5 s timeout:

- papers submit → generic, or reranker-specific copy if `rerank` was set,
- popular works / popular authors → generic,
- live searches → generic (shared `realtimeSlow`).

The 5 s threshold matches the embedding model's first-load delay (per the
search README) — long enough not to flash on normal queries, short enough to
explain the wait.

### `EMPTY_ARRAY` contract

`PagedList` resets its page to 0 whenever the `items` prop reference changes
(`useEffect(() => setPage(0), [items])`). `App.jsx` passes `EMPTY_ARRAY`
(a module-level `const []`) for every empty-list fallback. If any fallback
used a literal `[]`, the page would reset to 0 on every render whenever the
list was empty.

**Any new empty-list fallback for a `PagedList` must use `EMPTY_ARRAY`.**

### Sticky header via sentinel

`Header.jsx` renders, in order:

1. `.sticky-header` (fixed, hidden until `.visible` is added),
2. the normal inline header (title + tabs),
3. a **zero-height sentinel** div.

An `IntersectionObserver` with `rootMargin: "-2px 0px 0px 0px"` watches the
sentinel — when it scrolls out of view, `isSticky` flips true and the sticky
header slides in.

The sentinel must stay **immediately** after the inline header; moving it
breaks the scroll trigger.

Tabs call `window.scrollTo({ top: 0, behavior: "smooth" })` on switch.

### Footer as a sibling of `<main>`

`typography.css` sets `#root` to a flex column and `main` to `flex: 1`.
`App.jsx` returns:

```jsx
<>
  <main>…</main>
  <Footer />
</>
```

On short pages, `main` stretches to fill the viewport and the footer sticks
to the bottom. Moving `<Footer />` inside `<main>` breaks this.

- Footer paper count is fetched live from `GET /api/ready` (`work_count`),
  rendered as `1,000 papers` via `toLocaleString`. Falls back to "papers" with
  no number if the backend is unreachable. The "25,000 most popular IT papers"
  in the same sentence stays hardcoded — that's the ingestion filter, not a
  DB count.

### Two mobile breakpoints

Different collapse points for different areas, on purpose:

- `@media (max-width: 670px)` — header + typography: hides the word
  "specific" in the tab, shrinks `h1`, tightens `main` padding, shrinks
  tabs.
- `@media (max-width: 530px)` — footer only: collapses the team grid to a
  single column, tightens footer padding.

The footer collapses later than the header because its layout is more
forgiving at medium widths (team cards wrap anyway).

### Why no custom hooks

`useExploreSearch` / `useSpecificSearch` were considered and rejected: each
would only forward ~15–20 setters plus the submit handlers, which is worse
than the current shape. `App.jsx` holds state directly.

---

## Project structure

```
frontend/
├── index.html                  Links favicon at public/favicon.svg
├── public/
│   └── favicon.svg             APSS wordmark, accent color
└── src/
    ├── main.jsx                Entry point — mounts <App />, imports CSS in order
    ├── App.jsx                 State + layout + submit handlers
    ├── index.css               Placeholder (base resets live in typography.css)
    ├── api/
    │   └── client.js           HTTP layer (fetch wrapper + endpoint fns)
    ├── components/
    │   ├── Header.jsx          Sticky header, tabs, sentinel IntersectionObserver
    │   ├── Footer.jsx          TEAM_MEMBERS + site footer
    │   ├── Cards.jsx           PaperCard, AuthorCard
    │   ├── PagedList.jsx       Generic paginated list
    │   ├── Spinner.jsx         Inline SVG spinner
    │   └── UI.jsx              LoadingIndicator, SlowMessage, MinimizedHeader
    └── styles/
        ├── typography.css      CSS vars + reset + typography utilities
        ├── controls.css        Buttons, inputs, selects, checkboxes
        ├── header.css          Tabs, sticky header, mobile header rules
        └── footer.css          Site footer, team grid, mobile footer rules; fetches /api/ready for the paper count
```

### What owns what

- `App.jsx` — all state via `useState` / `useEffect` / `useMemo` / `useRef`,
  submit handlers (`handleSearchMode`, `handlePopularWorks`,
  `handlePopularAuthors`, `handleSubmit`), and the top-level layout.
- `api/client.js` — the only place that calls `fetch`. One exported function
  per endpoint, all accepting `{ signal }` so callers can cancel.
- `components/Header.jsx` — sticky/inline header, tabs, sentinel + observer.
- `components/Footer.jsx` — TEAM_MEMBERS + footer JSX.
- `components/Cards.jsx` — `PaperCard`, `AuthorCard` (variants: `regular`,
  `full`, `coauthor`).
- `components/PagedList.jsx` — generic paginated list + `FETCH_LIMIT`.
- `components/UI.jsx` — `LoadingIndicator`, `SlowMessage`, `MinimizedHeader`.
- `components/Spinner.jsx` — inline SVG.

---

## Navigation map

```
                        ┌────────────────────┐
                        │  Mode (tabs)       │
                        └─────────┬──────────┘
                                  │
                ┌─────────────────┴─────────────────┐
                ▼                                   ▼
        ┌──────────────┐                    ┌──────────────┐
        │   Explore    │                    │ Search spec. │
        └──────┬───────┘                    └──────┬───────┘
               │                                   │
     ┌─────────┼─────────┐                  ┌──────┴──────┐
     ▼         ▼         ▼                  ▼             ▼
 similarity  popular  popular           papers       authors
  search     papers   authors       (title search)  (name search)
```

- Switching tabs always scrolls to top.
- Inside Explore, clicking a collapsed subsection expands it and collapses
  the others (one open at a time).
- Inside Search specific, each subsection toggles independently — both can be
  collapsed (deep-link entry point).
- Selecting a suggestion in Search specific hides the suggestion list and
  shows the detail panel below.

---

## Styling

No CSS frameworks, no CSS modules — plain CSS plus inline `style={{}}` for
one-off tweaks.

**Never hardcode colors or spacing.** Use the variables from
`typography.css`:

- Colors: `--c-surface-*`, `--c-text-*`, `--c-accent*`, `--c-border*`,
  `--c-focus-ring`, `--c-danger`.
- Spacing: `--sp-1` … `--sp-8` (4 → 64 px).
- Fonts: `--font-body`, `--font-accent`.
- Sizes: `--fs-small` (12), `--fs-normal` (14), `--fs-page-header` (16),
  `--fs-page-title` (28).

CSS is split by concern:

- `typography.css` — vars, resets, `body`/`#root`/`main`, `h1`–`h4`, text
  utilities, mobile `main` / `h1` overrides.
- `controls.css` — buttons (`btn-primary`, `btn-sm`, `show-more-btn`),
  `.control-label`, inputs, `select`, checkbox.
- `header.css` — `.tabs-container`, `button.tab-btn`, `.sticky-*`, mobile
  header rules.
- `footer.css` — `.site-footer`, `.footer-*`, `.team-*`, mobile footer rules.

Import order in `main.jsx`: `typography → controls → header → footer`.
It mirrors the original single-file cascade; keep it.

---

## Short "don't regress" list

- AbortControllers on all live searches and all submit paths.
- `EMPTY_ARRAY` for every `PagedList` `items` fallback — never a literal `[]`.
- `readInitialFromUrl()` rejects `"undefined"` / `"null"` ids.
- Deep link opens Search specific with `specificSubMode === null` and still
  fetches details.
- Tabs scroll to top on switch.
- Sentinel stays right after the inline header.
- `<Footer />` stays a sibling of `<main>`.
- `main.jsx` import order stays `typography → controls → header → footer`.
- Two mobile breakpoints remain two (670 header, 530 footer).
- `request()` in `client.js` still preserves `AbortError`.

---

## Quick test checklist

1. Explore → similarity search: results, pagination, best-matches toggle,
   reranker slow message.
2. Explore → popular papers / authors: year filter, min-citations filter.
3. Search specific → paper: type → click suggestion → details + similar.
4. Search specific → author: same; order toggle.
5. Deep link `?view=paper&id=<valid>` — both minimized, details fetched.
6. `?view=paper&id=undefined` — falls back to Explore.
7. Tab switch — scrolls to top, active tab updates.
8. Scroll — sticky header appears.
9. Mobile ≤ 670 px — "specific" hidden, h1 shrinks. ≤ 530 px — team grid
   single column.
10. Short page — footer at bottom.
11. Backend down — reachability message, no crash.
12. Footer — briefly shows "contains papers, selected…" then "contains 1,000
    papers, selected…" once `/api/ready` responds. Stop the backend — the
    number disappears but the sentence stays.