# Semantic Literature Search in Digital Library

A Python-based semantic literature search system that helps users discover relevant academic papers by meaning rather than relying only on exact keyword matches.

**Project status:** Academic team project — core database, ingestion, embedding, semantic retrieval, and FastAPI backend are implemented. A browser frontend is still in progress.

## Table of Contents

- [Overview](#overview)
- [Current Features](#current-features)
- [How Semantic Search Works](#how-semantic-search-works)
- [Easy-to-Understand Architecture](#easy-to-understand-architecture)
- [System Architecture](#system-architecture)
- [Sample GUI](#sample-gui)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Using the API](#using-the-api)
- [Running the Search Pipeline](#running-the-search-pipeline)
- [Testing](#testing)
- [Data Sources](#data-sources)
- [Project Documentation](#project-documentation)
- [Security](#security)
- [Team](#team)

## Overview

Traditional keyword search can miss relevant publications when a query and a document express the same idea using different words or paraphrases. This project addresses that problem by combining:

- Dense semantic vectors
- Sparse lexical vectors
- PostgreSQL full-text search
- Reciprocal Rank Fusion
- Optional cross-encoder reranking

The current indexed corpus contains approximately 25,000 Computer Science papers collected from OpenAlex. Bibliographic metadata, authors, abstracts, citation counts, DOI values, landing pages, and PDF links are stored in PostgreSQL.

## Current Features

- Natural-language semantic search
- Dense, sparse, and keyword recall routes
- Reciprocal Rank Fusion for combined ranking
- Optional reranking with BGE-M3 reranker
- Publication-year filtering
- Low-confidence detection with popular-paper suggestions
- Similar-work discovery
- Work detail lookup
- Author detail lookup
- Author publication pagination and ordering
- Most-cited popular-work fallback
- PostgreSQL health and readiness checks
- Interactive Swagger/OpenAPI documentation
- CORS configuration for frontend integration

## How Semantic Search Works

```text
OpenAlex records
      ↓
Text cleaning and normalization
      ↓
Title + abstract text
      ↓
BGE-M3 embedding model
      ├── Dense vector: semantic meaning
      └── Sparse vector: lexical importance
      ↓
PostgreSQL + pgvector + PostgreSQL full-text search
      ↓
Dense / sparse / keyword recall
      ↓
Reciprocal Rank Fusion
      ↓
Optional cross-encoder reranking
      ↓
Ranked papers, metadata, and author information
```

The implementation uses:

1. `BAAI/bge-m3` for dense and sparse embeddings.
2. A 1024-dimensional dense vector and cosine similarity.
3. A PostgreSQL sparse vector for lexical retrieval.
4. PostgreSQL full-text search for title and abstract keyword matching.
5. Reciprocal Rank Fusion to combine the three recall routes.
6. Optional `BAAI/bge-reranker-v2-m3` reranking for higher-quality ordering.

Cosine similarity and reranker scores indicate ranking relevance but are not probabilities.

## Easy-to-Understand Architecture

A simple way to understand the system is:

```text
┌────────────────────┐
│ 1. OpenAlex        │  Provides papers and author metadata
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│ 2. Ingestion       │  Cleans and organizes the information
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│ 3. PostgreSQL      │  Stores papers, authors, and search vectors
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│ 4. Search Engine   │  Uses meaning, keywords, and ranking
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│ 5. FastAPI         │  Provides endpoints for web applications
└─────────┬──────────┘
          │
          ▼
┌────────────────────┐
│ 6. Web GUI         │  Displays search results and paper details
└────────────────────┘
```

When a user enters a question, the system converts the question into an embedding, compares it with stored paper embeddings, combines semantic and keyword results, and presents the most relevant literature.

## System Architecture

```text
OpenAlex API
      ↓
Ingestion scripts
      ↓
PostgreSQL 16 database
  ├── works
  ├── authors
  ├── work_authors
  └── search_index (dense, sparse, and full-text vectors)
      ↓
Search engine
  ├── Dense recall
  ├── Sparse recall
  ├── Keyword recall
  └── Optional reranking
      ↓
FastAPI REST API
      ↓
Web frontend / API client
```

### Implemented components

- **Data ingestion:** Retrieves and normalizes OpenAlex works and author metadata.
- **Database:** PostgreSQL 16 with pgvector, running through Docker.
- **Embeddings:** Locally generated BGE-M3 dense and sparse representations.
- **Search:** Multi-route retrieval and optional reranking.
- **Backend:** FastAPI endpoints for search, works, authors, health, and readiness.

### In-progress component

- **Frontend:** A browser interface for search and entity pages is still being developed and connected to the API.

## Sample GUI

> The following diagram is a planned interface layout and not a screenshot of a completed frontend.

### Home and search page

```text
┌──────────────────────────────────────────────────────────┐
│  Semantic Literature Search                              │
│                                                          │
│  ┌────────────────────────────────────────────────────┐  │
│  │ Search for papers by topic or natural language...  │  │
│  └────────────────────────────────────────────────────┘  │
│                    [ Search Literature ]                  │
│                                                          │
│  Year: [ 2018 ]  to  [ 2025 ]    Results: [ 10 ]        │
└──────────────────────────────────────────────────────────┘
```

### Search results page

```text
Search results for: "machine learning in healthcare"

┌──────────────────────────────────────────────────────────┐
│  1. Artificial Intelligence Applications in Healthcare   │
│     Authors: A. Researcher, B. Scientist                 │
│     Year: 2024  |  Citations: 250                         │
│     [Open work]  [Find similar]  [View PDF]              │
├──────────────────────────────────────────────────────────┤
│  2. Machine Learning for Clinical Decision Support        │
│     Authors: C. Author                                    │
│     Year: 2023  |  Citations: 190                         │
│     [Open work]  [Find similar]  [View PDF]              │
└──────────────────────────────────────────────────────────┘
```

### Work details page

```text
┌───────────────────────────────┬──────────────────────────┐
│ Title                         │ OpenAlex Information     │
│ Abstract                      │ • DOI                    │
│ Publication year              │ • OpenAlex record        │
│ Citation count                │ • PDF, if available      │
│                               │ • Landing page           │
│ Authors                       ├──────────────────────────┤
│ • Author 1                    │ Similar works            │
│ • Author 2                    │ • Related paper 1        │
│                               │ • Related paper 2        │
└───────────────────────────────┴──────────────────────────┘
```

The planned frontend will use the `/api/search`, `/api/works/{work_id}`, `/api/works/{work_id}/similar`, `/api/authors/{author_id}`, and author works endpoints.

## Technology Stack

| Component | Technology |
|---|---|
| Language | Python 3.10+ |
| REST API | FastAPI, Uvicorn |
| Database | PostgreSQL 16 |
| Vector storage | pgvector |
| Embedding model | BAAI/bge-m3 |
| Reranker | BAAI/bge-reranker-v2-m3 |
| Embedding framework | FlagEmbedding, Transformers |
| Data source | OpenAlex API |
| Database container | Docker and Docker Compose |
| Database client | psycopg |
| API documentation | Swagger/OpenAPI |

Python 3.12 and PyTorch 2.6 with CUDA 12.4 are used in the search team's tested environment. CPU-only execution is supported but slower.

## Project Structure

```text
.
├── api/                 # FastAPI application and routes
├── database/            # PostgreSQL scripts and SQL schema
├── docs/                # Team-specific implementation documentation
├── ingestion/           # OpenAlex retrieval, cleaning, and storage scripts
├── search/              # Embedding, indexing, retrieval, demo, and evaluation
├── docker-compose.yml   # PostgreSQL 16 + pgvector service
├── requirements.txt     # Shared ingestion/search dependencies
└── requirements-api.txt # FastAPI dependencies
```

## Getting Started

### Prerequisites

- Python 3.10 or newer
- Docker Desktop
- Docker Compose
- An OpenAlex API key for new data ingestion
- Optional NVIDIA GPU and compatible CUDA installation for faster embedding generation

### 1. Clone the repository

```bash
git clone https://github.com/rayderdo/-Semantic-Literature-Searching-in-Digital-Library.git
cd -Semantic-Literature-Searching-in-Digital-Library
```

### 2. Create the environment file

```bash
cp .env.example .env
```

For API configuration, also use the sample CORS settings:

```bash
cp .env.example.api .env.api
```

Edit `.env` and set at least:

```env
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_DB=semantic_search
POSTGRES_PORT=5432
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/semantic_search
OPENALEX_API_KEY=your_openalex_api_key
```

Create `.env.api` or merge `.env.example.api` values into `.env`:

```env
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

Never commit `.env` or `.env.api`.

### 3. Install dependencies

```bash
python -m pip install -r requirements.txt
python -m pip install -r requirements-api.txt
python -m pip install pytest httpx
```

For the fastest search setup, install a CUDA-enabled PyTorch build that matches the machine. CPU-only PyTorch is sufficient for the API and demo workflows but is slower for indexing.

### 4. Start PostgreSQL

Open Docker Desktop, wait for the Docker engine to start, and run:

```bash
python database/start_database.py
```

The Docker service exposes PostgreSQL on port `5432` by default. The database container uses the `pgvector/pgvector:pg16` image and initializes SQL files from `database/sql/`.

Check the database:

```bash
python database/check_data.py
```

Use `python database/reset_database.py` only when intentionally deleting all database data.

### 5. Build or import search data

For a complete environment, either:

- Import a PostgreSQL database dump containing works and embeddings; or
- Run the ingestion scripts, then build the search index.

```bash
python ingestion/ingest.py
python search/setup_schema.py
python search/build_index.py
```

The BGE-M3 model is downloaded on first use. Embedding all 25,000 papers can take roughly 10–15 minutes on an RTX 4060 or several hours on CPU.

Detailed database and ingestion instructions are available in:

- [database/README.md](database/README.md)
- [docs/README_JulietteINGESTIONandDATABASE.md](docs/README_JulietteINGESTIONandDATABASE.md)

## Using the API

Start the API from the repository root:

```bash
uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload
```

Open:

- API information: http://localhost:8000/
- Interactive Swagger documentation: http://localhost:8000/docs
- Health check: http://localhost:8000/api/health
- Readiness check: http://localhost:8000/api/ready

### Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Basic API liveness check |
| `GET` | `/api/ready` | PostgreSQL readiness check |
| `GET` | `/api/search?q=...&k=10` | Semantic/hybrid search |
| `GET` | `/api/works/{work_id}` | Work details |
| `GET` | `/api/works/{work_id}/similar?k=10` | Similar works |
| `GET` | `/api/works?k=10` | Most-cited works |
| `GET` | `/api/authors/{author_id}` | Author details |
| `GET` | `/api/authors/{author_id}/works?k=20&offset=0&order=recent` | Paginated author works |

Example search:

```bash
curl "http://localhost:8000/api/search?q=machine%20learning%20in%20healthcare&k=10"
```

Example with filters:

```bash
curl "http://localhost:8000/api/search?q=climate%20change&year_from=2020&year_to=2025&k=20&rerank=true"
```

Example work lookup:

```bash
curl "http://localhost:8000/api/works/W2741809807"
```

For all parameters and response formats, see [api/README.md](api/README.md) and Swagger documentation at `/docs`.

## Running the Search Pipeline

Run the local search demonstration:

```bash
python search/search_demo.py
```

Run the known-item route evaluation:

```bash
python search/evaluate.py
```

Search configuration is stored in `search/config.py` and can be overridden through `.env`.

| Variable | Default | Purpose |
|---|---:|---|
| `DATABASE_URL` | Local PostgreSQL URL | Database connection |
| `EMBEDDING_MODEL_NAME` | `BAAI/bge-m3` | Dense/sparse embedding model |
| `EMBEDDING_DIM` | `1024` | Dense vector dimension |
| `EMBEDDING_DEVICE` | Automatic | `cuda` or `cpu` |
| `EMBEDDING_BATCH_SIZE` | `32` | Embedding batch size |
| `RERANKER_MODEL_NAME` | `BAAI/bge-reranker-v2-m3` | Optional reranker |
| `SEARCH_RERANK` | `0` | Set to `1` to rerank by default |
| `SEARCH_CANDIDATES` | `100` | Candidates recalled per route |
| `SEARCH_WEIGHT_DENSE` | `1.0` | Dense route fusion weight |
| `SEARCH_WEIGHT_SPARSE` | `1.0` | Sparse route fusion weight |
| `SEARCH_WEIGHT_KEYWORD` | `1.0` | Keyword route fusion weight |
| `SEARCH_MIN_SIMILARITY` | `0.40` | Low-confidence threshold |
| `CORS_ORIGINS` | Local frontend URLs | Allowed API origins |

More search implementation details are documented in [search/README.md](search/README.md).

## Testing

Run the available API test suite:

```bash
python -m pytest api/test_api.py -v
```

Check Python syntax:

```bash
python -m compileall api search database ingestion
```

Verify the FastAPI application without starting the server:

```bash
python -c "from api.main import app; print(app.title)"
```

Test coverage currently focuses on application startup, health checks, and search parameter validation. Database integration, retrieval quality, frontend behavior, and deployment tests should be expanded.

## Data Sources

### OpenAlex

OpenAlex is the primary implemented source for:

- Work metadata
- Authors
- Institutions and affiliations
- Citation counts
- DOI and publication URLs
- PDF links where available

The current corpus is an initial filtered subset: 25,000 Computer Science articles published from 2018–2025 with English abstracts, selected by citation count.

OpenAlex use is subject to API terms and quota limits. The team may change the corpus scope as the project develops.

### Considered but not confirmed

Open Library dumps and the Goodbooks-10k dataset were considered for broader book retrieval. They are not part of the confirmed implementation documented above.

## Project Documentation

- [API documentation](api/README.md)
- [Database documentation](database/README.md)
- [Search and embedding documentation](search/README.md)
- [Database and ingestion guide](docs/README_JulietteINGESTIONandDATABASE.md)
- [Search implementation guide](docs/README_MapleEMBEDDINGandSEARCH.md)
- [Backend API implementation guide](docs/README_YASIR_BACKEND_API.md)

## Security

- Store API keys and database passwords in `.env` only.
- Never commit `.env`, database dumps, credentials, or API keys.
- `.env` and `.env.api` must remain excluded from version control.
- Change the default PostgreSQL password outside local development.
- Restrict `CORS_ORIGINS` to trusted frontend origins in a deployment.
- Review OpenAlex and Hugging Face usage policies before large-scale ingestion or deployment.

## Team

Academic team project developed for the Content Management and Digital Library course.

| Team member | Role |
|---|---|
| Alina Blinova | Analyst |
| Juliette Rey | Database and ingestion |
| Ekaterina Malinkina | Frontend |
| Imam Muhammad Yasir | Backend API |
| Maple | Embeddings and semantic search |
