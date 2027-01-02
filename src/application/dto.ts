// Plain data the application hands to the interface layer. No domain
// objects or functions cross this boundary.
import { daysBetween, type LocalDate } from '../domain/localDate';
import { LAST_STAGE, type WaitUnit } from '../domain/schedule';
import { subjectOf, type Subject, type SubjectColor, type SubjectFilter } from '../domain/subject';
import {
  currentNote, dueAfter, isEarlyReview, lastRecall, RATINGS, sectionOf, suggestedWait, type HistoryResult, type Rating, type Section, type Topic,
} from '../domain/topic';
import type { Measure, PeriodUnit, ProgressRange } from '../domain/progress';
import { scoreOf, studyForReview, suggestRating, type Answer, type AnswerResult, type Score, type StudySession } from '../domain/questions';
import type { Theme } from './settings';

export type { AnswerResult, Measure, ProgressRange, StudySession, SubjectColor, SubjectFilter };
export type ScoreDto = Score;
export type SubjectDto = Subject;

export interface TopicDto {
  readonly id: string;
  readonly name: string;
  readonly notes: string | null;
  readonly subject: string | null;
  readonly subjectColor: SubjectColor | null;
  /** Fixed steps finished, 0 to 4. */
  readonly stage: number;
  /** True while the topic is on the fixed 1 day / 3 days / 1 week / 1 month steps. */
  readonly onFixedSteps: boolean;
  readonly lastReviewed: string;
  readonly due: string;
  /** Days from today to the due date: 0 today, negative when late. */
  readonly daysUntilDue: number;
  readonly section: Section;
  /** True if a review today, or on the day being logged, is early, so Good repeats the current step. */
  readonly reviewIsEarly: boolean;
  /** The next due date each rating would give today, or on the day being logged. Null where the user has to choose the wait. */
  readonly ratingOutcomes: Readonly<Record<Rating, string | null>>;
  /** The wait to offer for each rating where the user has to choose one. */
  readonly suggestedWaits: Readonly<Record<Rating, WaitDto | null>>;
  /** What the user wrote most recently in an earlier review, to compare with. */
  readonly lastRecall: { readonly date: string; readonly text: string } | null;
  /** What the user wanted to work on after the latest review. */
  readonly workOn: string | null;
  /** How many questions of their own the user has for it. */
  readonly questionCount: number;
  /** How the questions went for the review being made, once they were answered. */
  readonly reviewScore: {
    readonly score: ScoreDto;
    readonly unanswered: number;
    /** Null if the user stopped early. */
    readonly suggested: Rating | null;
  } | null;
}

/** How long until the next review, such as 2 months. */
export interface WaitDto {
  readonly count: number;
  readonly unit: WaitUnit;
}

/** Everything done on one topic, newest first. */
export interface PastReviewsDto {
  readonly topicId: string;
  readonly name: string;
  readonly subjectColor: SubjectColor | null;
  readonly today: string;
  readonly entries: readonly PastEntryDto[];
}

/** A review, or the topic being added or restarted; or a time its questions were studied. */
export type PastEntryDto = PastReviewDto | PastStudyDto;

export interface PastReviewDto {
  /** Its place in the topic's history, for changing it. */
  readonly index: number;
  readonly date: string;
  readonly result: HistoryResult;
  /** What the user wrote, if anything. */
  readonly recall: string | null;
  /** What the user wanted to work on next, if anything. */
  readonly note: string | null;
  /** The topic's questions, if they were answered in this review. */
  readonly questions: ScoredAnswersDto | null;
}

/** One question as it was asked, and how the user's answer went. */
export interface AnswerDto {
  readonly question: string;
  readonly result: AnswerResult;
  /** What the user wrote, if anything. */
  readonly text: string | null;
}

export interface ScoredAnswersDto {
  readonly score: ScoreDto;
  readonly unanswered: number;
  readonly answers: readonly AnswerDto[];
}

/** The questions were studied outside a review. */
export interface PastStudyDto extends ScoredAnswersDto {
  readonly result: 'questions';
  /** Its place among the topic's studies. */
  readonly index: number;
  readonly date: string;
}

/** How a question went one time it was answered. */
export interface DatedAnswerDto {
  readonly date: string;
  readonly result: AnswerResult;
  readonly text: string | null;
}

export interface QuestionDto {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
  /** Null if it was never answered. */
  readonly last: DatedAnswerDto | null;
}

/** newest: added last. weakest, strongest: by average score, with questions never answered at the end. */
export type QuestionSort = 'newest' | 'weakest' | 'strongest';

/** A question with how the user has done on it over time. */
export interface ListedQuestionDto extends QuestionDto {
  /** Null if it was never answered. */
  readonly stats: (ScoreDto & { readonly counts: Readonly<Record<AnswerResult, number>> }) | null;
  /** Every saved answer, newest first. */
  readonly history: readonly DatedAnswerDto[];
}

export interface QuestionsDto {
  readonly topicId: string;
  readonly name: string;
  readonly today: string;
  /** How many questions the topic has, whatever is listed. */
  readonly total: number;
  readonly questions: readonly ListedQuestionDto[];
  /** How many were missed or partly known last time. */
  readonly weakCount: number;
  /** Over every saved answer to these questions; null if there is none. */
  readonly score: ScoreDto | null;
}

/** A session as it is now. */
export interface StudyDto {
  /** answering: each question once, for the score. practicing: another round, which doesn't change it. done: the summary. */
  readonly phase: 'answering' | 'practicing' | 'done';
  readonly today: string;
  /** 1 is the first round. */
  readonly round: number;
  /** Which question of this round is being asked, out of `total`. */
  readonly number: number;
  readonly total: number;
  /** How many were missed, partly known and known in this round. */
  readonly results: Readonly<Record<AnswerResult, number>>;
  /** Whether there can be another round. */
  readonly canKeepStudying: boolean;
  /** The question being asked; null when done. */
  readonly current: QuestionDto | null;
  /** From the first round. Null while nothing is answered. */
  readonly score: ScoreDto | null;
  readonly answers: readonly AnswerDto[];
  readonly unanswered: number;
}

/** A share of the points that could be had, from 0 to 100, over how many reviews or answers. */
export interface ScoreShareDto {
  readonly percent: number;
  readonly count: number;
}

/** The average of one day, week or month. Those without results are left out. */
export interface PeriodShareDto extends ScoreShareDto {
  readonly from: string;
  readonly to: string;
}

export interface ProgressTopicDto {
  readonly id: string;
  readonly name: string;
  readonly subject: string | null;
  readonly subjectColor: SubjectColor | null;
  readonly archived: boolean;
}

/** Results over time, for the topics that the filters leave. */
export interface ProgressDto {
  readonly today: string;
  /** The first day shown. The last is today. */
  readonly from: string;
  /** What each point of the average covers. */
  readonly unit: PeriodUnit;
  /** The topics to choose from, by name: all in the subject. */
  readonly choices: readonly ProgressTopicDto[];
  /** Those chosen; none means all. */
  readonly chosenIds: readonly string[];
  /** Null when there are no results in this time. */
  readonly total: ScoreShareDto | null;
  /** Of all shown topics together. */
  readonly average: readonly PeriodShareDto[];
  /** Those with results in this time, the weakest first, each with its own averages. */
  readonly topics: readonly (ProgressTopicDto & ScoreShareDto & { readonly points: readonly PeriodShareDto[] })[];
}

export interface TopicListDto {
  readonly today: string;
  readonly total: number;
  readonly due: readonly TopicDto[];
  readonly later: readonly TopicDto[];
  readonly archived: readonly TopicDto[];
  readonly canUndo: boolean;
  /** Every subject with a topic that isn't archived, by name, whatever is shown. */
  readonly subjects: readonly SubjectDto[];
  /** True if any topic has a subject, archived or not. */
  readonly usesSubjects: boolean;
  /** The subjects of the topics in `archived`, and how many each has there. */
  readonly archivedSubjects: readonly (SubjectDto & { readonly count: number })[];
  /** True if some topic that isn't archived has no subject. */
  readonly someWithoutSubject: boolean;
  /** The filter these lists really follow: null, everything, if the one asked for has no topics any more. */
  readonly subjectFilter: SubjectFilter;
}

/** The topics a review on an earlier day can be logged for, and the others with the reason. */
export interface LoggableTopicsDto {
  readonly list: TopicListDto;
  readonly unavailable: readonly UnavailableTopicDto[];
}

export interface UnavailableTopicDto {
  readonly topicId: string;
  readonly name: string;
  /** After the day being logged, which is why it can't be chosen. */
  readonly lastReviewed: string;
}

/** One mark on a calendar day: something done that day, or a review due. */
export interface CalendarEntryDto {
  readonly topicId: string;
  readonly name: string;
  /** studied / good / hard / forgot: done that day. due: a review waiting. */
  readonly kind: HistoryResult | 'due';
  readonly subject: string | null;
  readonly subjectColor: SubjectColor | null;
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
    readonly due: string; readonly recall: string | null; readonly note: string | null;
    /** The day it was logged on, when that isn't simply a review made now. */
    readonly loggedOn?: string;
  }
  | { readonly kind: 'date-set'; readonly name: string; readonly due: string }
  | { readonly kind: 'restarted'; readonly name: string; readonly due: string }
  | { readonly kind: 'renamed'; readonly name: string }
  /** subject: null when it was removed. */
  | { readonly kind: 'subject-set'; readonly name: string; readonly subject: string | null }
  /** The color of every topic in it changed. */
  | { readonly kind: 'subject-recolored'; readonly subject: string }
  | { readonly kind: 'notes-saved' | 'notes-removed'; readonly name: string }
  | { readonly kind: 'recall-deleted' | 'review-note-saved' | 'review-note-removed'; readonly name: string }
  /** archived false: restored. */
  | { readonly kind: 'archived'; readonly archived: boolean; readonly name: string; readonly due: string }
  | { readonly kind: 'subject-archived'; readonly archived: boolean; readonly subject: string; readonly count: number }
  | { readonly kind: 'question-added' | 'question-changed' | 'question-deleted' | 'studied-questions'; readonly name: string }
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
export const toAnswerDto = ({ question, result, text }: Answer): AnswerDto => ({ question, result, text: text ?? null });

function reviewScore(topic: Topic, day: LocalDate): TopicDto['reviewScore'] {
  const study = studyForReview(topic, day);
  const score = study && scoreOf(study.answers);
  return score && { score, unanswered: study.unanswered ?? 0, suggested: study.unanswered ? null : suggestRating(score) };
}

export function toTopicDto(
  topic: Topic, today: LocalDate, subjectColor: SubjectColor | null, reviewDay = today,
): TopicDto {
  const byRating = <T>(of: (rating: Rating) => T) => Object.fromEntries(RATINGS.map((r) => [r, of(r)])) as Record<Rating, T>;
  return {
    id: topic.id,
    name: topic.name,
    notes: topic.notes ?? null,
    subject: subjectOf(topic),
    subjectColor,
    stage: topic.stage,
    onFixedSteps: topic.stage < LAST_STAGE,
    lastReviewed: topic.last,
    due: topic.due,
    daysUntilDue: daysBetween(today, topic.due),
    section: sectionOf(topic, today),
    reviewIsEarly: isEarlyReview(topic, reviewDay),
    ratingOutcomes: byRating((r) => dueAfter(topic, r, reviewDay)),
    suggestedWaits: byRating((r) => suggestedWait(topic, r, reviewDay)),
    lastRecall: lastRecall(topic),
    workOn: currentNote(topic),
    questionCount: topic.questions?.length ?? 0,
    reviewScore: reviewScore(topic, reviewDay),
  };
}
