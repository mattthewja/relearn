// A topic's own questions, and going through them. Studying them never
// changes the topic's schedule, and questions have no dates of their own.
import { DomainError } from './errors';
import { isLocalDate, type LocalDate } from './localDate';
import type { Rating, Topic } from './topic';

export interface Question {
  /** Unique within its topic. */
  readonly id: string;
  readonly question: string;
  readonly answer: string;
}

/** How well the user's answer matched, as they judged it. */
export type AnswerResult = 'missed' | 'partly' | 'got';
export const ANSWER_RESULTS: readonly AnswerResult[] = ['missed', 'partly', 'got'];

const POINTS: Readonly<Record<AnswerResult, number>> = { missed: 0, partly: 0.5, got: 1 };

export interface Answer {
  /** The question's id. */
  readonly id: string;
  /** The question as it was asked: it can be changed or deleted later. */
  readonly question: string;
  readonly result: AnswerResult;
  /** What the user wrote. Left out when empty. */
  readonly text?: string;
}

/** One time through the questions. */
export interface Study {
  readonly date: LocalDate;
  /** In the order they were asked, each question once. */
  readonly answers: readonly Answer[];
  /** How many questions were left when the user stopped early. Left out when none. */
  readonly unanswered?: number;
  /** How many entries the topic's history had then, to keep both in order. */
  readonly after: number;
  /** All questions were asked as part of a review, which was saved after them. Left out when not. */
  readonly review?: true;
}

export const MAX_QUESTION_LENGTH = 1000;
export const MAX_ANSWER_LENGTH = 5000;

/** What the user types for a question. */
export type QuestionText = Pick<Question, 'question' | 'answer'>;

function cleanText(text: string, what: string, max: number): string {
  const trimmed = text.trim();
  if (trimmed.length > max) throw new DomainError(`${what} can be at most ${max} characters. It has ${trimmed.length} now.`);
  return trimmed;
}

function cleanQuestion({ question, answer }: QuestionText): QuestionText {
  const cleaned = {
    question: cleanText(question, 'A question', MAX_QUESTION_LENGTH),
    answer: cleanText(answer, 'An answer', MAX_ANSWER_LENGTH),
  };
  if (!cleaned.question) throw new DomainError('Write the question first.');
  if (!cleaned.answer) throw new DomainError('Write the answer too, to compare yours with.');
  return cleaned;
}

export function addQuestion(topic: Topic, id: string, text: QuestionText): Topic {
  return { ...topic, questions: [...(topic.questions ?? []), { id, ...cleanQuestion(text) }] };
}

function requireQuestion(topic: Topic, id: string): void {
  if (!topic.questions?.some((q) => q.id === id)) throw new DomainError('That question is not there any more.');
}

/** What was answered before stays as it was. */
export function changeQuestion(topic: Topic, id: string, text: QuestionText): Topic {
  requireQuestion(topic, id);
  const cleaned = cleanQuestion(text);
  return { ...topic, questions: topic.questions!.map((q) => (q.id === id ? { id, ...cleaned } : q)) };
}

/** What was answered before stays in the topic's studies. */
export function deleteQuestion(topic: Topic, id: string): Topic {
  requireQuestion(topic, id);
  const { questions = [], ...rest } = topic;
  const left = questions.filter((q) => q.id !== id);
  return left.length > 0 ? { ...rest, questions: left } : rest;
}

/** Every saved answer to a question, newest first. */
export function answersTo(topic: Topic, id: string): (Answer & { readonly date: LocalDate })[] {
  return (topic.studies ?? []).flatMap(({ date, answers }) => answers.filter((a) => a.id === id).map((a) => ({ ...a, date }))).reverse();
}

/** The questions missed or partly known the last time they were answered. */
export function weakQuestions(topic: Topic): Question[] {
  return (topic.questions ?? []).filter(({ id }) => ['missed', 'partly'].includes(answersTo(topic, id)[0]?.result ?? ''));
}

export interface Score {
  /** Missed 0, Partly ½, Got it 1. */
  readonly points: number;
  /** How many questions were answered. Those left when stopping early don't count. */
  readonly answered: number;
  /** 0 to 100. */
  readonly percent: number;
}

/** Null when nothing was answered. Every question counts the same. */
export function scoreOf(answers: readonly Pick<Answer, 'result'>[]): Score | null {
  if (answers.length === 0) return null;
  const points = answers.reduce((sum, { result }) => sum + POINTS[result], 0);
  return { points, answered: answers.length, percent: Math.round((points / answers.length) * 100) };
}

/** What a score suggests for the review. The user still chooses. */
export const suggestRating = ({ percent }: Score): Rating => (percent >= 80 ? 'good' : percent >= 50 ? 'hard' : 'forgot');

/** The place in the history of the review these questions were part of; -1 if there is none (yet). */
function reviewIndex({ history = [] }: Topic, { review, date, after }: Study): number {
  return review ? history.findIndex((entry, i) => i >= after && entry.date === date) : -1;
}

/** The questions answered in the review at `index` in the history. If that was done twice, the last time counts. */
export function studyInReview(topic: Topic, index: number): Study | null {
  if (topic.history?.[index]?.result === 'studied') return null;
  return topic.studies?.filter((s) => reviewIndex(topic, s) === index).at(-1) ?? null;
}

/** The questions answered for a review on `day` that isn't saved yet. */
export function studyForReview(topic: Topic, day: LocalDate): Study | null {
  return topic.studies?.filter((s) => s.review && s.date === day && reviewIndex(topic, s) === -1).at(-1) ?? null;
}

/** Gives numbers from 0 up to, but not including, 1. */
export type Random = () => number;

/** In random order. `notFirst` doesn't come first, if there is another. */
function shuffled(questions: readonly Question[], random: Random, notFirst?: string): Question[] {
  const result = [...questions];
  const swap = (i: number, j: number) => { [result[i], result[j]] = [result[j]!, result[i]!]; };
  for (let i = result.length - 1; i > 0; i--) swap(i, Math.floor(random() * (i + 1)));
  if (result.length > 1 && result[0]!.id === notFirst) swap(0, 1 + Math.floor(random() * (result.length - 1)));
  return result;
}

/**
 * Going through a set of questions. The first round asks each one once, and
 * gives the score. Then the user can stop, or go on with more rounds, which
 * don't change the score.
 */
export interface StudySession {
  /** answering: the first round. practicing: a later one. done: between rounds, or at the end. */
  readonly phase: 'answering' | 'practicing' | 'done';
  /** The whole set. */
  readonly questions: readonly Question[];
  /** What is left to ask in this round; the first is being asked. */
  readonly queue: readonly Question[];
  /** The first answer to each question, in the order asked. */
  readonly answers: readonly Answer[];
  /** How many questions were left when the user stopped the first round. */
  readonly unanswered: number;
  /** 1 is the first. */
  readonly round: number;
  /** How each question went the last time it was asked, by id, and in which round. */
  readonly latest: Readonly<Record<string, { readonly result: AnswerResult; readonly round: number }>>;
  /** The id of the question answered last. */
  readonly lastAsked: string | null;
  /** The score is for a review that is being made. */
  readonly forReview: boolean;
  readonly scope: StudyScope;
}

/** all: every question. weak: only those missed or partly known last time. */
export type StudyScope = 'all' | 'weak';

/** With three or more questions, it doesn't start with the one the last session started with. */
export function startStudy(topic: Topic, scope: StudyScope, random: Random): StudySession {
  const questions = scope === 'weak' ? weakQuestions(topic) : topic.questions ?? [];
  if (questions.length === 0) throw new DomainError('There are no questions to study.');
  const startedLast = questions.length > 2 ? topic.studies?.at(-1)?.answers[0]?.id : undefined;
  return {
    phase: 'answering', questions, queue: shuffled(questions, random, startedLast), answers: [], unanswered: 0,
    round: 1, latest: {}, lastAsked: null, forReview: false, scope,
  };
}

/** Count the session for the review being made. Only some of the questions say too little about the topic. */
export function countForReview(session: StudySession): StudySession {
  return session.scope === 'all' && session.phase === 'answering' ? { ...session, forReview: true } : session;
}

export type StudyStep =
  | { readonly kind: 'answer'; readonly result: AnswerResult; readonly text: string }
  /** Stop here, before answering the current question. */
  | { readonly kind: 'finish' };

/** The session after the user answered the current question and rated it, or stopped. No question can be passed over. */
export function stepStudy(session: StudySession, step: StudyStep): StudySession {
  const { phase, queue, round } = session;
  const [current, ...left] = queue;
  if (phase === 'done' || !current) throw new DomainError('There is no question to answer.');
  const first = phase === 'answering';
  if (step.kind === 'finish') return { ...session, queue: [], phase: 'done', unanswered: first ? queue.length : 0 };

  const { result } = step;
  const text = cleanText(step.text, 'Your answer', MAX_ANSWER_LENGTH);
  return {
    ...session,
    phase: left.length > 0 ? phase : 'done',
    queue: left,
    answers: first ? [...session.answers, { id: current.id, question: current.question, result, ...(text ? { text } : {}) }] : session.answers,
    latest: { ...session.latest, [current.id]: { result, round } },
    lastAsked: current.id,
  };
}

/** A later round has at least this many questions, if there are so many. */
const MIN_ROUND = 5;

/** True when every question was answered once, so there can be another round. */
export const canKeepStudying = ({ phase, answers, unanswered }: StudySession) => phase === 'done' && answers.length > 0 && unanswered === 0;

/**
 * Another round. It has every question not known yet, and about as many of
 * those that were: knowing one once doesn't mean it stays. Those not asked for
 * longest come first in that choice.
 */
export function keepStudying(session: StudySession, random: Random): StudySession {
  if (!canKeepStudying(session)) throw new DomainError('Answer the questions first.');
  const { questions, latest } = session;
  const weak = questions.filter((q) => latest[q.id]?.result !== 'got');
  const known = shuffled(questions.filter((q) => latest[q.id]?.result === 'got'), random)
    .sort((a, b) => latest[a.id]!.round - latest[b.id]!.round);
  const mixed = [...weak, ...known.slice(0, Math.max(weak.length, MIN_ROUND - weak.length))];
  return {
    ...session, phase: 'practicing', round: session.round + 1, queue: shuffled(mixed, random, session.lastAsked ?? undefined),
  };
}

/** Keep what was answered. The schedule stays as it is. */
export function recordStudy(topic: Topic, { answers, unanswered, forReview }: StudySession, date: LocalDate): Topic {
  if (answers.length === 0) throw new DomainError('No question was answered.');
  const study: Study = {
    date, answers, ...(unanswered > 0 ? { unanswered } : {}), after: topic.history?.length ?? 0, ...(forReview ? { review: true } : {}),
  };
  return { ...topic, studies: [...(topic.studies ?? []), study] };
}

const isCount = (value: unknown) => Number.isInteger(value) && (value as number) >= 0;
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object';

export const isQuestion = (q: unknown): q is Question => isRecord(q)
  && typeof q.id === 'string' && typeof q.question === 'string' && typeof q.answer === 'string';

const isAnswer = (a: unknown): a is Answer => isRecord(a)
  && typeof a.id === 'string' && typeof a.question === 'string' && ANSWER_RESULTS.includes(a.result as AnswerResult)
  && (a.text === undefined || typeof a.text === 'string');

export const isStudy = (s: unknown): s is Study => isRecord(s)
  && isLocalDate(s.date) && Array.isArray(s.answers) && s.answers.length > 0 && s.answers.every(isAnswer)
  && (s.unanswered === undefined || isCount(s.unanswered)) && isCount(s.after)
  && (s.review === undefined || s.review === true);
