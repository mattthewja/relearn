import { expect, test } from 'vitest';
import { createContainer } from '../../src/composition/container';

test('a wait typed on the screen is checked, and shows the day it ends', () => {
  const { topics } = createContainer();
  const ends = (count: string, unit = 'months') => topics.waitEnds('2027-01-31', { count, unit });
  expect(ends('1')).toBe('2027-02-28');
  expect(ends(' 2 ', 'weeks')).toBe('2027-02-14');
  for (const bad of ['', '0', '-1', '1.5', '1e3', 'two', '999999']) expect(ends(bad)).toBeNull();
  expect(ends('11', 'years')).toBeNull();
  expect(ends('1', 'decades')).toBeNull();
});
