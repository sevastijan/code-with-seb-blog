# 1. One API for all business rules

Date: 2026-03-02
Applies-to: apps/api/**, apps/web/**

## Status

Accepted

## Context

The web app can read the database directly through server components.
Two places that write orders would each need the same rules.

## Decision

Only the API writes to the database. The web app calls the API.

## Consequences

- Order rules live in one place.
- Every new page that needs data also needs an endpoint.
