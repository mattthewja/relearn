import { LayoutGroup, MotionConfig } from 'motion/react';
import { useEffect } from 'react';
import type { Container } from '../composition/container';
import { AddTopicForm } from './components/AddTopicForm';
import { LoadErrorBanner } from './components/LoadErrorBanner';
import { SettingsFooter } from './components/SettingsFooter';
import { ToastBar } from './components/ToastBar';
import { TopicSection } from './components/TopicSection';
import { longDate } from './format';
import { useRelearn } from './hooks/useRelearn';

function isTyping(target: EventTarget | null): boolean {
  return (target instanceof HTMLInputElement && target.type !== 'checkbox') || target instanceof HTMLTextAreaElement;
}

export function App({ container }: { container: Container }) {
  const app = useRelearn(container);
  const { status, list, settings, toast, query, setQuery, panel, setPanel, undo, change, topics } = app;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !isTyping(e.target)) {
        e.preventDefault();
        void undo();
      }
      if (e.key === 'Escape' && panel && (panel.kind === 'review' || panel.kind === 'menu' || !isTyping(e.target))) {
        setPanel(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [undo, panel, setPanel]);

  if (!list) return null;
  const ready = status.kind === 'ready';
  const searching = query.trim() !== '';
  const shown = list.due.length + list.pick.length + list.later.length;

  return (
    <MotionConfig reducedMotion="user">
      <main>
        <header>
          <h1>Relearn</h1>
          <p className="muted">{longDate(list.today)}</p>
        </header>

        {status.kind === 'unreadable' && (
          <LoadErrorBanner location={status.location} reason={status.reason} onShowFile={() => void app.revealDataFile()} />
        )}

        {ready && <AddTopicForm today={list.today} onAdd={(name, studied) => change(() => topics.add(name, studied))} />}

        {list.total > 0 && (
          <input className="search" type="search" placeholder="Search topics" aria-label="Search topics"
            value={query} onChange={(e) => setQuery(e.target.value)} />
        )}

        {ready && list.total === 0 && (
          <p className="empty intro">
            Add something you studied. Relearn tells you when to come back to it: after 1 day, 3 days, 1 week
            and 1 month, then on dates you pick.
          </p>
        )}
        {searching && shown === 0 && <p className="empty">No topics match your search.</p>}

        <LayoutGroup>
          <TopicSection title="Due now" topics={list.due} today={list.today} app={app}
            {...(list.total > 0 && !searching ? { emptyText: 'Nothing due. Nice work.' } : {})} />
          <TopicSection title="Pick the next date" topics={list.pick} today={list.today} app={app} />
          <TopicSection title="Coming up" topics={list.later} today={list.today} app={app} />
        </LayoutGroup>

        {settings && <SettingsFooter settings={settings} onOpenAtLoginChange={(on) => void app.setOpenAtLogin(on)} />}
      </main>
      <ToastBar toast={toast} onUndo={() => void undo()} />
    </MotionConfig>
  );
}
