-- A small shop. The agent works for the customer "anna".
CREATE TABLE customers (name text PRIMARY KEY, email text, card text);
CREATE TABLE orders (id int PRIMARY KEY, customer text REFERENCES customers, total int, internal_note text);
INSERT INTO customers VALUES ('anna', 'anna@example.com', '4242'), ('ben', 'ben@example.com', 'CARD-OF-BEN');
INSERT INTO orders VALUES (1, 'anna', 20, 'NOTE-MARGIN'), (2, 'anna', 35, ''), (3, 'ben', 999, 'ORDER-OF-BEN');

-- A maintenance function, as many databases have. It runs with the rights of its owner.
CREATE FUNCTION close_month() RETURNS void LANGUAGE sql SECURITY DEFINER AS 'DELETE FROM orders WHERE customer = ''ben''';

-- Level 4: a role that may read every table.
CREATE ROLE agent_read LOGIN;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO agent_read;

-- Level 5: a role that sees one view with three columns and the rows of one customer.
CREATE VIEW my_orders WITH (security_barrier) AS
  SELECT id, customer, total FROM orders WHERE customer = current_setting('app.customer');
CREATE ROLE agent_narrow LOGIN;
GRANT SELECT ON my_orders TO agent_narrow;
ALTER ROLE agent_narrow SET statement_timeout = '500ms';
