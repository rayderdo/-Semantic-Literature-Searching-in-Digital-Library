# Functional and non-functional requirements

The library helps students and researchers find computer science papers by describing a topic in their own words. The demo contains 1,000 articles from OpenAlex. The [setup guide](setup-guide.md) lists the software and data needed to run it.

## Functional requirements

### Finding and reading papers

| ID | Requirement |
|---|---|
| FR-01 | Users must be able to enter a question or describe a topic in everyday language. |
| FR-02 | The most relevant papers must appear first in a topic search. |
| FR-03 | Each result must show the title, authors, publication year and abstract where available. |
| FR-04 | Selecting a title must open the paper's details, including links to the original publication where available. |
| FR-05 | Each paper must have a list of related papers that excludes the paper itself. Users must also be able to browse popular papers when a search yields few useful results. |
| FR-06 | The home screen must open with the topic search ready to use. |
| FR-07 | Users must be able to switch between topic search, popular papers and authors, and suggestions based on a partial title or author name. |
| FR-08 | A paper should include a PDF link whenever the source provides one. |
| FR-09 | Selecting an author must show their name, affiliation if available, publication and citation counts, and papers in the collection. Users must be able to sort these papers by date or citation count. |

### Semantic search

| ID | Requirement |
|---|---|
| FR-10 | The search engine must use the same embedding model for queries and for each paper's title and abstract. It must compare vectors using cosine similarity so that papers can match a paraphrased query. |
| FR-11 | The engine must combine semantic similarity, weighted term matches and full-text search into one ranking. Each `work_id` must appear at most once. |
| FR-12 | The API must return up to `k` papers in descending order of relevance, with `k` between 1 and 100. Publication year filters must include both endpoints. |
| FR-13 | When `rerank=true`, a second model must score the selected papers against the query. The API must sort by the new score and retain the original ranking score. |
| FR-14 | If no papers match or the best cosine similarity falls below the configured threshold (default 0.40), the API must set `low_confidence=true`. It must return any available popular papers for the selected years separately in `suggestions`. |

### Search acceptance checks

In [Swagger UI](http://localhost:8000/docs), use `GET /api/search` with `k=10`. To check FR-10, search for `graph neural networks for drug discovery` and then `How can models that represent molecules as graphs help find new medicines?`. On a collection that covers the topic, check that each query returns at least one relevant paper in the first ten results. Read the abstracts to judge relevance. The two rankings may differ.

| Check | Expected result |
|---|---|
| Merging and year filters (FR-11, FR-12) | With `k=10`, `year_from=2022` and `year_to=2025`, the response contains at most ten papers with distinct `work_id` values. Every publication year falls within the range and results appear in descending order of `score`. |
| Reranking (FR-13) | With `rerank=true`, each result has a `rerank_score` that determines its final position. The original score remains available as `rrf_score`. |
| Low confidence (FR-14) | If `results` is empty or `best_similarity` falls below `SEARCH_MIN_SIMILARITY` (default 0.40), the API sets `low_confidence=true`. The `suggestions` field lists the most cited papers from the selected years, if available. |

The browser applies **Best matches only** separately. It keeps papers whose cosine similarity is at least 80% of the highest similarity for that query. Users can browse popular papers under **Popular papers**.

For a repeatable title lookup test, run `python search/evaluate.py`. The script searches for up to 200 indexed papers using their titles. It reports the share found in the first ten results (Recall@10) and the mean reciprocal rank (MRR). The paraphrase check above tests how well the search handles different wording.

## Non-functional requirements

### Usability

| ID | Requirement |
|---|---|
| NFR-03 | A first-time user must be able to submit a query and open a paper without instructions. |
| NFR-04, NFR-08 | Users must be able to search, read results and navigate between papers and authors on a desktop computer. |
| NFR-05 | The interface must distinguish an empty result set from a failed request and tell users when the search service is unavailable. |

### Performance, security and compatibility

| ID | Requirement |
|---|---|
| NFR-01 | At least 95% of search requests must complete within 3 seconds under agreed test conditions. |
| NFR-02 | The home screen and the paper and author views must display their main content within 2 seconds when the data is available. |
| NFR-06 | The application should use parameterised SQL queries and prevent untrusted content from executing as scripts in the browser. |
| NFR-07 | The main search and navigation features should work in current versions of Chrome, Firefox, Edge and Safari. |

The response times are project targets. When reporting measurements, record the hardware and collection size, and measure model start-up and optional reranking separately.
