const API_BASE = "http://localhost:8000";

async function request(path) {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status} — ${text}`);
  }
  return res.json();
}

export function getHealth() {
  return request("/api/health");
}

export function getReady() {
  return request("/api/ready");
}

export function searchPapers({ q, k = 10, yearFrom, yearTo, rerank } = {}) {
  const params = new URLSearchParams();
  params.set("q", q);
  params.set("k", String(k));
  if (yearFrom !== undefined && yearFrom !== null && yearFrom !== "") {
    params.set("year_from", String(yearFrom));
  }
  if (yearTo !== undefined && yearTo !== null && yearTo !== "") {
    params.set("year_to", String(yearTo));
  }
  if (rerank) {
    params.set("rerank", "true");
  }
  return request(`/api/search?${params.toString()}`);
}

export function getWork(workId) {
  return request(`/api/works/${encodeURIComponent(workId)}`);
}

export function getSimilarWorks(workId, { k = 10 } = {}) {
  const params = new URLSearchParams({ k: String(k) });
  return request(`/api/works/${encodeURIComponent(workId)}/similar?${params.toString()}`);
}

export function searchWorks({ q, k = 10, yearFrom, yearTo } = {}) {
  const params = new URLSearchParams({ k: String(k) });
  if (q !== undefined && q !== null && q.trim() !== "") params.set("q", q.trim());
  if (yearFrom !== undefined && yearFrom !== null && yearFrom !== "") {
    params.set("year_from", String(yearFrom));
  }
  if (yearTo !== undefined && yearTo !== null && yearTo !== "") {
    params.set("year_to", String(yearTo));
  }
  return request(`/api/works?${params.toString()}`);
}

export function getPopularWorks({ k = 10, yearFrom, yearTo } = {}) {
  return searchWorks({ k, yearFrom, yearTo });
}

export function searchAuthors({ q, k = 10 } = {}) {
  const params = new URLSearchParams({ q: q.trim(), k: String(k) });
  return request(`/api/authors?${params.toString()}`);
}

export function getAuthor(authorId) {
  return request(`/api/authors/${encodeURIComponent(authorId)}`);
}

export function getAuthorWorks(authorId, { k = 20, offset = 0, order = "recent" } = {}) {
  const params = new URLSearchParams();
  params.set("k", String(k));
  params.set("offset", String(offset));
  params.set("order", order);
  return request(`/api/authors/${encodeURIComponent(authorId)}/works?${params.toString()}`);
}
