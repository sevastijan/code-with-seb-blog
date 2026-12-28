# Grounded answers lab

Scripts for three articles: [answers with sources](https://www.codewithseb.com/blog/llm-citations-checked-in-code),
[when a model should say "I don't know"](https://www.codewithseb.com/blog/llm-i-dont-know-unanswerable-questions)
and [checking whether an answer is supported](https://www.codewithseb.com/blog/groundedness-check-llm-answers).

| File | What it does |
|---|---|
| `data.py` | Loads the data sets |
| `00_ragtruth.py` | Counts how often six models added something, and what |
| `01_checks.py` | Compares three ways to find unsupported answers |
| `02_unanswerable.py` | Asks questions that the passage does not answer, with different prompts |
| `04_limit.py` | Moves the limit of the separate check from `02` |
| `05_combine.py` | Moves the limit of MiniCheck from `01` and adds the number check |
| `remote.py` | Asks free models over OpenRouter and keeps the replies |
| `quotes.mjs` | Checks quotes against the passages, with tests |
| `03_citations.py` | Asks for answers with passage numbers or quotes and checks them |

## Run it

Put three files into `data/`:

- `response.jsonl` and `source_info.jsonl` from [RAGTruth](https://github.com/ParticleMedia/RAGTruth/tree/main/dataset) (MIT)
- `squad_dev.parquet`: the validation file of [SQuAD 2](https://huggingface.co/datasets/rajpurkar/squad_v2) (CC BY-SA 4.0)

```bash
pip install -r requirements.txt
mkdir -p results
python 00_ragtruth.py
python 01_checks.py && python 05_combine.py
python 02_unanswerable.py && python 04_limit.py
python 02_unanswerable.py --model Qwen/Qwen3-4B --each 50
python 03_citations.py
node --test
```

The names that end with `:free` are asked over OpenRouter and need `OPENROUTER_API_KEY`. They cost nothing, but have a daily limit:

```bash
python 02_unanswerable.py --model nvidia/nemotron-3.5-lightning:free --each 75
python 03_citations.py --model nvidia/nemotron-3.5-lightning:free --count 80
```

All other models run on a normal processor. On four cores, a script takes 10 to 40 minutes. Run them one after another.
