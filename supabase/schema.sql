create extension if not exists "uuid-ossp";

create table clients (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  address text,
  phone text,
  hourly_rate decimal(10, 2) not null default 0,
  latitude decimal(10, 7),
  longitude decimal(10, 7),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table services (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  default_rate decimal(10, 2) not null default 0,
  created_at timestamptz not null default now()
);

create table time_entries (
  id uuid primary key default uuid_generate_v4(),
  client_id uuid not null references clients(id) on delete cascade,
  service_id uuid references services(id) on delete set null,
  start_time timestamptz not null,
  end_time timestamptz,
  duration_minutes integer not null default 0,
  billable_minutes integer not null default 0,
  total_amount decimal(10, 2) not null default 0,
  notes text,
  pauses jsonb not null default '[]'::jsonb,
  travel_time_minutes integer not null default 0,
  expenses decimal(10, 2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table predefined_notes (
  id uuid primary key default uuid_generate_v4(),
  text text not null,
  created_at timestamptz not null default now()
);

create index idx_time_entries_client_id on time_entries(client_id);
create index idx_time_entries_service_id on time_entries(service_id);
create index idx_time_entries_start_time on time_entries(start_time desc);
create index idx_time_entries_client_start on time_entries(client_id, start_time desc);
create index idx_clients_name on clients(name);

create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger clients_updated_at
  before update on clients
  for each row execute function update_updated_at();

create trigger time_entries_updated_at
  before update on time_entries
  for each row execute function update_updated_at();

alter table clients enable row level security;
alter table services enable row level security;
alter table time_entries enable row level security;
alter table predefined_notes enable row level security;

create policy "Allow all access to clients" on clients for all using (true) with check (true);
create policy "Allow all access to services" on services for all using (true) with check (true);
create policy "Allow all access to time_entries" on time_entries for all using (true) with check (true);
create policy "Allow all access to predefined_notes" on predefined_notes for all using (true) with check (true);

insert into predefined_notes (text) values
  ('Regular session'),
  ('Initial consultation'),
  ('Follow-up visit'),
  ('Emergency call'),
  ('Phone consultation');

insert into services (name, default_rate) values
  ('Consultation', 100.00),
  ('Home Visit', 150.00),
  ('Emergency', 200.00),
  ('Phone Call', 75.00);
