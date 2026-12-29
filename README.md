# Uncertainty

A public hourly draw. Visitors submit a Bitcoin, Ethereum, or Solana public address. Each clock hour, one address in the pool is selected and a $1 award is recorded on the site.

No wallet connection, signature, private key, or seed phrase is requested. No cryptocurrency is sent.

## Local development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Local data is stored in `.pglite/`.

Sample addresses and a few past winners are seeded on first load and labeled in the UI.

## Persistence

`cursor-app.json` declares Postgres. The app uses `DATABASE_URL` when it is set, and PGlite otherwise.
