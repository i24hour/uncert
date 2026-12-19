'use strict';
// Payout recording for Uncertainty.
//
// Sending the $1 is a MANUAL step: the owner sends it from their own wallet
// on BNB Smart Chain (BEP20), then records the transaction hash here.
// This module never holds or asks for a private key, and none belongs in the repo.

const crypto = require('node:crypto');

const TX_HASH_RE = /^0x[0-9a-fA-F]{64}$/;
const EXPLORER_TX = process.env.EXPLORER_TX_URL || 'https://bscscan.com/tx/';

function isTxHash(s) {
  return typeof s === 'string' && TX_HASH_RE.test(s.trim());
}

function explorerUrl(tx) {
  return tx ? EXPLORER_TX + tx : null;
}

// Draws that have a winner but no recorded payout yet, oldest first.
function listPending(db) {
  return db
    .prepare(
      `SELECT round_start, winner_address, entry_count, drawn_at
         FROM draws
        WHERE winner_address IS NOT NULL AND payout_tx IS NULL
        ORDER BY round_start ASC`
    )
    .all();
}

// Record that the winner of `roundStart` was paid in transaction `tx`.
// Throws on a bad hash, unknown round, round without winner, already-paid
// round (unless force), or a tx hash already used for another round.
function markPaid(db, roundStart, tx, { force = false, now = Math.floor(Date.now() / 1000) } = {}) {
  roundStart = Number(roundStart);
  if (!Number.isInteger(roundStart)) throw new PayoutError('round_start must be an integer (unix seconds)', 400);
  if (!isTxHash(tx)) throw new PayoutError('tx must be 0x followed by 64 hex characters', 400);
  tx = tx.trim().toLowerCase();

  const draw = db.prepare('SELECT * FROM draws WHERE round_start = ?').get(roundStart);
  if (!draw) throw new PayoutError('no draw for that round', 404);
  if (!draw.winner_address) throw new PayoutError('that round has no winner', 409);
  if (draw.payout_tx && !force) throw new PayoutError('round already marked paid', 409);

  const reused = db
    .prepare('SELECT round_start FROM draws WHERE payout_tx = ? AND round_start != ?')
    .get(tx, roundStart);
  if (reused) throw new PayoutError(`tx already recorded for round ${reused.round_start}`, 409);

  db.prepare('UPDATE draws SET payout_tx = ?, paid_at = ? WHERE round_start = ?').run(tx, now, roundStart);
  return { round_start: roundStart, winner_address: draw.winner_address, payout_tx: tx, paid_at: now, explorer_url: explorerUrl(tx) };
}

// Shape a draws row for the public winners list.
function publicPayout(row) {
  return {
    status: row.payout_tx ? 'paid' : 'pending',
    payout_tx: row.payout_tx || null,
    paid_at: row.paid_at || null,
    explorer_url: explorerUrl(row.payout_tx),
  };
}

class PayoutError extends Error {
  constructor(msg, status) {
    super(msg);
    this.status = status;
  }
}

// Constant-time check of a "Bearer <token>" header against ADMIN_TOKEN.
// With ADMIN_TOKEN unset, admin routes are disabled.
function checkAdmin(req) {
  const want = process.env.ADMIN_TOKEN;
  if (!want) return false;
  const got = String(req.headers['authorization'] || '').replace(/^Bearer\s+/i, '');
  const a = crypto.createHash('sha256').update(got).digest();
  const b = crypto.createHash('sha256').update(want).digest();
  return crypto.timingSafeEqual(a, b);
}

// Optional HTTP handler for node:http servers. Returns true if it handled the request.
//   GET  /api/admin/payouts/pending
//   POST /api/admin/payouts  {"round_start": 1766124000, "tx": "0x..."}
async function handleAdmin(db, req, res) {
  const url = new URL(req.url, 'http://x');
  if (!url.pathname.startsWith('/api/admin/payouts')) return false;
  const send = (status, body) => {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  if (!checkAdmin(req)) return send(401, { error: 'unauthorized' }), true;

  if (req.method === 'GET' && url.pathname === '/api/admin/payouts/pending') {
    return send(200, { pending: listPending(db) }), true;
  }
  if (req.method === 'POST' && url.pathname === '/api/admin/payouts') {
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 4096) return send(413, { error: 'body too large' }), true;
    }
    let body;
    try { body = JSON.parse(raw || '{}'); } catch { return send(400, { error: 'invalid JSON' }), true; }
    try {
      return send(200, markPaid(db, body.round_start, body.tx, { force: body.force === true })), true;
    } catch (e) {
      return send(e.status || 500, { error: e.message }), true;
    }
  }
  return send(404, { error: 'not found' }), true;
}

module.exports = { isTxHash, explorerUrl, listPending, markPaid, publicPayout, checkAdmin, handleAdmin, PayoutError };
