// Plain data the application hands to the interface layer. No domain
// objects or functions cross this boundary.
import { daysBetween, type LocalDate } from '../domain/localDate';
import { LAST_STAGE } from '../domain/schedule';
import {
  currentNote, isEarlyReview, lastRecall, RATINGS, reviewTopic, sectionOf, type HistoryResult, type LogProblem, type Rating, type Section, type Topic,
} from '../domain/topic';
import type { Theme } from './settings';

export interface TopicDto {
  readonly id: string;
  readonly name: string;
  readonly notes: string | null;
  /** Fixed steps finished, 0 to 4. */
  readonly stage: number;
  /** True while the topic is on the fixed 1 day / 3 days / 1 week / 1 month steps. */
  readonly onFixedSteps: boolean;
  readonly lastReviewed: string;
  readonly due: string | null;
  /** Days from today to the due date: 0 today, negative when late, null if no date. */
  readonly daysUntilDue: number | null;
  readonly section: Section;
  /** True if a review today, or on the day being logged, is early, so Good repeats the current step. */
  readonly reviewIsEarly: boolean;
  /** The next due date each rating would give today, or on the day being logged (null = pick a date). Null while the user has to pick a date. */
  readonly ratingOutcomes: Readonly<Record<Rating, string | null>> | null;
  /** What the user wrote most recently in an earlier review, to compare with. */
  readonly lastRecall: { readonly date: string; readonly text: string } | null;
  /** What the user wanted to work on after the latest review. */
  readonly workOn: string | null;
}

/** Everything done on one topic, newest first. */
export interface PastReviewsDto {
  readonly topicId: string;
  readonly name: string;
  readonly today: string;
  readonly entries: readonly PastReviewDto[];
}

export interface PastReviewDto {
  /** Its place in the topic's history, for changing it. */
  readonly index: number;
  readonly date: string;
  readonly result: HistoryResult;
  /** What the user wrote, if anything. */
  readonly recall: string | null;
  /** What the user wanted to work on next, if anything. */
  readonly note: string | null;
}

export interface TopicListDto {
  readonly today: string;
  readonly total: number;
  readonly due: readonly TopicDto[];
  readonly pick: readonly TopicDto[];
  readonly later: readonly TopicDto[];
  readonly canUndo: boolean;
}

/** The topics a review on an earlier day can be logged for, and the others with the reason. */
export interface LoggableTopicsDto {
  readonly list: TopicListDto;
  readonly unavailable: readonly UnavailableTopicDto[];
}

export interface UnavailableTopicDto {
  readonly topicId: string;
  readonly name: string;
  /** done-since: studied or reviewed after that day. needs-date: the user has to pick its next date first. */
  readonly problem: LogProblem;
  readonly lastReviewed: string;
}

/** One mark on a calendar day: something done that day, or a review due. */
export interface CalendarEntryDto {
  readonly topicId: string;
  readonly name: string;
  /** studied / good / hard / forgot: done that day. due: a review waiting. */
  readonly kind: HistoryResult | 'due';
}

export interface CalendarDayDto {
  readonly date: string;
  /** Day of the month, 1 to 31. */
  readonly day: number;
  /** 0 is Sunday, 6 is Saturday. */
  readonly weekday: number;
  readonly isToday: boolean;
  /** Done entries first (in the order they happened), then due entries by name. */
  readonly entries: readonly CalendarEntryDto[];
}

export interface CalendarMonthDto {
  readonly year: number;
  /** 1 is January. */
  readonly month: number;
  readonly today: string;
  readonly days: readonly CalendarDayDto[];
}

/** What a change did, so the interface can describe it. */
export type ChangeDto =
  | { readonly kind: 'added'; readonly name: string; readonly due: string }
  | {
    readonly kind: 'reviewed'; readonly topicId: string; readonly name: string; readonly rating: Rating;
    readonly due: string | null; readonly recall: string | null; readonly note: string | null;
    /** The day it was logged on, when that isn't simply a review made now. */
    readonly loggedOn?: string;
  }
  | { readonly kind: 'date-set'; readonly name: string; readonly due: string }
  | { readonly kind: 'restarted'; readonly name: string; readonly due: string }
  | { readonly kind: 'renamed'; readonly name: string }
  | { readonly kind: 'notes-saved' | 'notes-removed'; readonly name: string }
  | { readonly kind: 'recall-deleted' | 'review-note-saved' | 'review-note-removed'; readonly name: string }
  | { readonly kind: 'deleted'; readonly name: string }
  | { readonly kind: 'imported'; readonly mode: ImportMode; readonly count: number }
  /** review: when a review was undone, which topic it was of and what had been written in it. */
  | {
    readonly kind: 'undone';
    readonly review: {
      readonly topicId: string; readonly recall: string | null; readonly note: string | null; readonly loggedOn?: string;
    } | null;
  };

/** add: only topics the user doesn't have; theirs stay as they are. replace: the file's topics instead of theirs. */
export type ImportMode = 'add' | 'replace';

export interface ExportResultDto {
  readonly fileName: string;
  readonly count: number;
}

/** What importing a file would do, to show before the user decides. */
export interface ImportPreviewDto {
  readonly fileName: string;
  /** Topics in the file. */
  readonly total: number;
  /** Topics in the file that the user doesn't have yet. */
  readonly newCount: number;
  /** Topics the user has now. */
  readonly currentCount: number;
}

export type LoadResultDto =
  | { readonly ok: true }
  | { readonly ok: false; readonly location: string; readonly reason: string };

export interface SettingsDto {
  /** Whether the system will really open Relearn at sign-in, not only the saved choice. */
  readonly openAtLogin: boolean;
  /** Why it won't although the user chose it. blocked: turned off in the system's settings. failed: it has no entry. */
  readonly openAtLoginProblem: 'blocked' | 'failed' | null;
  readonly canChangeOpenAtLogin: boolean;
  readonly remindersOn: boolean;
  /** Local 24-hour "HH:MM". */
  readonly reminderTime: string;
  readonly theme: Theme;
  /** The calendar's first day of the week: 0 is Sunday, 6 is Saturday. */
  readonly weekStartsOn: number;
}

export interface AboutDto {
  readonly version: string;
  readonly dataFolder: string;
}

/** `reviewDay`: the day a review would be recorded on, if not today. */
export function toTopicDto(topic: Topic, today: LocalDate, reviewDay = today): TopicDto {
  const section = sectionOf(topic, today);
  return {
    id: topic.id,
    name: topic.name,
    notes: topic.notes ?? null,
    stage: topic.stage,
    onFixedSteps: topic.stage < LAST_STAGE,
    lastReviewed: topic.last,
    due: topic.due,
    daysUntilDue: topic.due === null ? null : daysBetween(today, topic.due),
    section,
    reviewIsEarly: isEarlyReview(topic, reviewDay),
    ratingOutcomes: section !== 'pick'
      ? Object.fromEntries(RATINGS.map((r) => [r, reviewTopic(topic, r, reviewDay).due])) as Record<Rating, string | null>
      : null,
    lastRecall: lastRecall(topic),
    workOn: currentNote(topic),
  };
}
