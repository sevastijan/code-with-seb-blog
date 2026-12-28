# 2. Send e-mail inside the request

Date: 2026-03-10
Applies-to: apps/api/src/orders/**

## Status

Superseded by [3. Move slow work to a queue](0003-move-slow-work-to-a-queue.md)

## Context

There are few orders, and a queue is one more thing to run.

## Decision

The API sends the confirmation before it answers.

## Consequences

- Nothing extra to operate.
- An order takes as long as the slowest mail server.
