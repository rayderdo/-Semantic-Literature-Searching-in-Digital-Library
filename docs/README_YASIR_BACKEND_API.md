# Yasir's Backend API Work

## My contribution

I am Muhammad Yasir Imam, and I developed the backend API for the Semantic Literature Searching in Digital Library project. This part connects the project’s search and database components with frontend applications. It gives the frontend clear, reliable endpoints that it can call instead of accessing the database directly.

The backend is built with FastAPI and Python. It turns database and semantic-search results into structured JSON responses that are easy to display in a web browser.

## Why this work is important

The API is an important bridge between the main parts of the project:

- The ingestion and database components store works, authors, links, and bibliographic information.
- The search component turns a user’s question into embeddings and finds relevant papers.
- The frontend can use the API to show search results and detailed pages.
- The API keeps database details and search logic away from the browser.

This separation makes the application easier to understand, maintain, and test. It also gives all frontend features one consistent way to request data.

## What I built

### API application setup

The application is defined in `api/main.py`. It:

- Creates the FastAPI application.
- Loads environment variables with `python-dotenv`.
- Enables Cross-Origin Resource Sharing (CORS) for frontend applications.
- Includes all API routes under the `/api` URL prefix.
- Provides a basic root endpoint and Swagger documentation.

The interactive API documentation is available at `/docs` while the server is running.

### Health and readiness endpoints

I added two system endpoints:

- `GET /api/health` confirms that the API process is running.
- `GET /api/ready` checks whether PostgreSQL is available and counts the works in the database.

The readiness endpoint returns a `503` response when the database cannot be reached. This helps developers and deployment systems detect that the backend is not ready.

### Semantic search endpoint

I added:

```text
GET /api/search
```

It accepts:

- `q`: the natural-language search question.
- `k`: the number of results to return.
- `year_from`: the earliest publication year.
- `year_to`: the latest publication year.
- `rerank`: whether the optional reranking stage should be used.

The endpoint validates the search parameters, calls the semantic retrieval system, and returns ranked results. It also rejects searches where `year_from` is later than `year_to`.

### Work detail endpoint

I added:

```text
GET /api/works/{work_id}
```

It returns a paper’s:

- ID
- Title
- Abstract
- Publication year
- Citation count
- DOI
- Work type
- Landing page
- PDF URL
- Ordered author list

A missing work returns a clear `404` response.

### Similar works endpoint

I added:

```text
GET /api/works/{work_id}/similar
```

This endpoint helps users discover other papers related to a selected work. It uses the project’s dense and sparse search information.

### Popular works endpoint

I added:

```text
GET /api/works
```

It returns the most-cited works and supports publication-year filtering. It can serve as a fallback when users have not entered a search or when a search does not produce confident results.

### Author detail endpoint

I added:

```text
GET /api/authors/{author_id}
```

It returns available author information, including name, affiliation, works count, citation count, and h-index.

A missing author returns a clear `404` response.

### Author works endpoint

I added:

```text
GET /api/authors/{author_id}/works
```

It supports:

- Pagination with `k` and `offset`.
- Ordering by recent publication year.
- Ordering by citation count.

It allows the frontend to display an author’s papers in a predictable and useful way.

### Error handling

I added database and search error handling so the API can respond clearly instead of exposing unstructured server errors:

- `404` when a work or author does not exist.
- `422` for invalid parameters.
- `503` when the database is unavailable.
- `500` when semantic search fails unexpectedly.

### CORS support

I configured CORS so the frontend can call the API from a local development address. Origins can be set through the `CORS_ORIGINS` environment variable.

### API documentation and tests

I created `api/README.md` to explain setup and endpoints. I also created `api/test_api.py` for basic application startup, health, and search-validation checks.

## Files I worked with

| File or directory | Purpose |
|---|---|
| `api/main.py` | FastAPI application setup and CORS configuration |
| `api/routes.py` | Search, work, author, system, and health routes |
| `api/test_api.py` | Basic API tests |
| `api/README.md` | API setup and endpoint documentation |
| `requirements-api.txt` | FastAPI server dependencies |
| `.env.example.api` | API environment-variable example |

## How to install

From the project root, install the shared and API dependencies:

```bash
python -m pip install -r requirements.txt -r requirements-api.txt
python -m pip install httpx pytest
```

## How to configure

Copy the API example values into a `.env` file:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/semantic_search
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

The database URL must point to the PostgreSQL database used by the project.

## How to start the database

Start Docker Desktop first, then run:

```bash
python database/start_database.py
```

## How to run the API

From the project root:

```bash
uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload
```

Then open:

- API information: `http://localhost:8000/`
- Swagger documentation: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/api/health`
- Readiness check: `http://localhost:8000/api/ready`

## How to use the main endpoints

### Search for papers

```text
http://localhost:8000/api/search?q=machine learning in healthcare&k=10
```

Optional filters:

```text
http://localhost:8000/api/search?q=climate change&year_from=2020&year_to=2025&k=20&rerank=true
```

### Open one work

```text
http://localhost:8000/api/works/W2741809807
```

### Find similar works

```text
http://localhost:8000/api/works/W2741809807/similar?k=10
```

### View an author

```text
http://localhost:8000/api/authors/A5023888391
```

### View an author’s papers

```text
http://localhost:8000/api/authors/A5023888391/works?k=20&offset=0&order=recent
```

## How to test

Run the API startup tests from the project root:

```bash
python -m pytest api/test_api.py -v
```

Check syntax for the project’s Python directories:

```bash
python -m compileall api search database
```

## When this work is used

The API is used whenever a frontend or external client needs to:

- Send a search query.
- Display search results.
- Open a work details page.
- Find similar papers.
- Show an author profile.
- Browse an author’s work.
- Display popular papers.
- Check whether the backend and database are ready.

## Where this work fits

The API sits between the frontend and the project’s backend services:

```text
Frontend
   ↓ HTTP requests
FastAPI routes
   ↓
Semantic search and PostgreSQL
   ↓
Works and authors
```

## Development history

My backend contribution was completed through the following pull requests:

- **Pull Request #3:** Added the initial backend API structure and dependencies.
- **Pull Request #4:** Implemented search, work, similar-work, popular-work, and author endpoints.
- **Pull Request #5:** Improved FastAPI error handling and added API startup tests.

These changes are now present in the `main` branch.

## Remaining project work

The API is present, but a full production-ready result still depends on work outside the API itself:

- A populated and indexed database.
- A running PostgreSQL and pgvector service.
- Downloaded embedding models.
- A connected frontend.
- More route, database, validation, and error tests.
- Continuous integration and deployment configuration.

These points should be completed and verified before describing the complete project as production-ready.

## Summary

My backend API gives the project a practical and organized way to deliver search and bibliography features over HTTP. It connects the semantic-search engine and PostgreSQL database to web clients, validates common inputs, reports system status, and provides clear responses for works and authors.
