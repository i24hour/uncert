create table google_sessions (
  token_hash text primary key,
  google_sub text not null,
  email text not null,
  display_name text not null,
  expires_at timestamptz not null
);
create index google_sessions_expiry on google_sessions (expires_at);
