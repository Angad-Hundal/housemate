const test = require('node:test');
const assert = require('node:assert/strict');
const { nextRotationMember, nextDueDate } = require('../src/lib/chores');

test('rotation skips away and departed people', () => {
  assert.equal(
    nextRotationMember(['a', 'b', 'c'], 'a', ['a', 'b', 'c'], ['b']),
    'c',
  );
  assert.equal(
    nextRotationMember(['a', 'b'], 'a', ['b']),
    'b',
  );
});

test('one-person rotation stays assigned', () => {
  assert.equal(nextRotationMember(['a'], null, ['a']), 'a');
  assert.equal(nextRotationMember(['a'], 'a', ['a']), 'a');
});

test('late completion schedules after the late date or tomorrow', () => {
  assert.equal(
    nextDueDate('2026-01-10', 7, new Date('2026-01-20T12:00:00Z')),
    '2026-01-21',
  );
  assert.equal(
    nextDueDate('2026-12-28', 7, new Date('2026-12-28T12:00:00Z')),
    '2027-01-04',
  );
  assert.equal(nextDueDate('2026-12-28', null), null);
});
