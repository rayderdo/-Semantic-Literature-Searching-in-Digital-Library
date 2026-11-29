# Backend API

A FastAPI backend for the Semantic Literature Search in Digital Library project.

## Responsibility

This service exposes Yasir's backend implementation for:

- natural-language semantic search;
- paper detail lookup;
- author detail lookup;
- author works lookup;
- "more like this paper" recommendations;
- low-confidence fallback suggestions;
- year filtering and pagination;
- API health and readiness reporting.

## Architecture

The API is a thin HTTP layer over the existing PostgreSQL/pgvector search module:

```text
Frontend -> FastAPI routes -> search.retriever -> PostgreSQL + pgvector
```

Search, sparse, and keyword retrieval remain implemented in `search/retriever.py`. The API is responsible for validation, serialization, CORS, error handling, documentation, and a reusable database connection.
