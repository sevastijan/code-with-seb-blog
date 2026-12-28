"""Loads the data sets. Put the files into data/, see README.md."""
import json

import pyarrow.parquet as parquet


def ragtruth(split, task="QA"):
    """Answers of six models, with the passages they got and the errors that people marked."""
    sources = {}
    for line in open("data/source_info.jsonl"):
        row = json.loads(line)
        if row["task_type"] == task:
            sources[row["source_id"]] = row["source_info"]
    rows = []
    for line in open("data/response.jsonl"):
        row = json.loads(line)
        if row["split"] == split and row["source_id"] in sources and row["quality"] == "good":
            info = sources[row["source_id"]]
            rows.append({
                "id": row["id"], "model": row["model"], "question": info["question"], "passages": info["passages"],
                "answer": row["response"], "wrong": [label["text"] for label in row["labels"]],
                "types": sorted({label["label_type"] for label in row["labels"]}),
            })
    return rows


def squad():
    """Questions about a paragraph. About half of them cannot be answered from it."""
    table = parquet.read_table("data/squad_dev.parquet").to_pylist()
    return [{"id": row["id"], "context": row["context"], "question": row["question"], "answers": row["answers"]["text"]} for row in table]


def sources(task="QA"):
    """Questions with their passages, without the answers."""
    rows = (json.loads(line) for line in open("data/source_info.jsonl"))
    return [{"id": row["source_id"], **row["source_info"]} for row in rows if row["task_type"] == task]
