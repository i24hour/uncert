-- One wallet per verified sign-in email. Entries made before this rule keep a null key.
alter table entries add column account_key text;
create unique index entries_account_key on entries (account_key);

-- google_sessions now also holds email sign-ins, which have no Google account id.
alter table google_sessions alter column google_sub drop not null;
create index google_sessions_email on google_sessions (email);

create table email_accounts (
  email text primary key,
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A code only works in the browser that asked for it: that browser holds the token behind token_hash.
create table email_codes (
  token_hash text primary key,
  email text not null,
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null
);

create table rate_limits (
  key text primary key,
  count integer not null,
  resets_at timestamptz not null
);
