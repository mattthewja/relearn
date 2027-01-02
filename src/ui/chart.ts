// Where things go in the progress graph.
import { daysFrom } from './format';
import { addDays } from './months';

export interface Plot { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number }

/** From a day, or the middle of a period, to its place across. A range of one day is in the middle. */
export function xScale(from: string, to: string, { left, right }: Plot): (start: string, end?: string) => number {
  const days = daysFrom(from, to);
  return (start, end = start) => (days === 0 ? (left + right) / 2
    : left + ((daysFrom(from, start) + daysFrom(from, end)) / 2 / days) * (right - left));
}

export const yScale = ({ top, bottom }: Plot) => (percent: number) => bottom - (percent / 100) * (bottom - top);

/** Up to `count` days spread evenly, with the first and the last. */
export function dayTicks(from: string, to: string, count: number): string[] {
  const days = daysFrom(from, to);
  const steps = Math.min(count - 1, days);
  return steps <= 0 ? [from] : Array.from({ length: steps + 1 }, (_, i) => addDays(from, Math.round((days * i) / steps)));
}

/** Moves labels apart so each has `gap` to the next, staying between `top` and `bottom`. Keeps their order. */
export function spread(at: readonly number[], gap: number, top: number, bottom: number): number[] {
  const order = at.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y || a.i - b.i);
  order.forEach((label, k) => { label.y = Math.max(label.y, k === 0 ? top : order[k - 1]!.y + gap); });
  for (let k = order.length - 1; k >= 0; k--) {
    order[k]!.y = Math.min(order[k]!.y, k === order.length - 1 ? bottom : order[k + 1]!.y - gap);
  }
  const result = [...at];
  for (const { y, i } of order) result[i] = y;
  return result;
}

const DASHES = ['', '7 5', '1.5 5', '10 4 1.5 4'];

/** With more topics than this, lines are told apart by pointing at them, not by name. */
export const MAX_NAMED = 4;

/** A pattern for each line, so that those with the same color look different. */
export function dashesFor(colors: readonly (string | null)[]): string[] {
  return colors.map((color, i) => (colors.length > MAX_NAMED ? '' : DASHES[colors.slice(0, i).filter((c) => c === color).length]!));
}

/** The place in `xs` closest to `x`. */
export const nearest = (xs: readonly number[], x: number) => xs.reduce((best, at, i) => (Math.abs(at - x) < Math.abs(xs[best]! - x) ? i : best), 0);
