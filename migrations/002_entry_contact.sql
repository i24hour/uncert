-- Legacy entries stay eligible without having to supply contact information.
alter table entries
  add column name text,
  add column email text,
  add column phone text;
