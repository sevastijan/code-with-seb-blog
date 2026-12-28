# Personal data lab

Code behind the series on personal data in AI apps. All names, numbers and messages are invented.
No real model is called.

Recorded on 2026-12-28 with Node.js 22.24, Python 3.13, Postgres 16.16, presidio-analyzer 2.2.366 and
the spaCy model en_core_web_lg 3.8.0.

- `what-reaches.mjs` runs a five-turn talk against a local stand-in for a model API and counts personal data in the requests.
- `cases.py`, `mask.py`, `measure.py` compare ways to mask 30 messages. The messages were written to be difficult.
- `erase.mjs` deletes a user in three ways and looks for what is left in tables, files, the log and a backup.

## Run

```bash
npm install
npm test
npm run reaches

python3 -m venv .venv && . .venv/bin/activate
pip install presidio-analyzer==2.2.366
python -m spacy download en_core_web_lg
python measure.py
python -m unittest
```

`erase.mjs` reads the raw files of the database. Use a throwaway Postgres on the same machine:

```bash
PGHOST=/path/to/socket PGUSER=superuser PGDATA=/path/to/data PGBIN=/path/to/bin npm run erase
```
