// Entries that can win the draw for the hour starting at $1: entered before the hour ends, and no win in the
// previous 24 hours. An address that wins at 10:00 can next win the 10:00 draw a day later.
export const ELIGIBLE_ENTRIES_SQL = `
  select e.id, e.address, e.chain, e.is_sample, e.submitted_at
  from entries e
  where e.is_sample = false
    and e.submitted_at < $1::timestamptz + interval '1 hour'
    and not exists (
      select 1 from draws d
      where d.winner_entry_id = e.id
        and d.hour_start > $1::timestamptz - interval '24 hours'
        and d.hour_start < $1::timestamptz
    )
  order by e.id`;
