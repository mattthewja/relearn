import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { CalendarEntryDto, CalendarMonthDto, TopicListDto } from '../../application/dto';
import { clockTime, KIND_LABELS, longDate, withinSubject } from '../format';
import type { Relearn } from '../hooks/useRelearn';
import { monthAt, monthIndexOf, type MonthIndex } from '../months';
import { CalendarMonths } from './CalendarMonths';
import { Collapse } from './Collapse';
import { Intro } from './Intro';
import { LogReview } from './LogReview';
import { Mark } from './Mark';
import { SubjectInput } from './SubjectInput';
import { TopicLists } from './TopicLists';

interface Props {
  app: Relearn;
  /** Its subject filter applies to the whole calendar. Replaced on every change, so the months are worked out again only then. */
  list: TopicListDto;
  /** False when the topics could not be loaded: nothing can be added. */
  canAdd: boolean;
}

/** Months to pick a day from. The day filters the topic lists, which are the same as in Lists. */
export function CalendarView({ app, list, canAdd }: Props) {
  const { today, subjectFilter } = list;
  const bySubject = list.usesSubjects;
  const { topics, settings, panel, setPanel, change } = app;
  const [selected, setSelected] = useState(today);
  // The window can stay open for days: today stays picked when it becomes another day.
  const lastToday = useRef(today);
  useEffect(() => {
    const before = lastToday.current;
    lastToday.current = today;
    if (before !== today) setSelected((day) => (day === before ? today : day));
  }, [today]);
  // Kept here so a typed name survives picking another day.
  const [newName, setNewName] = useState('');
  /** null until the user changes it, so it follows the subject being shown. */
  const [typedSubject, setTypedSubject] = useState<string | null>(null);
  const newSubject = typedSubject ?? subjectFilter?.name ?? '';
  const [earlyOpen, setEarlyOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  const month = useMemo(() => {
    const known = new Map<MonthIndex, CalendarMonthDto>();
    return (index: MonthIndex) => {
      const { year, month: number } = monthAt(index);
      const found = known.get(index) ?? topics.calendar(year, number, list.subjectFilter);
      known.set(index, found);
      return found;
    };
    // A new `list` also means the topics or the day have changed.
  }, [topics, list]);
  const selectedDay = month(monthIndexOf(selected)).days.find((d) => d.date === selected)!;

  const dayList = topics.onDay(selectedDay.date, subjectFilter);
  const onThisDay = new Set([...dayList.due, ...dayList.later, ...dayList.archived].map((topic) => topic.id));
  const doneThatDay = new Map<string, CalendarEntryDto['kind'][]>();
  for (const { topicId, kind } of selectedDay.entries) {
    if (kind !== 'due') doneThatDay.set(topicId, [...(doneThatDay.get(topicId) ?? []), kind]);
  }
  // On today, any other coming topic can be reviewed early, whatever day it is due.
  // A search typed in Lists doesn't apply here.
  const everything = topics.list('', subjectFilter);
  const coming = selectedDay.isToday ? everything.later.filter((topic) => !onThisDay.has(topic.id)) : [];

  // When part of a card closes, keep the keyboard where the user was: on the
  // card, or on the selected day if the topic has left this day.
  const lastOpen = useRef(panel);
  useEffect(() => {
    const closed = lastOpen.current;
    lastOpen.current = panel;
    if (closed === null || panel !== null) return;
    const active = document.activeElement;
    const wasInside = active?.closest('li.topic') && !active.closest('.topic-row');
    if (active && active !== document.body && !wasInside) return;
    const stillShown = onThisDay.has(closed.id) || closed.logDay || (earlyOpen && coming.some((topic) => topic.id === closed.id));
    const cards = stillShown ? [...detailRef.current?.querySelectorAll<HTMLElement>('[data-topic]') ?? []]
      .filter((el) => el.dataset.topic === closed.id) : [];
    // The list for logging comes last, and can show a topic that is also in the day's own lists.
    const card = closed.logDay ? cards.at(-1) : cards[0];
    const target = (card && card.querySelector<HTMLElement>('.topic-row button'))
      || gridRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    target?.focus();
  });

  /** Select a day. Anything open on a card belongs to the day it was opened on, so it closes. */
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const selectDay = useCallback((date: string) => {
    if (date !== selectedRef.current) {
      setPanel(null);
      setLogOpen(false);
    }
    setSelected(date);
  }, [setPanel]);

  async function addTopic(e: FormEvent) {
    e.preventDefault();
    if (await change(() => topics.add(newName, selectedDay.date, newSubject))) {
      setNewName('');
      setTypedSubject(null);
      nameRef.current?.focus();
    }
  }

  const dueAhead = selectedDay.entries.some((e) => e.kind === 'due') && selectedDay.date >= today;

  return (
    <section className="calendar" aria-label="Calendar">
      <CalendarMonths month={month} today={today} selected={selected} onSelect={selectDay}
        weekStartsOn={settings?.weekStartsOn ?? 1} bySubject={bySubject} daysRef={gridRef} />

      <ul className="legend" aria-label="Key">
        {(['good', 'hard', 'forgot', 'studied', 'due'] as const).map((kind) => (
          <li key={kind}><Mark kind={kind} color={bySubject ? null : undefined} />{KIND_LABELS[kind]}</li>
        ))}
      </ul>

      <div className="day-detail" ref={detailRef}>
        <h2 className="day-title" aria-live="polite">{longDate(selectedDay.date, today)}{selectedDay.isToday && <span className="muted"> · today</span>}</h2>
        {/* Only today and earlier: a study date can't be in the future. */}
        {canAdd && selectedDay.date <= today && (
          <form className="day-add" onSubmit={addTopic} autoComplete="off">
            <input ref={nameRef} type="text" required maxLength={200}
              aria-label={`Add a topic studied on ${longDate(selectedDay.date, today)}`}
              placeholder={selectedDay.isToday ? 'Add a topic you studied today' : 'Add a topic you studied this day'}
              value={newName} onChange={(e) => setNewName(e.target.value)} />
            <SubjectInput subjects={list.subjects} aria-label="Subject (Optional)" placeholder="Subject"
              value={newSubject} onChange={(e) => setTypedSubject(e.target.value)} />
            <button type="submit" className="primary">Add</button>
          </form>
        )}
        {canAdd && list.total === 0 ? <Intro /> : onThisDay.size === 0 && (
          <p className="empty">{selectedDay.date < today ? 'Nothing studied' : 'Nothing due'} on this day{withinSubject(subjectFilter)}.</p>
        )}
        <TopicLists key={selectedDay.date} id={`day-${selectedDay.date}`} list={dayList} app={app} doneThatDay={doneThatDay} />
        {dueAhead && settings?.remindersOn && (
          <p className="hint">Reminder at {clockTime(settings.reminderTime)}</p>
        )}
        {/* Today's topics are reviewed from the lists, or early. */}
        {selectedDay.date < today && everything.due.length + everything.later.length > 0 && (
          <div className="more-topics">
            <button type="button" aria-expanded={logOpen} onClick={() => {
              if (panel?.logDay) setPanel(null);
              setLogOpen(!logOpen);
            }}>Log a review</button>
            <Collapse open={logOpen}><LogReview key={selectedDay.date} day={selectedDay.date} subject={subjectFilter} app={app} /></Collapse>
          </div>
        )}
        {coming.length > 0 && (
          <div className="more-topics">
            <button type="button" aria-expanded={earlyOpen} onClick={() => {
              if (earlyOpen && coming.some((topic) => topic.id === panel?.id)) setPanel(null);
              setEarlyOpen(!earlyOpen);
            }}>Review early ({coming.length})</button>
            <Collapse open={earlyOpen}>
              <TopicLists id="early" list={{ ...everything, due: [], later: coming, archived: [] }} app={app} />
            </Collapse>
          </div>
        )}
      </div>
    </section>
  );
}
