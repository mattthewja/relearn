import { dateFrom, daysBetween, daysInMonth, weekdayOf, type LocalDate } from '../../domain/localDate';
import { toTopicDto, type CalendarDayDto, type CalendarEntryDto, type CalendarMonthDto } from '../dto';
import type { Clock } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';

export interface GetCalendarMonthInput {
  readonly year: number;
  /** 1 is January. */
  readonly month: number;
}

/**
 * A month of the calendar. Past days show what was done (studied or a
 * rated review). Reviews still waiting show on their due date, or on today
 * if they are late. Topics waiting for the user to pick a date show nowhere.
 */
export class GetCalendarMonth {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute(input?: GetCalendarMonthInput): CalendarMonthDto {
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

    for (const topic of this.workspace.all) {
      for (const entry of topic.history ?? []) {
        if (inMonth(entry.date)) add(done, entry.date, { topicId: topic.id, name: topic.name, kind: entry.result, daysLate: 0, topic: null });
      }
      if (topic.due !== null) {
        const shownOn = topic.due < today ? today : topic.due;
        if (inMonth(shownOn)) {
          add(due, shownOn, {
            topicId: topic.id, name: topic.name, kind: 'due',
            daysLate: Math.max(0, daysBetween(topic.due, today)), topic: toTopicDto(topic, today),
          });
        }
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
