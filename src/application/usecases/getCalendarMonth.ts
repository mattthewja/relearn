import { dateFrom, daysInMonth, weekdayOf, type LocalDate } from '../../domain/localDate';
import { colorFinder, inSubject, subjectOf, usableFilter, type SubjectFilter } from '../../domain/subject';
import { dayMarks } from '../../domain/topic';
import type { CalendarDayDto, CalendarEntryDto, CalendarMonthDto } from '../dto';
import type { Clock } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';

export interface GetCalendarMonthInput {
  readonly year: number;
  /** 1 is January. */
  readonly month: number;
  /** Only this subject's topics. */
  readonly subject?: SubjectFilter;
}

/**
 * A month of the calendar. Past days show what was done (studied or a
 * rated review). Reviews still waiting show on their due date, or on today
 * if they are late.
 */
export class GetCalendarMonth {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute(input?: Partial<GetCalendarMonthInput>): CalendarMonthDto {
    const today = this.clock.today();
    const year = input?.year ?? Number(today.slice(0, 4));
    const month = input?.month ?? Number(today.slice(5, 7));
    const first = dateFrom(year, month, 1);
    const last = dateFrom(year, month, daysInMonth(year, month));
    const inMonth = (date: LocalDate) => date >= first && date <= last;

    const done = new Map<string, CalendarEntryDto[]>();
    const due = new Map<string, CalendarEntryDto[]>();
    const add = (map: Map<string, CalendarEntryDto[]>, date: string, entry: CalendarEntryDto) => {
      const list = map.get(date);
      if (list) list.push(entry);
      else map.set(date, [entry]);
    };

    const filter = usableFilter(this.workspace.all, input?.subject ?? null);
    const colorOf = colorFinder(this.workspace.all);
    for (const topic of this.workspace.all.filter((t) => inSubject(t, filter))) {
      const entry = { topicId: topic.id, name: topic.name, subject: subjectOf(topic), subjectColor: colorOf(topic) };
      for (const { date, kind } of dayMarks(topic, today)) {
        if (inMonth(date)) add(kind === 'due' ? due : done, date, { ...entry, kind });
      }
    }

    const days: CalendarDayDto[] = [];
    for (let day = 1; day <= daysInMonth(year, month); day++) {
      const date = dateFrom(year, month, day);
      const dueHere = (due.get(date) ?? []).sort((a, b) => a.name.localeCompare(b.name));
      days.push({
        date, day, weekday: weekdayOf(date), isToday: date === today,
        entries: [...(done.get(date) ?? []), ...dueHere],
      });
    }
    return { year, month, today, days };
  }
}
