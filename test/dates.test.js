import { test } from 'node:test';
import assert from 'node:assert/strict';
import { iso, parse, plus, dueFor, LAST_STAGE } from '../src/dates.js';

test('iso uses the local calendar date', () => {
  assert.equal(iso(new Date(2027, 0, 5)), '2027-01-05');
  // Late evening must not roll over to the next day (as toISOString can).
  assert.equal(iso(new Date(2027, 11, 31, 23, 59)), '2027-12-31');
  assert.equal(iso(new Date(2027, 0, 1, 0, 0)), '2027-01-01');
});

test('parse and iso round-trip', () => {
  for (const d of ['2027-01-01', '2028-02-29', '2027-12-31']) {
    assert.equal(iso(parse(d)), d);
  }
});

test('parse rejects malformed and impossible dates', () => {
  assert.throws(() => parse('2027-1-5'));
  assert.throws(() => parse('2027-02-30'));
  assert.throws(() => parse('2027-02-29'));
  assert.throws(() => parse(''));
});

test('plus adds days across month and year ends', () => {
  assert.equal(plus('2027-01-31', { days: 1 }), '2027-02-01');
  assert.equal(plus('2027-12-29', { days: 3 }), '2028-01-01');
  assert.equal(plus('2028-02-28', { days: 1 }), '2028-02-29');
  assert.equal(plus('2027-02-28', { days: 1 }), '2027-03-01');
});

test('plus crosses daylight-saving changes without shifting the day', () => {
  // US and EU DST changes in March and in Oct/Nov.
  assert.equal(plus('2027-03-13', { days: 1 }), '2027-03-14');
  assert.equal(plus('2027-03-27', { days: 7 }), '2027-04-03');
  assert.equal(plus('2027-10-30', { days: 3 }), '2027-11-02');
});

test('plus a month keeps the day, or clamps to the month end', () => {
  assert.equal(plus('2027-01-16', { months: 1 }), '2027-02-16');
  assert.equal(plus('2027-01-31', { months: 1 }), '2027-02-28');
  assert.equal(plus('2028-01-31', { months: 1 }), '2028-02-29');
  assert.equal(plus('2027-03-31', { months: 1 }), '2027-04-30');
  assert.equal(plus('2027-08-31', { months: 1 }), '2027-09-30');
  assert.equal(plus('2027-12-31', { months: 1 }), '2028-01-31');
  assert.equal(plus('2027-02-28', { months: 1 }), '2027-03-28');
});

test('dueFor walks the fixed steps: 1 day, 3 days, 1 week, 1 month', () => {
  assert.equal(dueFor(0, '2027-01-16'), '2027-01-17');
  assert.equal(dueFor(1, '2027-01-16'), '2027-01-19');
  assert.equal(dueFor(2, '2027-01-16'), '2027-01-23');
  assert.equal(dueFor(3, '2027-01-16'), '2027-02-16');
});

test('dueFor returns null once the user must pick the date', () => {
  assert.equal(LAST_STAGE, 4);
  assert.equal(dueFor(4, '2027-01-16'), null);
});

test('a full schedule with a late review counts from the review day', () => {
  // Studied Jan 16; each review is done on the day it is due, except one late.
  let last = '2027-01-16';
  let due = dueFor(0, last);
  assert.equal(due, '2027-01-17');

  last = due; // reviewed on time
  due = dueFor(1, last);
  assert.equal(due, '2027-01-20');

  last = '2027-01-25'; // reviewed 5 days late
  due = dueFor(2, last);
  assert.equal(due, '2027-02-01'); // 1 week from Jan 25, not from Jan 20

  last = '2027-01-31'; // reviewed early, on a month's last day
  due = dueFor(3, last);
  assert.equal(due, '2027-02-28');

  assert.equal(dueFor(4, due), null);
});
