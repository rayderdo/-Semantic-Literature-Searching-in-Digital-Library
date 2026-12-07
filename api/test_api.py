"""API route tests, including the name/title lookup flows."""

from fastapi.testclient import TestClient

from api.main import app
from api import routes

client = TestClient(app)


class FakeConnection:
    def __init__(self, rows=()):
        self.rows = list(rows)
        self.statement = ""
        self.params = None

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, traceback):
        return False

    def execute(self, statement, params=None):
        self.statement = statement
        self.params = params
        return self

    def fetchall(self):
        return self.rows

    def fetchone(self):
        return self.rows[0] if self.rows else None


def test_app_starts():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["name"] == "Semantic Literature Search API"


def test_health_endpoint():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_search_requires_query():
    response = client.get("/api/search")
    assert response.status_code == 422


def test_author_search_returns_ordered_result_shape(monkeypatch):
    row = ("A5030760311", "Siddharth Sharma", None, 42, 1200, 8)
    connection = FakeConnection([row])
    monkeypatch.setattr(routes.psycopg, "connect", lambda *args, **kwargs: connection)

    response = client.get("/api/authors", params={"q": "siddharth", "k": 5})

    assert response.status_code == 200
    assert response.json() == [{
        "author_id": "A5030760311", "name": "Siddharth Sharma", "affiliation": None,
        "works_count": 42, "cited_by_count": 1200, "h_index": 8,
    }]
    assert "name ILIKE %s" in connection.statement
    assert "cited_by_count DESC NULLS LAST, name ASC" in connection.statement
    assert connection.params == ("%siddharth%", 5)


def test_author_search_no_matches_returns_empty_array(monkeypatch):
    monkeypatch.setattr(routes.psycopg, "connect", lambda *args, **kwargs: FakeConnection())

    response = client.get("/api/authors", params={"q": "not found"})

    assert response.status_code == 200
    assert response.json() == []


def test_author_search_validates_query_and_limit():
    assert client.get("/api/authors").status_code == 422
    assert client.get("/api/authors", params={"q": ""}).status_code == 422
    assert client.get("/api/authors", params={"q": "x", "k": 101}).status_code == 422


def test_title_search_applies_year_filters_and_returns_work_shape(monkeypatch):
    row = (
        "W1", "Neural Networks in Medicine", "abstract", 2024, 17, "10.1/example",
        "article", "https://example.test", None, [],
    )
    connection = FakeConnection([row])
    monkeypatch.setattr(routes.psycopg, "connect", lambda *args, **kwargs: connection)

    response = client.get("/api/works", params={
        "q": "neural networks", "year_from": 2020, "year_to": 2025, "k": 7,
    })

    assert response.status_code == 200
    assert response.json() == [{
        "work_id": "W1", "title": "Neural Networks in Medicine", "abstract": "abstract",
        "publication_year": 2024, "cited_by_count": 17, "doi": "10.1/example",
        "type": "article", "landing_page_url": "https://example.test", "pdf_url": None,
        "authors": [],
    }]
    assert "w.title ILIKE %s" in connection.statement
    assert "w.publication_year >= %s" in connection.statement
    assert "w.publication_year <= %s" in connection.statement
    assert "w.cited_by_count DESC NULLS LAST" in connection.statement
    assert connection.params == ("%neural networks%", 2020, 2025, 7)


def test_works_without_query_preserves_popular_list(monkeypatch):
    expected = [{"work_id": "W1", "title": "Popular"}]
    monkeypatch.setattr(routes, "popular_works", lambda k, year_from=None, year_to=None: expected)

    response = client.get("/api/works", params={"k": 3, "year_from": 2020})

    assert response.status_code == 200
    assert response.json() == expected


def test_works_reject_invalid_query_and_year_range():
    assert client.get("/api/works", params={"q": ""}).status_code == 422
    response = client.get("/api/works", params={"q": "paper", "year_from": 2025, "year_to": 2020})
    assert response.status_code == 422
