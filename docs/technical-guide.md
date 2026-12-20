# Technical guide

## Application architecture

| Component | Responsibility |
|---|---|
| `ingestion/` | Fetches records from OpenAlex, reconstructs abstracts and stores papers, authors and their relationships in PostgreSQL 16. The subject, date range and collection size are set in `corpus.py`. |
| `search/` | Indexes titles and abstracts. Combines BGE-M3 cosine similarity, weighted term matches and PostgreSQL full-text search using Reciprocal Rank Fusion (RRF). |
| `api/` | FastAPI calls `search/retriever.py` for topic searches and similar papers. It queries the database directly for title and author lookups. |
| `frontend/` | A React application built with JavaScript and Vite. The client in `src/api/client.js` sends requests to `http://localhost:8000`. |

The `works` and `authors` tables hold publication and author records. The `work_authors` table preserves author order. Each indexed paper has one `search_index` row containing its `work_id`, vectors and full-text search data. Similar-paper searches reuse the selected paper's stored vectors.

## Local setup

Start Docker Desktop and open a terminal in the repository root. The team tested the search module with Python 3.12. For the frontend, use Node.js 22.13 or a later 22.x release.

```bash
python -m pip install -r requirements.txt -r requirements-api.txt
python database/start_database.py
```

On the first run, the database script creates `.env` from the template and starts PostgreSQL. Choose one way to populate the database.

- **Team database dump.** For a fresh database, place the team's `semantic_search.dump` beside `docker-compose.yml`. Check that `ACTION = "import"` in `database/share_database.py`, then run `python database/share_database.py`. Importing replaces the tables included in the dump.
- **OpenAlex download.** Set `OPENALEX_API_KEY` in `.env` and run `python ingestion/ingest.py`.

Build the index and start the API. The indexer skips papers whose text and model have stayed the same. The first model download requires an internet connection.

```bash
python search/build_index.py
python -m uvicorn api.main:app --port 8000
```

Leave the API running. Open another terminal in the repository root and start the frontend.

```bash
cd frontend
npm ci
npm run dev
```

Open the [search page](http://localhost:3000) and try a topic search. If the list is empty, check `work_count` in the [database status response](http://localhost:8000/api/ready). If papers are present, check that indexing finished.

## Checking search results

Use [Swagger UI](http://localhost:8000/docs) to call `GET /api/search`. Start with the two queries in the [semantic search requirements](requirements.md#semantic-search) and set `k=10`. For FR-10, compare the abstracts in both result sets and record where a known relevant paper appears.

| Check | Expected result |
|---|---|
| Merging and year filters (FR-11, FR-12) | With `k=10`, `year_from=2022` and `year_to=2025`, the response contains at most ten papers with distinct `work_id` values. Every publication year falls within the range and results appear in descending order of `score`. |
| Reranking (FR-13) | With `rerank=true`, each result has a `rerank_score` that determines its final position. The original score remains available as `rrf_score`. |
| Low confidence (FR-14) | If `results` is empty or `best_similarity` falls below `SEARCH_MIN_SIMILARITY` (default 0.40), the API sets `low_confidence=true`. The `suggestions` field lists the most cited papers from the selected years, if available. |

The browser applies **Best matches only** separately. It keeps papers whose cosine similarity is at least 80% of the highest similarity for that query. Users can browse popular papers under **Popular papers**.

For a repeatable title lookup test, run `python search/evaluate.py`. The script searches for up to 200 indexed papers using their titles. It reports the share found in the first ten results (Recall@10) and the mean reciprocal rank (MRR). The paraphrase check above tests how well the search handles different wording.

## Team documentation

[Database and ingestion](README_JulietteINGESTIONandDATABASE.md) · [Embeddings and retrieval](README_MapleEMBEDDINGandSEARCH.md) · [Backend API](README_YASIR_BACKEND_API.md) · [Frontend](README_Ekaterina_Frontend.md)
