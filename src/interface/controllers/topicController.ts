// The entry point the UI uses for topics. Turns raw input from the screen
// into use case input, and returns plain DTOs.
import type {
  CalendarMonthDto, ChangeDto, LoadResultDto, LoggableTopicsDto, PastReviewsDto, SubjectColor, SubjectFilter, TopicDto, TopicListDto,
} from '../../application/dto';
import type { DataLocation } from '../../application/ports';
import type { AddTopic } from '../../application/usecases/addTopic';
import type { ArchiveSubject, ArchiveTopic } from '../../application/usecases/archiveTopics';
import type { DeleteRecall } from '../../application/usecases/deleteRecall';
import type { GetCalendarMonth } from '../../application/usecases/getCalendarMonth';
import type { GetPastReviews } from '../../application/usecases/getPastReviews';
import type { DeleteTopic } from '../../application/usecases/deleteTopic';
import type { ListLoggableTopics } from '../../application/usecases/listLoggableTopics';
import type { ListTopics } from '../../application/usecases/listTopics';
import type { LoadTopics } from '../../application/usecases/loadTopics';
import type { LogPastReview } from '../../application/usecases/logPastReview';
import type { RenameTopic } from '../../application/usecases/renameTopic';
import type { RestartTopic } from '../../application/usecases/restartTopic';
import type { ReviewTopic } from '../../application/usecases/reviewTopic';
import type { SetNextDate } from '../../application/usecases/setNextDate';
import type { SetReviewNote } from '../../application/usecases/setReviewNote';
import type { SetTopicNotes } from '../../application/usecases/setTopicNotes';
import type { GetSubjectColor, SetTopicSubject } from '../../application/usecases/setTopicSubject';
import type { UndoLastChange } from '../../application/usecases/undoLastChange';
import { DomainError } from '../../domain/errors';
import { isLocalDate } from '../../domain/localDate';
import { dateAfter, WAIT_UNITS, type Wait, type WaitUnit } from '../../domain/schedule';
import { SUBJECT_COLORS } from '../../domain/subject';
import { RATINGS, type Rating } from '../../domain/topic';
import { UserFacingError } from './userFacingError';

/** A wait as typed on the screen. */
export interface RawWait {
  readonly count: string;
  readonly unit: string;
}

export interface TopicUseCases {
  readonly load: LoadTopics;
  readonly list: ListTopics;
  readonly calendar: GetCalendarMonth;
  readonly add: AddTopic;
  readonly review: ReviewTopic;
  readonly loggable: ListLoggableTopics;
  readonly logReview: LogPastReview;
  readonly pastReviews: GetPastReviews;
  readonly deleteRecall: DeleteRecall;
  readonly setReviewNote: SetReviewNote;
  readonly setNextDate: SetNextDate;
  readonly restart: RestartTopic;
  readonly rename: RenameTopic;
  readonly setNotes: SetTopicNotes;
  readonly setSubject: SetTopicSubject;
  readonly subjectColor: GetSubjectColor;
  readonly archive: ArchiveTopic;
  readonly archiveSubject: ArchiveSubject;
  readonly remove: DeleteTopic;
  readonly undo: UndoLastChange;
}

function dateFrom(text: string, what: string) {
  if (!isLocalDate(text)) throw new UserFacingError(`Choose a valid ${what}.`);
  return text;
}

function ratingFrom(text: string) {
  if (!RATINGS.includes(text as Rating)) throw new UserFacingError(`Unknown rating: ${text}`);
  return text as Rating;
}

function waitFrom({ count, unit }: RawWait): Wait {
  if (!/^\d{1,5}$/.test(count.trim()) || !WAIT_UNITS.includes(unit as WaitUnit)) {
    throw new UserFacingError('Choose how long until the next review, as a whole number.');
  }
  return { count: Number(count), unit: unit as WaitUnit };
}

function colorFrom(text: string) {
  if (!SUBJECT_COLORS.includes(text as SubjectColor)) throw new UserFacingError(`Unknown color: ${text}`);
  return text as SubjectColor;
}

/** Domain messages are written for people; anything else is wrapped. */
async function run<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (err) {
    if (err instanceof UserFacingError || err instanceof DomainError) throw err;
    const reason = err instanceof Error ? err.message : String(err);
    throw new UserFacingError(`Couldn't save the change: ${reason}`);
  }
}

export class TopicController {
  constructor(private readonly useCases: TopicUseCases, private readonly location: DataLocation) {}

  load(): Promise<LoadResultDto> {
    return this.useCases.load.execute();
  }

  /** `subject` null: everything. The result's `subjectFilter` says which one was really used. */
  list(query = '', subject: SubjectFilter = null): TopicListDto {
    return this.useCases.list.execute({ query, subject });
  }

  /** The same lists, with only the topics on one day of the calendar. */
  onDay(date: string, subject: SubjectFilter = null): TopicListDto {
    return this.useCases.list.execute({ on: dateFrom(date, 'day'), subject });
  }

  /** A month of the calendar; today's month when none is given. Month 1 is January. */
  calendar(year?: number, month?: number, subject: SubjectFilter = null): CalendarMonthDto {
    if (year === undefined || month === undefined) return this.useCases.calendar.execute({ subject });
    if (!Number.isInteger(year) || year < 1 || year > 9999 || !Number.isInteger(month) || month < 1 || month > 12) {
      throw new UserFacingError('Choose a valid month.');
    }
    return this.useCases.calendar.execute({ year, month, subject });
  }

  add(name: string, studied: string, subject = ''): Promise<ChangeDto> {
    return run(() => this.useCases.add.execute({ name, studied: dateFrom(studied, 'study date'), subject }));
  }

  /**
   * What the user wrote is saved with the review: `recall` from memory, `note` on what to work on.
   * `wait` is needed where the topic's `ratingOutcomes` has no date.
   */
  review(id: string, rating: string, text: { recall: string; note: string }, wait: RawWait | null = null): Promise<ChangeDto> {
    return run(() => this.useCases.review.execute({ id, rating: ratingFrom(rating), text, ...(wait ? { wait: waitFrom(wait) } : {}) }));
  }

  /** The day a wait from `day` ends, to show before saving. Null if it isn't one the user can choose. */
  waitEnds(day: string, wait: RawWait): string | null {
    try {
      return dateAfter(dateFrom(day, 'day'), waitFrom(wait));
    } catch (err) {
      if (err instanceof UserFacingError || err instanceof DomainError) return null;
      throw err;
    }
  }

  /** The topics a review done on `day` can be logged for, and why the others can't be chosen. */
  loggable(day: string, query = '', subject: SubjectFilter = null): LoggableTopicsDto {
    return this.useCases.loggable.execute({ day: dateFrom(day, 'day'), query, subject });
  }

  /** One topic, with what each rating would give from a review done on `day`. Null if none can be logged then. */
  loggableTopic(id: string, day: string): TopicDto | null {
    const { list } = this.useCases.loggable.execute({ day: dateFrom(day, 'day'), id });
    return list.due[0] ?? list.later[0] ?? null;
  }

  /** Record a review done on `day`, today or earlier. */
  logReview(id: string, rating: string, day: string, note: string, wait: RawWait | null = null): Promise<ChangeDto> {
    return run(() => this.useCases.logReview.execute({
      id, rating: ratingFrom(rating), day: dateFrom(day, 'day'), note, ...(wait ? { wait: waitFrom(wait) } : {}),
    }));
  }

  pastReviews(id: string): PastReviewsDto {
    return this.useCases.pastReviews.execute(id);
  }

  /** Delete what was written in one review. `index` comes from `pastReviews`. */
  deleteRecall(id: string, index: number): Promise<ChangeDto> {
    return run(() => this.useCases.deleteRecall.execute({ id, index }));
  }

  /** Set the note on one past review; empty removes it. `index` comes from `pastReviews`. */
  setReviewNote(id: string, index: number, note: string): Promise<ChangeDto> {
    return run(() => this.useCases.setReviewNote.execute({ id, index, note }));
  }

  setNextDate(id: string, date: string): Promise<ChangeDto> {
    return run(() => this.useCases.setNextDate.execute({ id, date: dateFrom(date, 'date') }));
  }

  restart(id: string): Promise<ChangeDto> {
    return run(() => this.useCases.restart.execute({ id }));
  }

  rename(id: string, name: string): Promise<ChangeDto> {
    return run(() => this.useCases.rename.execute({ id, name }));
  }

  setNotes(id: string, notes: string): Promise<ChangeDto> {
    return run(() => this.useCases.setNotes.execute({ id, notes }));
  }

  /** Empty removes it. `color` changes the color of the whole subject; null leaves it. */
  setSubject(id: string, subject: string, color: string | null = null): Promise<ChangeDto> {
    return run(() => this.useCases.setSubject.execute({ id, subject, ...(color === null ? {} : { color: colorFrom(color) }) }));
  }

  /** The color the topic's subject would have if it were `subject`. */
  subjectColor(id: string, subject: string): SubjectColor | null {
    return this.useCases.subjectColor.execute({ id, subject });
  }

  /** Every color a subject can have. */
  readonly subjectColors: readonly SubjectColor[] = SUBJECT_COLORS;

  archive(id: string): Promise<ChangeDto> {
    return run(() => this.useCases.archive.execute({ id, archived: true }));
  }

  restore(id: string): Promise<ChangeDto> {
    return run(() => this.useCases.archive.execute({ id, archived: false }));
  }

  /** Every topic in the subject at once. */
  archiveSubject(subject: string): Promise<ChangeDto> {
    return run(() => this.useCases.archiveSubject.execute({ subject, archived: true }));
  }

  restoreSubject(subject: string): Promise<ChangeDto> {
    return run(() => this.useCases.archiveSubject.execute({ subject, archived: false }));
  }

  remove(id: string): Promise<ChangeDto> {
    return run(() => this.useCases.remove.execute({ id }));
  }

  undo(): Promise<ChangeDto | null> {
    return run(() => this.useCases.undo.execute());
  }

  revealDataFile(): Promise<void> {
    return this.location.revealTopicsFile();
  }
}
