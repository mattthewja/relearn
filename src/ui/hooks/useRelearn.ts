// Screen state, kept in one place. Every change goes through the controllers.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AboutDto, ChangeDto, Measure, ProgressRange, SettingsDto, StudySession, SubjectFilter, TopicListDto } from '../../application/dto';
import type { Container } from '../../composition/container';
import {
  draftKey, draftOf, EMPTY_DRAFT, noteEditKey, withDraft, withNoteEdit, withRestoredDraft, type Draft, type Drafts, type DraftWait,
  type NoteEdits, type QuestionDraft,
} from '../drafts';
import { describeChange } from '../format';

export interface Toast {
  readonly id: number;
  readonly message: string;
  readonly canUndo: boolean;
}

export type LoadStatus =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready' }
  | { readonly kind: 'unreadable'; readonly location: string; readonly reason: string };

/**
 * Which part of which card is open. Only one at a time. logDay: the card is in
 * the list for logging a review on that day, which can show a topic a second time.
 */
export type OpenPanel =
  | { readonly id: string; readonly kind: 'review' | 'log' | 'rename' | 'subject' | 'date' | 'notes'; readonly logDay?: string | undefined }
  | null;

/** What is shown under the header. */
export type View = 'calendar' | 'lists' | 'progress';

/** What the graph shows, beside the subject, which all views share. */
export interface ProgressFilters {
  readonly measure: Measure;
  readonly range: ProgressRange;
  /** None means every topic in the subject. */
  readonly topicIds: readonly string[];
}

/** Going through a topic's questions. */
export interface Studying {
  readonly session: StudySession;
  /** What is written for the question being asked. */
  readonly text: string;
  /** Its answer is shown. */
  readonly revealed: boolean;
}

/** One entry set, or removed when `value` is null. */
function withEntry<T>(all: Readonly<Record<string, T>>, key: string, value: T | null): Readonly<Record<string, T>> {
  const { [key]: _old, ...rest } = all;
  return value === null ? rest : { ...rest, [key]: value };
}

const TOAST_MS = 6000;

export function useRelearn(container: Container) {
  const { topics, settings: settingsController, transfer } = container;
  const [status, setStatus] = useState<LoadStatus>({ kind: 'loading' });
  const [query, setQuery] = useState('');
  const [list, setList] = useState<TopicListDto | null>(null);
  const [settings, setSettings] = useState<SettingsDto | null>(null);
  const [about, setAbout] = useState<AboutDto | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [panel, setPanel] = useState<OpenPanel>(null);
  const [drafts, setDrafts] = useState<Drafts>({});
  const [noteEdits, setNoteEdits] = useState<NoteEdits>({});
  /** The topic whose past reviews are open. */
  const [pastReviewsOf, setPastReviewsOf] = useState<string | null>(null);
  /**
   * The topic whose questions are open. During its review, which is still open
   * below: fromReview to answer them, adding to only write new ones.
   */
  const [questionsOf, setQuestionsOf] = useState<{ readonly id: string; readonly fromReview?: boolean; readonly adding?: boolean } | null>(null);
  // By topic. Like the drafts, these stay when the dialog closes.
  const [questionDrafts, setQuestionDrafts] = useState<Readonly<Record<string, QuestionDraft>>>({});
  const [studying, setAllStudying] = useState<Readonly<Record<string, Studying>>>({});
  const studyBusy = useRef(false);
  const [view, setView] = useState<View>('calendar');
  const [progressFilters, setAllProgressFilters] = useState<ProgressFilters>({ measure: 'reviews', range: 'quarter', topicIds: [] });
  const queryRef = useRef(query);
  queryRef.current = query;
  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;

  /** What the lists are limited to. Follows the lists: they show everything once a subject is gone. */
  const subjectRef = useRef<SubjectFilter>(null);
  const readList = useCallback(() => {
    const next = topics.list(queryRef.current, subjectRef.current);
    subjectRef.current = next.subjectFilter;
    setList(next);
    return next;
  }, [topics]);
  const refresh = useCallback(() => { readList(); }, [readList]);

  const setProgressFilters = useCallback((part: Partial<ProgressFilters>) => {
    setAllProgressFilters((all) => ({ ...all, ...part }));
  }, []);

  /** Show one subject. What is open on a card closes, as the card may not be shown any more. */
  const showSubject = useCallback((filter: SubjectFilter) => {
    subjectRef.current = filter;
    setPanel(null);
    setProgressFilters({ topicIds: [] });
    refresh();
  }, [refresh, setProgressFilters]);

  const showView = useCallback((next: View) => {
    setPanel(null);
    setView(next);
  }, []);

  /** Open the graph with its filters set: on these topics, or on all of them in the subject being shown. */
  const showProgress = useCallback((topicIds: readonly string[], measure?: Measure) => {
    setProgressFilters({ topicIds, ...(measure ? { measure } : {}) });
    showView('progress');
  }, [showView, setProgressFilters]);

  const showToast = useCallback((message: string, canUndo: boolean) => {
    setToast({ id: Date.now(), message, canUndo });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  // Load once, then start background work (reminders need loaded topics).
  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      // Settings load alongside the topics, so the chosen theme shows at once.
      const [result, loadedSettings] = await Promise.all([topics.load(), settingsController.get()]);
      if (cancelled) return;
      setSettings(loadedSettings);
      setStatus(result.ok ? { kind: 'ready' } : { kind: 'unreadable', location: result.location, reason: result.reason });
      refresh();
      stop = container.start();
      settingsController.about().then((info) => { if (!cancelled) setAbout(info); })
        .catch((err) => console.error('Could not read app details', err));
    })();
    return () => { cancelled = true; stop?.(); };
  }, [container, topics, settingsController, refresh]);

  // Re-sort when the day changes while the window is open.
  useEffect(() => {
    const timer = setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [refresh]);

  useEffect(refresh, [query, refresh]);

  /**
   * Run a change, refresh, and report it. Errors are shown in the toast.
   * inPlace: the caller reports it, and the open panel stays open.
   */
  const change = useCallback(async (action: () => Promise<ChangeDto | null>, { inPlace = false } = {}) => {
    try {
      const result = await action();
      if (!inPlace) setPanel(null);
      const next = readList();
      if (inPlace) setToast(null); // its Undo would now reverse this change instead
      else if (result) showToast(describeChange(result, next.today), result.kind !== 'undone');
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), false);
      return false;
    }
  }, [readList, showToast]);

  const setDraft = useCallback((key: string, part: Partial<Draft>) => setDrafts((all) => withDraft(all, key, part)), []);

  /** Keep what is being typed in a past review's note; null closes its editor. */
  const setNoteEdit = useCallback((id: string, index: number, text: string | null) => {
    setNoteEdits((all) => withNoteEdit(all, noteEditKey(id, index), text));
  }, []);

  /** Rate a review made now, or one done on `logDay`; `wait` is when to review next, if that isn't fixed. What was written stays if saving fails. */
  const rate = useCallback(async (id: string, rating: string, wait: DraftWait | null, logDay?: string) => {
    const key = draftKey(id, logDay);
    const draft = draftOf(draftsRef.current, key);
    const saved = await change(() => (logDay === undefined
      ? topics.review(id, rating, draft, wait) : topics.logReview(id, rating, logDay, draft.note, wait)));
    if (saved) setDraft(key, EMPTY_DRAFT);
    return saved;
  }, [change, topics, setDraft]);

  const undo = useCallback((options?: { inPlace?: boolean }) => change(async () => {
    const result = await topics.undo();
    const review = result?.kind === 'undone' ? result.review : null;
    if (review) {
      setDrafts((all) => withRestoredDraft(all, draftKey(review.topicId, review.loggedOn), review));
      // The review is gone, so its note can't be edited any more.
      setNoteEdit(review.topicId, topics.pastReviews(review.topicId).entries.filter((e) => e.result !== 'questions').length, null);
    }
    return result;
  }, options), [change, topics, setNoteEdit]);

  const setQuestionDraft = useCallback((id: string, draft: QuestionDraft | null) => {
    setQuestionDrafts((all) => withEntry(all, id, draft));
  }, []);

  const setStudying = useCallback((id: string, next: Studying | null) => {
    setAllStudying((all) => withEntry(all, id, next));
  }, []);

  const startStudy = useCallback((id: string, scope: 'all' | 'weak') => {
    setStudying(id, { session: topics.startStudy(id, scope), text: '', revealed: false });
  }, [topics, setStudying]);

  /** Go straight to answering a topic's questions, or go on where the user was. */
  const studyInReview = (id: string) => {
    const now = studying[id] ?? null;
    setStudying(id, { text: '', revealed: false, ...now, session: topics.studyInReview(id, now?.session ?? null) });
    setQuestionsOf({ id, fromReview: true });
  };

  /** Answer or stop. The question and what was written stay if saving fails. */
  const stepStudy = async (
    id: string, step: (session: StudySession) => Promise<{ readonly session: StudySession; readonly change: ChangeDto | null }>,
  ) => {
    const now = studying[id];
    if (!now || studyBusy.current) return;
    studyBusy.current = true;
    let session = now.session;
    const done = await change(async () => {
      const result = await step(now.session);
      session = result.session;
      return result.change;
    }, { inPlace: true });
    studyBusy.current = false;
    if (done) setStudying(id, { session, text: '', revealed: false });
  };

  /** Read the settings again: some, like opening at sign-in, can change outside Relearn. */
  const refreshSettings = useCallback(() => {
    settingsController.get().then(setSettings).catch((err) => console.error('Could not read settings', err));
  }, [settingsController]);

  /** Save a setting, then re-read all settings. Errors are shown in the toast. */
  const saveSetting = useCallback(async (save: () => Promise<void>) => {
    try {
      await save();
      setSettings(await settingsController.get());
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), false);
      return false;
    }
  }, [settingsController, showToast]);

  const setOpenAtLogin = useCallback(
    (enabled: boolean) => saveSetting(() => settingsController.setOpenAtLogin(enabled)),
    [saveSetting, settingsController],
  );

  const setReminderTime = useCallback(
    (time: string) => saveSetting(() => settingsController.setReminderTime(time)),
    [saveSetting, settingsController],
  );

  const setRemindersOn = useCallback(
    (enabled: boolean) => saveSetting(() => settingsController.setRemindersOn(enabled)),
    [saveSetting, settingsController],
  );

  const setTheme = useCallback(
    (theme: string) => saveSetting(() => settingsController.setTheme(theme)),
    [saveSetting, settingsController],
  );

  const setWeekStart = useCallback(
    (day: number) => saveSetting(() => settingsController.setWeekStart(day)),
    [saveSetting, settingsController],
  );

  // The page's colours follow the theme through CSS `color-scheme`.
  const theme = settings?.theme ?? 'system';
  useEffect(() => {
    if (theme === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  }, [theme]);

  return {
    status, list, settings, about, toast, panel, query, drafts, noteEdits, pastReviewsOf, questionsOf, questionDrafts, studying, view, progressFilters,
    setQuery, showSubject, setPanel, setDraft, setNoteEdit, setPastReviewsOf, change, rate, undo, refreshSettings,
    showView, showProgress, setProgressFilters, setQuestionsOf, setQuestionDraft, setStudying, startStudy, studyInReview, stepStudy,
    setOpenAtLogin, setReminderTime, setRemindersOn, setTheme, setWeekStart,
    dismissToast: () => setToast(null),
    revealDataFile: () => topics.revealDataFile(),
    topics, transfer,
  };
}

export type Relearn = ReturnType<typeof useRelearn>;
