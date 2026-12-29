create table if not exists entries (
  id serial primary key,
  address text not null,
  address_normalized text not null unique,
  chain text not null,
  is_sample boolean not null default false,
  submitted_at timestamptz not null default now()
);

create table if not exists draws (
  id serial primary key,
  hour_start timestamptz not null unique,
  winner_entry_id integer references entries (id),
  winner_address text,
  winner_chain text,
  winner_is_sample boolean not null default false,
  skipped boolean not null default false,
  is_sample boolean not null default false,
  drawn_at timestamptz not null default now()
);

create index if not exists entries_submitted_at_idx on entries (submitted_at);
create index if not exists draws_hour_start_idx on draws (hour_start desc);
