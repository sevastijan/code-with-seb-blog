# Result diversity lab

Copies in search results, MMR, and a simulation of personalised lists. Recorded on 2026-12-28.

`01` and `03` use the helpers, data (NFCorpus) and the model `bge` from `labs/embeddings`; prepare that lab first
and set the same variables `LAB_DATA`, `LAB_MODELS` and `LAB_MODEL`.

- `01_copies.py` a quarter of the texts gets three copies; one per source, threshold and MMR (first run about 3 minutes)
- `02_bubble.py` 500 simulated readers, with and without random places (only numpy, about 45 seconds)
- `03_different_facts.py` similarity of texts that differ in one important word
