# Semantic Literature Search in a Digital Library

Students and researchers can search for academic papers in their own words. The library also supports title and author lookups, related papers and citation rankings.

We built this web application for the Content Management and Digital Library course at Beijing Institute of Technology in the autumn semester of 2026. The team demo runs locally with **1,000 papers** selected from the 25,000 most cited English-language computer science articles with abstracts in OpenAlex for 2018–2025.

## Contents

- [Documentation](#documentation)
- [Architecture and technology stack](#architecture-and-technology-stack)
- [How semantic search works](#how-semantic-search-works)
- [Project structure](#project-structure)
- [API](#api)
- [Current limitations](#current-limitations)
- [Future development](#future-development)
- [Development notes](#development-notes)

## Documentation

Start with the [setup guide](docs/setup-guide.md) to install the dependencies, load a database and run the application. The [user guide](docs/user-guide.md) walks through a literature search, from the first question to related papers and author profiles. The [functional and non-functional requirements](docs/functional-and-non-functional-requirements.md) describe expected behaviour, search quality checks and performance targets.

For quick familiarization with the project and **previews** of the web interface navigate to the [team's PPTX](<docs/Academic Papers_ Semantic Search PPT Final.pptx>).

## Architecture and technology stack

The application prepares the collection before anyone searches it. OpenAlex supplies the records during import. Each search then runs against the local database.

| Component | Technology | Role |
|---|---|---|
| [Data import](ingestion/) | Python, HTTPX, Psycopg | Fetches OpenAlex records, reconstructs abstracts and links authors to papers in publication order. |
| [Storage](database/sql/) | PostgreSQL 16, pgvector, Docker Compose | Stores papers, authors and their relationships in `works`, `authors` and `work_authors`. Each indexed paper has one `search_index` row. |
| [Search](search/) | PyTorch, FlagEmbedding, BGE-M3 | Builds the index and ranks papers for a query or a selected paper. |
| [API](api/) | Python, FastAPI, Uvicorn | Handles search requests and queries the database directly for title and author lookups. |
| [Web interface](frontend/) | JavaScript, React 19, Vite, CSS | Sends requests to the API and displays results, paper details and author profiles. |

## How semantic search works

The [indexer](search/build_index.py) combines each title and abstract. The local BGE-M3 model encodes that text as a 1,024-dimensional vector and a set of weights for individual terms. PostgreSQL also builds a full-text index that gives matches in the title more weight than matches in the abstract.

For a topic search, the [retriever](search/retriever.py) encodes the question with the same model and applies the publication year filters to three searches.

- **Meaning.** Cosine similarity finds papers with related ideas, even when the wording differs.
- **Weighted terms.** The model gives more influence to important terms shared by the query and the paper.
- **Keywords.** PostgreSQL looks for matching words, including specialist terms and acronyms.

By default, each search returns up to 100 candidates. Reciprocal Rank Fusion combines their positions into one list, with one entry per paper. A paper that ranks highly in several lists gains more weight. The optional BGE reranker reads the question alongside each shortlisted paper's title and abstract to refine the order.

For **Similar papers**, the engine reuses the selected paper's two stored vectors and excludes the original paper. This search covers the whole collection.

## Project structure

The repository root holds the Docker configuration, environment templates and Python dependency lists. The application code is split across `ingestion/`, `database/`, `search/`, `api/` and `frontend/`. The guides and the team's implementation notes live in `docs/`.

<details>
<summary>All tracked files by directory</summary>

```text
.
├── api/
│   ├── .gitignore
│   ├── README.md
│   ├── __init__.py
│   ├── main.py
│   ├── routes.py
│   └── test_api.py
├── database/
│   ├── sql/
│   │   ├── 001_schema.sql
│   │   ├── 002_search_index.sql
│   │   └── README.md
│   ├── README.md
│   ├── check_data.py
│   ├── reset_database.py
│   ├── share_database.py
│   └── start_database.py
├── docs/
│   ├── dev_readmes/
│   │   ├── README_Ekaterina_Frontend.md
│   │   ├── README_JulietteINGESTIONandDATABASE.md
│   │   ├── README_MapleEMBEDDINGandSEARCH.md
│   │   ├── README_MapleEMBEDDINGandSEARCH_zh.md
│   │   └── README_YASIR_BACKEND_API.md
│   ├── functional-and-non-functional-requirements.md
│   ├── setup-guide.md
│   └── user-guide.md
├── frontend/
│   ├── public/
│   │   ├── favicon.svg
│   │   └── icons.svg
│   ├── src/
│   │   ├── api/
│   │   │   └── client.js
│   │   ├── assets/
│   │   │   ├── hero.png
│   │   │   ├── react.svg
│   │   │   └── vite.svg
│   │   ├── components/
│   │   │   ├── Cards.jsx
│   │   │   ├── Footer.jsx
│   │   │   ├── Header.jsx
│   │   │   ├── PagedList.jsx
│   │   │   ├── Spinner.jsx
│   │   │   └── UI.jsx
│   │   ├── styles/
│   │   │   ├── controls.css
│   │   │   ├── footer.css
│   │   │   ├── header.css
│   │   │   └── typography.css
│   │   ├── App.css
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .gitignore
│   ├── README.md
│   ├── eslint.config.js
│   ├── index.html
│   ├── package-lock.json
│   ├── package.json
│   └── vite.config.js
├── ingestion/
│   ├── clean_preview.py
│   ├── config.py
│   ├── corpus.py
│   ├── explore_openalex.py
│   ├── ingest.py
│   ├── normalize.py
│   ├── openalex_client.py
│   ├── repository.py
│   └── store_test.py
├── search/
│   ├── README.md
│   ├── __init__.py
│   ├── build_index.py
│   ├── config.py
│   ├── embedder.py
│   ├── evaluate.py
│   ├── retriever.py
│   ├── search_demo.py
│   └── setup_schema.py
├── .env.example
├── .env.example.api
├── .gitignore
├── README.md
├── docker-compose.yml
├── requirements-api.txt
└── requirements.txt
(└── semantic_search.dump) - would be placed here for Docker compose up
```

</details>

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Check whether the API is running |
| GET | `/api/ready` | Check database connectivity and the paper count |
| GET | `/api/search?q=...&k=10` | Search by topic |
| GET | `/api/works?q=...&k=10&year_from=...&year_to=...` | Search by title or omit `q` for the most cited papers |
| GET | `/api/works/{work_id}` | Get paper details |
| GET | `/api/works/{work_id}/similar?k=10` | Find similar papers |
| GET | `/api/authors?q=...&k=10` | Search by name or omit `q` for the most cited authors |
| GET | `/api/authors/{author_id}` | Get author details |
| GET | `/api/authors/{author_id}/works?k=20&offset=0&order=recent` | List an author's papers with sorting and pagination |

The [API reference](api/README.md) covers request parameters. A running local server also provides [interactive API documentation](http://localhost:8000/docs).

## Current limitations

- **Coverage.** The demo contains 1,000 computer science articles. Search uses titles and abstracts. Books, theses and the full text of PDFs are outside the collection.
- **Results.** A topic query returns at most 100 papers. The interface shows 20 per page and filters weaker matches by default. Author statistics cover only the papers held locally.
- **Local setup.** Docker Compose runs the database. The API and frontend run on the host, and the browser client points to `localhost:8000`. Loading the model for the first time and reranking on a CPU can take longer than an ordinary search.
- **Reproducibility.** The exact demo collection requires the team's database dump, which is shared separately(details in [setup guide](docs/setup-guide.md)). A fresh OpenAlex import can produce a different selection as records and citation counts change.
- **PDF access.** Publishers and repositories host the files. Their response headers and the browser's settings determine whether a PDF opens in a tab or downloads.

## Future development

### Hosting the application

For a small deployment, run `npm run build` in `frontend/` and serve `frontend/dist/` through an HTTPS reverse proxy. Point the domain at that server and forward `/api/` requests to Uvicorn, preserving the path. Replace the hard-coded API address in [client.js](frontend/src/api/client.js) with same-origin requests before building. If the API uses a separate domain, configure `CORS_ORIGINS` for the site's origin.

Keep PostgreSQL on a private network or bind its published port to loopback. Use persistent storage and backups for the database. Start with one API worker and measure memory use and response times before adding workers, since each process loads its own model.

### Expanding and refreshing the collection

Anyone with an OpenAlex key can run the [import](ingestion/ingest.py) and [indexer](search/build_index.py). The default import requests up to 25,000 records. To expand the collection further, adjust the years, subject or limit in [corpus.py](ingestion/corpus.py). Imports update existing records by OpenAlex ID. The indexer skips papers whose text and model are unchanged.

A scheduled job could run both scripts in sequence. It would need to detect partial imports, check the API budget and compare the number of imported and indexed papers. The importer keeps older records even when they fall out of the most cited set. Maintaining a fixed-size ranking would require comparing successive selections and retiring outdated entries.

### Sharing a reproducible sample

OpenAlex releases its metadata under CC0 and distributes abstracts as inverted indexes for legal reasons. Our importer reconstructs and stores the plain text. Our team's semantic_search.dump also falls under CC0 and may become outdated, as OpenAlex updates and expands its collection. A smaller release could list the demo's OpenAlex IDs and import date, with an import script that fetches those records by ID and rebuilds the index locally. [OpenAlex data reuse](https://help.openalex.org/access/pricing/) · [Abstract format](https://help.openalex.org/data/works/attributes/)

## Development notes

For implementation details and the decisions behind each component, see the team's [development notes](docs/dev_readmes/). They cover [data collection](docs/dev_readmes/README_JulietteINGESTIONandDATABASE.md), [embeddings and search](docs/dev_readmes/README_MapleEMBEDDINGandSEARCH.md), [the API](docs/dev_readmes/README_YASIR_BACKEND_API.md) and [the interface](docs/dev_readmes/README_Ekaterina_Frontend.md). These notes describe different stages of development. Use the [setup guide](docs/setup-guide.md) for the current workflow.
