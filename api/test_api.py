"""API route tests, including author aggregation and lookup flows."""

from fastapi.testclient import TestClient

from api.main import app
from api import routes

client = TestClient(app)


class FakeConnection:
    def __init__(self, rows=(), result_sets=None):
        self.rows = list(rows)
        self.result_sets = [list(result) for result in (result_sets or [])]
        self.statements = []
        self.params = None

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, traceback):
        return False

    def execute(self, statement, params=None):
        self.statements.append(statement)
        self.params = params
        if self.result_sets:
            self.rows = self.result_sets.pop(0)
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


def test_author_search_aggregates_stats_and_computes_h_index(monkeypatch):
    row = ("A5030760311", "Siddharth Sharma", None, 3, 1200, [1000, 100, 10])
    connection = FakeConnection([row])
    monkeypatch.setattr(routes.psycopg, "connect", lambda *args, **kwargs: connection)

    response = client.get("/api/authors", params={"q": "siddharth", "k": 5})

    assert response.status_code == 200
    assert response.json() == [{
        "author_id": "A5030760311", "name": "Siddharth Sharma", "affiliation": None,
        "works_count": 3, "cited_by_count": 1200, "h_index": 3,
    }]
    assert "a.name ILIKE %s" in connection.statements[0]
    assert "COUNT(DISTINCT wa.work_id)" in connection.statements[0]
    assert "SUM(w.cited_by_count)" in connection.statements[0]
    assert connection.params == ("%siddharth%", 5)


def test_popular_authors_without_query(monkeypatch):
    rows = [
        ("A1", "Ada", None, 2, 200, [150, 50]),
        ("A2", "Grace", "Lab", 1, 80, [80]),
    ]
    connection = FakeConnection(rows)
    monkeypatch.setattr(routes.psycopg, "connect", lambda *args, **kwargs: connection)

    response = client.get("/api/authors", params={"k": 2})

    assert response.status_code == 200
    assert response.json() == [
        {"author_id": "A1", "name": "Ada", "affiliation": None,
         "works_count": 2, "cited_by_count": 200, "h_index": 2},
        {"author_id": "A2", "name": "Grace", "affiliation": "Lab",
         "works_count": 1, "cited_by_count": 80, "h_index": 1},
    ]
    assert "HAVING COUNT(DISTINCT wa.work_id) > 0" in connection.statements[0]
    assert "ORDER BY cited_by_count DESC NULLS LAST, a.name ASC" in connection.statements[0]
    assert connection.params == (2,)


def test_author_detail_uses_aggregated_stats(monkeypatch):
    row = ("A1", "Ada", None, 2, 2945, [1753, 1192])
    connection = FakeConnection([row])
    monkeypatch.setattr(routes.psycopg, "connect", lambda *args, **kwargs: connection)

    response = client.get("/api/authors/A1")

    assert response.status_code == 200
    assert response.json() == {
        "author_id": "A1", "name": "Ada", "affiliation": None,
        "works_count": 2, "cited_by_count": 2945, "h_index": 2,
    }


def test_author_search_no_matches_returns_empty_array(monkeypatch):
    monkeypatch.setattr(routes.psycopg, "connect", lambda *args, **kwargs: FakeConnection())

    response = client.get("/api/authors", params={"q": "not found"})

    assert response.status_code == 200
    assert response.json() == []


def test_author_search_validates_query_and_limit():
    assert client.get("/api/authors", params={"q": ""}).status_code == 422
    assert client.get("/api/authors", params={"q": "x", "k": 101}).status_code == 422
    assert client.get("/api/authors", params={"k": 0}).status_code == 422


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
    assert "w.title ILIKE %s" in connection.statements[0]
    assert "w.publication_year >= %s" in connection.statements[0]
    assert "w.publication_year <= %s" in connection.statements[0]
    assert "w.cited_by_count DESC NULLS LAST" in connection.statements[0]
    assert connection.params == ("%neural networks%", 2020, 2025, 7)


def test_works_without_query_preserves_popular_list(monkeypatch):
    expected = [{"work_id": "W1", "title": "Popular"}]
    monkeypatch.setattr(routes, "popular_works", lambda k, year_from=None, year_to=None: expected)

    response = client.get("/api/works", params={"k": 3, "year_from": 2020})

    assert response.status_code == 200
    assert response.json() == expected


def test_author_works_includes_ordered_authors(monkeypatch):
    authors = [
        {"id": "A1", "name": "Ada", "affiliation": None, "position": 1},
        {"id": "A2", "name": "Grace", "affiliation": "Lab", "position": 2},
    ]
    row = ("W1", "Paper", "abstract", 2024, 10, None, "article", None, None, authors)
    connection = FakeConnection(result_sets=[[('A1',)], [row]])
    monkeypatch.setattr(routes.psycopg, "connect", lambda *args, **kwargs: connection)

    response = client.get("/api/authors/A1/works")

    assert response.status_code == 200
    assert response.json()["results"][0]["authors"] == authors
    assert "LEFT JOIN work_authors wa ON wa.work_id = w.id" in connection.statements[1]
    assert "ORDER BY wa.author_position" in connection.statements[1]


def test_works_reject_invalid_query_and_year_range():
    assert client.get("/api/works", params={"q": ""}).status_code == 422
    response = client.get("/api/works", params={"q": "paper", "year_from": 2025, "year_to": 2020})
    assert response.status_code == 422
