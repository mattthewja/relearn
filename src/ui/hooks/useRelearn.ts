// Screen state, kept in one place. Every change goes through the controllers.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AboutDto, ChangeDto, SettingsDto, SubjectFilter, TopicListDto } from '../../application/dto';
import type { Container } from '../../composition/container';
import {
  draftKey, draftOf, EMPTY_DRAFT, noteEditKey, withDraft, withNoteEdit, withRestoredDraft, type Draft, type Drafts, type DraftWait,
  type NoteEdits,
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

  /** Show one subject. What is open on a card closes, as the card may not be shown any more. */
  const showSubject = useCallback((filter: SubjectFilter) => {
    subjectRef.current = filter;
    setPanel(null);
    refresh();
  }, [refresh]);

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
      setNoteEdit(review.topicId, topics.pastReviews(review.topicId).entries.length, null);
    }
    return result;
  }, options), [change, topics, setNoteEdit]);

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
    status, list, settings, about, toast, panel, query, drafts, noteEdits, pastReviewsOf,
    setQuery, showSubject, setPanel, setDraft, setNoteEdit, setPastReviewsOf, change, rate, undo, refreshSettings,
    setOpenAtLogin, setReminderTime, setRemindersOn, setTheme, setWeekStart,
    dismissToast: () => setToast(null),
    revealDataFile: () => topics.revealDataFile(),
    topics, transfer,
  };
}

export type Relearn = ReturnType<typeof useRelearn>;
