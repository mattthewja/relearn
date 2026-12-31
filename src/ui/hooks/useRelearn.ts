// Screen state, kept in one place. Every change goes through the controllers.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeDto, SettingsDto, TopicListDto } from '../../application/dto';
import type { Container } from '../../composition/container';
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

/** Which part of which card is open. Only one at a time. */
export type OpenPanel =
  | { readonly id: string; readonly kind: 'menu' | 'review' | 'rename' | 'date' | 'notes' }
  | null;

const TOAST_MS = 6000;

export function useRelearn(container: Container) {
  const { topics, settings: settingsController } = container;
  const [status, setStatus] = useState<LoadStatus>({ kind: 'loading' });
  const [query, setQuery] = useState('');
  const [list, setList] = useState<TopicListDto | null>(null);
  const [settings, setSettings] = useState<SettingsDto | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [panel, setPanel] = useState<OpenPanel>(null);
  const queryRef = useRef(query);
  queryRef.current = query;

  const refresh = useCallback(() => setList(topics.list(queryRef.current)), [topics]);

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
      const result = await topics.load();
      if (cancelled) return;
      setStatus(result.ok ? { kind: 'ready' } : { kind: 'unreadable', location: result.location, reason: result.reason });
      refresh();
      setSettings(await settingsController.get());
      stop = container.start();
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

  /** Run a change, refresh, and report it. Errors are shown in the toast. */
  const change = useCallback(async (action: () => Promise<ChangeDto | null>) => {
    try {
      const result = await action();
      setPanel(null);
      const next = topics.list(queryRef.current);
      setList(next);
      if (result) showToast(describeChange(result, next.today), result.kind !== 'undone');
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), false);
      return false;
    }
  }, [topics, showToast]);

  const undo = useCallback(() => change(() => topics.undo()), [change, topics]);

  const setOpenAtLogin = useCallback(async (enabled: boolean) => {
    await settingsController.setOpenAtLogin(enabled);
    setSettings(await settingsController.get());
  }, [settingsController]);

  return {
    status, list, settings, toast, panel, query,
    setQuery, setPanel, change, undo, setOpenAtLogin,
    dismissToast: () => setToast(null),
    revealDataFile: () => topics.revealDataFile(),
    topics,
  };
}

export type Relearn = ReturnType<typeof useRelearn>;
