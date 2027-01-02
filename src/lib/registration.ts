// Resolve the inviter and save the entry in one statement. A stale link
// still allows registration. A duplicate cannot change its inviter.
export const REGISTER_SQL = `
  insert into entries (address, address_normalized, chain, is_sample, name, email, phone, referred_by, account_key)
  values ($1, $2, $3, false, $4, $5, $6, (
    select id from entries
    where referral_code = $7::uuid and not is_sample
      and chain in ('bnb', 'tron', 'solana', 'ethereum', 'evm')
      and address_normalized <> $2
  ), $8)
  on conflict (address_normalized) do update
    set address = excluded.address, chain = excluded.chain,
        name = excluded.name, email = excluded.email, phone = excluded.phone,
        referred_by = excluded.referred_by, referral_code = excluded.referral_code,
        account_key = excluded.account_key,
        submitted_at = excluded.submitted_at, is_sample = false
    where entries.is_sample
  returning referral_code`;

// Entries belonging to a signed-in email: registered by that account, or made before sign-in existed with the same email.
export const ACCOUNT_ENTRIES_SQL = `
  select id, address from entries
  where (account_key = $1 or lower(email) = lower($2))
    and not is_sample and chain in ('bnb', 'tron', 'solana', 'ethereum', 'evm')
  order by id desc`;
