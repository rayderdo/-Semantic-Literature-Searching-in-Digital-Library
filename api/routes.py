"""HTTP routes for the semantic literature search API."""

from __future__ import annotations

from typing import Literal

import psycopg
from fastapi import APIRouter, HTTPException, Query

from search import config
from search.retriever import popular_works, search, similar_works

router = APIRouter()


WORK_COLUMNS = [
    "work_id", "title", "abstract", "publication_year", "cited_by_count", "doi",
    "type", "landing_page_url", "pdf_url", "authors",
]
AUTHOR_COLUMNS = [
    "author_id", "name", "affiliation", "works_count", "cited_by_count", "h_index",
]


def _h_index(citation_counts) -> int:
    """Compute an author's h-index from per-work citation counts."""
    return sum(
        1 for rank, citations in enumerate(
            sorted((count or 0 for count in citation_counts), reverse=True), start=1
        ) if citations >= rank
    )


def _author_response(row) -> dict:
    author_id, name, affiliation, works_count, cited_by_count, citation_counts = row
    return dict(zip(AUTHOR_COLUMNS, (
        author_id, name, affiliation, works_count, cited_by_count,
        _h_index(citation_counts or []),
    )))


def _database_status() -> dict:
    try:
        with psycopg.connect(config.DATABASE_URL, connect_timeout=3) as conn:
            with conn.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()
                cursor.execute("SELECT count(*) FROM works")
                work_count = cursor.fetchone()[0]
        return {"status": "ready", "database": "connected", "work_count": work_count}
    except psycopg.Error as exc:
        return {"status": "degraded", "database": "unavailable", "error": str(exc), "work_count": None}


@router.get("/health", tags=["system"])
def health():
    return {"status": "ok"}


@router.get("/ready", tags=["system"])
def readiness():
    status = _database_status()
    if status["status"] != "ready":
        raise HTTPException(status_code=503, detail=status)
    return status


@router.get("/search", tags=["search"])
def search_papers(
    q: str = Query(..., min_length=1, max_length=500, description="Natural-language search query"),
    k: int = Query(10, ge=1, le=100),
    year_from: int | None = Query(None, ge=0, le=3000),
    year_to: int | None = Query(None, ge=0, le=3000),
    rerank: bool | None = Query(None),
):
    if year_from is not None and year_to is not None and year_from > year_to:
        raise HTTPException(status_code=422, detail="year_from cannot be greater than year_to")

    try:
        return search(q, k=k, year_from=year_from, year_to=year_to, rerank=rerank)
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Search failed") from exc


@router.get("/works/{work_id}", tags=["works"])
def get_work(work_id: str):
    try:
        with psycopg.connect(config.DATABASE_URL) as conn:
            row = conn.execute("""
                SELECT w.id, w.title, w.abstract, w.publication_year, w.cited_by_count, w.doi,
                       w.type, w.landing_page_url, w.pdf_url,
                       coalesce(json_agg(json_build_object(
                           'id', a.id, 'name', a.name, 'affiliation', a.affiliation,
                           'position', wa.author_position
                       ) ORDER BY wa.author_position) FILTER (WHERE a.id IS NOT NULL), '[]'::json)
                       AS authors
                FROM works w
                LEFT JOIN work_authors wa ON wa.work_id = w.id
                LEFT JOIN authors a ON a.id = wa.author_id
                WHERE w.id = %s
                GROUP BY w.id
            """, (work_id,)).fetchone()
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc

    if row is None:
        raise HTTPException(status_code=404, detail="Work not found")

    return dict(zip(WORK_COLUMNS, row))


@router.get("/works/{work_id}/similar", tags=["works"])
def get_similar_works(work_id: str, k: int = Query(10, ge=1, le=100)):
    try:
        results = similar_works(work_id, k=k)
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc
    return {"work_id": work_id, "results": results}


@router.get("/works", tags=["works"])
def list_works(
    q: str | None = Query(None, min_length=1, max_length=500, description="Optional title substring"),
    k: int = Query(10, ge=1, le=100),
    year_from: int | None = Query(None, ge=0, le=3000),
    year_to: int | None = Query(None, ge=0, le=3000),
):
    """List popular works, or search for works by a case-insensitive title substring."""
    if year_from is not None and year_to is not None and year_from > year_to:
        raise HTTPException(status_code=422, detail="year_from cannot be greater than year_to")

    try:
        if q is None:
            return popular_works(k, year_from=year_from, year_to=year_to)

        conditions = ["w.title ILIKE %s"]
        params: list[object] = [f"%{q}%"]
        if year_from is not None:
            conditions.append("w.publication_year >= %s")
            params.append(year_from)
        if year_to is not None:
            conditions.append("w.publication_year <= %s")
            params.append(year_to)
        params.append(k)

        with psycopg.connect(config.DATABASE_URL) as conn:
            rows = conn.execute(f"""
                SELECT w.id, w.title, w.abstract, w.publication_year, w.cited_by_count, w.doi,
                       w.type, w.landing_page_url, w.pdf_url,
                       coalesce(json_agg(json_build_object(
                           'id', a.id, 'name', a.name, 'affiliation', a.affiliation,
                           'position', wa.author_position
                       ) ORDER BY wa.author_position) FILTER (WHERE a.id IS NOT NULL), '[]'::json)
                       AS authors
                FROM works w
                LEFT JOIN work_authors wa ON wa.work_id = w.id
                LEFT JOIN authors a ON a.id = wa.author_id
                WHERE {' AND '.join(conditions)}
                GROUP BY w.id
                ORDER BY w.cited_by_count DESC NULLS LAST,
                         w.publication_year DESC NULLS LAST, w.title ASC
                LIMIT %s
            """, tuple(params)).fetchall()
        return [dict(zip(WORK_COLUMNS, row)) for row in rows]
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc


@router.get("/authors", tags=["authors"])
def search_authors(
    q: str | None = Query(None, min_length=1, max_length=500, description="Optional author name substring"),
    k: int = Query(10, ge=1, le=100),
    year_from: int | None = Query(None, ge=0, le=3000),
    year_to: int | None = Query(None, ge=0, le=3000),
):
    """Search authors by name, or list the most-cited authors when q is omitted.

    Optional year_from / year_to restrict both the set of works counted toward
    the author's metrics AND which authors appear: only authors with at least
    one work in the year range are returned.
    """
    if year_from is not None and year_to is not None and year_from > year_to:
        raise HTTPException(status_code=422, detail="year_from cannot be greater than year_to")

    try:
        with psycopg.connect(config.DATABASE_URL) as conn:
            params: list[object] = []
            conditions: list[str] = []
            if q is not None:
                conditions.append("a.name ILIKE %s")
                params.append(f"%{q}%")
            if year_from is not None:
                conditions.append("w.publication_year >= %s")
                params.append(year_from)
            if year_to is not None:
                conditions.append("w.publication_year <= %s")
                params.append(year_to)

            where_clause = "WHERE " + " AND ".join(conditions) if conditions else ""
            has_year_filter = year_from is not None or year_to is not None
            having_clause = (
                "HAVING COUNT(DISTINCT wa.work_id) > 0"
                if (q is None or has_year_filter) else ""
            )

            params.append(k)
            rows = conn.execute(f"""
                SELECT a.id, a.name, a.affiliation,
                       COUNT(DISTINCT wa.work_id) AS works_count,
                       COALESCE(SUM(w.cited_by_count), 0) AS cited_by_count,
                       COALESCE(array_agg(w.cited_by_count ORDER BY w.cited_by_count DESC)
                           FILTER (WHERE w.id IS NOT NULL), ARRAY[]::integer[]) AS citation_counts
                FROM authors a
                LEFT JOIN work_authors wa ON wa.author_id = a.id
                LEFT JOIN works w ON w.id = wa.work_id
                {where_clause}
                GROUP BY a.id
                {having_clause}
                ORDER BY cited_by_count DESC NULLS LAST, a.name ASC
                LIMIT %s
            """, tuple(params)).fetchall()
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc

    return [_author_response(row) for row in rows]


@router.get("/authors/{author_id}", tags=["authors"])
def get_author(author_id: str):
    try:
        with psycopg.connect(config.DATABASE_URL) as conn:
            row = conn.execute("""
                SELECT a.id, a.name, a.affiliation,
                       COUNT(DISTINCT wa.work_id) AS works_count,
                       COALESCE(SUM(w.cited_by_count), 0) AS cited_by_count,
                       COALESCE(array_agg(w.cited_by_count ORDER BY w.cited_by_count DESC)
                           FILTER (WHERE w.id IS NOT NULL), ARRAY[]::integer[]) AS citation_counts
                FROM authors a
                LEFT JOIN work_authors wa ON wa.author_id = a.id
                LEFT JOIN works w ON w.id = wa.work_id
                WHERE a.id = %s
                GROUP BY a.id
            """, (author_id,)).fetchone()
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc

    if row is None:
        raise HTTPException(status_code=404, detail="Author not found")

    return _author_response(row)


@router.get("/authors/{author_id}/works", tags=["authors"])
def get_author_works(
    author_id: str,
    k: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    order: Literal["recent", "cited"] = Query("recent"),
):
    order_sql = "w.publication_year DESC NULLS LAST, w.cited_by_count DESC"
    if order == "cited":
        order_sql = "w.cited_by_count DESC, w.publication_year DESC NULLS LAST"

    try:
        with psycopg.connect(config.DATABASE_URL) as conn:
            author = conn.execute("SELECT id FROM authors WHERE id = %s", (author_id,)).fetchone()
            if author is None:
                raise HTTPException(status_code=404, detail="Author not found")

            rows = conn.execute(f"""
                SELECT w.id, w.title, w.abstract, w.publication_year, w.cited_by_count, w.doi,
                       w.type, w.landing_page_url, w.pdf_url,
                       coalesce(json_agg(json_build_object(
                           'id', a.id, 'name', a.name, 'affiliation', a.affiliation,
                           'position', wa.author_position
                       ) ORDER BY wa.author_position) FILTER (WHERE a.id IS NOT NULL), '[]'::json)
                       AS authors
                FROM works w
                JOIN work_authors author_link ON author_link.work_id = w.id
                LEFT JOIN work_authors wa ON wa.work_id = w.id
                LEFT JOIN authors a ON a.id = wa.author_id
                WHERE author_link.author_id = %s
                GROUP BY w.id
                ORDER BY {order_sql}
                LIMIT %s OFFSET %s
            """, (author_id, k, offset)).fetchall()
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc

    return {"author_id": author_id, "offset": offset, "limit": k,
            "results": [dict(zip(WORK_COLUMNS, row)) for row in rows]}
