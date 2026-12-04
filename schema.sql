-- =====================================================================
-- Dugenio-Nadela Accounting & Bookkeeping System — Supabase schema
-- Staff-only. Run in the Supabase SQL editor (or as a migration).
-- =====================================================================

-- ---------- Enums ----------
create type staff_role      as enum ('admin', 'accountant', 'staff');
create type client_type     as enum ('individual', 'sole_proprietor', 'partnership', 'corporation', 'cooperative', 'other');
create type engagement_status as enum ('new', 'in_progress', 'waiting_on_client', 'waiting_on_agency', 'completed', 'cancelled');
create type account_type    as enum ('asset', 'liability', 'equity', 'revenue', 'expense');
create type entry_status    as enum ('draft', 'posted', 'void');
create type filing_status   as enum ('pending', 'prepared', 'filed', 'paid', 'overdue');
create type invoice_status  as enum ('draft', 'sent', 'partial', 'paid', 'void');

-- ---------- Helpers ----------
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- Staff profiles (linked to Supabase Auth) ----------
create table profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null,
  role        staff_role not null default 'staff',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger trg_profiles_updated before update on profiles
  for each row execute function set_updated_at();

-- Auto-create a profile when a staff user is added in Supabase Auth
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Role helpers used by RLS
create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and is_active);
$$;
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and is_active and role = 'admin');
$$;

-- ---------- Clients ----------
create table clients (
  id             uuid primary key default gen_random_uuid(),
  client_type    client_type not null default 'individual',
  name           text not null,                 -- person or registered business name
  trade_name     text,
  tin            text,                          -- Tax Identification Number
  contact_person text,
  email          text,
  phone          text,
  address        text,
  notes          text,
  is_active      boolean not null default true,
  created_by     uuid references profiles(id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index on clients (name);
create trigger trg_clients_updated before update on clients
  for each row execute function set_updated_at();

-- ---------- Service catalog (seeded from the firm's service list) ----------
create table service_types (
  id          serial primary key,
  code        text unique not null,
  name        text not null,
  category    text not null,
  description text,
  is_active   boolean not null default true
);

insert into service_types (code, name, category) values
  ('BOOKKEEPING',   'Bookkeeping',                                          'Accounting'),
  ('TAX_FILING',    'Tax Filing',                                           'Tax'),
  ('ITR_PREP',      'Income Tax Preparation',                               'Tax'),
  ('FS_PREP',       'Financial Statement Preparation',                      'Accounting'),
  ('REG_BIR',       'BIR Registration / Update / Amendment',                'Registration'),
  ('REG_DTI',       'DTI Registration / Update / Amendment',                'Registration'),
  ('REG_CDA',       'CDA Registration / Update / Amendment',                'Registration'),
  ('REG_SEC',       'SEC Registration / Update / Amendment',                'Registration'),
  ('ATP',           'Authority to Print (invoices, books of accounts)',     'Registration'),
  ('BOOKS_REG',     'Books of Accounts Registration',                       'Registration'),
  ('PERMIT_BIZ',    'Business / Mayor''s Permit',                           'Permits'),
  ('PERMIT_LOCAL',  'Other Local Permits (Occupancy, Sanitary, Fire)',      'Permits'),
  ('REG_SSS',       'SSS Registration and Remittances',                     'Government Contributions'),
  ('REG_PHILHEALTH','PhilHealth Registration and Remittances',              'Government Contributions'),
  ('REG_PAGIBIG',   'Pag-ibig Registration and Remittances',                'Government Contributions'),
  ('PHILGEPS',      'PhilGEPS Registration',                                'Bidding'),
  ('EFPS',          'EFPS Registration',                                    'Bidding'),
  ('TAX_CLEARANCE', 'Tax Clearance (Bidding / Final Settlement)',           'Bidding'),
  ('CONSULTANCY',   'Consultancy & Other Related Accounting Services',      'Consultancy');

-- ---------- Engagements (a service being done for a client) ----------
create table engagements (
  id              uuid primary key default gen_random_uuid(),
  client_id       uuid not null references clients(id) on delete cascade,
  service_type_id int  not null references service_types(id),
  title           text,
  status          engagement_status not null default 'new',
  assigned_to     uuid references profiles(id),
  start_date      date default current_date,
  due_date        date,
  completed_at    timestamptz,
  fee_amount      numeric(14,2),
  notes           text,
  created_by      uuid references profiles(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index on engagements (client_id);
create index on engagements (status, due_date);
create trigger trg_engagements_updated before update on engagements
  for each row execute function set_updated_at();

create table engagement_steps (
  id            uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references engagements(id) on delete cascade,
  position      int  not null default 0,
  title         text not null,
  is_done       boolean not null default false,
  done_at       timestamptz,
  done_by       uuid references profiles(id)
);
create index on engagement_steps (engagement_id, position);

-- ---------- Documents (metadata; files live in Supabase Storage) ----------
create table documents (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references clients(id) on delete cascade,
  engagement_id uuid references engagements(id) on delete set null,
  name          text not null,
  storage_path  text not null,            -- path inside the 'client-documents' bucket
  mime_type     text,
  size_bytes    bigint,
  uploaded_by   uuid references profiles(id),
  created_at    timestamptz not null default now()
);
create index on documents (client_id);

-- ---------- Tax filings ----------
create table tax_filings (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references clients(id) on delete cascade,
  engagement_id uuid references engagements(id) on delete set null,
  form_code     text not null,            -- e.g. 2551Q, 1701, 1702, 2550Q
  period_label  text not null,            -- e.g. 'Q3 2026', 'FY 2026'
  due_date      date not null,
  status        filing_status not null default 'pending',
  amount_due    numeric(14,2) default 0,
  filed_on      date,
  reference_no  text,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index on tax_filings (client_id, due_date);
create index on tax_filings (status, due_date);
create trigger trg_tax_filings_updated before update on tax_filings
  for each row execute function set_updated_at();

-- ---------- Bookkeeping: chart of accounts + double-entry journal ----------
-- Each client has their own books.
create table accounts (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references clients(id) on delete cascade,
  code        text not null,
  name        text not null,
  type        account_type not null,
  parent_id   uuid references accounts(id),
  is_active   boolean not null default true,
  unique (client_id, code)
);

create table journal_entries (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references clients(id) on delete cascade,
  entry_date  date not null default current_date,
  reference   text,
  memo        text,
  status      entry_status not null default 'draft',
  created_by  uuid references profiles(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on journal_entries (client_id, entry_date);
create trigger trg_journal_entries_updated before update on journal_entries
  for each row execute function set_updated_at();

create table journal_lines (
  id          uuid primary key default gen_random_uuid(),
  entry_id    uuid not null references journal_entries(id) on delete cascade,
  account_id  uuid not null references accounts(id),
  debit       numeric(14,2) not null default 0 check (debit  >= 0),
  credit      numeric(14,2) not null default 0 check (credit >= 0),
  description text,
  check ((debit = 0) <> (credit = 0))     -- a line is either a debit or a credit
);
create index on journal_lines (entry_id);
create index on journal_lines (account_id);

-- An entry can only be posted when debits = credits and it has 2+ lines
create or replace function enforce_balanced_entry() returns trigger
language plpgsql as $$
declare
  d numeric; c numeric; n int;
begin
  if new.status = 'posted' and (tg_op = 'INSERT' or old.status is distinct from 'posted') then
    select coalesce(sum(debit),0), coalesce(sum(credit),0), count(*)
      into d, c, n from journal_lines where entry_id = new.id;
    if n < 2 or d <> c then
      raise exception 'Journal entry must have at least 2 lines and balanced debits/credits (debits %, credits %)', d, c;
    end if;
  end if;
  return new;
end $$;
create trigger trg_enforce_balanced before insert or update on journal_entries
  for each row execute function enforce_balanced_entry();

-- Trial balance for one client (posted entries only)
create or replace view trial_balance as
select
  a.client_id,
  a.id   as account_id,
  a.code,
  a.name,
  a.type,
  coalesce(sum(l.debit),  0) as total_debit,
  coalesce(sum(l.credit), 0) as total_credit,
  coalesce(sum(l.debit),0) - coalesce(sum(l.credit),0) as balance
from accounts a
left join journal_lines l   on l.account_id = a.id
left join journal_entries e on e.id = l.entry_id and e.status = 'posted'
where e.id is not null or l.id is null
group by a.client_id, a.id, a.code, a.name, a.type;

-- ---------- Billing (the firm's own fees) ----------
create table invoices (
  id            uuid primary key default gen_random_uuid(),
  invoice_no    text unique not null,
  client_id     uuid not null references clients(id),
  engagement_id uuid references engagements(id) on delete set null,
  issue_date    date not null default current_date,
  due_date      date,
  description   text,
  amount        numeric(14,2) not null check (amount >= 0),
  status        invoice_status not null default 'draft',
  created_by    uuid references profiles(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index on invoices (client_id);
create trigger trg_invoices_updated before update on invoices
  for each row execute function set_updated_at();

create table payments (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references invoices(id) on delete cascade,
  paid_on     date not null default current_date,
  amount      numeric(14,2) not null check (amount > 0),
  method      text,                         -- cash, bank, GCash, etc.
  reference   text,
  recorded_by uuid references profiles(id),
  created_at  timestamptz not null default now()
);
create index on payments (invoice_id);

-- Keep invoice status in sync with payments
create or replace function sync_invoice_status() returns trigger
language plpgsql as $$
declare
  inv uuid := coalesce(new.invoice_id, old.invoice_id);
  total numeric; paid numeric;
begin
  select amount into total from invoices where id = inv;
  select coalesce(sum(amount),0) into paid from payments where invoice_id = inv;
  update invoices
     set status = case
       when status = 'void' then 'void'::invoice_status
       when paid >= total and total > 0 then 'paid'::invoice_status
       when paid > 0 then 'partial'::invoice_status
       else 'sent'::invoice_status end
   where id = inv;
  return null;
end $$;
create trigger trg_payments_sync after insert or update or delete on payments
  for each row execute function sync_invoice_status();

-- =====================================================================
-- Row Level Security — staff-only
-- Any active staff member can work with data; only admins manage staff
-- and delete clients.
-- =====================================================================
alter table profiles          enable row level security;
alter table clients           enable row level security;
alter table service_types     enable row level security;
alter table engagements       enable row level security;
alter table engagement_steps  enable row level security;
alter table documents         enable row level security;
alter table tax_filings       enable row level security;
alter table accounts          enable row level security;
alter table journal_entries   enable row level security;
alter table journal_lines     enable row level security;
alter table invoices          enable row level security;
alter table payments          enable row level security;

-- profiles
create policy "staff read profiles"  on profiles for select using (is_staff());
create policy "admin manage profiles" on profiles for all    using (is_admin()) with check (is_admin());

-- service catalog: staff read, admin edit
create policy "staff read services"  on service_types for select using (is_staff());
create policy "admin edit services"  on service_types for all    using (is_admin()) with check (is_admin());

-- generic staff read/write policies
do $$
declare t text;
begin
  foreach t in array array[
    'engagements','engagement_steps','documents','tax_filings',
    'accounts','journal_entries','journal_lines','invoices','payments'
  ] loop
    execute format('create policy "staff all %1$s" on %1$I for all using (is_staff()) with check (is_staff())', t);
  end loop;
end $$;

-- clients: staff read/write, only admins delete
create policy "staff read clients"   on clients for select using (is_staff());
create policy "staff insert clients" on clients for insert with check (is_staff());
create policy "staff update clients" on clients for update using (is_staff()) with check (is_staff());
create policy "admin delete clients" on clients for delete using (is_admin());

-- =====================================================================
-- Storage bucket for client documents (private)
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('client-documents', 'client-documents', false)
on conflict (id) do nothing;

create policy "staff read client docs" on storage.objects
  for select using (bucket_id = 'client-documents' and is_staff());
create policy "staff upload client docs" on storage.objects
  for insert with check (bucket_id = 'client-documents' and is_staff());
create policy "staff update client docs" on storage.objects
  for update using (bucket_id = 'client-documents' and is_staff());
create policy "admin delete client docs" on storage.objects
  for delete using (bucket_id = 'client-documents' and is_admin());

-- =====================================================================
-- After running: create your first user in Authentication > Users, then
-- make yourself admin:
--   update profiles set role = 'admin' where id = '<your-auth-user-uuid>';
-- =====================================================================
