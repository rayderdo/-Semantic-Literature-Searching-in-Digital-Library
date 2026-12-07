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
    q: str = Query(..., min_length=1, max_length=500, description="Author name substring"),
    k: int = Query(10, ge=1, le=100),
):
    """Find authors by case-insensitive name substring; no matches return an empty list."""
    try:
        with psycopg.connect(config.DATABASE_URL) as conn:
            rows = conn.execute("""
                SELECT id, name, affiliation, works_count, cited_by_count, h_index
                FROM authors
                WHERE name ILIKE %s
                ORDER BY cited_by_count DESC NULLS LAST, name ASC
                LIMIT %s
            """, (f"%{q}%", k)).fetchall()
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc

    return [dict(zip(AUTHOR_COLUMNS, row)) for row in rows]


@router.get("/authors/{author_id}", tags=["authors"])
def get_author(author_id: str):
    try:
        with psycopg.connect(config.DATABASE_URL) as conn:
            row = conn.execute("""
                SELECT id, name, affiliation, works_count, cited_by_count, h_index
                FROM authors WHERE id = %s
            """, (author_id,)).fetchone()
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc

    if row is None:
        raise HTTPException(status_code=404, detail="Author not found")

    return dict(zip(AUTHOR_COLUMNS, row))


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
                       w.type, w.landing_page_url, w.pdf_url
                FROM works w
                JOIN work_authors wa ON wa.work_id = w.id
                WHERE wa.author_id = %s
                ORDER BY {order_sql}
                LIMIT %s OFFSET %s
            """, (author_id, k, offset)).fetchall()
    except psycopg.OperationalError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc

    columns = WORK_COLUMNS[:9]
    return {"author_id": author_id, "offset": offset, "limit": k,
            "results": [dict(zip(columns, row)) for row in rows]}
