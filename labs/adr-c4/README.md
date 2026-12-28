# Lab: decision records and C4 diagrams

Code behind two articles: [ADR example](https://www.codewithseb.com/blog/architecture-decision-record-example)
and [C4 model in practice](https://www.codewithseb.com/blog/c4-model-diagrams-as-code).
The bookshop is invented.

| File | What it does |
|---|---|
| `decisions/` | Three example records; record 3 replaces record 2 |
| `adr.mjs` | `check <folder>` validates records, `for <folder> <files>` lists the accepted ones that cover the files |
| `workspace.dsl` | The C4 model with four views, for Structurizr |
| `drift.mjs` | Compares the containers in the model with a list of running services |
| `compose.yaml` | Service names for the comparison, nothing has to be started |
| `test.sh` | Runs everything, including the cases that must fail |

## Run it

Needs Node.js 22, Java 21 and the Docker Compose command (the daemon is not used).

```bash
curl -O https://download.structurizr.com/structurizr.war
./test.sh
```

If the file is somewhere else, set `STRUCTURIZR="java -jar /path/to/structurizr.war"`.
