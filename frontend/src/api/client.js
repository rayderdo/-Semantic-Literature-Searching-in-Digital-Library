const API_BASE = "http://localhost:8000";

async function request(path, { signal } = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { signal });
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    throw new Error(
      "Cannot reach the API server. Make sure the backend is running on http://localhost:8000.",
    );
  }

  if (!res.ok) {
    let detail = "";
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") {
        detail = body.detail;
      } else if (Array.isArray(body?.detail)) {
        detail = body.detail.map((e) => e.msg || JSON.stringify(e)).join("; ");
      } else if (body?.detail) {
        detail = JSON.stringify(body.detail);
      }
    } catch {
      detail = res.statusText || "";
    }

    const suffix = detail ? `: ${detail}` : "";
    if (res.status === 404) throw new Error(`Not found${suffix}`);
    if (res.status === 422) throw new Error(`Invalid request${suffix}`);
    if (res.status === 503) throw new Error(`Service unavailable${suffix}`);
    if (res.status >= 500) throw new Error(`Server error${suffix}`);
    throw new Error(detail || `Request failed (HTTP ${res.status})`);
  }

  return res.json();
}

export function getHealth() {
  return request("/api/health");
}

export function getReady({ signal } = {}) {
  return request("/api/ready", { signal });
}

export function searchPapers({ q, k = 10, yearFrom, yearTo, rerank, signal } = {}) {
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
  return request(`/api/search?${params.toString()}`, { signal });
}

export function getWork(workId, { signal } = {}) {
  return request(`/api/works/${encodeURIComponent(workId)}`, { signal });
}

export function getSimilarWorks(workId, { k = 10, signal } = {}) {
  const params = new URLSearchParams({ k: String(k) });
  return request(`/api/works/${encodeURIComponent(workId)}/similar?${params.toString()}`, { signal });
}

export function searchWorks({ q, k = 10, yearFrom, yearTo, signal } = {}) {
  const params = new URLSearchParams({ k: String(k) });
  if (q !== undefined && q !== null && q.trim() !== "") params.set("q", q.trim());
  if (yearFrom !== undefined && yearFrom !== null && yearFrom !== "") {
    params.set("year_from", String(yearFrom));
  }
  if (yearTo !== undefined && yearTo !== null && yearTo !== "") {
    params.set("year_to", String(yearTo));
  }
  return request(`/api/works?${params.toString()}`, { signal });
}

export function getPopularWorks({ k = 10, yearFrom, yearTo, signal } = {}) {
  return searchWorks({ k, yearFrom, yearTo, signal });
}

export function searchAuthors({ q, k = 10, signal } = {}) {
  const params = new URLSearchParams({ q: q.trim(), k: String(k) });
  return request(`/api/authors?${params.toString()}`, { signal });
}

export function getAuthor(authorId, { signal } = {}) {
  return request(`/api/authors/${encodeURIComponent(authorId)}`, { signal });
}

export function getAuthorWorks(authorId, { k = 20, offset = 0, order = "recent", signal } = {}) {
  const params = new URLSearchParams();
  params.set("k", String(k));
  params.set("offset", String(offset));
  params.set("order", order);
  return request(`/api/authors/${encodeURIComponent(authorId)}/works?${params.toString()}`, { signal });
}

export function getPopularAuthors({ k = 10, yearFrom, yearTo, signal } = {}) {
  const params = new URLSearchParams({ k: String(k) });
  if (yearFrom !== undefined && yearFrom !== null && yearFrom !== "") {
    params.set("year_from", String(yearFrom));
  }
  if (yearTo !== undefined && yearTo !== null && yearTo !== "") {
    params.set("year_to", String(yearTo));
  }
  return request(`/api/authors?${params.toString()}`, { signal });
}