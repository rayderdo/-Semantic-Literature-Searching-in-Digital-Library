import { useState, useEffect, useMemo } from "react";
import {
  searchPapers,
  searchWorks,
  searchAuthors,
  getWork,
  getSimilarWorks,
  getPopularWorks,
  getAuthor,
  getAuthorWorks,
  getReady,
} from "./api/client";
import PagedList, { FETCH_LIMIT } from "./components/PagedList";

// Keep papers whose dense similarity is at least this fraction of the best match's similarity.
// 0.80 = "within 80% of the top result". Tune here if needed.
const SIMILARITY_THRESHOLD_RATIO = 0.80;

const preStyle = { background: "#f4f4f4", padding: 12, whiteSpace: "pre-wrap" };
const subBoxStyle = (active) => ({
  border: active ? "2px solid #646cff" : "1px solid #ccc",
  borderRadius: 6,
  padding: 12,
  marginBottom: 12,
  cursor: "pointer",
});
const listItemStyle = { borderBottom: "1px solid #eee", padding: "8px 0", cursor: "pointer" };
const hintStyle = { fontSize: 12, color: "#666", margin: "4px 0 0" };
const statusLineStyle = { color: "#666", fontSize: 13, margin: "4px 0 12px" };

export default function App() {
  const [mode, setMode] = useState("search");
  const [searchSubMode, setSearchSubMode] = useState("search");
  const [submitting, setSubmitting] = useState(false);

  // Search papers
  const [query, setQuery] = useState("neural networks");
  const [yearFrom, setYearFrom] = useState("");
  const [yearTo, setYearTo] = useState("");
  const [rerank, setRerank] = useState(false);
  const [showOnlyRelevant, setShowOnlyRelevant] = useState(true);
  const [searchResults, setSearchResults] = useState(null);
  const [searchError, setSearchError] = useState(null);

  // Work sub-mode
  const [workQuery, setWorkQuery] = useState("");
  const [workSelected, setWorkSelected] = useState(null);
  const [similarK, setSimilarK] = useState(3);
  const [workResults, setWorkResults] = useState(null);
  const [workData, setWorkData] = useState(null);
  const [similarData, setSimilarData] = useState(null);
  const [workError, setWorkError] = useState(null);

  // Popular
  const [popularYearFrom, setPopularYearFrom] = useState("");
  const [popularYearTo, setPopularYearTo] = useState("");
  const [popularData, setPopularData] = useState(null);
  const [popularError, setPopularError] = useState(null);

  // Authors
  const [authorQuery, setAuthorQuery] = useState("");
  const [authorSelected, setAuthorSelected] = useState(null);
  const [authorK, setAuthorK] = useState(20);
  const [authorOffset, setAuthorOffset] = useState(0);
  const [authorOrder, setAuthorOrder] = useState("recent");
  const [authorResults, setAuthorResults] = useState(null);
  const [authorData, setAuthorData] = useState(null);
  const [authorWorksData, setAuthorWorksData] = useState(null);
  const [authorError, setAuthorError] = useState(null);

  // Footer
  const [readyData, setReadyData] = useState(null);

  // ---------- Derived: filtered search results ----------
  const allSearchResults = searchResults?.results ?? [];
  const totalFetched = allSearchResults.length;
  const atFetchCap = totalFetched >= FETCH_LIMIT;

  const relevantSearchResults = useMemo(() => {
    if (!searchResults) return [];
    const best = searchResults.best_similarity ?? 0;
    const threshold = best * SIMILARITY_THRESHOLD_RATIO;
    return (searchResults.results ?? []).filter(
      (r) => (r.routes?.dense?.score ?? 0) >= threshold,
    );
  }, [searchResults]);

  const displayedSearchResults = showOnlyRelevant ? relevantSearchResults : allSearchResults;

  // ---------- Real-time: Work ----------
  useEffect(() => {
    if (mode !== "search" || searchSubMode !== "work") return;

    const q = workQuery.trim();
    if (!q && !workSelected) {
      setWorkResults(null); setWorkData(null); setSimilarData(null); setWorkError(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setWorkError(null);
        if (workSelected) {
          const [w, s] = await Promise.all([
            getWork(workSelected.id),
            getSimilarWorks(workSelected.id, { k: Number(similarK) }),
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
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [workQuery, workSelected, searchSubMode, mode, similarK]);

  // ---------- Real-time: Authors ----------
  useEffect(() => {
    if (mode !== "authors") return;

    const q = authorQuery.trim();
    if (!q && !authorSelected) {
      setAuthorResults(null); setAuthorData(null); setAuthorWorksData(null); setAuthorError(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setAuthorError(null);
        if (authorSelected) {
          const [a, w] = await Promise.all([
            getAuthor(authorSelected.id),
            getAuthorWorks(authorSelected.id, { k: Number(authorK), offset: Number(authorOffset), order: authorOrder }),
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
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [authorQuery, authorSelected, mode, authorK, authorOffset, authorOrder]);

  async function handleSearchMode() {
    setSearchError(null); setSearchResults(null);
    try {
      const data = await searchPapers({
        q: query, k: FETCH_LIMIT,
        yearFrom: yearFrom ? Number(yearFrom) : null,
        yearTo: yearTo ? Number(yearTo) : null,
        rerank,
      });
      setSearchResults(data);
    } catch (err) { setSearchError(err.message); }
  }

  async function handlePopularMode() {
    setPopularError(null); setPopularData(null);
    try {
      const data = await getPopularWorks({
        k: FETCH_LIMIT,
        yearFrom: popularYearFrom ? Number(popularYearFrom) : null,
        yearTo: popularYearTo ? Number(popularYearTo) : null,
      });
      setPopularData(data);
    } catch (err) { setPopularError(err.message); }
  }

  async function handleSubmit() {
    if (submitting) return;
    setSubmitting(true);
    try {
      if (mode === "search" && searchSubMode === "search") await handleSearchMode();
      else if (mode === "popular") await handlePopularMode();
    } finally { setSubmitting(false); }
  }

  async function handleGetReady() {
    try { setReadyData(await getReady()); }
    catch (err) { setReadyData({ error: err.message }); }
  }

  const tabStyle = (active) => ({
    padding: "8px 16px", marginRight: 8, border: "1px solid #ccc",
    background: active ? "#646cff" : "#fff", color: active ? "#fff" : "#222",
    cursor: "pointer", borderRadius: 4,
  });

  return (
    <main>
      <h1>Semantic Literature Search</h1>

      <div style={{ marginBottom: 16 }}>
        <button style={tabStyle(mode === "search")} onClick={() => setMode("search")}>Search</button>
        <button style={tabStyle(mode === "popular")} onClick={() => setMode("popular")}>Popular papers</button>
        <button style={tabStyle(mode === "authors")} onClick={() => setMode("authors")}>Authors</button>
      </div>

      <section>
        {mode === "search" && (
          <>
            <div
              onClick={() => setSearchSubMode("search")}
              onFocus={() => setSearchSubMode("search")}
              style={subBoxStyle(searchSubMode === "search")}
            >
              <label>
                <input type="radio" name="searchSubMode" checked={searchSubMode === "search"} onChange={() => setSearchSubMode("search")} /> <b>Search papers</b>
              </label>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
                <label>Query:{" "}<input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search for papers by topic or natural language…" style={{ width: 400 }} /></label>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                  <label>Year from:{" "}<input type="number" value={yearFrom} onChange={(e) => setYearFrom(e.target.value)} min="0" max="3000" /></label>
                  <label>Year to:{" "}<input type="number" value={yearTo} onChange={(e) => setYearTo(e.target.value)} min="0" max="3000" /></label>
                  <label><input type="checkbox" checked={rerank} onChange={(e) => setRerank(e.target.checked)} /> Use Reranker</label>
                  <label style={{ display: "inline-flex", alignItems: "center" }}>
                    <input type="checkbox" checked={showOnlyRelevant} onChange={(e) => setShowOnlyRelevant(e.target.checked)} />
                    {" "}Best matches only
                  </label>
                </div>
              </div>
            </div>

            <div
              onClick={() => setSearchSubMode("work")}
              onFocus={() => setSearchSubMode("work")}
              style={subBoxStyle(searchSubMode === "work")}
            >
              <label>
                <input type="radio" name="searchSubMode" checked={searchSubMode === "work"} onChange={() => setSearchSubMode("work")} /> <b>Find a work</b>
              </label>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
                <label>
                  Work title:{" "}
                  <input
                    value={workQuery}
                    onChange={(e) => { setWorkQuery(e.target.value); setWorkSelected(null); }}
                    placeholder="e.g. activation functions in neural networks"
                    style={{ width: 400 }}
                  />
                </label>
                <label>
                  Similar results (k):{" "}<input type="number" value={similarK} onChange={(e) => setSimilarK(e.target.value)} min="1" max="100" />
                </label>
                <p style={hintStyle}>Typing a title shows suggestions below. Selecting one fetches details and similar works.</p>
                {workSelected && (
                  <p style={hintStyle}>
                    Showing details for: <b>{workSelected.title}</b>. Edit the search box to pick a different work.
                  </p>
                )}
              </div>
            </div>
          </>
        )}

        {mode === "popular" && (
          <div style={{ display: "flex", gap: 12 }}>
            <label>Year from:{" "}<input type="number" value={popularYearFrom} onChange={(e) => setPopularYearFrom(e.target.value)} min="0" max="3000" /></label>
            <label>Year to:{" "}<input type="number" value={popularYearTo} onChange={(e) => setPopularYearTo(e.target.value)} min="0" max="3000" /></label>
          </div>
        )}

        {mode === "authors" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <label>
              Author name:{" "}
              <input
                value={authorQuery}
                onChange={(e) => { setAuthorQuery(e.target.value); setAuthorSelected(null); }}
                placeholder="e.g. Mienye"
                style={{ width: 300 }}
              />
            </label>
            <div style={{ display: "flex", gap: 12 }}>
              <label>Works per page (k):{" "}<input type="number" value={authorK} onChange={(e) => setAuthorK(e.target.value)} min="1" max="100" /></label>
              <label>Offset:{" "}<input type="number" value={authorOffset} onChange={(e) => setAuthorOffset(e.target.value)} min="0" /></label>
              <label>Order:{" "}
                <select value={authorOrder} onChange={(e) => setAuthorOrder(e.target.value)}>
                  <option value="recent">recent</option>
                  <option value="cited">cited</option>
                </select>
              </label>
            </div>
            <p style={hintStyle}>Typing a name shows suggestions below. Selecting one fetches details and works.</p>
            {authorSelected && (
              <p style={hintStyle}>
                Showing details for: <b>{authorSelected.name}</b>. Edit the search box to pick a different author.
              </p>
            )}
          </div>
        )}

        {(mode === "popular" || (mode === "search" && searchSubMode === "search")) && (
          <div style={{ marginTop: 16 }}>
            <button onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Loading…" : "Search"}
            </button>
          </div>
        )}
      </section>

      <section style={{ marginTop: 24 }}>
        {mode === "search" && searchSubMode === "search" && (
          <>
            {searchError && <p style={{ color: "crimson" }}>Error: {searchError}</p>}
            {searchResults && (
              <>
                <h3>Results for "{searchResults.query}"</h3>
                <p style={statusLineStyle}>
                  {showOnlyRelevant
                    ? `Showing ${relevantSearchResults.length} highly relevant of ${totalFetched}${atFetchCap ? "+" : ""} fetched results (similarity ≥ ${Math.round(SIMILARITY_THRESHOLD_RATIO * 100)}% of the best match).`
                    : `Showing all ${totalFetched}${atFetchCap ? "+" : ""} fetched results, including loosely related papers.`}
                </p>
                <PagedList
                  items={displayedSearchResults}
                  renderItem={(r) => <pre key={r.work_id} style={preStyle}>{JSON.stringify(r, null, 2)}</pre>}
                  emptyMessage="No highly relevant matches — try unchecking 'Best matches only'."
                />
              </>
            )}
          </>
        )}

        {mode === "search" && searchSubMode === "work" && (
          <>
            {workError && <p style={{ color: "crimson" }}>Error: {workError}</p>}

            {workResults && (
              <div style={{ marginBottom: 24, padding: 12, background: "#fafafa", border: "1px solid #ccc", borderRadius: 4 }}>
                <h4 style={{ margin: "0 0 8px" }}>Select a work to view details:</h4>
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
                  emptyMessage="No works found for that title."
                />
              </div>
            )}

            {workData && (<><h3>Work details</h3><pre style={preStyle}>{JSON.stringify(workData, null, 2)}</pre></>)}
            {similarData && (<><h3>Similar works</h3><pre style={preStyle}>{JSON.stringify(similarData, null, 2)}</pre></>)}
          </>
        )}

        {mode === "popular" && (
          <>
            {popularError && <p style={{ color: "crimson" }}>Error: {popularError}</p>}
            {popularData && (
              <PagedList
                items={popularData}
                renderItem={(r) => <pre key={r.work_id} style={preStyle}>{JSON.stringify(r, null, 2)}</pre>}
              />
            )}
          </>
        )}

        {mode === "authors" && (
          <>
            {authorError && <p style={{ color: "crimson" }}>Error: {authorError}</p>}

            {authorResults && (
              <div style={{ marginBottom: 24, padding: 12, background: "#fafafa", border: "1px solid #ccc", borderRadius: 4 }}>
                <h4 style={{ margin: "0 0 8px" }}>Select an author to view works:</h4>
                <PagedList
                  items={authorResults}
                  renderItem={(a) => (
                    <div
                      key={a.author_id}
                      style={listItemStyle}
                      onClick={() => { setAuthorSelected({ id: a.author_id, name: a.name }); setAuthorResults(null); }}
                    >
                      <strong>{a.name}</strong> — {a.cited_by_count || 0} citations
                    </div>
                  )}
                  emptyMessage="No authors found for that name."
                />
              </div>
            )}

            {authorData && (<><h3>Author details</h3><pre style={preStyle}>{JSON.stringify(authorData, null, 2)}</pre></>)}
            {authorWorksData && (<><h3>Author works</h3><pre style={preStyle}>{JSON.stringify(authorWorksData, null, 2)}</pre></>)}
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