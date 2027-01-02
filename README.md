# Uncertainty

A public hourly draw. Visitors submit a BNB Smart Chain, TRON, Solana, or Ethereum public address. Each clock hour, one address in the pool is selected and a $1 award is recorded on the site.

No wallet connection, signature, private key, or seed phrase is requested. No cryptocurrency is sent.

## Local development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Local data is stored in `.pglite/`.

Early entries are open. The first draw is 5 January 2027 at midnight IST (4 January at 18:30 UTC), followed by hourly draws. Each distinct address entered before the hourly cutoff has an equal chance every hour, except that an address can win only once in any 24 hours: after a win it sits out the next 23 draws. An hour with no eligible address is skipped. This is per address, not per person. The first state request or entry after the cutoff settles outstanding hours using Node’s crypto.randomInt. Demo records are excluded.

## Persistence

Each entry stores its public address and selected network in `entries.address` and `entries.chain` (bnb, tron, solana, ethereum). Legacy evm rows count as Ethereum. Bitcoin rows remain stored but are excluded from the pool.

`cursor-app.json` declares Postgres. The app uses `DATABASE_URL` when it is set, and PGlite otherwise.

## Referrals

Each existing and new wallet has its own public link. Open **Invite friends** to
retrieve it with a registered address. The most recent well-formed `?ref=` link
is remembered in that tab until successful registration. Invalid or unknown codes
give no credit. The database records the direct inviter in `entries.referred_by`.
Totals count new wallet registrations, not clicks or verified people. One person
can register more than one wallet. Referral totals have no effect on winner selection.

Run this read-only report in Neon to see who brought in registrations, including
wallets with zero referrals. Names are only available in the database.

```sql
select e.name, r.address, r.chain, r.referral_count
from referral_totals r join entries e on e.id = r.id
order by r.referral_count desc, r.id;
```

## Optional Google sign-in

In [Google Auth Platform](https://console.cloud.google.com/auth/clients), create a Web application client. Add `https://www.uncert.in` and `https://uncert.in` as authorized JavaScript origins. Use `http://localhost:3000` for development. Publish the consent screen for public use when ready.

Vercel Production defaults to the public Uncertainty web client ID. Override it with `GOOGLE_CLIENT_ID` or set the variable to an empty string to hide sign-in. Local and preview deployments require an explicit ID to enable login. The Google Identity Services popup requires no client secret or redirect URI.

The server verifies Google tokens and creates a seven-day session with an opaque HTTP-only cookie. Sign-out revokes it. Gmail and Workspace users see read-only public profiles matching their verified email. When Google sign-in is enabled, new entries use the verified session email. Older guest entries could use any email address, so matching by email must never authorize wallet changes or payouts.
