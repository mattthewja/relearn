// How well the user has done over time. Reviews and questions are measured
// the same way, as a share of the points they could have got.
import { addToDate, dateFrom, daysBetween, daysInMonth, type LocalDate } from './localDate';
import { scoreOf } from './questions';
import type { Rating, Topic } from './topic';

/** reviews: how each was rated. questions: the scores from answering the user's own questions. */
export type Measure = 'reviews' | 'questions';

const REVIEW_POINTS: Readonly<Record<Rating, number>> = { forgot: 0, hard: 0.5, good: 1 };

/** Points out of how many results: reviews rated, or questions answered. */
export interface Result {
  readonly points: number;
  readonly count: number;
}

export interface DayResult extends Result {
  readonly date: LocalDate;
}

/** All of them together; null if there are none. Every review or answer counts the same. */
export function total(results: readonly Result[]): Result | null {
  const sum = results.reduce((a, b) => ({ points: a.points + b.points, count: a.count + b.count }), { points: 0, count: 0 });
  return sum.count > 0 ? sum : null;
}

/** 0 to 100. */
export const percentOf = ({ points, count }: Result) => Math.round((points / count) * 100);

/** A topic's results, one for each day that has any, oldest first. */
export function resultsOf(topic: Topic, measure: Measure): DayResult[] {
  const all: DayResult[] = measure === 'reviews'
    ? (topic.history ?? []).flatMap(({ date, result }) => (result === 'studied' ? [] : [{ date, points: REVIEW_POINTS[result], count: 1 }]))
    : (topic.studies ?? []).flatMap(({ date, answers }) => {
      const score = scoreOf(answers);
      return score ? [{ date, points: score.points, count: score.answered }] : [];
    });
  const days = [...new Set(all.map((r) => r.date))].sort();
  return days.map((date) => ({ date, ...total(all.filter((r) => r.date === date))! }));
}

export type ProgressRange = 'month' | 'quarter' | 'year' | 'all';
export const PROGRESS_RANGES: readonly ProgressRange[] = ['month', 'quarter', 'year', 'all'];

/** The first day of a range that ends today; for everything, the day of the first result. */
export function rangeStart(range: ProgressRange, today: LocalDate, firstResult: LocalDate | undefined): LocalDate {
  if (range === 'all') return firstResult ?? today;
  return addToDate(today, { days: -({ month: 30, quarter: 90, year: 365 }[range] - 1) });
}

export type PeriodUnit = 'day' | 'week' | 'month';

/** Long enough that a point covers a few results, short enough to see a change. */
export function periodUnit(from: LocalDate, today: LocalDate): PeriodUnit {
  const days = daysBetween(from, today) + 1;
  return days <= 14 ? 'day' : days <= 120 ? 'week' : 'month';
}

export interface PeriodResult extends Result {
  readonly from: LocalDate;
  readonly to: LocalDate;
}

/** The average of each period with results, oldest first. Weeks count back from today; months are calendar months. */
export function byPeriod(results: readonly DayResult[], from: LocalDate, today: LocalDate): PeriodResult[] {
  const unit = periodUnit(from, today);
  const periodOf = (date: LocalDate): { from: LocalDate; to: LocalDate } => {
    if (unit === 'day') return { from: date, to: date };
    if (unit === 'week') {
      const to = addToDate(today, { days: -7 * Math.floor(daysBetween(date, today) / 7) });
      return { from: addToDate(to, { days: -6 }), to };
    }
    const [year, month] = date.split('-').map(Number) as [number, number];
    return { from: dateFrom(year, month, 1), to: dateFrom(year, month, daysInMonth(year, month)) };
  };
  const periods = new Map<LocalDate, { from: LocalDate; to: LocalDate; results: DayResult[] }>();
  for (const result of results) {
    const period = periodOf(result.date);
    const known = periods.get(period.to);
    if (known) known.results.push(result);
    else periods.set(period.to, { ...period, results: [result] });
  }
  return [...periods.values()]
    .sort((a, b) => a.to.localeCompare(b.to))
    .map((p) => ({ from: p.from < from ? from : p.from, to: p.to > today ? today : p.to, ...total(p.results)! }));
}
