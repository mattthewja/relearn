import { describe, expect, test } from 'vitest';
import { addDays, edgeDates, layoutMonths, monthAt, monthIndex, monthIndexOf, SIZES } from '../../src/ui/months';

const height = (rows: number) => SIZES.header + rows * SIZES.row + SIZES.gap;

test('months count on across years', () => {
  expect(monthIndexOf('2027-01-15') - monthIndexOf('2026-12-31')).toBe(1);
  expect(monthAt(monthIndex(2026, 12))).toEqual({ year: 2026, month: 12 });
  expect(monthAt(monthIndex(2026, 12) + 1)).toEqual({ year: 2027, month: 1 });
});

test('addDays crosses months, years and leap days', () => {
  expect([addDays('2026-12-31', 1), addDays('2027-01-03', -7), addDays('2028-02-28', 1)]).toEqual(['2027-01-01', '2026-12-27', '2028-02-29']);
});

describe('edgeDates', () => {
  test('fills the first and last weeks from the months next to it, across a year end', () => {
    expect(edgeDates(monthIndex(2026, 12), 1)).toEqual({
      before: ['2026-11-30'], after: ['2027-01-01', '2027-01-02', '2027-01-03'],
    });
    expect(edgeDates(monthIndex(2027, 1), 1).before).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31']);
  });

  test('a month that fits its weeks has none', () => {
    expect(edgeDates(monthIndex(2027, 2), 1)).toEqual({ before: [], after: [] }); // Mon Feb 1 to Sun Feb 28
  });

  test('always completes the weeks, whatever day they start on', () => {
    for (let day = 0; day < 7; day++) {
      for (let index = monthIndex(2026, 1); index < monthIndex(2029, 1); index++) {
        const { year, month } = monthAt(index);
        const { before, after } = edgeDates(index, day);
        expect((before.length + new Date(year, month, 0).getDate() + after.length) % 7).toBe(0);
        const start = before[0] ?? `${year}-${String(month).padStart(2, '0')}-01`;
        expect(new Date(`${start}T12:00`).getDay()).toBe(day);
      }
    }
  });
});

describe('layoutMonths', () => {
  const dec = monthIndex(2026, 12);
  const layout = layoutMonths(dec, dec + 2, 1); // 5 weeks, 5 weeks, 4 weeks

  test('stacks months by their number of weeks', () => {
    expect([layout.top(dec), layout.top(dec + 1), layout.top(dec + 2), layout.height])
      .toEqual([0, height(5), 2 * height(5), 2 * height(5) + height(4)]);
  });

  test('finds the month at any distance, and stays inside the range', () => {
    expect([-5, 0, height(5) - 1, height(5), 1e9].map(layout.at)).toEqual([dec, dec, dec, dec + 1, dec + 2]);
    expect(layout.top(dec - 9)).toBe(0);
  });
});
