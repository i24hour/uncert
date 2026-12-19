'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { DatabaseSync } = require('node:sqlite');
const p = require('../src/payout');

function db() {
  const d = new DatabaseSync(':memory:');
  d.exec(`CREATE TABLE draws(round_start INTEGER PRIMARY KEY, winner_address TEXT, entry_count INTEGER,
          drawn_at INTEGER, proof TEXT, payout_tx TEXT, paid_at INTEGER)`);
  d.prepare('INSERT INTO draws VALUES (?,?,?,?,?,?,?)').run(3600, '0x' + 'a'.repeat(40), 5, 7200, null, null, null);
  d.prepare('INSERT INTO draws VALUES (?,?,?,?,?,?,?)').run(7200, '0x' + 'b'.repeat(40), 3, 10800, null, null, null);
  d.prepare('INSERT INTO draws VALUES (?,?,?,?,?,?,?)').run(10800, null, 0, 14400, null, null, null);
  return d;
}
const TX = '0x' + '1'.repeat(64);

test('validates tx hashes', () => {
  assert.ok(p.isTxHash(TX));
  assert.ok(!p.isTxHash('0x123'));
  assert.ok(!p.isTxHash('1'.repeat(66)));
});

test('lists pending and marks paid', () => {
  const d = db();
  assert.strictEqual(p.listPending(d).length, 2);
  const r = p.markPaid(d, 3600, TX.toUpperCase().replace('0X', '0x'), { now: 9999 });
  assert.strictEqual(r.payout_tx, TX);
  assert.strictEqual(r.explorer_url, 'https://bscscan.com/tx/' + TX);
  assert.strictEqual(p.listPending(d).length, 1);
  const row = d.prepare('SELECT * FROM draws WHERE round_start=3600').get();
  assert.deepStrictEqual(p.publicPayout(row), { status: 'paid', payout_tx: TX, paid_at: 9999, explorer_url: r.explorer_url });
});

test('rejects bad cases', () => {
  const d = db();
  assert.throws(() => p.markPaid(d, 1, TX), /no draw/);
  assert.throws(() => p.markPaid(d, 10800, TX), /no winner/);
  assert.throws(() => p.markPaid(d, 3600, 'nope'), /64 hex/);
  p.markPaid(d, 3600, TX);
  assert.throws(() => p.markPaid(d, 3600, '0x' + '2'.repeat(64)), /already marked/);
  assert.throws(() => p.markPaid(d, 7200, TX), /already recorded/);
  p.markPaid(d, 3600, '0x' + '2'.repeat(64), { force: true });
});

test('admin auth requires ADMIN_TOKEN', () => {
  delete process.env.ADMIN_TOKEN;
  assert.ok(!p.checkAdmin({ headers: { authorization: 'Bearer x' } }));
  process.env.ADMIN_TOKEN = 's3cret';
  assert.ok(p.checkAdmin({ headers: { authorization: 'Bearer s3cret' } }));
  assert.ok(!p.checkAdmin({ headers: { authorization: 'Bearer wrong' } }));
});
