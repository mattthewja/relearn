import { motion } from 'motion/react';
import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { CalendarDayDto, CalendarEntryDto, SettingsDto } from '../../application/dto';
import type { TopicController } from '../../interface/controllers/topicController';
import { clockTime, longDate } from '../format';

interface Props {
  topics: TopicController;
  today: string;
  settings: SettingsDto | null;
  /** Add a topic studied on a day. Left out when topics can't be changed. */
  onAdd?: (name: string, studied: string) => Promise<boolean>;
}

const KIND_LABELS = { studied: 'Studied', good: 'Good', hard: 'Hard', forgot: 'Forgot', due: 'Due' } as const;
const MAX_DOTS = 4;

interface Month { readonly year: number; readonly month: number }
const monthOf = (date: string): Month => ({ year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) });

/** The user's first day of the week (0 is Sunday), from the system's regional settings. */
function firstDayOfWeek(): number {
  try {
    const locale = new Intl.Locale(navigator.language) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const info = locale.getWeekInfo?.() ?? locale.weekInfo;
    if (info) return info.firstDay % 7;
  } catch { /* fall through */ }
  return 0;
}

const monthTitle = (year: number, month: number) =>
  new Date(year, month - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

// Jan 3, 2027 is a Sunday: weekday names in the user's language.
const weekdayName = (weekday: number) =>
  new Date(2027, 0, 3 + weekday).toLocaleDateString(undefined, { weekday: 'short' });

function entryLabel(entry: CalendarEntryDto, day: CalendarDayDto): string {
  if (entry.kind !== 'due') return KIND_LABELS[entry.kind];
  if (!day.isToday) return 'Review due';
  if (entry.daysLate === 0) return 'Due today';
  return entry.daysLate === 1 ? 'Due, 1 day late' : `Due, ${entry.daysLate} days late`;
}

export function CalendarView({ topics, today, settings, onAdd }: Props) {
  const [shown, setShown] = useState<Month>(() => monthOf(today));
  const [selected, setSelected] = useState(today);
  // Kept here so a typed name survives picking another day.
  const [newName, setNewName] = useState('');
  const nameRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const firstDay = useRef(firstDayOfWeek()).current;

  const calendar = topics.calendar(shown.year, shown.month);
  const selectedDay = calendar.days.find((d) => d.date === selected) ?? calendar.days[0]!;
  const blanks = (calendar.days[0]!.weekday - firstDay + 7) % 7;
  const onTodaysMonth = calendar.days.some((d) => d.isToday);

  const monthAfter = ({ year, month }: Month, delta: number): Month => {
    const index = year * 12 + (month - 1) + delta;
    return { year: Math.floor(index / 12), month: (index % 12) + 1 };
  };

  /** Show a month and select a day in it: today if it is there, else the first. */
  function showMonth(next: Month) {
    setShown(next);
    const days = topics.calendar(next.year, next.month).days;
    setSelected((days.find((d) => d.isToday) ?? days[0]!).date);
  }

  function select(next: Month, date: string) {
    setShown(next);
    setSelected(date);
    requestAnimationFrame(() => gridRef.current?.querySelector<HTMLElement>(`[data-date="${date}"]`)?.focus());
  }

  // Arrow keys move between days, into the next or previous month at the edges; Home and End go to the week's ends.
  function onGridKey(e: KeyboardEvent<HTMLDivElement>) {
    const column = (selectedDay.weekday - firstDay + 7) % 7;
    const steps: Record<string, number> = {
      ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -column, End: 6 - column,
    };
    const step = steps[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const days = calendar.days;
    const target = days.indexOf(selectedDay) + step;
    if (target < 0) {
      const prev = monthAfter(shown, -1);
      const prevDays = topics.calendar(prev.year, prev.month).days;
      select(prev, prevDays[prevDays.length + target]!.date);
    } else if (target >= days.length) {
      const next = monthAfter(shown, 1);
      select(next, topics.calendar(next.year, next.month).days[target - days.length]!.date);
    } else {
      select(shown, days[target]!.date);
    }
  }

  async function addTopic(e: FormEvent) {
    e.preventDefault();
    if (onAdd && await onAdd(newName, selectedDay.date)) {
      setNewName('');
      nameRef.current?.focus();
    }
  }

  const dueAhead = selectedDay.entries.some((e) => e.kind === 'due') && selectedDay.date >= today;

  return (
    <section className="calendar" aria-label="Calendar">
      <div className="calendar-nav">
        <button type="button" className="link" aria-label="Previous month"
          onClick={() => showMonth(monthAfter(shown, -1))}>‹</button>
        <h2 aria-live="polite">{monthTitle(shown.year, shown.month)}</h2>
        <button type="button" className="link" aria-label="Next month"
          onClick={() => showMonth(monthAfter(shown, 1))}>›</button>
        {!onTodaysMonth && (
          <button type="button" className="link today-link"
            onClick={() => showMonth(monthOf(today))}>Today</button>
        )}
      </div>

      <motion.div key={`${shown.year}-${shown.month}`} className="calendar-grid" role="group" ref={gridRef}
        aria-label={monthTitle(shown.year, shown.month)} onKeyDown={onGridKey}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}>
        {Array.from({ length: 7 }, (_, i) => (i + firstDay) % 7).map((weekday) => (
          <div key={weekday} className="weekday" aria-hidden="true">{weekdayName(weekday)}</div>
        ))}
        {Array.from({ length: blanks }, (_, i) => <div key={`blank-${i}`} className="blank" aria-hidden="true" />)}
        {calendar.days.map((day) => (
          <DayCell key={day.date} day={day} selected={day.date === selectedDay.date} onSelect={() => setSelected(day.date)} />
        ))}
      </motion.div>

      <ul className="legend" aria-label="Color key">
        {(['good', 'hard', 'forgot', 'studied', 'due'] as const).map((kind) => (
          <li key={kind}><span className={`dot ${kind}`} aria-hidden="true" />{KIND_LABELS[kind]}</li>
        ))}
      </ul>

      <div className="day-detail">
        <h3 aria-live="polite">{longDate(selectedDay.date)}{selectedDay.isToday && <span className="muted"> · today</span>}</h3>
        {/* Only today and earlier: a study date can't be in the future. */}
        {onAdd && selectedDay.date <= today && (
          <form className="day-add" onSubmit={addTopic} autoComplete="off">
            <input ref={nameRef} type="text" required maxLength={200}
              aria-label={`Add a topic studied on ${longDate(selectedDay.date)}`}
              placeholder={selectedDay.isToday ? 'Add a topic you studied today' : 'Add a topic you studied this day'}
              value={newName} onChange={(e) => setNewName(e.target.value)} />
            <button type="submit" className="primary">Add</button>
          </form>
        )}
        {selectedDay.entries.length === 0 ? (
          <p className="empty">{selectedDay.date < today ? 'Nothing studied on this day.' : 'Nothing due on this day.'}</p>
        ) : (
          <ul>
            {selectedDay.entries.map((entry, i) => (
              <li key={`${entry.topicId}-${entry.kind}-${i}`}>
                <span className={`dot ${entry.kind}`} aria-hidden="true" />
                <span className="entry-name">{entry.name}</span>
                <span className="muted">{entryLabel(entry, selectedDay)}</span>
              </li>
            ))}
          </ul>
        )}
        {dueAhead && settings?.remindersOn && (
          <p className="hint">Reminder at {clockTime(settings.reminderTime)}</p>
        )}
      </div>
    </section>
  );
}

function DayCell({ day, selected, onSelect }: { day: CalendarDayDto; selected: boolean; onSelect: () => void }) {
  const shown = day.entries.slice(0, MAX_DOTS);
  const more = day.entries.length - shown.length;
  // The dots are colour only, so the label says in words what they mean.
  const label = [longDate(day.date), ...(day.isToday ? ['today'] : []), ...day.entries.map((e) => `${e.name}: ${KIND_LABELS[e.kind]}`)].join(', ');
  return (
    <button type="button" data-date={day.date} aria-label={label} aria-pressed={selected}
      tabIndex={selected ? 0 : -1} className={`day${day.isToday ? ' today' : ''}${selected ? ' selected' : ''}`}
      onClick={onSelect}>
      <span className="day-number">{day.day}</span>
      <span className="dots" aria-hidden="true">
        {shown.map((entry, i) => <span key={i} className={`dot ${entry.kind}`} />)}
        {more > 0 && <span className="more">+{more}</span>}
      </span>
    </button>
  );
}
