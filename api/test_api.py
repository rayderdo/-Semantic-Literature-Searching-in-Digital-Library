"""Basic tests for FastAPI app startup and public route registration."""

from fastapi.testclient import TestClient

from api.main import app

client = TestClient(app)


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
