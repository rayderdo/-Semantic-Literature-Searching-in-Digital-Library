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
} from "./api/client";
import PagedList, { FETCH_LIMIT } from "./components/PagedList";
import Spinner from "./components/Spinner";
import { PaperCard, AuthorCard } from "./components/Cards";

const SIMILARITY_THRESHOLD_RATIO = 0.8;
const MIN_YEAR = 1800;
const MAX_YEAR = new Date().getFullYear();
const SIMILAR_K_DEFAULT = 5;
const SIMILAR_K_MIN = 5;
const SIMILAR_K_MAX = 100;
const SIMILAR_PAGINATE_FROM = 21;
const AUTHOR_WORKS_K = 20;
const AUTHOR_WORKS_OFFSET = 0;
const SUBMIT_TABS = ["papers", "popularWorks", "popularAuthors"];

const EMPTY_ARRAY = [];

const TEAM_MEMBERS = [
  {
    role: "Frontend and Audit",
    name: "Malinkina Ekaterina",
    degree: "BSc Computer Science (Design)",
    university: "Itkutsk State University, Russia",
    git: "malinkinaka-boop",
    email: "makinkinae@gmail.com",
    wechat: "m411nk1n4",
  },
  {
    role: "Backend API",
    name: "Muhammad Yasir Imam",
    degree: "MS Software Engineering",
    university: "Beijing Institute of Technology",
    git: "muhammadyasirimam",
    email: "imam.muhammadyasir@bit.edu.cn",
    wechat: "myasirimam",
  },
  {
    role: "Search Embedding",
    name: "Maple 付博文",
    degree: "BSc Computer Science",
    university: "Beijing Institute of Technology",
    git: "Map1ePoi",
    email: "15904541906@163.com",
    wechat: "ff2005118ff",
  },
  {
    role: "Database & Ingestion",
    name: "Juliette Rey",
    degree: null,
    university: null,
    git: "juliette01rey",
    email: null,
    wechat: null,
  },
  {
    role: "Analytics & Documentation",
    name: "Alina Blinova",
    degree: "BS Multimedia Journalism",
    university: "Innopolis University",
    git: "rayderdo",
    email: "alinka.blinova-1720@mail.ru",
    wechat: "wxid_pabf1e0jhi1m12",
  },
];

const hintStyle = {
  margin: 0,
  textAlign: "center",
  maxWidth: 520,
};

const subBoxStyle = (active) => ({
  width: "100%",
  background: "var(--c-surface-raised)",
  border: `1px solid ${active ? "var(--c-accent)" : "var(--c-border)"}`,
  boxShadow: active ? "inset 0 0 0 1px var(--c-accent)" : "none",
  borderRadius: 8,
  padding: "var(--sp-4)",
  marginBottom: "var(--sp-4)",
  cursor: "pointer",
  transition: "box-shadow 0.15s ease, border-color 0.15s ease",
});

const listItemStyle = {
  borderBottom: "1px solid var(--c-border-hairline)",
  padding: "var(--sp-3) 0",
  cursor: "pointer",
};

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

function readInitialFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const view = params.get("view");
    const id = params.get("id");
    const isValidId = id && id !== "undefined" && id !== "null";

    if (isValidId && view === "paper") {
      return {
        mode: "searchSpecific",
        specificSubMode: null,
        workSelected: { id },
        authorSelected: null,
      };
    }
    if (isValidId && view === "author") {
      return {
        mode: "searchSpecific",
        specificSubMode: null,
        workSelected: null,
        authorSelected: { id },
      };
    }
  } catch {
    // ignore
  }
  return {
    mode: "explore",
    specificSubMode: "papers",
    workSelected: null,
    authorSelected: null,
  };
}

function MinimizedHeader({ title, hint }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", gap: "var(--sp-2)" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "var(--sp-1)", minWidth: 0 }}>
        <h4 style={{ margin: 0 }}>{title}</h4>
        {hint && (
          <span className="text-small" style={{ color: "var(--c-text-soft)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>
            {hint}
          </span>
        )}
      </div>
      <svg 
        width="24" 
        height="24" 
        viewBox="0 0 24 24" 
        fill="none" 
        stroke="var(--c-text-mute)" 
        strokeWidth="2" 
        strokeLinecap="round" 
        strokeLinejoin="round" 
        style={{ flexShrink: 0 }}
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </div>
  );
}

function SlowMessage({ reranked }) {
  return (
    <p
      className="text-small"
      style={{
        margin: "var(--sp-2) auto 0",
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
    <div style={{ textAlign: "center", margin: "var(--sp-5) 0 var(--sp-6)" }}>
      <span
        className="text-normal"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "var(--sp-1)",
          color: "var(--c-text-mute)",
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

  const [mode, setMode] = useState(initial.mode);
  const [exploreSubMode, setExploreSubMode] = useState("search");
  const [specificSubMode, setSpecificSubMode] = useState(initial.specificSubMode);

  const [workLoading, setWorkLoading] = useState(false);
  const [authorLoading, setAuthorLoading] = useState(false);
  const [realtimeSlow, setRealtimeSlow] = useState(false);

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

  const [query, setQuery] = useState("neural networks");
  const [yearFrom, setYearFrom] = useState("");
  const [yearTo, setYearTo] = useState(String(MAX_YEAR));
  const [rerank, setRerank] = useState(false);
  const [showOnlyRelevant, setShowOnlyRelevant] = useState(true);
  const [searchResults, setSearchResults] = useState(null);
  const [searchError, setSearchError] = useState(null);
  const [lastPaperSearch, setLastPaperSearch] = useState(null);

  const [workQuery, setWorkQuery] = useState("");
  const [workSelected, setWorkSelected] = useState(initial.workSelected);
  const [similarK, setSimilarK] = useState(SIMILAR_K_DEFAULT);
  const [workResults, setWorkResults] = useState(null);
  const [workData, setWorkData] = useState(null);
  const [similarData, setSimilarData] = useState(null);
  const [workError, setWorkError] = useState(null);

  const [popularYearFrom, setPopularYearFrom] = useState("");
  const [popularYearTo, setPopularYearTo] = useState(String(MAX_YEAR));
  const [popularData, setPopularData] = useState(null);
  const [popularError, setPopularError] = useState(null);
  const [lastPopularWorksSearch, setLastPopularWorksSearch] = useState(null);

  const [popularAuthorsYearFrom, setPopularAuthorsYearFrom] = useState("");
  const [popularAuthorsYearTo, setPopularAuthorsYearTo] = useState(String(MAX_YEAR));
  const [popularAuthorsMinCitations, setPopularAuthorsMinCitations] = useState("");
  const [popularAuthorsData, setPopularAuthorsData] = useState(null);
  const [popularAuthorsError, setPopularAuthorsError] = useState(null);
  const [lastPopularAuthorsSearch, setLastPopularAuthorsSearch] = useState(null);

  const [authorQuery, setAuthorQuery] = useState("");
  const [authorSelected, setAuthorSelected] = useState(initial.authorSelected);
  const [authorOrder, setAuthorOrder] = useState("recent");
  const [authorResults, setAuthorResults] = useState(null);
  const [authorData, setAuthorData] = useState(null);
  const [authorWorksData, setAuthorWorksData] = useState(null);
  const [authorError, setAuthorError] = useState(null);

  // --- Sticky Header & Scroll Logic ---
  const [isSticky, setIsSticky] = useState(false);
  const sentinelRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => setIsSticky(!entry.isIntersecting),
      { rootMargin: "-2px 0px 0px 0px" }
    );
    if (sentinelRef.current) observer.observe(sentinelRef.current);
    return () => {
      if (sentinelRef.current) observer.unobserve(sentinelRef.current);
    };
  }, []);

  const isAnyRealtimeLoading = workLoading || authorLoading;

  useEffect(() => {
    if (!isAnyRealtimeLoading) {
      setRealtimeSlow(false);
      return;
    }
    const t = setTimeout(() => setRealtimeSlow(true), 5000);
    return () => clearTimeout(t);
  }, [isAnyRealtimeLoading]);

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

  useEffect(() => {
    return () => {
      for (const tab of SUBMIT_TABS) {
        if (submitControllers.current[tab]) {
          submitControllers.current[tab].abort();
        }
      }
    };
  }, []);

  const allSearchResults = searchResults?.results ?? EMPTY_ARRAY;

  const relevantSearchResults = useMemo(() => {
    if (!searchResults) return EMPTY_ARRAY;
    const best = searchResults.best_similarity ?? 0;
    const threshold = best * SIMILARITY_THRESHOLD_RATIO;
    return (searchResults.results ?? EMPTY_ARRAY).filter(
      (r) => (r.routes?.dense?.score ?? 0) >= threshold,
    );
  }, [searchResults]);

  const displayedSearchResults = showOnlyRelevant ? relevantSearchResults : allSearchResults;

  const searchEmptyMessage =
    allSearchResults.length === 0
      ? "No results found. Try editing your query."
      : "No highly relevant matches — try unchecking 'Best matches only'.";

  const filteredPopularAuthors = useMemo(() => {
    if (!popularAuthorsData) return EMPTY_ARRAY;
    const min = Number(popularAuthorsMinCitations) || 0;
    return popularAuthorsData.filter((a) => (a.cited_by_count ?? 0) >= min);
  }, [popularAuthorsData, popularAuthorsMinCitations]);

  const popularAuthorsEmptyMessage =
    !popularAuthorsData || popularAuthorsData.length === 0
      ? "No results found. Try editing your query."
      : "No authors meet the min-citations filter — try lowering it.";

  const popularPapersEmptyMessage = "No results found. Try editing your query.";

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

  useEffect(() => {
    const enabled =
      mode === "searchSpecific" &&
      (specificSubMode === "papers" || (specificSubMode === null && !!workSelected));
    if (!enabled) {
      setWorkLoading(false);
      return;
    }

    const q = workQuery.trim();
    if (!q && !workSelected) {
      setWorkResults(null); setWorkData(null); setSimilarData(null); setWorkError(null);
      setWorkLoading(false);
      return;
    }

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setWorkLoading(true);
      try {
        setWorkError(null);
        if (workSelected) {
          const effectiveK = clampSimilarK(similarK);
          const [w, s] = await Promise.all([
            getWork(workSelected.id, { signal: controller.signal }),
            getSimilarWorks(workSelected.id, { k: effectiveK, signal: controller.signal }),
          ]);
          if (controller.signal.aborted) return;
          setWorkData(w);
          setSimilarData(s);
          setWorkResults(null);
          return;
        }
        const results = await searchWorks({ q, k: FETCH_LIMIT, signal: controller.signal });
        if (controller.signal.aborted) return;
        setWorkResults(results);
        setWorkData(null);
        setSimilarData(null);
      } catch (err) {
        if (controller.signal.aborted || err?.name === "AbortError") return;
        setWorkError(err.message);
        setWorkData(null); setWorkResults(null); setSimilarData(null);
      } finally {
        if (!controller.signal.aborted) setWorkLoading(false);
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [workQuery, workSelected, specificSubMode, mode, similarK]);

  useEffect(() => {
    const enabled =
      mode === "searchSpecific" &&
      (specificSubMode === "authors" || (specificSubMode === null && !!authorSelected));
    if (!enabled) {
      setAuthorLoading(false);
      return;
    }

    const q = authorQuery.trim();
    if (!q && !authorSelected) {
      setAuthorResults(null); setAuthorData(null); setAuthorWorksData(null); setAuthorError(null);
      setAuthorLoading(false);
      return;
    }

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setAuthorLoading(true);
      try {
        setAuthorError(null);
        if (authorSelected) {
          const [a, w] = await Promise.all([
            getAuthor(authorSelected.id, { signal: controller.signal }),
            getAuthorWorks(authorSelected.id, { k: AUTHOR_WORKS_K, offset: AUTHOR_WORKS_OFFSET, order: authorOrder, signal: controller.signal }),
          ]);
          if (controller.signal.aborted) return;
          setAuthorData(a);
          setAuthorWorksData(w);
          setAuthorResults(null);
          return;
        }
        const results = await searchAuthors({ q, k: FETCH_LIMIT, signal: controller.signal });
        if (controller.signal.aborted) return;
        setAuthorResults(results);
        setAuthorData(null);
        setAuthorWorksData(null);
      } catch (err) {
        if (controller.signal.aborted || err?.name === "AbortError") return;
        setAuthorError(err.message);
        setAuthorData(null); setAuthorResults(null); setAuthorWorksData(null);
      } finally {
        if (!controller.signal.aborted) setAuthorLoading(false);
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [authorQuery, authorSelected, specificSubMode, mode, authorOrder]);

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

  let exploreHint = null;
  if (lastPaperSearch) {
    const yr = formatYearRange(lastPaperSearch.yearFrom, lastPaperSearch.yearTo);
    exploreHint = (
      <>
        Query: <span className="hint-strong">"{lastPaperSearch.query}"</span> {yr ? `(${yr})` : ""}
      </>
    );
  }

  const showPapersPanel =
    mode === "searchSpecific" &&
    (specificSubMode === "papers" ||
      (specificSubMode === null &&
        (workSelected || workData || workResults || similarData || workError)));

  const showAuthorsPanel =
    mode === "searchSpecific" &&
    (specificSubMode === "authors" ||
      (specificSubMode === null &&
        (authorSelected || authorData || authorWorksData || authorResults || authorError)));

  const renderTabs = () => (
    <div className="tabs-container">
      <button
        className={`tab-btn${mode === "explore" ? " active" : ""}`}
        onClick={() => {
          setMode("explore");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      >
        Explore
      </button>
      <button
        className={`tab-btn${mode === "searchSpecific" ? " active" : ""}`}
        onClick={() => {
          setMode("searchSpecific");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      >
        Search <span className="hide-mobile">specific</span>
      </button>
    </div>
  );

  return (
    <>
      <main>
        {/* Sticky Header */}
        <div className={`sticky-header ${isSticky ? "visible" : ""}`}>
          <div className="sticky-content">
            {renderTabs()}
            <h1 className="sticky-title">Academic Papers: Semantic Search</h1>
          </div>
        </div>

        {/* Normal Header Flow */}
        <div>
          <h1>Academic Papers: Semantic Search</h1>
          {renderTabs()}
        </div>

        {/* Sentinel for IntersectionObserver */}
        <div ref={sentinelRef} style={{ height: 0 }}></div>

        <section>
          {mode === "explore" && (
            <>
              <div
                onClick={() => setExploreSubMode("search")}
                onFocus={() => setExploreSubMode("search")}
                style={subBoxStyle(exploreSubMode === "search")}
              >
                {exploreSubMode === "search" ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "var(--sp-3)", alignItems: "center" }}>
                    <h4 className="text-midheader" style={{ textAlign: "center", margin: 0 }}>
                      Similarity searching
                    </h4>
                    <p className="text-normal" style={{ margin: 0, textAlign: "center", maxWidth: 520 }}>
                      Find papers related to your query based on cosine similarity of their embedding vectors.
                    </p>
                    <label className="control-label" style={{ width: "100%", maxWidth: 400 }}>
                      Query:{" "}
                      <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search for papers by topic or natural language…"
                        style={{ flex: 1, minWidth: 0 }}
                      />
                    </label>
                    <div style={{ display: "flex", gap: "var(--sp-4)", flexWrap: "wrap", alignItems: "center", justifyContent: "center" }}>
                      <label className="control-label">Year from:{" "}<input type="number" value={yearFrom} onChange={(e) => setYearFrom(e.target.value)} min={MIN_YEAR} max={MAX_YEAR} /></label>
                      <label className="control-label">Year to:{" "}<input type="number" value={yearTo} onChange={(e) => setYearTo(e.target.value)} min={MIN_YEAR} max={MAX_YEAR} /></label>
                      <label className="control-label"><input type="checkbox" checked={rerank} onChange={(e) => setRerank(e.target.checked)} /> Use AI reranker</label>
                      <label className="control-label">
                        <input type="checkbox" checked={showOnlyRelevant} onChange={(e) => setShowOnlyRelevant(e.target.checked)} />
                        Best matches only
                      </label>
                    </div>
                    {rerank && (
                      <p className="text-small" style={hintStyle}>
                        <b>AI reranker:</b> re-scores the top 100 candidates with a cross-encoder model for more precise ordering — better results, but much slower (a reranked search can take <b>2–3 minutes</b>). Worth enabling when precision matters more than speed.
                      </p>
                    )}
                    {showOnlyRelevant && (
                      <p className="text-small" style={hintStyle}>
                        <b>Best matches only:</b> keeps papers whose similarity to your query is at least <b>80%</b> of the best match's similarity — the rest tend to be loosely related or off-topic. Turn off to see all fetched results (up to 100, including less relevant ones).
                      </p>
                    )}
                  </div>
                ) : (
                  <MinimizedHeader
                    title="Similarity searching"
                    hint={exploreHint}
                  />
                )}
              </div>

              <div
                onClick={() => setExploreSubMode("popularWorks")}
                onFocus={() => setExploreSubMode("popularWorks")}
                style={subBoxStyle(exploreSubMode === "popularWorks")}
              >
                {exploreSubMode === "popularWorks" ? (
                  <>
                    <h4 style={{ textAlign: "center", margin: "0 0 var(--sp-3)" }}>Popular papers</h4>
                    <div style={{ display: "flex", flexDirection: "column", gap: "var(--sp-3)", alignItems: "center" }}>
                      <div style={{ display: "flex", gap: "var(--sp-4)", flexWrap: "wrap", alignItems: "center", justifyContent: "center" }}>
                        <label className="control-label">Year from:{" "}<input type="number" value={popularYearFrom} onChange={(e) => setPopularYearFrom(e.target.value)} min={MIN_YEAR} max={MAX_YEAR} /></label>
                        <label className="control-label">Year to:{" "}<input type="number" value={popularYearTo} onChange={(e) => setPopularYearTo(e.target.value)} min={MIN_YEAR} max={MAX_YEAR} /></label>
                      </div>
                      <p className="text-small" style={hintStyle}>Leave years blank to see the most-cited papers overall.</p>
                    </div>
                  </>
                ) : (
                  <MinimizedHeader title="Popular papers" />
                )}
              </div>

              <div
                onClick={() => setExploreSubMode("popularAuthors")}
                onFocus={() => setExploreSubMode("popularAuthors")}
                style={subBoxStyle(exploreSubMode === "popularAuthors")}
              >
                {exploreSubMode === "popularAuthors" ? (
                  <>
                    <h4 style={{ textAlign: "center", margin: "0 0 var(--sp-3)" }}>Popular authors</h4>
                    <div style={{ display: "flex", flexDirection: "column", gap: "var(--sp-3)", alignItems: "center" }}>
                      <div style={{ display: "flex", gap: "var(--sp-4)", flexWrap: "wrap", alignItems: "center", justifyContent: "center" }}>
                        <label className="control-label">Year from:{" "}<input type="number" value={popularAuthorsYearFrom} onChange={(e) => setPopularAuthorsYearFrom(e.target.value)} min={MIN_YEAR} max={MAX_YEAR} /></label>
                        <label className="control-label">Year to:{" "}<input type="number" value={popularAuthorsYearTo} onChange={(e) => setPopularAuthorsYearTo(e.target.value)} min={MIN_YEAR} max={MAX_YEAR} /></label>
                        <label className="control-label">Min citations:{" "}<input type="number" value={popularAuthorsMinCitations} onChange={(e) => setPopularAuthorsMinCitations(e.target.value)} min="0" placeholder="optional" /></label>
                      </div>
                      <p className="text-small" style={hintStyle}>
                        Year filter narrows both which authors appear AND their metrics (papers, citations, h-index computed from papers in range only). Leave blank for all-time. Min-citations filters the fetched list live (top 100 authors only).
                      </p>
                    </div>
                  </>
                ) : (
                  <MinimizedHeader title="Popular authors" />
                )}
              </div>
            </>
          )}

          {mode === "searchSpecific" && (
            <>
              <div
                onClick={() => setSpecificSubMode("papers")}
                onFocus={() => setSpecificSubMode("papers")}
                style={subBoxStyle(specificSubMode === "papers")}
              >
                {specificSubMode === "papers" ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "var(--sp-3)", alignItems: "center" }}>
                    <label className="control-label" style={{ width: "100%", maxWidth: 400 }}>
                      Paper title:{" "}
                      <input
                        value={workQuery}
                        onChange={(e) => {
                          setWorkQuery(e.target.value);
                          setWorkSelected(null);
                        }}
                        placeholder="e.g. activation functions in neural networks"
                        style={{ flex: 1, minWidth: 0 }}
                      />
                    </label>
                    <label className="control-label">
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
                    {workSelected && (workData?.title || workSelected.title) && (
                      <p className="text-small" style={hintStyle}>
                        Showing details for: <b>{workData?.title || workSelected.title}</b>. Edit the search box to pick a different paper.
                      </p>
                    )}
                  </div>
                ) : (
                  <MinimizedHeader
                    title="Papers"
                    hint={workSelected ? (
                      <>Showing details for: <span className="hint-strong">{workData?.title || workSelected.title}</span></>
                    ) : null}
                  />
                )}
              </div>

              <div
                onClick={() => setSpecificSubMode("authors")}
                onFocus={() => setSpecificSubMode("authors")}
                style={subBoxStyle(specificSubMode === "authors")}
              >
                {specificSubMode === "authors" ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "var(--sp-3)", alignItems: "center" }}>
                    <label className="control-label" style={{ width: "100%", maxWidth: 300 }}>
                      Author's name:{" "}
                      <input
                        value={authorQuery}
                        onChange={(e) => {
                          setAuthorQuery(e.target.value);
                          setAuthorSelected(null);
                        }}
                        placeholder="e.g. Mienye"
                        style={{ flex: 1, minWidth: 0 }}
                      />
                    </label>
                    <label className="control-label">Sorting order:{" "}
                      <select value={authorOrder} onChange={(e) => setAuthorOrder(e.target.value)}>
                        <option value="recent">recency</option>
                        <option value="cited">citations</option>
                      </select>
                    </label>
                    {authorSelected && (authorData?.name || authorSelected.name) && (
                      <p className="text-small" style={hintStyle}>
                        Showing details for: <b>{authorData?.name || authorSelected.name}</b>. Edit the search box to pick a different author.
                      </p>
                    )}
                  </div>
                ) : (
                  <MinimizedHeader
                    title="Authors"
                    hint={authorSelected ? (
                      <>Showing details for: <span className="hint-strong">{authorData?.name || authorSelected.name}</span></>
                    ) : null}
                  />
                )}
              </div>
            </>
          )}

          {mode === "explore" && (
            <div style={{ marginTop: "var(--sp-5)", textAlign: "center" }}>
              <button className="btn-primary" onClick={handleSubmit} disabled={isSubmitButtonDisabled}>
                Search
              </button>
              {currentSubmitTab && submitLoading[currentSubmitTab] && (
                <div style={{ marginTop: "var(--sp-4)" }}>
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

        <section style={{ marginTop: "var(--sp-6)" }}>
          {mode === "searchSpecific" &&
            (specificSubMode === "papers" || specificSubMode === null) &&
            workLoading && (
              <LoadingIndicator label="Searching papers…" showSlowMessage={realtimeSlow} slowReranked={false} />
            )}
          {mode === "searchSpecific" &&
            (specificSubMode === "authors" || specificSubMode === null) &&
            authorLoading && (
              <LoadingIndicator label="Searching authors…" showSlowMessage={realtimeSlow} slowReranked={false} />
            )}

          {mode === "explore" && exploreSubMode === "search" && (
            <>
              {searchError && <p className="text-error">{searchError}</p>}
              {searchResults && lastPaperSearch && (
                <>
                  <h3 className="text-center">{formatPaperSearchHeader(lastPaperSearch, showOnlyRelevant)}</h3>
                  <PagedList
                    items={displayedSearchResults}
                    renderItem={(r) => <PaperCard key={r.work_id} paper={r} variant="regular" />}
                    emptyMessage={searchEmptyMessage}
                  />
                </>
              )}
            </>
          )}

          {mode === "explore" && exploreSubMode === "popularWorks" && (
            <>
              {popularError && <p className="text-error">{popularError}</p>}
              {popularData && lastPopularWorksSearch && (
                <>
                  <h3 className="text-center">{formatPopularWorksHeader(lastPopularWorksSearch)}</h3>
                  <PagedList
                    items={popularData}
                    renderItem={(r) => <PaperCard key={r.work_id} paper={r} variant="regular" />}
                    emptyMessage={popularPapersEmptyMessage}
                  />
                </>
              )}
            </>
          )}

          {mode === "explore" && exploreSubMode === "popularAuthors" && (
            <>
              {popularAuthorsError && <p className="text-error">{popularAuthorsError}</p>}
              {popularAuthorsData && lastPopularAuthorsSearch && (
                <>
                  <h3 className="text-center">{formatPopularAuthorsHeader(lastPopularAuthorsSearch)}</h3>
                  <PagedList
                    items={filteredPopularAuthors}
                    renderItem={(a) => <AuthorCard key={a.author_id} author={a} />}
                    emptyMessage={popularAuthorsEmptyMessage}
                  />
                </>
              )}
            </>
          )}

          {showPapersPanel && (
            <>
              {specificSubMode === "papers" && !workLoading && !workError && !workResults && !workData && !similarData && (
                <p
                  className="text-normal"
                  style={{
                    textAlign: "center",
                    color: "var(--c-text-soft)",
                    margin: "var(--sp-7) auto",
                    maxWidth: 520,
                    lineHeight: 1.6,
                  }}
                >
                  Start typing a paper title above. As you type, suggestions will appear — selecting one fetches its details and similar papers.
                </p>
              )}
              {workError && <p className="text-error">{workError}</p>}

              {workResults && (
                <div style={{ marginBottom: "var(--sp-6)", padding: "var(--sp-4)", background: "var(--c-surface-raised)", border: "1px solid var(--c-border)", borderRadius: 8 }}>
                  <h4>Select a paper to view details:</h4>
                  <PagedList
                    items={workResults}
                    renderItem={(w) => (
                      <div
                        key={w.work_id}
                        style={listItemStyle}
                        onClick={() => {
                          setWorkSelected({ id: w.work_id, title: w.title });
                          setWorkResults(null);
                        }}
                      >
                        <strong>{w.title}</strong> ({w.publication_year || "?"}) — {w.cited_by_count || 0} citations
                      </div>
                    )}
                    emptyMessage="No papers found for that title."
                  />
                </div>
              )}

              {workData && (
                <div>
                  <h3 className="text-center">Paper details</h3>
                  <PaperCard paper={workData} variant="full" />
                </div>
              )}

              {similarData && (
                <>
                  <h3 className="text-center">Similar papers</h3>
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
                    <pre style={{ background: "var(--c-surface-subtle)", padding: "var(--sp-4)", whiteSpace: "pre-wrap" }}>{JSON.stringify(similarData, null, 2)}</pre>
                  )}
                </>
              )}
            </>
          )}

          {showAuthorsPanel && (
            <>
              {specificSubMode === "authors" && !authorLoading && !authorError && !authorResults && !authorData && !authorWorksData && (
                <p
                  className="text-normal"
                  style={{
                    textAlign: "center",
                    color: "var(--c-text-soft)",
                    margin: "var(--sp-7) auto",
                    maxWidth: 520,
                    lineHeight: 1.6,
                  }}
                >
                  Start typing an author's name above. As you type, suggestions will appear — selecting one fetches their details and papers.
                </p>
              )}
              {authorError && <p className="text-error">{authorError}</p>}

              {authorResults && (
                <div style={{ marginBottom: "var(--sp-6)", padding: "var(--sp-4)", background: "var(--c-surface-raised)", border: "1px solid var(--c-border)", borderRadius: 8 }}>
                  <h4>Select an author to view papers:</h4>
                  <PagedList
                    items={authorResults}
                    renderItem={(a) => (
                      <div
                        key={a.author_id}
                        style={listItemStyle}
                        onClick={() => {
                          setAuthorSelected({ id: a.author_id, name: a.name });
                          setAuthorResults(null);
                        }}
                      >
                        <strong>{a.name}</strong> — {a.works_count ?? 0} papers · {a.cited_by_count ?? 0} citations · h-index {a.h_index ?? 0}
                      </div>
                    )}
                    emptyMessage="No authors found for that name."
                  />
                </div>
              )}

              {authorData && (
                <div>
                  <h3 className="text-center">Author's details</h3>
                  <AuthorCard author={authorData} clickable={false} />
                </div>
              )}

              {authorWorksData && (
                <>
                  <h3 className="text-center">Author's papers</h3>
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
                    <p className="text-small">No papers found for this author.</p>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <section className="footer-section">
            <h3 className="footer-heading">About this project</h3>
            <p className="footer-description">
              <strong className="footer-app-name">Academic Papers: Semantic Search</strong>{" "}
              is a digital library that helps students and researchers discover relevant literature through semantic search. Unlike traditional keyword matching, it retrieves papers whose content is conceptually related to your query — making academic discovery faster, smarter, and more intuitive.
            </p>
          </section>

          <section className="footer-section">
            <h3 className="footer-heading">Our team</h3>
            <div className="team-grid">
              {TEAM_MEMBERS.map((m, i) => (
                <div key={i} className="team-member">
                  <div className="team-header">
                    {m.role && <p className="team-role">{m.role}</p>}
                    <p className="team-name">{m.name}</p>
                    {m.degree && <p className="team-degree">{m.degree}</p>}
                    {m.university && <p className="team-university">{m.university}</p>}
                  </div>
                  <div className="team-contacts">
                    {m.git && <p>Git: {m.git}</p>}
                    {m.email && <p>e-mail: {m.email}</p>}
                    {m.wechat && <p>WeChat: {m.wechat}</p>}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="footer-section">
            <h3 className="footer-heading">Our Git repository</h3>
            <a
              href="https://github.com/rayderdo/-Semantic-Literature-Searching-in-Digital-Library"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-git-link"
            >
              https://github.com/rayderdo/-Semantic-Literature-Searching-in-Digital-Library
            </a>
            <p className="footer-description">
              This web app is an academic team project created as a final assignment for the Content Management and Digital Library course. The database currently contains 1,000 papers, selected from the 25,000 most popular IT papers.
            </p>
            <div className="footer-institution">
              <p>Beijing Institute of Technology</p>
              <p>2026</p>
            </div>
          </section>
        </div>
      </footer>
    </>
  );
}