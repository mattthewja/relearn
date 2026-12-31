import { expect, test } from 'vitest';
import { hasReached, isTimeOfDay, minutesOf, parseTimeOfDay } from '../../src/domain/timeOfDay';

test('accepts 24-hour HH:MM and rejects anything else', () => {
  for (const ok of ['00:00', '09:00', '13:05', '23:59']) expect(isTimeOfDay(ok)).toBe(true);
  for (const bad of ['9:00', '24:00', '12:60', '12:5', '', '09:00:00', 'noon', 900]) {
    expect(isTimeOfDay(bad)).toBe(false);
  }
  expect(() => parseTimeOfDay('25:00')).toThrow();
});

test('minutesOf counts from local midnight', () => {
  expect(minutesOf(parseTimeOfDay('00:00'))).toBe(0);
  expect(minutesOf(parseTimeOfDay('09:30'))).toBe(570);
  expect(minutesOf(parseTimeOfDay('23:59'))).toBe(1439);
});

test('hasReached compares against the local clock', () => {
  const t = parseTimeOfDay('18:30');
  expect(hasReached(new Date(2027, 0, 20, 18, 29, 59), t)).toBe(false);
  expect(hasReached(new Date(2027, 0, 20, 18, 30), t)).toBe(true);
  expect(hasReached(new Date(2027, 0, 20, 23, 0), t)).toBe(true);
});
