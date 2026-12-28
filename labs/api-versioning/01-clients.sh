#!/usr/bin/env bash
# Generates seven clients from specs/base.json, then lets each read every
# changed response. Needs Node 22, Python 3.11, Java 17, Maven and Go.
set -euo pipefail
cd "$(dirname "$0")"
GENERATOR=7.29.0
export NO_PROXY="127.0.0.1,localhost,${NO_PROXY:-}"

npm ci --no-audit --no-fund --silent
rm -rf generated specs && mkdir -p generated
node server.mjs & server=$!
trap 'kill $server' EXIT
until [[ -f specs/cases.txt ]]; do sleep 0.2; done

npx openapi-typescript specs/base.json -o generated/schema.d.ts >/dev/null
npx openapi-ts -f openapi-ts.config.mjs >/dev/null
npx tsx clients/typescript.mts

curl -sf -o generated/generator.jar "https://repo1.maven.org/maven2/org/openapitools/openapi-generator-cli/$GENERATOR/openapi-generator-cli-$GENERATOR.jar"
java -jar generated/generator.jar generate -i specs/base.json -g python -o generated/python >/dev/null 2>&1
java -jar generated/generator.jar generate -i specs/base.json -g java --library native -o generated/java >/dev/null 2>&1

python3 -m venv generated/venv
generated/venv/bin/pip -q install --disable-pip-version-check datamodel-code-generator==0.118.0 pydantic==2.14.4 -r generated/python/requirements.txt
generated/venv/bin/datamodel-codegen --input specs/base.json --output generated/pydantic_models.py --output-model-type pydantic_v2.BaseModel 2>/dev/null
generated/venv/bin/python clients/python_clients.py

(cd generated/java && mvn -q -DskipTests package dependency:copy-dependencies -DoutputDirectory=target/lib >/dev/null 2>&1)
java -cp "generated/java/target/openapi-java-client-1.0.0.jar:generated/java/target/lib/*" clients/java/Lab.java 2>/dev/null

mkdir generated/go && cp clients/go/main.go generated/go/
go run github.com/oapi-codegen/oapi-codegen/v2/cmd/oapi-codegen@v2.9.0 -generate types,client -package main specs/base.json > generated/go/client.gen.go
(cd generated/go && go mod init lab >/dev/null 2>&1 && go mod tidy >/dev/null 2>&1 && sed -i 's#../specs#../../specs#' main.go && go run .)
