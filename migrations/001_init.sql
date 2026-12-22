create table if not exists boards (
  id text primary key,
  body jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists photos (
  id text primary key,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists app_keys (
  name text primary key,
  value text not null
);
