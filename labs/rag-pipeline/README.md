# RAG pipeline lab

Where an answer gets lost between the document and the user. Recorded on 2026-12-28.

`01` and the search in `02` use the helpers, the data and the model `bge` from `labs/embeddings` (same variables
`LAB_DATA`, `LAB_MODELS`, `LAB_MODEL`). The answers in `02` and `05` come from the local model of `labs/llm-judge`
(Mac with Apple silicon, `requirements.txt` there).

- `01_no_answer.py` best similarity for questions with and without an answer in the index
- `02_stages.py search`, then `02_stages.py`: one small RAG, broken in five ways
- `03_make.py`, then `04_read.py`: two PDFs with columns, one with a table and a web page, read by common libraries
- `05_tables.py` one table in four text forms, with empty cells
- `sheets.py` the invented hotels
