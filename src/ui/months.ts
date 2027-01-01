// Where each month sits in the scrolling calendar. Every month's height is
// known without drawing it, so only the months in view need to be drawn.

/** A month as one number, so they can be counted: January of year 1 is 12. */
export type MonthIndex = number;

export const monthIndex = (year: number, month: number): MonthIndex => year * 12 + month - 1;
export const monthIndexOf = (iso: string): MonthIndex => monthIndex(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)));
/** `month` is 1 for January. */
export const monthAt = (index: MonthIndex) => ({ year: Math.floor(index / 12), month: (index % 12) + 1 });

/** Heights in pixels. The stylesheet gets them as variables, so they are only set here. */
export const SIZES = { header: 58, row: 62, gap: 14 } as const;

const pad = (n: number, length = 2) => String(n).padStart(length, '0');

function isoDate(index: MonthIndex, day: number): string {
  const { year, month } = monthAt(index);
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

/** The date some days before or after `iso`. */
export function addDays(iso: string, days: number): string {
  const date = new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8)) + days);
  return isoDate(monthIndex(date.getFullYear(), date.getMonth() + 1), date.getDate());
}

function daysIn(index: MonthIndex): number {
  const { year, month } = monthAt(index);
  return new Date(year, month, 0).getDate();
}

/** The neighbouring months' dates that fill a month's first and last weeks. */
export function edgeDates(index: MonthIndex, weekStartsOn: number): { before: string[]; after: string[] } {
  const { year, month } = monthAt(index);
  const lead = (new Date(year, month - 1, 1).getDay() - weekStartsOn + 7) % 7;
  const trail = (7 - ((lead + daysIn(index)) % 7)) % 7;
  const previous = daysIn(index - 1);
  return {
    before: Array.from({ length: lead }, (_, i) => isoDate(index - 1, previous - lead + 1 + i)),
    after: Array.from({ length: trail }, (_, i) => isoDate(index + 1, i + 1)),
  };
}

export interface MonthLayout {
  readonly height: number;
  /** How far down a month starts. */
  top(index: MonthIndex): number;
  /** The month at a distance from the top. */
  at(y: number): MonthIndex;
}

/** Months from `first` to `last`, one below the other. */
export function layoutMonths(first: MonthIndex, last: MonthIndex, weekStartsOn: number): MonthLayout {
  const tops = [0];
  for (let index = first; index <= last; index++) {
    const { before, after } = edgeDates(index, weekStartsOn);
    const rows = (before.length + daysIn(index) + after.length) / 7;
    tops.push(tops[index - first]! + SIZES.header + rows * SIZES.row + SIZES.gap);
  }
  const clamp = (index: MonthIndex) => Math.min(Math.max(index, first), last);
  return {
    height: tops.at(-1)!,
    top: (index) => tops[clamp(index) - first]!,
    at(y) {
      let low = 0;
      let high = last - first;
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        if (tops[middle]! <= y) low = middle;
        else high = middle - 1;
      }
      return first + low;
    },
  };
}
