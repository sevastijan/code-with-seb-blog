# RAG chunking lab

Splitters, questions and scoring behind the series on chunking.

Recorded on 2026-12-28 with bge-small-en-v1.5 (MIT licence) on 19 chapters of the
PostgreSQL 18.0 documentation, about 344,000 tokens. 100 passages were drawn at
random, and 72 of them got a question with a marked answer sentence. The questions
were written with the passages at hand, so they are easier than real ones. Another
passage can also answer some of them, and that counts as a miss here.

## Run

Downloads about 200 MB into `data`. Embedding everything takes about 20 minutes on
an Apple M2 Pro, and the vectors are cached.

```bash
python3 -m venv .venv && .venv/bin/pip install -r labs/rag-chunking/requirements.txt
PYTHON=.venv/bin/python bash labs/rag-chunking/run.sh
```

## Files

- `corpus.py` turns the DocBook source into markdown, one file per chapter
- `questions.tsv` chapter, question, answer sentence
- `lab.py` splitters, vector and keyword search, scoring
- `01_size.py`, `02_overlap.py`, `03_strategy.py`, `04_context.py` the experiments
- `05_compare.py` paired comparisons with 95% intervals
- `06_failures.py` tables against prose, and the questions nothing found
- `split_markdown.py`, `07_article_splitter.py` the splitter from the articles and its test
