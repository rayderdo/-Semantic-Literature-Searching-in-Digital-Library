# Backend API

A fully functional FastAPI REST layer for the Semantic Literature Search in Digital Library project.

## Responsibility

- Natural-language semantic search
- Paper detail lookup
- Similar-paper recommendations
- Author detail lookup
- Author works with pagination and ordering
- Popular-work fallback suggestions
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
| GET | `/api/works/{work_id}` | Work details |
| GET | `/api/works/{work_id}/similar?k=10` | Similar works |
| GET | `/api/works?k=10` | Most-cited works |
| GET | `/api/authors/{author_id}` | Author details |
| GET | `/api/authors/{author_id}/works?k=20&offset=0&order=recent` | Author works |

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

The interactive documentation is available at `http://localhost:8000/docs`.

## Testing

```bash
python -m pip install httpx pytest
python -m compileall api search database
python -c "from api.main import app; print(app.title)"
```

## Configuration

- `DATABASE_URL`: PostgreSQL connection string
- `CORS_ORIGINS`: comma-separated frontend origins
- Search and embedding settings: see `search/config.py`
