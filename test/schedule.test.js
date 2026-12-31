import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  newTopic, review, setDue, restart, rename, sectionOf, dueCount, problemWith,
} from '../src/schedule.js';

test('a new topic is due one day after it was studied', () => {
  assert.deepEqual(newTopic('t1', 'Cell respiration', '2027-01-16'), {
    id: 't1', name: 'Cell respiration', last: '2027-01-16', stage: 0, due: '2027-01-17',
  });
});

test('reviewing walks 3 days, 1 week, 1 month, then asks for a date', () => {
  let t = newTopic('t1', 'Topic', '2027-01-16');
  t = review(t, '2027-01-17');
  assert.deepEqual([t.stage, t.last, t.due], [1, '2027-01-17', '2027-01-20']);
  t = review(t, '2027-01-20');
  assert.deepEqual([t.stage, t.due], [2, '2027-01-27']);
  t = review(t, '2027-01-27');
  assert.deepEqual([t.stage, t.due], [3, '2027-02-27']);
  t = review(t, '2027-02-27');
  assert.deepEqual([t.stage, t.due], [4, null]);
});

test('a late review counts from the day it was done', () => {
  const t = review({ id: 'a', name: 'A', last: '2027-01-01', stage: 1, due: '2027-01-04' }, '2027-01-10');
  assert.equal(t.due, '2027-01-17');
});

test('after the fixed steps, every review asks for a new date', () => {
  let t = { id: 'a', name: 'A', last: '2027-01-01', stage: 4, due: null };
  t = setDue(t, '2027-04-01');
  assert.equal(sectionOf(t, '2027-03-31'), 'later');
  assert.equal(sectionOf(t, '2027-04-01'), 'due');
  t = review(t, '2027-04-02');
  assert.deepEqual([t.stage, t.last, t.due], [4, '2027-04-02', null]);
  assert.equal(sectionOf(t, '2027-04-02'), 'pick');
});

test('restart goes back to the 1-day step from today', () => {
  const t = restart({ id: 'a', name: 'A', last: '2027-01-01', stage: 3, due: '2027-02-01' }, '2027-01-20');
  assert.deepEqual([t.stage, t.last, t.due], [0, '2027-01-20', '2027-01-21']);
});

test('actions do not change the original topic', () => {
  const t = newTopic('t1', 'A', '2027-01-16');
  const copy = { ...t };
  review(t, '2027-01-17');
  restart(t, '2027-01-17');
  setDue(t, '2027-02-01');
  rename(t, 'B');
  assert.deepEqual(t, copy);
});

test('sections and due count', () => {
  const today = '2027-01-20';
  const topics = [
    { id: 'a', name: 'A', last: '2027-01-10', stage: 1, due: '2027-01-13' },
    { id: 'b', name: 'B', last: '2027-01-19', stage: 0, due: '2027-01-20' },
    { id: 'c', name: 'C', last: '2027-01-19', stage: 4, due: null },
    { id: 'd', name: 'D', last: '2027-01-19', stage: 1, due: '2027-01-22' },
  ];
  assert.deepEqual(topics.map((t) => sectionOf(t, today)), ['due', 'due', 'pick', 'later']);
  assert.equal(dueCount(topics, today), 2);
});

test('problemWith accepts good data and names bad data', () => {
  assert.equal(problemWith([]), null);
  assert.equal(problemWith([newTopic('t1', 'A', '2027-01-16')]), null);
  assert.match(problemWith({}), /list/);
  assert.match(problemWith([{ id: 't1', name: 'A', last: '2027-1-16', stage: 0, due: null }]), /last/);
  assert.match(problemWith([{ id: 't1', name: 'A', last: '2027-01-16', stage: 5, due: null }]), /stage/);
  const t = newTopic('t1', 'A', '2027-01-16');
  assert.match(problemWith([t, t]), /repeats/);
});
