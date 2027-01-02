import { useReducedMotion } from 'motion/react';
import {
  memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject,
} from 'react';
import type { CalendarDayDto, CalendarMonthDto } from '../../application/dto';
import { KIND_LABELS, longDate, weekdayName } from '../format';
import { addDays, edgeDates, layoutMonths, monthAt, monthIndexOf, SIZES, type MonthIndex } from '../months';
import { Mark } from './Mark';

interface Props {
  /** The days of a month. */
  month: (index: MonthIndex) => CalendarMonthDto;
  today: string;
  selected: string;
  onSelect: (date: string) => void;
  weekStartsOn: number;
  /** Marks have their subject's color, not one for the result. */
  bySubject: boolean;
  /** Holds the days, to give the keyboard back to the selected one. */
  daysRef: RefObject<HTMLDivElement | null>;
}

const MAX_MARKS = 4;
/** How far the calendar goes either way, in months. */
const REACH = 1200;
/** The arrows glide this far at most, and jump to anything further. */
const GLIDE = 3;

const SIZE_VARS = {
  '--month-header': `${SIZES.header}px`, '--month-row': `${SIZES.row}px`, '--month-gap': `${SIZES.gap}px`,
} as CSSProperties;

const monthTitle = (index: MonthIndex) => {
  const { year, month } = monthAt(index);
  return new Date(year, month - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
};

/** Months one below the other, to scroll through and pick a day from. Scrolling doesn't change the picked day. */
export function CalendarMonths({ month, today, selected, onSelect, weekStartsOn, bySubject, daysRef }: Props) {
  const start = useRef(monthIndexOf(today)).current;
  const layout = useMemo(() => layoutMonths(start - REACH, start + REACH, weekStartsOn), [start, weekStartsOn]);
  /** The month at the top of the view. */
  const [shown, setShown] = useState(start);
  const shownRef = useRef(shown);
  shownRef.current = shown;
  /** Where an arrow is gliding to, so quick clicks add up. */
  const glidingTo = useRef<MonthIndex | null>(null);
  const focusNext = useRef<string | null>(null);
  const reducedMotion = useReducedMotion();

  /** Where to scroll to see today: its month's start, or further down if today's week wouldn't fit. */
  const todayTop = useCallback(() => {
    const index = monthIndexOf(today);
    const week = Math.floor((edgeDates(index, weekStartsOn).before.length + Number(today.slice(8)) - 1) / 7);
    const weekEnd = SIZES.header + (week + 1) * SIZES.row;
    return layout.top(index) + Math.max(0, weekEnd - (daysRef.current?.clientHeight ?? weekEnd));
  }, [layout, today, weekStartsOn, daysRef]);
  const todayTopRef = useRef(todayTop);
  todayTopRef.current = todayTop;
  const todayRef = useRef(today);
  todayRef.current = today;

  // Start at today, and stay on the same month when its place changes.
  useLayoutEffect(() => {
    const index = shownRef.current;
    const top = index === monthIndexOf(todayRef.current) ? todayTopRef.current() : layout.top(index);
    daysRef.current?.scrollTo({ top, behavior: 'instant' });
  }, [layout, daysRef]);

  // When it becomes another day, keep today in view if it was.
  const lastToday = useRef(today);
  useEffect(() => {
    const before = lastToday.current;
    lastToday.current = today;
    if (before !== today && shownRef.current === monthIndexOf(before)) {
      daysRef.current?.scrollTo({ top: todayTopRef.current(), behavior: 'instant' });
    }
  }, [today, daysRef]);

  function showMonth(index: MonthIndex, top = layout.top(index)) {
    const far = Math.abs(index - shown) > GLIDE;
    glidingTo.current = far ? null : index;
    daysRef.current?.scrollTo({ top, behavior: far || reducedMotion ? 'instant' : 'smooth' });
  }

  function step(by: 1 | -1) {
    const from = glidingTo.current ?? shown;
    // Part-way down a month, going back first returns to its start.
    const partWay = glidingTo.current === null && (daysRef.current?.scrollTop ?? 0) - layout.top(shown) > SIZES.row;
    showMonth(by === -1 && partWay ? from : from + by);
  }

  /** Pick a day, bring it into view and put the keyboard on it. */
  const goTo = useCallback((date: string) => {
    focusNext.current = date;
    onSelect(date);
  }, [onSelect]);

  useEffect(() => {
    if (focusNext.current !== selected) return;
    focusNext.current = null;
    const day = daysRef.current?.querySelector<HTMLElement>(`[data-date="${selected}"]`);
    day?.focus({ preventScroll: true });
    day?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  });

  // Arrow keys move between days and on into other months; Home and End go to the week's ends.
  function onKeyDown(e: KeyboardEvent) {
    const column = (new Date(`${selected}T12:00`).getDay() - weekStartsOn + 7) % 7;
    const steps: Record<string, number> = {
      ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -column, End: 6 - column,
    };
    const by = steps[e.key];
    if (by === undefined) return;
    e.preventDefault();
    goTo(addDays(selected, by));
  }

  // The months in view and one on each side. The picked day's month is always
  // there too, so the keyboard can reach it from anywhere.
  const selectedMonth = monthIndexOf(selected);
  const drawn = [...new Set([shown - 1, shown, shown + 1, shown + 2, selectedMonth])].sort((a, b) => a - b);

  return (
    <div className="months" style={SIZE_VARS}>
      <div className="months-nav">
        <button type="button" className="link" aria-label="Previous month" onClick={() => step(-1)}>‹</button>
        <span className="months-nav-title" aria-live="polite"><span className="sr-only">{monthTitle(shown)}</span></span>
        <button type="button" className="link" aria-label="Next month" onClick={() => step(1)}>›</button>
        {(shown !== monthIndexOf(today) || selected !== today) && (
          <button type="button" className="link today-link"
            onClick={() => { onSelect(today); showMonth(monthIndexOf(today), todayTop()); }}>Today</button>
        )}
      </div>
      <div className="months-scroll" ref={daysRef} tabIndex={-1} onKeyDown={onKeyDown}
        onScroll={(e) => setShown(layout.at(e.currentTarget.scrollTop + 1))}
        onWheel={() => { glidingTo.current = null; }}
        onScrollEnd={() => { glidingTo.current = null; }}>
        <div className="months-track" style={{ height: layout.height }}>
          {drawn.map((index) => (
            <Month key={index} index={index} top={layout.top(index)} month={month(index)} weekStartsOn={weekStartsOn} bySubject={bySubject}
              selected={index === selectedMonth ? selected : null} onSelect={onSelect} onGoTo={goTo} />
          ))}
        </div>
      </div>
    </div>
  );
}

interface MonthProps {
  index: MonthIndex;
  top: number;
  month: CalendarMonthDto;
  weekStartsOn: number;
  bySubject: boolean;
  /** The picked day, if it is in this month. */
  selected: string | null;
  onSelect: (date: string) => void;
  onGoTo: (date: string) => void;
}

const Month = memo(function Month({ index, top, month, weekStartsOn, bySubject, selected, onSelect, onGoTo }: MonthProps) {
  const title = monthTitle(index);
  const edges = edgeDates(index, weekStartsOn);
  return (
    <section className="month" style={{ top }} aria-label={title}>
      <div className="month-header">
        <h2>{title}</h2>
        <div className="month-weekdays" aria-hidden="true">
          {Array.from({ length: 7 }, (_, i) => (i + weekStartsOn) % 7).map((weekday) => (
            <div key={weekday} className="weekday">{weekdayName(weekday, 'short')}</div>
          ))}
        </div>
      </div>
      <div className="month-days">
        {edges.before.map((date) => <EdgeDay key={date} date={date} onGoTo={onGoTo} />)}
        {month.days.map((day) => (
          <DayCell key={day.date} day={day} bySubject={bySubject} today={month.today} selected={day.date === selected} onSelect={onSelect} />
        ))}
        {edges.after.map((date) => <EdgeDay key={date} date={date} onGoTo={onGoTo} />)}
      </div>
    </section>
  );
});

/** A day of the month before or after, filling the week. Hidden from screen readers and Tab: it is in its own month. */
function EdgeDay({ date, onGoTo }: { date: string; onGoTo: (date: string) => void }) {
  return (
    <button type="button" className="edge-day" tabIndex={-1} aria-hidden="true" onClick={() => onGoTo(date)}>
      {Number(date.slice(8))}
    </button>
  );
}

function DayCell({ day, bySubject, today, selected, onSelect }:
  { day: CalendarDayDto; bySubject: boolean; today: string; selected: boolean; onSelect: (date: string) => void }) {
  const shown = day.entries.slice(0, MAX_MARKS);
  const more = day.entries.length - shown.length;
  // The marks are only shapes and colors, so the label says in words what they mean.
  const inWords = day.entries.map((e) => `${e.name}${e.subject ? ` (${e.subject})` : ''}: ${KIND_LABELS[e.kind]}`);
  const label = [longDate(day.date, today), ...(day.isToday ? ['today'] : []), ...inWords].join(', ');
  return (
    <button type="button" data-date={day.date} aria-label={label} title={inWords.join('\n')} aria-pressed={selected}
      tabIndex={selected ? 0 : -1} className={`day${day.isToday ? ' today' : ''}${selected ? ' selected' : ''}`}
      onClick={() => onSelect(day.date)}>
      <span className="day-number">{day.day}</span>
      <span className="marks" aria-hidden="true">
        {shown.map((entry, i) => <Mark key={i} kind={entry.kind} color={bySubject ? entry.subjectColor : undefined} />)}
        {more > 0 && <span className="more">+{more}</span>}
      </span>
    </button>
  );
}
