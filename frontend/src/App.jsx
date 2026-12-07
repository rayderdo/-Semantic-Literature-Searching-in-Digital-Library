import { useState } from "react";
import {
  searchPapers,
  searchWorks,
  searchAuthors,
  getWork,
  getSimilarWorks,
  getAuthor,
  getAuthorWorks,
  getReady,
} from "./api/client";

const preStyle = { background: "#f4f4f4", padding: 12, whiteSpace: "pre-wrap", overflowX: "auto" };
const inputStyle = { minWidth: 240, padding: 8 };

export default function App() {
  const [mode, setMode] = useState("search");
  const [loading, setLoading] = useState(false);
  const [readyData, setReadyData] = useState(null);

  const [query, setQuery] = useState("neural networks");
  const [yearFrom, setYearFrom] = useState("");
  const [yearTo, setYearTo] = useState("");
  const [resultLimit, setResultLimit] = useState(10);
  const [rerank, setRerank] = useState(false);
  const [searchResults, setSearchResults] = useState(null);
  const [searchError, setSearchError] = useState(null);

  const [titleQuery, setTitleQuery] = useState("");
  const [workLimit, setWorkLimit] = useState(10);
  const [works, setWorks] = useState(null);
  const [workId, setWorkId] = useState("");
  const [workDetails, setWorkDetails] = useState(null);
  const [similarWorks, setSimilarWorks] = useState(null);
  const [workError, setWorkError] = useState(null);

  const [authorQuery, setAuthorQuery] = useState("");
  const [authorLimit, setAuthorLimit] = useState(10);
  const [authors, setAuthors] = useState(null);
  const [authorDetails, setAuthorDetails] = useState(null);
  const [authorWorks, setAuthorWorks] = useState(null);
  const [authorError, setAuthorError] = useState(null);

  async function runSearch(event) {
    event.preventDefault();
    setLoading(true);
    setSearchError(null);
    setSearchResults(null);
    try {
      const data = await searchPapers({
        q: query.trim(), k: Number(resultLimit),
        yearFrom: yearFrom || null, yearTo: yearTo || null, rerank,
      });
      setSearchResults(data);
    } catch (error) {
      setSearchError(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function runWorkSearch(event) {
    event.preventDefault();
    setLoading(true);
    setWorkError(null);
    setWorks(null);
    setWorkDetails(null);
    setSimilarWorks(null);
    try {
      const data = await searchWorks({
        q: titleQuery, k: Number(workLimit), yearFrom: yearFrom || null, yearTo: yearTo || null,
      });
      setWorks(data);
    } catch (error) {
      setWorkError(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function openWork(id) {
    setLoading(true);
    setWorkError(null);
    setWorkDetails(null);
    setSimilarWorks(null);
    setWorkId(id);
    try {
      const [details, similar] = await Promise.all([
        getWork(id), getSimilarWorks(id, { k: 5 }),
      ]);
      setWorkDetails(details);
      setSimilarWorks(similar.results ?? []);
    } catch (error) {
      setWorkError(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function runAuthorSearch(event) {
    event.preventDefault();
    setLoading(true);
    setAuthorError(null);
    setAuthors(null);
    setAuthorDetails(null);
    setAuthorWorks(null);
    try {
      setAuthors(await searchAuthors({ q: authorQuery, k: Number(authorLimit) }));
    } catch (error) {
      setAuthorError(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function openAuthor(id) {
    setLoading(true);
    setAuthorError(null);
    setAuthorDetails(null);
    setAuthorWorks(null);
    try {
      const [details, worksPage] = await Promise.all([
        getAuthor(id), getAuthorWorks(id, { k: 20, offset: 0, order: "recent" }),
      ]);
      setAuthorDetails(details);
      setAuthorWorks(worksPage);
    } catch (error) {
      setAuthorError(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function checkReady() {
    try {
      setReadyData(await getReady());
    } catch (error) {
      setReadyData({ error: error.message });
    }
  }

  const tabStyle = (active) => ({
    padding: "9px 16px", marginRight: 8, border: "1px solid #ccc",
    background: active ? "#646cff" : "white", color: active ? "white" : "#222",
    borderRadius: 4, cursor: "pointer",
  });

  return (
    <main style={{ maxWidth: 1000, margin: "32px auto", padding: "0 16px", fontFamily: "sans-serif" }}>
      <h1>Semantic Literature Search</h1>
      <nav aria-label="Main navigation" style={{ marginBottom: 24 }}>
        <button style={tabStyle(mode === "search")} onClick={() => setMode("search")}>Semantic search</button>
        <button style={tabStyle(mode === "works")} onClick={() => setMode("works")}>Find a paper</button>
        <button style={tabStyle(mode === "authors")} onClick={() => setMode("authors")}>Find an author</button>
      </nav>

      {mode === "search" && <section>
        <h2>Search papers by topic</h2>
        <form onSubmit={runSearch} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "end" }}>
          <label>Topic or question<br /><input style={inputStyle} value={query} onChange={(e) => setQuery(e.target.value)} required maxLength={500} /></label>
          <label>From year<br /><input type="number" min="0" max="3000" value={yearFrom} onChange={(e) => setYearFrom(e.target.value)} /></label>
          <label>To year<br /><input type="number" min="0" max="3000" value={yearTo} onChange={(e) => setYearTo(e.target.value)} /></label>
          <label>Results<br /><input type="number" min="1" max="100" value={resultLimit} onChange={(e) => setResultLimit(e.target.value)} /></label>
          <label><input type="checkbox" checked={rerank} onChange={(e) => setRerank(e.target.checked)} /> Rerank</label>
          <button type="submit" disabled={loading}>Search</button>
        </form>
        {searchError && <p role="alert" style={{ color: "crimson" }}>{searchError}</p>}
        {searchResults && <pre style={preStyle}>{JSON.stringify(searchResults, null, 2)}</pre>}
      </section>}

      {mode === "works" && <section>
        <h2>Find a paper by title</h2>
        <p>Enter part of a title, or leave it blank to browse popular papers.</p>
        <form onSubmit={runWorkSearch} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "end" }}>
          <label>Title contains<br /><input style={inputStyle} value={titleQuery} onChange={(e) => setTitleQuery(e.target.value)} maxLength={500} /></label>
          <label>From year<br /><input type="number" min="0" max="3000" value={yearFrom} onChange={(e) => setYearFrom(e.target.value)} /></label>
          <label>To year<br /><input type="number" min="0" max="3000" value={yearTo} onChange={(e) => setYearTo(e.target.value)} /></label>
          <label>Results<br /><input type="number" min="1" max="100" value={workLimit} onChange={(e) => setWorkLimit(e.target.value)} /></label>
          <button type="submit" disabled={loading}>Find papers</button>
        </form>
        {workError && <p role="alert" style={{ color: "crimson" }}>{workError}</p>}
        {works && <>
          <h3>{works.length} result{works.length === 1 ? "" : "s"}</h3>
          {works.map((work) => <article key={work.work_id} style={{ borderBottom: "1px solid #ddd", padding: "12px 0" }}>
            <h4 style={{ margin: "0 0 6px" }}>{work.title}</h4>
            <p style={{ margin: "0 0 8px" }}>{work.publication_year ?? "Year unknown"} · {work.cited_by_count ?? 0} citations · {work.work_id}</p>
            <button type="button" onClick={() => openWork(work.work_id)} disabled={loading}>View paper and similar works</button>
          </article>)}
        </>}
        {workDetails && <><h3>Paper details: {workId}</h3><pre style={preStyle}>{JSON.stringify(workDetails, null, 2)}</pre></>}
        {similarWorks && <><h3>Similar papers</h3><pre style={preStyle}>{JSON.stringify(similarWorks, null, 2)}</pre></>}
      </section>}

      {mode === "authors" && <section>
        <h2>Find an author by name</h2>
        <form onSubmit={runAuthorSearch} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "end" }}>
          <label>Name contains<br /><input style={inputStyle} value={authorQuery} onChange={(e) => setAuthorQuery(e.target.value)} required minLength={1} maxLength={500} /></label>
          <label>Results<br /><input type="number" min="1" max="100" value={authorLimit} onChange={(e) => setAuthorLimit(e.target.value)} /></label>
          <button type="submit" disabled={loading}>Find authors</button>
        </form>
        {authorError && <p role="alert" style={{ color: "crimson" }}>{authorError}</p>}
        {authors && <>
          <h3>{authors.length} result{authors.length === 1 ? "" : "s"}</h3>
          {authors.map((author) => <article key={author.author_id} style={{ borderBottom: "1px solid #ddd", padding: "12px 0" }}>
            <h4 style={{ margin: "0 0 6px" }}>{author.name}</h4>
            <p style={{ margin: "0 0 8px" }}>{author.affiliation || "Affiliation unavailable"} · {author.cited_by_count ?? 0} citations · {author.author_id}</p>
            <button type="button" onClick={() => openAuthor(author.author_id)} disabled={loading}>View author and papers</button>
          </article>)}
        </>}
        {authorDetails && <><h3>Author details</h3><pre style={preStyle}>{JSON.stringify(authorDetails, null, 2)}</pre></>}
        {authorWorks && <><h3>Recent papers</h3><pre style={preStyle}>{JSON.stringify(authorWorks.results, null, 2)}</pre></>}
      </section>}

      <footer style={{ marginTop: 48, color: "#666" }}>
        <button onClick={checkReady}>Check database readiness</button>
        {readyData && <pre style={preStyle}>{JSON.stringify(readyData, null, 2)}</pre>}
      </footer>
    </main>
  );
}
