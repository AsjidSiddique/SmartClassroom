-- paste everything into Supabase > SQL Editor and press Run
create table if not exists kv (
  key text primary key,
  value jsonb not null
);

create table if not exists users (
  username text primary key,
  pass text not null,
  role text not null check (role in ('admin','student')),
  email text default ''
);

create table if not exists logs (
  id bigint generated always as identity primary key,
  at timestamptz default now(),
  username text,
  role text,
  action text
);

-- only the server (secret key) can reach these tables
alter table kv enable row level security;
alter table users enable row level security;
alter table logs enable row level security;
grant select, insert, update, delete on kv, users, logs to service_role;
