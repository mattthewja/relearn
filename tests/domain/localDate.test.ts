import { describe, expect, test } from 'vitest';
import { addToDate, dateFrom, daysBetween, daysInMonth, isLocalDate, weekdayOf, localDateOf, parseLocalDate, type LocalDate } from '../../src/domain/localDate';

const d = (s: string) => parseLocalDate(s);

describe('localDateOf', () => {
  test('uses the local calendar date', () => {
    expect(localDateOf(new Date(2027, 0, 5))).toBe('2027-01-05');
    // Late evening must not roll over to the next day (as toISOString can).
    expect(localDateOf(new Date(2027, 11, 31, 23, 59))).toBe('2027-12-31');
    expect(localDateOf(new Date(2027, 0, 1, 0, 0))).toBe('2027-01-01');
  });
});

describe('parseLocalDate', () => {
  test('accepts real dates and rejects others', () => {
    for (const ok of ['2027-01-01', '2028-02-29', '2027-12-31']) expect(parseLocalDate(ok)).toBe(ok);
    for (const bad of ['2027-1-5', '2027-02-30', '2027-02-29', '', 'today']) {
      expect(() => parseLocalDate(bad)).toThrow();
      expect(isLocalDate(bad)).toBe(false);
    }
  });
});

describe('addToDate', () => {
  test('adds days across month and year ends', () => {
    expect(addToDate(d('2027-01-31'), { days: 1 })).toBe('2027-02-01');
    expect(addToDate(d('2027-12-29'), { days: 3 })).toBe('2028-01-01');
    expect(addToDate(d('2028-02-28'), { days: 1 })).toBe('2028-02-29');
    expect(addToDate(d('2027-02-28'), { days: 1 })).toBe('2027-03-01');
  });

  test('crosses daylight-saving changes without shifting the day', () => {
    expect(addToDate(d('2027-03-13'), { days: 1 })).toBe('2027-03-14');
    expect(addToDate(d('2027-03-27'), { days: 7 })).toBe('2027-04-03');
    expect(addToDate(d('2027-10-30'), { days: 3 })).toBe('2027-11-02');
  });

  test('a month keeps the day, or clamps to the month end', () => {
    const cases: [string, string][] = [
      ['2027-01-16', '2027-02-16'], ['2027-01-31', '2027-02-28'], ['2028-01-31', '2028-02-29'],
      ['2027-03-31', '2027-04-30'], ['2027-08-31', '2027-09-30'], ['2027-12-31', '2028-01-31'],
      ['2027-02-28', '2027-03-28'],
    ];
    for (const [from, to] of cases) expect(addToDate(d(from), { months: 1 })).toBe(to);
  });
});

test('daysBetween counts whole days either way', () => {
  const a = d('2027-03-10') as LocalDate;
  expect(daysBetween(a, d('2027-03-17'))).toBe(7);
  expect(daysBetween(a, d('2027-03-08'))).toBe(-2);
  expect(daysBetween(a, a)).toBe(0);
});

test('month helpers', () => {
  expect(daysInMonth(2027, 2)).toBe(28);
  expect(daysInMonth(2028, 2)).toBe(29);
  expect(daysInMonth(2027, 12)).toBe(31);
  expect(dateFrom(2027, 1, 5)).toBe('2027-01-05');
  expect(() => dateFrom(2027, 2, 30)).toThrow();
  expect(weekdayOf(d('2027-01-01'))).toBe(5); // a Friday
});
