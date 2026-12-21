# Local setup guide

Run the database in Docker and start the API and web interface in two terminals. Use the repository root as the starting directory for both.

## Prerequisites

- Docker Desktop with the engine running, or Docker Engine with Docker Compose.
- Python 3.12 with `venv` and `pip`. This is the version the team used for search.
- Node.js 22.13 or a later 22.x release, with npm.
- Internet access for dependencies and the first model download. Allow about 2.3 GB for BGE-M3, plus space for the database and optional reranker. A CPU works, though indexing a large collection can take hours.
- Either the team's cleaned `semantic_search.dump` 1,000-paper demo dump with semantic vector embeddings (which is stored in Google Drive: https://drive.google.com/file/d/1OaHbfAyFyOvYhjrFdKUH8T603cOORd7B/view?usp=sharing) or an [OpenAlex API key](https://openalex.org/settings/api-key). The dump reproduces the team snapshot. A new import creates an independent collection.

The default ports are 5432 for PostgreSQL, 8000 for the API and 3000 for the web interface. Vite requires port 3000 to be free.

## Python and database

Create a virtual environment with Python 3.12. On macOS or Linux, run the following commands.

```bash
python3.12 -m venv .venv
source .venv/bin/activate
```

On Windows, use PowerShell.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Install the dependencies before starting the database. For an NVIDIA GPU, install the appropriate [PyTorch build](https://pytorch.org/get-started/locally/) in this environment first.

```bash
python -m pip install -r requirements.txt -r requirements-api.txt
python database/start_database.py
```

The start script creates `.env` from [the template](../.env.example) if needed. Compose starts PostgreSQL with pgvector and runs the SQL files when it creates the database volume. If port 5432 is busy, set `POSTGRES_PORT=5433` and change the port in `DATABASE_URL` to 5433 in the same `.env`, then rerun the start script. The default API settings already allow the local frontend. For another origin, add `CORS_ORIGINS` from [the API template](../.env.example.api) to `.env` and adjust it.

## Load the papers

Choose one option for a fresh database.

**Team snapshot.** Download it and place it in the repository root as `semantic_search.dump`, next to `docker-compose.yml`. The import script uses the default user `postgres` and database `semantic_search`. Check that `ACTION = "import"` in [share_database.py](../database/share_database.py) before running it. Importing replaces the tables included in the dump.

```bash
python database/share_database.py
```

**Fresh OpenAlex collection.** Set `OPENALEX_API_KEY` in `.env`. For a small trial, set `LIMIT = 100` in [ingest.py](../ingestion/ingest.py) before running it. The default `LIMIT = None` requests up to 25,000 records. A new download may differ from the demo because citation counts and records change.

```bash
python ingestion/ingest.py
```

## Build the search index

Run `python database/check_data.py` and check that the paper count is greater than zero. Then build the index.

```bash
python search/build_index.py
```

The indexer skips papers already processed with the same text and model. If the dump includes a complete index, `Everything is already embedded.` is expected. The API still needs BGE-M3 locally to encode queries.

## Start the application

In the first terminal, with the Python environment active, start the API.

```bash
python -m uvicorn api.main:app --port 8000
```

In the second terminal, install the frontend packages and start Vite.

```bash
cd frontend
npm ci
npm run dev
```

Open the [web interface](http://localhost:3000) and search for `neural networks`, for example. The first query may take longer while the model loads. The [user guide](user-guide.md) covers the search options.

If the search returns nothing, check [API readiness](http://localhost:8000/api/ready). A positive `work_count` confirms that papers are present. To check index coverage with the default database settings, run the following command from the repository root. It counts papers with an index entry alongside the total number of papers.

```bash
docker compose exec db psql -U postgres -d semantic_search -c "SELECT count(s.work_id) AS indexed, count(*) AS total FROM works w LEFT JOIN search_index s ON s.work_id = w.id"
```

If the counts differ, run `python search/build_index.py` again. Use [Swagger UI](http://localhost:8000/docs) to test the API directly.

For later sessions, start Docker, activate the Python environment and run `python database/start_database.py`. Restart Uvicorn and run `npm run dev` from `frontend/`. The Docker volume retains the papers and index between sessions.
