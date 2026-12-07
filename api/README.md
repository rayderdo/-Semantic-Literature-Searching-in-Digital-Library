# Backend API

A FastAPI REST layer for the Semantic Literature Search in Digital Library project.

## Responsibility

- Natural-language semantic search
- Search works by title or browse the most-cited works
- Search authors by name
- Work and author detail lookup
- Similar-paper recommendations
- Author works with pagination and ordering
- Year filtering
- API health and readiness reporting
- CORS support for the frontend

## API endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | API information |
| GET | `/docs` | Interactive Swagger documentation |
| GET | `/api/health` | Basic liveness check |
| GET | `/api/ready` | Database readiness check |
| GET | `/api/search?q=...&k=10` | Semantic/hybrid search |
| GET | `/api/works?q=...&k=10&year_from=...&year_to=...` | Search titles; omit `q` to list popular works |
| GET | `/api/works/{work_id}` | Work details |
| GET | `/api/works/{work_id}/similar?k=10` | Similar works |
| GET | `/api/authors?q=...&k=10` | Case-insensitive author-name search |
| GET | `/api/authors/{author_id}` | Author details |
| GET | `/api/authors/{author_id}/works?k=20&offset=0&order=recent` | Author works |

## Name and title search

`GET /api/authors?q=<substring>&k=10` searches author names case-insensitively and returns an array ordered by citation count (highest first), then name. A query with no matches returns `[]`. `q` is required and must contain 1–500 characters.

`GET /api/works?q=<substring>&k=10` searches work titles case-insensitively and returns full work records, including ordered authors. Optional `year_from` and `year_to` filters apply to title results. If `q` is omitted, the endpoint keeps its existing behavior and returns the most-cited works. Existing exact-ID and similar-work endpoints are unchanged.

Both endpoints accept `k` from 1 to 100. All user-supplied query values are passed as SQL parameters.

## Setup

1. Copy `.env.example` and `.env.example.api` values into `.env`.
2. Start the database:

```bash
python database/start_database.py
```

3. Install dependencies:

```bash
python -m pip install -r requirements.txt -r requirements-api.txt
```

4. Start the API:

```bash
uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload
```

Interactive documentation is available at `http://localhost:8000/docs`.

## Testing

```bash
python -m pip install httpx pytest
python -m pytest api/test_api.py -v
python -m compileall api search database
```

## Configuration

- `DATABASE_URL`: PostgreSQL connection string
- `CORS_ORIGINS`: comma-separated frontend origins
- Search and embedding settings: see `search/config.py`
