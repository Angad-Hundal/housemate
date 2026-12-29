const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseCents,
  equalSplit,
  percentSplit,
  suggestPayments,
  formatCents,
} = require('../src/lib/money');

test('parses dollar text into integer cents', () => {
  assert.equal(parseCents('$10.01'), 1001);
  assert.equal(parseCents('10'), 1000);
  assert.equal(parseCents('10.001'), null);
  assert.equal(parseCents(''), null);
});

test('equal split distributes leftover cents to first selected people', () => {
  assert.deepEqual(equalSplit(1001, 2), [501, 500]);
  assert.deepEqual(equalSplit(1001, 3), [334, 334, 333]);
});

test('percent split floors and assigns remainder by largest remainder', () => {
  assert.deepEqual(percentSplit(1001, [50, 50]), [501, 500]);
  assert.deepEqual(percentSplit(1001, [34, 33, 33]), [341, 330, 330]);
  assert.equal(percentSplit(1001, [40, 40]), null);
});

test('suggestPayments conserves balances', () => {
  const payments = suggestPayments([
    { member_id: 'a', net_cents: -1000 },
    { member_id: 'b', net_cents: 3000 },
    { member_id: 'c', net_cents: -2000 },
  ]);
  assert.deepEqual(payments, [
    { from: 'a', to: 'b', cents: 1000 },
    { from: 'c', to: 'b', cents: 2000 },
  ]);
  assert.equal(formatCents(1001), '$10.01');
});
