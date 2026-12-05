import { useState } from "react";
import {
  searchPapers,
  getWork,
  getSimilarWorks,
  getPopularWorks,
  getAuthor,
  getAuthorWorks,
  getReady,
} from "./api/client";

const preStyle = { background: "#f4f4f4", padding: 12, whiteSpace: "pre-wrap" };
const subBoxStyle = (active) => ({
  border: active ? "2px solid #646cff" : "1px solid #ccc",
  borderRadius: 6,
  padding: 12,
  marginBottom: 12,
  cursor: "pointer",
});

export default function App() {
  const [mode, setMode] = useState("search");          // "search" | "popular" | "authors"
  const [searchSubMode, setSearchSubMode] = useState("search"); // "search" | "work"
  const [submitting, setSubmitting] = useState(false);

  // --- Search sub-mode: papers ---
  const [query, setQuery] = useState("neural networks");
  const [yearFrom, setYearFrom] = useState("");
  const [yearTo, setYearTo] = useState("");
  const [k, setK] = useState(10);
  const [rerank, setRerank] = useState(false);
  const [searchResults, setSearchResults] = useState(null);
  const [searchError, setSearchError] = useState(null);

  // --- Search sub-mode: work by ID ---
  const [workId, setWorkId] = useState("");
  const [similarK, setSimilarK] = useState(3);
  const [workData, setWorkData] = useState(null);
  const [similarData, setSimilarData] = useState(null);
  const [workError, setWorkError] = useState(null);

  // --- Popular ---
  const [popularK, setPopularK] = useState(5);
  const [popularYearFrom, setPopularYearFrom] = useState("");
  const [popularYearTo, setPopularYearTo] = useState("");
  const [popularData, setPopularData] = useState(null);
  const [popularError, setPopularError] = useState(null);

  // --- Authors ---
  const [authorId, setAuthorId] = useState("");
  const [authorK, setAuthorK] = useState(20);
  const [authorOffset, setAuthorOffset] = useState(0);
  const [authorOrder, setAuthorOrder] = useState("recent");
  const [authorData, setAuthorData] = useState(null);
  const [authorWorksData, setAuthorWorksData] = useState(null);
  const [authorError, setAuthorError] = useState(null);

  // Footer
  const [readyData, setReadyData] = useState(null);

  const canSubmit =
    mode === "search" && searchSubMode === "search" ? query.trim().length > 0
    : mode === "search" && searchSubMode === "work" ? workId.trim().length > 0
    : mode === "authors" ? authorId.trim().length > 0
    : true;

  async function handleSearchMode() {
    setSearchError(null);
    setSearchResults(null);
    try {
      const data = await searchPapers({
        q: query,
        k: Number(k),
        yearFrom: yearFrom ? Number(yearFrom) : null,
        yearTo: yearTo ? Number(yearTo) : null,
        rerank,
      });
      setSearchResults(data);
    } catch (err) {
      setSearchError(err.message);
    }
  }

  async function handleWorkMode() {
    setWorkError(null);
    setWorkData(null);
    setSimilarData(null);
    try {
      const [w, s] = await Promise.all([
        getWork(workId.trim()),
        getSimilarWorks(workId.trim(), { k: Number(similarK) }),
      ]);
      setWorkData(w);
      setSimilarData(s);
    } catch (err) {
      setWorkError(err.message);
    }
  }

  async function handlePopularMode() {
    setPopularError(null);
    setPopularData(null);
    try {
      const data = await getPopularWorks({
        k: Number(popularK),
        yearFrom: popularYearFrom ? Number(popularYearFrom) : null,
        yearTo: popularYearTo ? Number(popularYearTo) : null,
      });
      setPopularData(data);
    } catch (err) {
      setPopularError(err.message);
    }
  }

  async function handleAuthorsMode() {
    setAuthorError(null);
    setAuthorData(null);
    setAuthorWorksData(null);
    try {
      const [a, w] = await Promise.all([
        getAuthor(authorId.trim()),
        getAuthorWorks(authorId.trim(), {
          k: Number(authorK),
          offset: Number(authorOffset),
          order: authorOrder,
        }),
      ]);
      setAuthorData(a);
      setAuthorWorksData(w);
    } catch (err) {
      setAuthorError(err.message);
    }
  }

  async function handleSubmit() {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    try {
      if (mode === "search") {
        if (searchSubMode === "search") await handleSearchMode();
        else await handleWorkMode();
      } else if (mode === "popular") await handlePopularMode();
      else if (mode === "authors") await handleAuthorsMode();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGetReady() {
    try {
      setReadyData(await getReady());
    } catch (err) {
      setReadyData({ error: err.message });
    }
  }

  const tabStyle = (active) => ({
    padding: "8px 16px",
    marginRight: 8,
    border: "1px solid #ccc",
    background: active ? "#646cff" : "#fff",
    color: active ? "#fff" : "#222",
    cursor: "pointer",
    borderRadius: 4,
  });

  return (
    <main>
      <h1>Semantic Literature Search</h1>

      {/* Top-level tabs */}
      <div style={{ marginBottom: 16 }}>
        <button style={tabStyle(mode === "search")} onClick={() => setMode("search")}>Search</button>
        <button style={tabStyle(mode === "popular")} onClick={() => setMode("popular")}>Popular papers</button>
        <button style={tabStyle(mode === "authors")} onClick={() => setMode("authors")}>Authors</button>
      </div>

      <section>
        {mode === "search" && (
          <>
            {/* Sub-section A: Search papers — always visible */}
            <div
              onClick={() => setSearchSubMode("search")}
              onFocus={() => setSearchSubMode("search")}
              style={subBoxStyle(searchSubMode === "search")}
            >
              <label>
                <input
                  type="radio"
                  name="searchSubMode"
                  checked={searchSubMode === "search"}
                  onChange={() => setSearchSubMode("search")}
                />{" "}
                <b>Search papers</b>
              </label>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
                <label>
                  Query:{" "}
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search for papers by topic or natural language…"
                    style={{ width: 400 }}
                  />
                </label>
                <div style={{ display: "flex", gap: 12 }}>
                  <label>Year from:{" "}<input type="number" value={yearFrom} onChange={(e) => setYearFrom(e.target.value)} min="0" max="3000" /></label>
                  <label>Year to:{" "}<input type="number" value={yearTo} onChange={(e) => setYearTo(e.target.value)} min="0" max="3000" /></label>
                  <label>Results (k):{" "}<input type="number" value={k} onChange={(e) => setK(e.target.value)} min="1" max="100" /></label>
                  <label><input type="checkbox" checked={rerank} onChange={(e) => setRerank(e.target.checked)} /> Use Reranker</label>
                </div>
              </div>
            </div>

            {/* Sub-section B: Work by ID — always visible */}
            <div
              onClick={() => setSearchSubMode("work")}
              onFocus={() => setSearchSubMode("work")}
              style={subBoxStyle(searchSubMode === "work")}
            >
              <label>
                <input
                  type="radio"
                  name="searchSubMode"
                  checked={searchSubMode === "work"}
                  onChange={() => setSearchSubMode("work")}
                />{" "}
                <b>Work by ID</b>
              </label>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
                <label>
                  Work ID:{" "}
                  <input
                    value={workId}
                    onChange={(e) => setWorkId(e.target.value)}
                    placeholder="e.g. W3035035250"
                    style={{ width: 300 }}
                  />
                </label>
                <label>
                  Similar results (k):{" "}
                  <input type="number" value={similarK} onChange={(e) => setSimilarK(e.target.value)} min="1" max="100" />
                </label>
                <p style={{ fontSize: 12, color: "#666", margin: 0 }}>
                  Submitting fetches both the work details and its similar works.
                </p>
              </div>
            </div>
          </>
        )}

        {mode === "popular" && (
          <div style={{ display: "flex", gap: 12 }}>
            <label>Results (k):{" "}<input type="number" value={popularK} onChange={(e) => setPopularK(e.target.value)} min="1" max="100" /></label>
            <label>Year from:{" "}<input type="number" value={popularYearFrom} onChange={(e) => setPopularYearFrom(e.target.value)} min="0" max="3000" /></label>
            <label>Year to:{" "}<input type="number" value={popularYearTo} onChange={(e) => setPopularYearTo(e.target.value)} min="0" max="3000" /></label>
          </div>
        )}

        {mode === "authors" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <label>
              Author ID:{" "}
              <input
                value={authorId}
                onChange={(e) => setAuthorId(e.target.value)}
                placeholder="e.g. A5030760311"
                style={{ width: 300 }}
              />
            </label>
            <div style={{ display: "flex", gap: 12 }}>
              <label>Works per page (k):{" "}<input type="number" value={authorK} onChange={(e) => setAuthorK(e.target.value)} min="1" max="100" /></label>
              <label>Offset:{" "}<input type="number" value={authorOffset} onChange={(e) => setAuthorOffset(e.target.value)} min="0" /></label>
              <label>
                Order:{" "}
                <select value={authorOrder} onChange={(e) => setAuthorOrder(e.target.value)}>
                  <option value="recent">recent</option>
                  <option value="cited">cited</option>
                </select>
              </label>
            </div>
            <p style={{ fontSize: 12, color: "#666", margin: 0 }}>
              Submitting fetches both the author details and one page of their works.
            </p>
          </div>
        )}

        <div style={{ marginTop: 16 }}>
          <button onClick={handleSubmit} disabled={!canSubmit || submitting}>
            {submitting ? "Loading…" : "Search"}
          </button>
        </div>
      </section>

      <section style={{ marginTop: 24 }}>
        {mode === "search" && searchSubMode === "search" && (
          <>
            {searchError && <p style={{ color: "crimson" }}>Error: {searchError}</p>}
            {searchResults && (
              <>
                <p>{searchResults.results?.length ?? 0} results for "{searchResults.query}"</p>
                <pre style={preStyle}>{JSON.stringify(searchResults, null, 2)}</pre>
              </>
            )}
          </>
        )}

        {mode === "search" && searchSubMode === "work" && (
          <>
            {workError && <p style={{ color: "crimson" }}>Error: {workError}</p>}
            {workData && (<><h3>Work details</h3><pre style={preStyle}>{JSON.stringify(workData, null, 2)}</pre></>)}
            {similarData && (<><h3>Similar works</h3><pre style={preStyle}>{JSON.stringify(similarData, null, 2)}</pre></>)}
          </>
        )}

        {mode === "popular" && (
          <>
            {popularError && <p style={{ color: "crimson" }}>Error: {popularError}</p>}
            {popularData && <pre style={preStyle}>{JSON.stringify(popularData, null, 2)}</pre>}
          </>
        )}

        {mode === "authors" && (
          <>
            {authorError && <p style={{ color: "crimson" }}>Error: {authorError}</p>}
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