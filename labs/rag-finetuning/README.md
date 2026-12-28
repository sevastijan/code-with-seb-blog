# RAG, fine-tuning and long context lab

Scripts behind the series on the choice between the three. Recorded on 2026-12-28 with Python 3.13,
PyTorch 2.16, Transformers 5.27 and PEFT on a processor with 4 cores. No key needed.

```bash
pip install -r labs/rag-finetuning/requirements.txt
cd labs/rag-finetuning
python 01_facts.py 12           # about 36 minutes, downloads Qwen2.5 0.5B
python 02_costs.py 80000        # cost per month for a size of documents, instant
```

`01_facts.py` invents 60 facts about 20 bags, trains a LoRA adapter on 180 question and answer pairs, and
asks 245 questions in five setups.
