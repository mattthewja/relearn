import { motion } from 'motion/react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { CalendarDayDto, CalendarEntryDto, SettingsDto, TopicDto } from '../../application/dto';
import type { TopicController } from '../../interface/controllers/topicController';
import { hasDraft, type Drafts } from '../drafts';
import { clockTime, longDate, relativeDays } from '../format';
import { Collapse } from './Collapse';
import { ReviewPanel } from './ReviewPanel';

interface Props {
  topics: TopicController;
  today: string;
  settings: SettingsDto | null;
  /** Add a topic studied on a day. Left out when topics can't be changed. */
  onAdd?: (name: string, studied: string) => Promise<boolean>;
  /** The topic whose review panel is open, if any. */
  reviewing: string | null;
  onReviewing: (id: string | null) => void;
  /** What the user has written in reviews not rated yet. */
  drafts: Drafts;
  onDraft: (id: string, text: string) => void;
  onRate: (id: string, rating: 'forgot' | 'hard' | 'good') => void;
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

export function CalendarView({ topics, today, settings, onAdd, reviewing, onReviewing, drafts, onDraft, onRate }: Props) {
  const [shown, setShown] = useState<Month>(() => monthOf(today));
  const [selected, setSelected] = useState(today);
  // Kept here so a typed name survives picking another day.
  const [newName, setNewName] = useState('');
  const [earlyOpen, setEarlyOpen] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const firstDay = useRef(firstDayOfWeek()).current;

  const calendar = topics.calendar(shown.year, shown.month);
  const selectedDay = calendar.days.find((d) => d.date === selected) ?? calendar.days[0]!;
  const blanks = (calendar.days[0]!.weekday - firstDay + 7) % 7;
  const onTodaysMonth = calendar.days.some((d) => d.isToday);

  const monthAfter = ({ year, month }: Month, delta: number): Month => {
    const index = year * 12 + (month - 1) + delta;
    return { year: Math.floor(index / 12), month: (index % 12) + 1 };
  };

  // When a review closes, keep the keyboard where the user was: on the topic's
  // Review button, or on the selected day if the topic has left this day.
  const lastReviewing = useRef(reviewing);
  useEffect(() => {
    const closed = lastReviewing.current;
    lastReviewing.current = reviewing;
    if (closed === null || reviewing !== null) return;
    const active = document.activeElement;
    if (active && active !== document.body && !detailRef.current?.contains(active)) return;
    const button = [...detailRef.current?.querySelectorAll<HTMLElement>('[data-review]') ?? []]
      .find((b) => b.dataset.review === closed);
    (button ?? gridRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]'))?.focus();
  }, [reviewing]);

  /** Select a day. An open review belongs to the day it was opened on, so it closes. */
  function selectDay(date: string) {
    if (date !== selectedDay.date) onReviewing(null);
    setSelected(date);
  }

  /** Show a month and select a day in it: today if it is there, else the first. */
  function showMonth(next: Month) {
    setShown(next);
    const days = topics.calendar(next.year, next.month).days;
    selectDay((days.find((d) => d.isToday) ?? days[0]!).date);
  }

  function select(next: Month, date: string) {
    setShown(next);
    selectDay(date);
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

  // On today, any coming topic can be reviewed early, whatever day it is due.
  // The unfiltered list: a search typed in Lists doesn't apply here.
  const coming = selectedDay.isToday ? topics.list().later : [];

  const dueAhead = selectedDay.entries.some((e) => e.kind === 'due') && selectedDay.date >= today;

  const reviewProps = { today, reviewing, onReviewing, drafts, onDraft, onRate };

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
          <DayCell key={day.date} day={day} selected={day.date === selectedDay.date} onSelect={() => selectDay(day.date)} />
        ))}
      </motion.div>

      <ul className="legend" aria-label="Color key">
        {(['good', 'hard', 'forgot', 'studied', 'due'] as const).map((kind) => (
          <li key={kind}><span className={`dot ${kind}`} aria-hidden="true" />{KIND_LABELS[kind]}</li>
        ))}
      </ul>

      <div className="day-detail" ref={detailRef}>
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
                <Entry kind={entry.kind} name={entry.name} label={entryLabel(entry, selectedDay)} topic={entry.topic}
                  {...reviewProps} />
              </li>
            ))}
          </ul>
        )}
        {dueAhead && settings?.remindersOn && (
          <p className="hint">Reminder at {clockTime(settings.reminderTime)}</p>
        )}
        {coming.length > 0 && (
          <div className="review-early">
            <button type="button" aria-expanded={earlyOpen} onClick={() => {
              if (earlyOpen && coming.some((t) => t.id === reviewing)) onReviewing(null);
              setEarlyOpen(!earlyOpen);
            }}>Review early ({coming.length})</button>
            <Collapse open={earlyOpen}>
              <ul aria-label="Coming up">
                {coming.map((topic) => (
                  <li key={topic.id}>
                    <Entry kind="due" name={topic.name} label={`Due ${relativeDays(topic.daysUntilDue ?? 0)}`} topic={topic}
                      {...reviewProps} />
                  </li>
                ))}
              </ul>
            </Collapse>
          </div>
        )}
      </div>
    </section>
  );
}

interface EntryProps extends Pick<Props, 'today' | 'reviewing' | 'onReviewing' | 'drafts' | 'onDraft' | 'onRate'> {
  kind: CalendarEntryDto['kind'];
  name: string;
  label: string;
  /** The topic, if it can be reviewed from here. */
  topic: TopicDto | null;
}

/** One line of the day detail, with its review panel when it can be reviewed. */
function Entry({ kind, name, label, topic, today, reviewing, onReviewing, drafts, onDraft, onRate }: EntryProps) {
  const open = topic !== null && reviewing === topic.id;
  const started = topic !== null && hasDraft(drafts, topic.id);
  return (
    <>
      <div className="entry-row">
        <span className={`dot ${kind}`} aria-hidden="true" />
        <span className="entry-name">{name}</span>
        <span className="muted">{label}</span>
        {topic && !open && (
          <button type="button" className={topic.section === 'due' ? 'primary' : ''} data-review={topic.id}
            aria-label={`${started ? 'Continue review of' : 'Review'} ${name}`} onClick={() => onReviewing(topic.id)}>
            {started ? 'Continue review' : 'Review'}
          </button>
        )}
      </div>
      {topic && (
        <Collapse open={open}>
          <ReviewPanel topic={topic} today={today} onCancel={() => onReviewing(null)}
            draft={drafts[topic.id] ?? ''} onDraft={(text) => onDraft(topic.id, text)}
            onRate={(rating) => onRate(topic.id, rating)} />
        </Collapse>
      )}
    </>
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
