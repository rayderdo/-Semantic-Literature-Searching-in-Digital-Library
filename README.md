| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Basic API liveness check |
| `GET` | `/api/ready` | PostgreSQL readiness check |
| `GET` | `/api/search?q=...&k=10` | Semantic/hybrid search |
| `GET` | `/api/works?q=...&k=10&year_from=...&year_to=...` | Search works by title; omit `q` for popular works |
| `GET` | `/api/works/{work_id}` | Work details |
| `GET` | `/api/works/{work_id}/similar?k=10` | Similar works |
| `GET` | `/api/authors?q=...&k=10` | Search authors by name |
| `GET` | `/api/authors/{author_id}` | Author details |
| `GET` | `/api/authors/{author_id}/works?k=20&offset=0&order=recent` | Paginated author works |
