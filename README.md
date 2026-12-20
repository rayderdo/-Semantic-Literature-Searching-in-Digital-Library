# Semantic Literature Search in a Digital Library

## Introduction

This digital library helps students and researchers find papers by asking a question in their own words. A search for *finding new medicines*, for example, can lead to papers whose authors use the term *drug discovery*.

The collection draws on OpenAlex and covers up to 25,000 of the most cited English-language computer science articles with abstracts published between 2018 and 2025.

[User guide](docs/user-guide.md) · [Local setup](docs/technical-guide.md#local-setup) · [Project requirements](docs/requirements.md)

## Finding papers and authors

In **Explore → Similarity searching**, enter `How can neural networks help find new medicines?` and select **Search**. You can narrow the publication years or clear **Best matches only** to see more results.

Select a title to read the abstract and browse **Similar papers**. Select an author's name to see their other publications. If you already know part of a title or name, use **Search specific** for suggestions as you type.

**Popular papers** and **Popular authors** show the most cited papers and authors in the collection for the years you select.

## Search architecture

The ingestion scripts load papers and authors from OpenAlex into PostgreSQL. A local BGE-M3 model encodes each paper's title and abstract in advance. PostgreSQL stores the vectors using pgvector.

The React interface sends each question to FastAPI. The search engine ranks papers by meaning, by the importance of matching terms and by full-text matches. It combines the three rankings using Reciprocal Rank Fusion, keeping one result per paper. An optional second model can refine the order.

The [semantic search requirements](docs/requirements.md#semantic-search) cover paraphrased queries, ranking, year filters and low-confidence results. The [technical guide](docs/technical-guide.md#checking-search-results) explains how to check them.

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
