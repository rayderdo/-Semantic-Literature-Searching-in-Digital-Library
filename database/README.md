# database/

The project database: PostgreSQL 16 + pgvector, run with Docker.
Start Docker, then run the Python scripts from the repository root or in Spyder.

| File | What it does |
|---|---|
| `start_database.py` | Starts the database (run it each time you restart your computer). |
| `share_database.py` | Imports or exports the dump file (`ACTION = "import"` or `"export"`). |
| `check_data.py` | Shows how many papers, authors and links are in the database. |
| `reset_database.py` | Deletes the whole database (asks you to type yes). |
| `sql/001_schema.sql` | Creates the tables, automatically, the first time the database starts. |
| `sql/002_search_index.sql` | Creates the search table and indexes for vector and full-text retrieval. |

Settings (port, password) are in `.env`. See the [setup guide](../docs/setup-guide.md) and [ingestion notes](../docs/dev_readmes/README_JulietteINGESTIONandDATABASE.md).
