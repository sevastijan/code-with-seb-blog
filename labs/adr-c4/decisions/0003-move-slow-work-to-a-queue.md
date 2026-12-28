# 3. Move slow work to a queue

Date: 2026-08-17
Applies-to: apps/api/src/orders/**, apps/worker/**
Review-when: more than one team adds job types, or we need to replay jobs older than a day

## Status

Accepted

Supersedes [2. Send e-mail inside the request](0002-send-email-inside-the-request.md)

## Context

Ordering waits for the mail server and for the courier. When either is
slow, buyers see a spinner and press the button twice.

We already run Redis for sessions. Nobody on the team has operated Kafka.

## Decision

The API adds a job to a Redis stream and answers at once. A worker sends
the e-mail and books the courier.

We looked at two other options:

- **BullMQ:** less code, but it owns the data layout, and the reporting
  service is written in Python.
- **Kafka:** keeps history for replay. We do not need that today, and it
  would be the largest system we run.

## Consequences

- A slow mail server no longer blocks an order.
- A job can run twice, so every handler has to be idempotent.
- Redis now holds data we cannot lose, so it needs persistence and backups.
- An order can exist for a few seconds before its e-mail is sent.
