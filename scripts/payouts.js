#!/usr/bin/env node
'use strict';
// Owner CLI for recording payouts.
//   node scripts/payouts.js pending
//   node scripts/payouts.js paid <round_start> <tx_hash> [--force]
// Uses DB_PATH (default ./data/uncert.db).
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const { listPending, markPaid } = require('../src/payout');

const db = new DatabaseSync(process.env.DB_PATH || path.join(__dirname, '..', 'data', 'uncert.db'));
const [cmd, ...args] = process.argv.slice(2);

try {
  if (cmd === 'pending') {
    const rows = listPending(db);
    if (!rows.length) console.log('No unpaid winners.');
    for (const r of rows) console.log(`${r.round_start}  ${new Date(r.round_start * 1000).toISOString()}  ${r.winner_address}`);
  } else if (cmd === 'paid' && args.length >= 2) {
    const r = markPaid(db, args[0], args[1], { force: args.includes('--force') });
    console.log(`Recorded round ${r.round_start} paid to ${r.winner_address}: ${r.explorer_url}`);
  } else {
    console.log('Usage:\n  node scripts/payouts.js pending\n  node scripts/payouts.js paid <round_start> <tx_hash> [--force]');
    process.exitCode = 1;
  }
} catch (e) {
  console.error('Error:', e.message);
  process.exitCode = 1;
}
