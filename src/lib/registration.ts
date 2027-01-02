// Resolve the inviter and save the entry in one statement. A stale link
// still allows registration. A duplicate cannot change its inviter.
export const REGISTER_SQL = `
  insert into entries (address, address_normalized, chain, is_sample, name, email, phone, referred_by)
  values ($1, $2, $3, false, $4, $5, $6, (
    select id from entries
    where referral_code = $7::uuid and not is_sample
      and chain in ('bnb', 'tron', 'solana', 'ethereum', 'evm')
      and address_normalized <> $2
  ))
  on conflict (address_normalized) do update
    set address = excluded.address, chain = excluded.chain,
        name = excluded.name, email = excluded.email, phone = excluded.phone,
        referred_by = excluded.referred_by, referral_code = excluded.referral_code,
        submitted_at = excluded.submitted_at, is_sample = false
    where entries.is_sample
  returning referral_code`;
