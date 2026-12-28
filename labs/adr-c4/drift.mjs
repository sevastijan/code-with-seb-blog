#!/usr/bin/env node
/**
 * Fails when the C4 model and the Compose file name different containers.
 *
 * node drift.mjs <workspace.json> <service> [<service> ...]
 */
import { readFileSync } from 'node:fs';

const [file, ...services] = process.argv.slice(2);
const { model } = JSON.parse(readFileSync(file, 'utf8'));
// The DSL identifier is the shared name, for example "shop.api".
const modelled = model.softwareSystems
  .flatMap(({ containers = [] }) => containers)
  .map(({ properties }) => properties['structurizr.dsl.identifier'].split('.').at(-1));

const missing = services.filter((name) => !modelled.includes(name));
const stale = modelled.filter((name) => !services.includes(name));
missing.forEach((name) => console.error(`running but not in the diagram: ${name}`));
stale.forEach((name) => console.error(`in the diagram but not running: ${name}`));
process.exit(missing.length + stale.length ? 1 : 0);
