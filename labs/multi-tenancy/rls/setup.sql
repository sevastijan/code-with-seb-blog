-- One table shared by 1,000 tenants. Tenant 1 is a large customer.
create role app login password 'lab';
create role owner_role login password 'lab';
create schema crm authorization owner_role;
set role owner_role;
set search_path = crm;

create table invoices (
  id bigint generated always as identity primary key,
  tenant_id int not null,
  number text not null unique,        -- a mistake on purpose: unique for all tenants
  email text not null,
  amount int not null
);
insert into invoices (tenant_id, number, email, amount)
  select case when g <= 500000 then 1 else 2 + g % 999 end, 'INV-' || g, 'User' || g || '@example.com', g % 1000
  from generate_series(1, 1000000) g;
create index on invoices (tenant_id);
create index on invoices (lower(email));
create view invoice_report as select tenant_id, number, amount from invoices;
create view invoice_report_safe with (security_invoker = true) as select tenant_id, number, amount from invoices;

alter table invoices enable row level security;
create policy tenant_only on invoices
  using (tenant_id = (select nullif(current_setting('app.tenant_id', true), '')::int));

grant usage on schema crm to app;
grant select, insert, update, delete on all tables in schema crm to app;
reset role;
alter role app set search_path = crm;
alter role owner_role set search_path = crm;
vacuum analyze crm.invoices;
