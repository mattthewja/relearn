import { expect, test } from 'vitest';
import { dashesFor, dayTicks, nearest, spread, xScale, yScale } from '../../src/ui/chart';

const plot = { left: 40, right: 140, top: 10, bottom: 110 };

test('days and periods go across, percentages go up', () => {
  const x = xScale('2026-12-27', '2027-01-06', plot);
  expect([x('2026-12-27'), x('2027-01-01'), x('2027-01-06'), x('2027-01-02', '2027-01-04')]).toEqual([40, 90, 140, 110]);
  expect(xScale('2027-01-01', '2027-01-01', plot)('2027-01-01')).toBe(90);
  expect([0, 50, 100].map(yScale(plot))).toEqual([110, 60, 10]);
});

test('ticks are different days, from the first to the last', () => {
  expect(dayTicks('2027-01-01', '2027-01-31', 4)).toEqual(['2027-01-01', '2027-01-11', '2027-01-21', '2027-01-31']);
  expect(dayTicks('2027-01-01', '2027-01-02', 4)).toEqual(['2027-01-01', '2027-01-02']);
  expect(dayTicks('2027-01-01', '2027-01-01', 4)).toEqual(['2027-01-01']);
});

test('labels move apart, in order and inside the graph', () => {
  expect(spread([50, 50, 52], 14, 10, 110)).toEqual([50, 64, 78]);
  expect(spread([110, 20, 110], 14, 10, 110)).toEqual([96, 20, 110]);
  expect(nearest([10, 50, 90], 65)).toBe(1);
});

test('lines with the same color get different patterns, as long as they are few', () => {
  const few = dashesFor(['blue', 'orange', 'blue', 'blue']);
  expect(few[0]).toBe(few[1]);
  expect(new Set([few[0], few[2], few[3]]).size).toBe(3);
  expect(new Set(dashesFor(['blue', 'blue', 'blue', 'blue', 'blue'])).size).toBe(1);
});
