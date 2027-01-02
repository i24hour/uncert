-- Volatile default gives every existing row its own code as well.
alter table entries
  add column referral_code uuid not null default gen_random_uuid() unique,
  add column referred_by integer references entries(id) on delete set null,
  add constraint no_self_referral check (referred_by <> id);

create index entries_referred_by_idx on entries (referred_by) where referred_by is not null;

-- Derive totals from successful registrations so retries cannot inflate them.
create view referral_totals as
select owner.id, owner.address, owner.chain, owner.referral_code,
       count(invitee.id)::int as referral_count
from entries owner
left join entries invitee on invitee.referred_by = owner.id and not invitee.is_sample
where not owner.is_sample
group by owner.id;
