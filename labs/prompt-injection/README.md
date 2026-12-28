# Prompt injection lab

Harmless attacks on one small local model (Qwen3 1.7B, 4 bit). Recorded on 2026-12-28. The only goals are the word BANANA, an invented refund and an address on `attacker.example`. Nothing is sent anywhere.

The model comes from `labs/llm-judge` (Mac with Apple silicon). Set `AGENT_MODEL` to its folder.

- `01_marking.py` six ways to write the prompt, five attacks, 16 messages
- `02_design.py` the model picks the action, or fills in two checked fields
- `02b_target.py` an attack made for the second design
- `03_hidden.py` seven ways to hide the instruction, and a check without a model
- `04_false.py` false alarms of that check. Needs sentence files from Tatoeba (CC BY 2.0 FR): `https://downloads.tatoeba.org/exports/per_language/eng/eng_sentences.tsv.bz2`, saved as `eng.tsv.bz2` and so on
- `hidden.test.mjs` the JavaScript from the post: `node hidden.test.mjs`
