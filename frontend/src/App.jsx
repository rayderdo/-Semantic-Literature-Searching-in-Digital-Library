import { useState, useEffect, useMemo, useRef } from "react";
import {
  searchPapers,
  searchWorks,
  searchAuthors,
  getWork,
  getSimilarWorks,
  getPopularWorks,
  getPopularAuthors,
  getAuthor,
  getAuthorWorks,
  getReady,
} from "./api/client";
import PagedList, { FETCH_LIMIT } from "./components/PagedList";
import Spinner from "./components/Spinner";
import { PaperCard, AuthorCard } from "./components/Cards";

// Keep papers whose dense similarity is at least this fraction of the best match's similarity.
const SIMILARITY_THRESHOLD_RATIO = 0.8;

// Year bounds applied on submit. Anything earlier than MIN_YEAR is almost
// certainly a typo for an OpenAlex-based corpus; MAX_YEAR is the current year.
const MIN_YEAR = 1800;
const MAX_YEAR = new Date().getFullYear();

// Similar-papers parameter bounds.
const SIMILAR_K_DEFAULT = 5;
const SIMILAR_K_MIN = 5;
const SIMILAR_K_MAX = 100;
// Pagination for the Similar papers section only kicks in above this value,
// and only if the response actually contains more than one page.
const SIMILAR_PAGINATE_FROM = 21;

// Author papers fetch defaults (no longer user-editable — sort order still is).
const AUTHOR_WORKS_K = 20;
const AUTHOR_WORKS_OFFSET = 0;

// Submit-capable keys (all three live inside the Explore tab now).
const SUBMIT_TABS = ["papers", "popularWorks", "popularAuthors"];

const subBoxStyle = (active) => ({
  border: active ? "2px solid #646cff" : "1px solid #ccc",
  borderRadius: 6,
  padding: 12,
  marginBottom: 12,
  cursor: "pointer",
});
const listItemStyle = { borderBottom: "1px solid #eee", padding: "8px 0", cursor: "pointer" };
const hintStyle = {
  fontSize: 12,
  color: "#666",
  margin: "4px 0 0",
  textAlign: "center",
  maxWidth: 520,
};

// ---------- Header formatting helpers ----------
function formatYearRange(from, to) {
  if (from && to && from === to) return String(from);
  if (from && to) return `${from}-${to}`;
  if (from) return `from ${from}`;
  if (to) return `up to ${to}`;
  return "";
}

function formatPaperSearchHeader(snapshot, showOnlyRelevant) {
  if (!snapshot) return "";
  const parts = [];
  const yr = formatYearRange(snapshot.yearFrom, snapshot.yearTo);
  if (yr) parts.push(yr);
  if (snapshot.rerank) parts.push("reranked");
  if (showOnlyRelevant) parts.push("best matches only");
  const suffix = parts.length ? ` (${parts.join(", ")})` : "";
  return `Papers for "${snapshot.query}"${suffix}`;
}

function formatPopularWorksHeader(snapshot) {
  if (!snapshot) return "Popular papers";
  const yr = formatYearRange(snapshot.yearFrom, snapshot.yearTo);
  return yr ? `Popular papers (${yr})` : "Popular papers";
}

function formatPopularAuthorsHeader(snapshot) {
  if (!snapshot) return "Popular authors";
  const yr = formatYearRange(snapshot.yearFrom, snapshot.yearTo);
  return yr ? `Popular authors (${yr})` : "Popular authors";
}

// ---------- Year clamping ----------
function normalizeYearInput(raw) {
  if (raw === "" || raw === null || raw === undefined) return "";
  const n = Number(raw);
  if (!Number.isFinite(n)) return "";
  return String(Math.min(MAX_YEAR, Math.max(MIN_YEAR, Math.floor(n))));
}

function clampSimilarK(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return SIMILAR_K_DEFAULT;
  return Math.min(SIMILAR_K_MAX, Math.max(SIMILAR_K_MIN, Math.floor(n)));
}

// ---------- Initial state from URL ----------
// Read once at mount. Subsequent in-app navigation does not update the URL.
function readInitialFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const view = params.get("view");
    const id = params.get("id");
    if (id && view === "paper") {
      return {
        mode: "searchSpecific",
        specificSubMode: "papers",
        workSelected: { id },
        authorSelected: null,
      };
    }
    if (id && view === "author") {
      return {
        mode: "searchSpecific",
        specificSubMode: "authors",
        workSelected: null,
        authorSelected: { id },
      };
    }
  } catch {
    // ignore — fall through to defaults
  }
  return {
    mode: "explore",
    specificSubMode: "papers",
    workSelected: null,
    authorSelected: null,
  };
}

function SlowMessage({ reranked }) {
  return (
    <p
      style={{
        color: "#888",
        fontSize: 12,
        margin: "8px auto 0",
        maxWidth: 520,
        lineHeight: 1.4,
        textAlign: "center",
      }}
    >
      {reranked
        ? "This search is taking longer than usual. Reranked queries can take 2–3 minutes — the model is loading and scoring candidates. Thank you for your patience."
        : "This search is taking longer than usual. The embedding model may still be loading — the first queries of a session can take a while. Thank you for your patience."}
    </p>
  );
}

function LoadingIndicator({ label, showSlowMessage, slowReranked = false }) {
  return (
    <div style={{ textAlign: "center", margin: "16px 0 24px" }}>
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          color: "#555",
          fontSize: 14,
        }}
      >
        <Spinner size={16} />
        <span>{label}</span>
      </span>
      {showSlowMessage && <SlowMessage reranked={slowReranked} />}
    </div>
  );
}

export default function App() {
  const initial = useMemo(() => readInitialFromUrl(), []);

  const [mode, setMode] = useState(initial.mode); // "explore" | "searchSpecific"
  const [exploreSubMode, setExploreSubMode] = useState("search"); // "search" | "popularWorks" | "popularAuthors"
  const [specificSubMode, setSpecificSubMode] = useState(initial.specificSubMode); // "papers" | "authors"

  // Realtime loading flags (Find a paper suggestions, Authors live search).
  const [workLoading, setWorkLoading] = useState(false);
  const [authorLoading, setAuthorLoading] = useState(false);
  const [realtimeSlow, setRealtimeSlow] = useState(false);

  // Submit loading — one flag per submit-capable subsection.
  const [submitLoading, setSubmitLoading] = useState({
    papers: false,
    popularWorks: false,
    popularAuthors: false,
  });
  const [submitSlow, setSubmitSlow] = useState({
    papers: false,
    popularWorks: false,
    popularAuthors: false,
  });
  // One AbortController + one params snapshot per submit tab.
  const submitControllers = useRef({
    papers: null,
    popularWorks: null,
    popularAuthors: null,
  });
  const submitParams = useRef({
    papers: null,
    popularWorks: null,
    popularAuthors: null,
  });

  // Semantic search (Explore → first subsection)
  const [query, setQuery] = useState("neural networks");
  const [yearFrom, setYearFrom] = useState("");
  const [yearTo, setYearTo] = useState(String(MAX_YEAR));
  const [rerank, setRerank] = useState(false);
  const [showOnlyRelevant, setShowOnlyRelevant] = useState(true);
  const [searchResults, setSearchResults] = useState(null);
  const [searchError, setSearchError] = useState(null);
  const [lastPaperSearch, setLastPaperSearch] = useState(null);

  // Paper-by-title search (Search specific → Papers)
  const [workQuery, setWorkQuery] = useState("");
  const [workSelected, setWorkSelected] = useState(initial.workSelected);
  const [similarK, setSimilarK] = useState(SIMILAR_K_DEFAULT);
  const [workResults, setWorkResults] = useState(null);
  const [workData, setWorkData] = useState(null);
  const [similarData, setSimilarData] = useState(null);
  const [workError, setWorkError] = useState(null);

  // Popular — papers
  const [popularYearFrom, setPopularYearFrom] = useState("");
  const [popularYearTo, setPopularYearTo] = useState(String(MAX_YEAR));
  const [popularData, setPopularData] = useState(null);
  const [popularError, setPopularError] = useState(null);
  const [lastPopularWorksSearch, setLastPopularWorksSearch] = useState(null);

  // Popular — authors
  const [popularAuthorsYearFrom, setPopularAuthorsYearFrom] = useState("");
  const [popularAuthorsYearTo, setPopularAuthorsYearTo] = useState(String(MAX_YEAR));
  const [popularAuthorsMinCitations, setPopularAuthorsMinCitations] = useState("");
  const [popularAuthorsData, setPopularAuthorsData] = useState(null);
  const [popularAuthorsError, setPopularAuthorsError] = useState(null);
  const [lastPopularAuthorsSearch, setLastPopularAuthorsSearch] = useState(null);

  // Author-by-name search (Search specific → Authors)
  const [authorQuery, setAuthorQuery] = useState("");
  const [authorSelected, setAuthorSelected] = useState(initial.authorSelected);
  const [authorOrder, setAuthorOrder] = useState("recent");
  const [authorResults, setAuthorResults] = useState(null);
  const [authorData, setAuthorData] = useState(null);
  const [authorWorksData, setAuthorWorksData] = useState(null);
  const [authorError, setAuthorError] = useState(null);

  // Footer
  const [readyData, setReadyData] = useState(null);

  // ---------- Realtime slow message ----------
  const isAnyRealtimeLoading = workLoading || authorLoading;

  useEffect(() => {
    if (!isAnyRealtimeLoading) {
      setRealtimeSlow(false);
      return;
    }
    const t = setTimeout(() => setRealtimeSlow(true), 5000);
    return () => clearTimeout(t);
  }, [isAnyRealtimeLoading]);

  // ---------- Per-submit-tab slow message ----------
  useEffect(() => {
    if (!submitLoading.papers) {
      setSubmitSlow((s) => (s.papers ? { ...s, papers: false } : s));
      return;
    }
    const t = setTimeout(() => {
      setSubmitSlow((s) => (s.papers ? s : { ...s, papers: true }));
    }, 5000);
    return () => clearTimeout(t);
  }, [submitLoading.papers]);

  useEffect(() => {
    if (!submitLoading.popularWorks) {
      setSubmitSlow((s) => (s.popularWorks ? { ...s, popularWorks: false } : s));
      return;
    }
    const t = setTimeout(() => {
      setSubmitSlow((s) => (s.popularWorks ? s : { ...s, popularWorks: true }));
    }, 5000);
    return () => clearTimeout(t);
  }, [submitLoading.popularWorks]);

  useEffect(() => {
    if (!submitLoading.popularAuthors) {
      setSubmitSlow((s) => (s.popularAuthors ? { ...s, popularAuthors: false } : s));
      return;
    }
    const t = setTimeout(() => {
      setSubmitSlow((s) => (s.popularAuthors ? s : { ...s, popularAuthors: true }));
    }, 5000);
    return () => clearTimeout(t);
  }, [submitLoading.popularAuthors]);

  // ---------- Abort all pending submits on unmount ----------
  useEffect(() => {
    return () => {
      for (const tab of SUBMIT_TABS) {
        if (submitControllers.current[tab]) {
          submitControllers.current[tab].abort();
        }
      }
    };
  }, []);

  // ---------- Derived: filtered search results ----------
  const allSearchResults = searchResults?.results ?? [];

  const relevantSearchResults = useMemo(() => {
    if (!searchResults) return [];
    const best = searchResults.best_similarity ?? 0;
    const threshold = best * SIMILARITY_THRESHOLD_RATIO;
    return (searchResults.results ?? []).filter(
      (r) => (r.routes?.dense?.score ?? 0) >= threshold,
    );
  }, [searchResults]);

  const displayedSearchResults = showOnlyRelevant ? relevantSearchResults : allSearchResults;

  const searchEmptyMessage =
    allSearchResults.length === 0
      ? "No results found. Try editing your query."
      : "No highly relevant matches — try unchecking 'Best matches only'.";

  // ---------- Derived: filtered popular authors ----------
  const filteredPopularAuthors = useMemo(() => {
    if (!popularAuthorsData) return [];
    const min = Number(popularAuthorsMinCitations) || 0;
    return popularAuthorsData.filter((a) => (a.cited_by_count ?? 0) >= min);
  }, [popularAuthorsData, popularAuthorsMinCitations]);

  const popularAuthorsEmptyMessage =
    !popularAuthorsData || popularAuthorsData.length === 0
      ? "No results found. Try editing your query."
      : "No authors meet the min-citations filter — try lowering it.";

  const popularPapersEmptyMessage = "No results found. Try editing your query.";

  // ---------- Derived: similar papers list ----------
  const similarItems = useMemo(() => {
    if (!similarData) return null;
    if (Array.isArray(similarData)) return similarData;
    if (Array.isArray(similarData.results)) return similarData.results;
    return null;
  }, [similarData]);

  const shouldPaginateSimilar =
    Number(similarK) >= SIMILAR_PAGINATE_FROM &&
    similarItems !== null &&
    similarItems.length > 20;

  // ---------- Realtime: paper-by-title (Search specific → Papers) ----------
  useEffect(() => {
    if (mode !== "searchSpecific" || specificSubMode !== "papers") {
      setWorkLoading(false);
      return;
    }

    const q = workQuery.trim();
    if (!q && !workSelected) {
      setWorkResults(null); setWorkData(null); setSimilarData(null); setWorkError(null);
      setWorkLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setWorkLoading(true);
      try {
        setWorkError(null);
        if (workSelected) {
          const effectiveK = clampSimilarK(similarK);
          const [w, s] = await Promise.all([
            getWork(workSelected.id),
            getSimilarWorks(workSelected.id, { k: effectiveK }),
          ]);
          setWorkData(w);
          setSimilarData(s);
          setWorkResults(null);
          return;
        }
        const results = await searchWorks({ q, k: FETCH_LIMIT });
        setWorkResults(results);
        setWorkData(null);
        setSimilarData(null);
      } catch (err) {
        setWorkError(err.message);
        setWorkData(null); setWorkResults(null); setSimilarData(null);
      } finally {
        setWorkLoading(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [workQuery, workSelected, specificSubMode, mode, similarK]);

  // ---------- Realtime: author-by-name (Search specific → Authors) ----------
  useEffect(() => {
    if (mode !== "searchSpecific" || specificSubMode !== "authors") {
      setAuthorLoading(false);
      return;
    }

    const q = authorQuery.trim();
    if (!q && !authorSelected) {
      setAuthorResults(null); setAuthorData(null); setAuthorWorksData(null); setAuthorError(null);
      setAuthorLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setAuthorLoading(true);
      try {
        setAuthorError(null);
        if (authorSelected) {
          const [a, w] = await Promise.all([
            getAuthor(authorSelected.id),
            getAuthorWorks(authorSelected.id, { k: AUTHOR_WORKS_K, offset: AUTHOR_WORKS_OFFSET, order: authorOrder }),
          ]);
          setAuthorData(a);
          setAuthorWorksData(w);
          setAuthorResults(null);
          return;
        }
        const results = await searchAuthors({ q, k: FETCH_LIMIT });
        setAuthorResults(results);
        setAuthorData(null);
        setAuthorWorksData(null);
      } catch (err) {
        setAuthorError(err.message);
        setAuthorData(null); setAuthorResults(null); setAuthorWorksData(null);
      } finally {
        setAuthorLoading(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [authorQuery, authorSelected, specificSubMode, mode, authorOrder]);

  // ---------- Submit infrastructure ----------
  function abortAllPending() {
    for (const tab of SUBMIT_TABS) {
      const ctrl = submitControllers.current[tab];
      if (ctrl) {
        ctrl.abort();
        submitControllers.current[tab] = null;
        submitParams.current[tab] = null;
      }
    }
    setSubmitLoading({ papers: false, popularWorks: false, popularAuthors: false });
  }

  async function runSubmitForTab(tab, params, run, onSuccess, onError) {
    abortAllPending();
    const controller = new AbortController();
    submitControllers.current[tab] = controller;
    submitParams.current[tab] = params;
    setSubmitLoading((s) => ({ ...s, [tab]: true }));
    try {
      const data = await run(controller.signal);
      if (controller.signal.aborted) return;
      onSuccess(data);
    } catch (err) {
      if (controller.signal.aborted || err?.name === "AbortError") return;
      onError(err);
    } finally {
      if (submitControllers.current[tab] === controller) {
        submitControllers.current[tab] = null;
        submitParams.current[tab] = null;
        setSubmitLoading((s) => ({ ...s, [tab]: false }));
      }
    }
  }

  // ---------- Submit handlers ----------
  async function handleSearchMode() {
    setSearchError(null); setSearchResults(null);
    const nFrom = normalizeYearInput(yearFrom);
    const nTo = normalizeYearInput(yearTo);
    if (nFrom !== yearFrom) setYearFrom(nFrom);
    if (nTo !== yearTo) setYearTo(nTo);
    const qFrom = nFrom ? Number(nFrom) : null;
    const qTo = nTo ? Number(nTo) : null;

    await runSubmitForTab(
      "papers",
      { query, yearFrom: nFrom, yearTo: nTo, rerank },
      (signal) => searchPapers({
        q: query, k: FETCH_LIMIT,
        yearFrom: qFrom, yearTo: qTo,
        rerank, signal,
      }),
      (data) => {
        setLastPaperSearch({ query, yearFrom: qFrom, yearTo: qTo, rerank });
        setSearchResults(data);
      },
      (err) => setSearchError(err.message),
    );
  }

  async function handlePopularWorks() {
    setPopularError(null); setPopularData(null);
    const nFrom = normalizeYearInput(popularYearFrom);
    const nTo = normalizeYearInput(popularYearTo);
    if (nFrom !== popularYearFrom) setPopularYearFrom(nFrom);
    if (nTo !== popularYearTo) setPopularYearTo(nTo);
    const qFrom = nFrom ? Number(nFrom) : null;
    const qTo = nTo ? Number(nTo) : null;

    await runSubmitForTab(
      "popularWorks",
      { yearFrom: nFrom, yearTo: nTo },
      (signal) => getPopularWorks({ k: FETCH_LIMIT, yearFrom: qFrom, yearTo: qTo, signal }),
      (data) => {
        setLastPopularWorksSearch({ yearFrom: qFrom, yearTo: qTo });
        setPopularData(data);
      },
      (err) => setPopularError(err.message),
    );
  }

  async function handlePopularAuthors() {
    setPopularAuthorsError(null); setPopularAuthorsData(null);
    const nFrom = normalizeYearInput(popularAuthorsYearFrom);
    const nTo = normalizeYearInput(popularAuthorsYearTo);
    if (nFrom !== popularAuthorsYearFrom) setPopularAuthorsYearFrom(nFrom);
    if (nTo !== popularAuthorsYearTo) setPopularAuthorsYearTo(nTo);
    const qFrom = nFrom ? Number(nFrom) : null;
    const qTo = nTo ? Number(nTo) : null;

    await runSubmitForTab(
      "popularAuthors",
      { yearFrom: nFrom, yearTo: nTo },
      (signal) => getPopularAuthors({ k: FETCH_LIMIT, yearFrom: qFrom, yearTo: qTo, signal }),
      (data) => {
        setLastPopularAuthorsSearch({ yearFrom: qFrom, yearTo: qTo });
        setPopularAuthorsData(data);
      },
      (err) => setPopularAuthorsError(err.message),
    );
  }

  async function handleSubmit() {
    if (mode !== "explore") return;

    if (exploreSubMode === "search") {
      if (query.trim() === "") {
        setExploreSubMode("popularWorks");
        await handlePopularWorks();
        return;
      }
      await handleSearchMode();
    } else if (exploreSubMode === "popularWorks") {
      await handlePopularWorks();
    } else if (exploreSubMode === "popularAuthors") {
      await handlePopularAuthors();
    }
  }

  async function handleGetReady() {
    try { setReadyData(await getReady()); }
    catch (err) { setReadyData({ error: err.message }); }
  }

  // ---------- Current submit tab + button state ----------
  const currentSubmitTab =
    mode === "explore" && exploreSubMode === "search" ? "papers"
    : mode === "explore" && exploreSubMode === "popularWorks" ? "popularWorks"
    : mode === "explore" && exploreSubMode === "popularAuthors" ? "popularAuthors"
    : null;

  function currentParamsMatchInFlight() {
    const tab = currentSubmitTab;
    if (!tab) return false;
    const stored = submitParams.current[tab];
    if (!stored) return false;
    if (tab === "papers") {
      return (
        stored.query === query &&
        stored.yearFrom === yearFrom &&
        stored.yearTo === yearTo &&
        stored.rerank === rerank
      );
    }
    if (tab === "popularWorks") {
      return stored.yearFrom === popularYearFrom && stored.yearTo === popularYearTo;
    }
    if (tab === "popularAuthors") {
      return stored.yearFrom === popularAuthorsYearFrom && stored.yearTo === popularAuthorsYearTo;
    }
    return false;
  }

  const isSubmitButtonDisabled =
    !!currentSubmitTab &&
    !!submitLoading[currentSubmitTab] &&
    currentParamsMatchInFlight();

  const submitLabel =
    mode === "explore" && exploreSubMode === "search" ? "Searching papers…"
    : mode === "explore" && exploreSubMode === "popularWorks" ? "Loading popular papers…"
    : mode === "explore" && exploreSubMode === "popularAuthors" ? "Loading popular authors…"
    : "Loading…";

  const tabStyle = (active) => ({
    padding: "8px 16px", marginRight: 8, border: "1px solid #ccc",
    background: active ? "#646cff" : "#fff", color: active ? "#fff" : "#222",
    cursor: "pointer", borderRadius: 4,
  });

  return (
    <main>
      <h1>Academic Papers: Semantic Search</h1>

      <div style={{ marginBottom: 16 }}>
        <button style={tabStyle(mode === "explore")} onClick={() => setMode("explore")}>Explore</button>
        <button style={tabStyle(mode === "searchSpecific")} onClick={() => setMode("searchSpecific")}>Search specific</button>
      </div>

      <section>
        {mode === "explore" && (
          <>
            {/* Explore → Semantic paper search */}
            <div
              onClick={() => setExploreSubMode("search")}
              onFocus={() => setExploreSubMode("search")}
              style={subBoxStyle(exploreSubMode === "search")}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }}>
                <p style={hintStyle}>
                  Find papers similar to your query based on cosine similarity of their embedding vectors.
                </p>
                <label>Query:{" "}<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search for papers by topic or natural language…" style={{ width: 400 }} /></label>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", justifyContent: "center" }}>
                  <label>Year from:{" "}<input type="number" value={yearFrom} onChange={(e) => setYearFrom(e.target.value)} min={MIN_YEAR} max={MAX_YEAR} /></label>
                  <label>Year to:{" "}<input type="number" value={yearTo} onChange={(e) => setYearTo(e.target.value)} min={MIN_YEAR} max={MAX_YEAR} /></label>
                  <label><input type="checkbox" checked={rerank} onChange={(e) => setRerank(e.target.checked)} /> Use AI reranker</label>
                  <label style={{ display: "inline-flex", alignItems: "center" }}>
                    <input type="checkbox" checked={showOnlyRelevant} onChange={(e) => setShowOnlyRelevant(e.target.checked)} />
                    {" "}Best matches only
                  </label>
                </div>
                {rerank && (
                  <p style={hintStyle}>
                    <b>AI reranker:</b> re-scores the top 100 candidates with a cross-encoder model for more precise ordering — better results, but much slower (a reranked search can take <b>2–3 minutes</b>). Worth enabling when precision matters more than speed.
                  </p>
                )}
                {showOnlyRelevant && (
                  <p style={hintStyle}>
                    <b>Best matches only:</b> keeps papers whose similarity to your query is at least <b>80%</b> of the best match's similarity — the rest tend to be loosely related or off-topic. Turn off to see all fetched results (up to 100, including less relevant ones).
                  </p>
                )}
              </div>
            </div>

            {/* Explore → Popular papers */}
            <div
              onClick={() => setExploreSubMode("popularWorks")}
              onFocus={() => setExploreSubMode("popularWorks")}
              style={subBoxStyle(exploreSubMode === "popularWorks")}
            >
              <p style={{ margin: "0 0 8px", textAlign: "center" }}><b>Popular papers</b></p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }}>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", justifyContent: "center" }}>
                  <label>Year from:{" "}<input type="number" value={popularYearFrom} onChange={(e) => setPopularYearFrom(e.target.value)} min={MIN_YEAR} max={MAX_YEAR} /></label>
                  <label>Year to:{" "}<input type="number" value={popularYearTo} onChange={(e) => setPopularYearTo(e.target.value)} min={MIN_YEAR} max={MAX_YEAR} /></label>
                </div>
                <p style={hintStyle}>Leave years blank to see the most-cited papers overall.</p>
              </div>
            </div>

            {/* Explore → Popular authors */}
            <div
              onClick={() => setExploreSubMode("popularAuthors")}
              onFocus={() => setExploreSubMode("popularAuthors")}
              style={subBoxStyle(exploreSubMode === "popularAuthors")}
            >
              <p style={{ margin: "0 0 8px", textAlign: "center" }}><b>Popular authors</b></p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }}>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", justifyContent: "center" }}>
                  <label>Year from:{" "}<input type="number" value={popularAuthorsYearFrom} onChange={(e) => setPopularAuthorsYearFrom(e.target.value)} min={MIN_YEAR} max={MAX_YEAR} /></label>
                  <label>Year to:{" "}<input type="number" value={popularAuthorsYearTo} onChange={(e) => setPopularAuthorsYearTo(e.target.value)} min={MIN_YEAR} max={MAX_YEAR} /></label>
                  <label>Min citations:{" "}<input type="number" value={popularAuthorsMinCitations} onChange={(e) => setPopularAuthorsMinCitations(e.target.value)} min="0" placeholder="optional" /></label>
                </div>
                <p style={hintStyle}>
                  Year filter narrows both which authors appear AND their metrics (papers, citations, h-index computed from papers in range only). Leave blank for all-time. Min-citations filters the fetched list live (top 100 authors only).
                </p>
              </div>
            </div>
          </>
        )}

        {mode === "searchSpecific" && (
          <>
            {/* Search specific → Papers */}
            <div
              onClick={() => setSpecificSubMode("papers")}
              onFocus={() => setSpecificSubMode("papers")}
              style={subBoxStyle(specificSubMode === "papers")}
            >
              <p style={{ margin: "0 0 8px", textAlign: "center" }}><b>Papers</b></p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }}>
                <label>
                  Paper title:{" "}
                  <input
                    value={workQuery}
                    onChange={(e) => { setWorkQuery(e.target.value); setWorkSelected(null); }}
                    placeholder="e.g. activation functions in neural networks"
                    style={{ width: 400 }}
                  />
                </label>
                <label>
                  Similar results:{" "}
                  <input
                    type="number"
                    value={similarK}
                    onChange={(e) => setSimilarK(e.target.value)}
                    onBlur={() => setSimilarK(String(clampSimilarK(similarK)))}
                    min={SIMILAR_K_MIN}
                    max={SIMILAR_K_MAX}
                  />
                </label>
                <p style={hintStyle}>Typing a title shows suggestions below. Selecting one fetches details and similar papers.</p>
                {workSelected && (workData?.title || workSelected.title) && (
                  <p style={hintStyle}>
                    Showing details for: <b>{workData?.title || workSelected.title}</b>. Edit the search box to pick a different paper.
                  </p>
                )}
              </div>
            </div>

            {/* Search specific → Authors */}
            <div
              onClick={() => setSpecificSubMode("authors")}
              onFocus={() => setSpecificSubMode("authors")}
              style={subBoxStyle(specificSubMode === "authors")}
            >
              <p style={{ margin: "0 0 8px", textAlign: "center" }}><b>Authors</b></p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }}>
                <label>
                  Author name:{" "}
                  <input
                    value={authorQuery}
                    onChange={(e) => { setAuthorQuery(e.target.value); setAuthorSelected(null); }}
                    placeholder="e.g. Mienye"
                    style={{ width: 300 }}
                  />
                </label>
                <label>Sorting order:{" "}
                  <select value={authorOrder} onChange={(e) => setAuthorOrder(e.target.value)}>
                    <option value="recent">recency</option>
                    <option value="cited">citations</option>
                  </select>
                </label>
                <p style={hintStyle}>Typing a name shows suggestions below. Selecting one fetches details and papers.</p>
                {authorSelected && (authorData?.name || authorSelected.name) && (
                  <p style={hintStyle}>
                    Showing details for: <b>{authorData?.name || authorSelected.name}</b>. Edit the search box to pick a different author.
                  </p>
                )}
              </div>
            </div>
          </>
        )}

        {/* Submit button — Explore only (Search specific is realtime) */}
        {mode === "explore" && (
          <div style={{ marginTop: 16, textAlign: "center" }}>
            <button onClick={handleSubmit} disabled={isSubmitButtonDisabled}>
              Search
            </button>
            {currentSubmitTab && submitLoading[currentSubmitTab] && (
              <div style={{ marginTop: 12 }}>
                <LoadingIndicator
                  label={submitLabel}
                  showSlowMessage={submitSlow[currentSubmitTab]}
                  slowReranked={!!submitParams.current[currentSubmitTab]?.rerank}
                />
              </div>
            )}
          </div>
        )}
      </section>

      <section style={{ marginTop: 24 }}>
        {/* Realtime loading — only in the corresponding Search-specific sub-mode */}
        {mode === "searchSpecific" && specificSubMode === "papers" && workLoading && (
          <LoadingIndicator label="Searching papers…" showSlowMessage={realtimeSlow} slowReranked={false} />
        )}
        {mode === "searchSpecific" && specificSubMode === "authors" && authorLoading && (
          <LoadingIndicator label="Searching authors…" showSlowMessage={realtimeSlow} slowReranked={false} />
        )}

        {/* Explore → Semantic search results */}
        {mode === "explore" && exploreSubMode === "search" && (
          <>
            {searchError && <p style={{ color: "crimson" }}>Error: {searchError}</p>}
            {searchResults && lastPaperSearch && (
              <>
                <h3>{formatPaperSearchHeader(lastPaperSearch, showOnlyRelevant)}</h3>
                <PagedList
                  items={displayedSearchResults}
                  renderItem={(r) => <PaperCard key={r.work_id} paper={r} variant="regular" />}
                  emptyMessage={searchEmptyMessage}
                />
              </>
            )}
          </>
        )}

        {/* Explore → Popular papers results */}
        {mode === "explore" && exploreSubMode === "popularWorks" && (
          <>
            {popularError && <p style={{ color: "crimson" }}>Error: {popularError}</p>}
            {popularData && lastPopularWorksSearch && (
              <>
                <h3>{formatPopularWorksHeader(lastPopularWorksSearch)}</h3>
                <PagedList
                  items={popularData}
                  renderItem={(r) => <PaperCard key={r.work_id} paper={r} variant="regular" />}
                  emptyMessage={popularPapersEmptyMessage}
                />
              </>
            )}
          </>
        )}

        {/* Explore → Popular authors results */}
        {mode === "explore" && exploreSubMode === "popularAuthors" && (
          <>
            {popularAuthorsError && <p style={{ color: "crimson" }}>Error: {popularAuthorsError}</p>}
            {popularAuthorsData && lastPopularAuthorsSearch && (
              <>
                <h3>{formatPopularAuthorsHeader(lastPopularAuthorsSearch)}</h3>
                <PagedList
                  items={filteredPopularAuthors}
                  renderItem={(a) => <AuthorCard key={a.author_id} author={a} />}
                  emptyMessage={popularAuthorsEmptyMessage}
                />
              </>
            )}
          </>
        )}

        {/* Search specific → Papers results */}
        {mode === "searchSpecific" && specificSubMode === "papers" && (
          <>
            {workError && <p style={{ color: "crimson" }}>Error: {workError}</p>}

            {workResults && (
              <div style={{ marginBottom: 24, padding: 12, background: "#fafafa", border: "1px solid #ccc", borderRadius: 4 }}>
                <h4 style={{ margin: "0 0 8px" }}>Select a paper to view details:</h4>
                <PagedList
                  items={workResults}
                  renderItem={(w) => (
                    <div
                      key={w.work_id}
                      style={listItemStyle}
                      onClick={() => { setWorkSelected({ id: w.work_id, title: w.title }); setWorkResults(null); }}
                    >
                      <strong>{w.title}</strong> ({w.publication_year || "?"}) — {w.cited_by_count || 0} citations
                    </div>
                  )}
                  emptyMessage="No papers found for that title."
                />
              </div>
            )}

            {workData && (
              <>
                <h3>Paper details</h3>
                <PaperCard paper={workData} variant="full" />
              </>
            )}

            {similarData && (
              <>
                <h3>Similar papers</h3>
                {shouldPaginateSimilar ? (
                  <PagedList
                    items={similarItems}
                    renderItem={(s) => <PaperCard key={s?.work_id} paper={s} variant="regular" />}
                  />
                ) : similarItems !== null ? (
                  similarItems.map((s) => (
                    <PaperCard key={s?.work_id} paper={s} variant="regular" />
                  ))
                ) : (
                  <pre style={{ background: "#f4f4f4", padding: 12, whiteSpace: "pre-wrap" }}>{JSON.stringify(similarData, null, 2)}</pre>
                )}
              </>
            )}
          </>
        )}

        {/* Search specific → Authors results */}
        {mode === "searchSpecific" && specificSubMode === "authors" && (
          <>
            {authorError && <p style={{ color: "crimson" }}>Error: {authorError}</p>}

            {authorResults && (
              <div style={{ marginBottom: 24, padding: 12, background: "#fafafa", border: "1px solid #ccc", borderRadius: 4 }}>
                <h4 style={{ margin: "0 0 8px" }}>Select an author to view papers:</h4>
                <PagedList
                  items={authorResults}
                  renderItem={(a) => (
                    <div
                      key={a.author_id}
                      style={listItemStyle}
                      onClick={() => { setAuthorSelected({ id: a.author_id, name: a.name }); setAuthorResults(null); }}
                    >
                      <strong>{a.name}</strong> — {a.works_count ?? 0} papers · {a.cited_by_count ?? 0} citations · h-index {a.h_index ?? 0}
                    </div>
                  )}
                  emptyMessage="No authors found for that name."
                />
              </div>
            )}

            {authorData && (
              <>
                <h3>Author details</h3>
                <AuthorCard author={authorData} clickable={false} />
              </>
            )}

            {authorWorksData && (
              <>
                <h3>Author papers</h3>
                {Array.isArray(authorWorksData.results) && authorWorksData.results.length > 0 ? (
                  authorWorksData.results.map((w) => (
                    <PaperCard
                      key={w.work_id}
                      paper={w}
                      variant="coauthor"
                      searchedAuthorId={authorData?.author_id || authorSelected?.id}
                    />
                  ))
                ) : (
                  <p style={hintStyle}>No papers found for this author.</p>
                )}
              </>
            )}
          </>
        )}
      </section>

      <footer style={{ marginTop: 48, fontSize: 12, color: "#888" }}>
        <button onClick={handleGetReady} style={{ fontSize: 12 }}>Check /api/ready</button>
        {readyData !== null && <span style={{ marginLeft: 8 }}>{JSON.stringify(readyData)}</span>}
      </footer>
    </main>
  );
}