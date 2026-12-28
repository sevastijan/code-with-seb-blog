DROP TABLE IF EXISTS payments, approvals, runs, orders;
CREATE TABLE orders (id text PRIMARY KEY, total int NOT NULL, status text NOT NULL);
-- Stands in for a payment provider that remembers keys.
CREATE TABLE payments (id serial PRIMARY KEY, key text UNIQUE, order_id text NOT NULL, amount int NOT NULL);
-- The whole state of an agent: the messages, and the results of the current round that are ready.
CREATE TABLE runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  messages jsonb NOT NULL,
  results jsonb NOT NULL DEFAULT '[]',
  status text NOT NULL DEFAULT 'waiting'
);
CREATE TABLE approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES runs,
  call_id text NOT NULL,
  tool text NOT NULL,
  input jsonb NOT NULL,
  shown jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'done', 'stale')),
  expires_at timestamptz NOT NULL,
  decided_by text,
  result text,
  UNIQUE (run_id, call_id)
);
