import { LayoutGroup, MotionConfig } from 'motion/react';
import { useEffect, useState } from 'react';
import type { Container } from '../composition/container';
import { AddTopicForm } from './components/AddTopicForm';
import { CalendarView } from './components/CalendarView';
import { LoadErrorBanner } from './components/LoadErrorBanner';
import { PreferencesDialog } from './components/PreferencesDialog';
import { ToastBar } from './components/ToastBar';
import { TopicSection } from './components/TopicSection';
import { clockTime, longDate } from './format';
import { useRelearn } from './hooks/useRelearn';

function isTyping(target: EventTarget | null): boolean {
  return (target instanceof HTMLInputElement && target.type !== 'checkbox') || target instanceof HTMLTextAreaElement;
}

export function App({ container }: { container: Container }) {
  const app = useRelearn(container);
  const { status, list, settings, toast, query, setQuery, panel, setPanel, undo, change, topics } = app;
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [view, setView] = useState<'lists' | 'calendar'>('lists');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (preferencesOpen) return; // the dialog handles its own keys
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
  }, [undo, panel, setPanel, preferencesOpen]);

  const showView = (next: typeof view) => {
    if (next === view) return;
    setPanel(null);
    setView(next);
  };

  if (!list) return null;
  const ready = status.kind === 'ready';
  const searching = query.trim() !== '';
  const shown = list.due.length + list.pick.length + list.later.length;

  return (
    <MotionConfig reducedMotion="user">
      <main>
        <header>
          <div>
            <h1>Relearn</h1>
            <p className="muted">{longDate(list.today)}</p>
          </div>
          <div className="header-actions">
            <div className="view-switch" role="group" aria-label="View">
              <button type="button" aria-pressed={view === 'lists'} onClick={() => showView('lists')}>Lists</button>
              <button type="button" aria-pressed={view === 'calendar'} onClick={() => showView('calendar')}>
                Calendar
              </button>
            </div>
            <button type="button" className="link" aria-haspopup="dialog"
              onClick={() => { app.refreshSettings(); setPreferencesOpen(true); }}>Preferences</button>
          </div>
        </header>

        {status.kind === 'unreadable' && (
          <LoadErrorBanner location={status.location} reason={status.reason} onShowFile={() => void app.revealDataFile()} />
        )}

        {view === 'calendar' ? (
          <CalendarView topics={topics} today={list.today} settings={settings}
            reviewing={panel?.kind === 'review' ? panel.id : null}
            onReviewing={(id) => setPanel(id === null ? null : { id, kind: 'review' })}
            drafts={app.drafts} onDraft={app.setDraft}
            onRate={(id, rating) => void app.rate(id, rating)}
            {...(ready ? { onAdd: (name: string, studied: string) => change(() => topics.add(name, studied)) } : {})} />
        ) : (
          <>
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
          </>
        )}

        {settings && (
          <footer>
            <p className="muted">
              {settings.remindersOn
                ? <>Relearn stays in the tray and reminds you once a day from {clockTime(settings.reminderTime)} when
                  something is due.</>
                : 'Relearn stays in the tray. Daily reminders are off.'}{' '}
              Change this in Preferences.
            </p>
          </footer>
        )}
      </main>
      <ToastBar toast={toast} onUndo={() => void undo()} />
      {settings && (
        <PreferencesDialog open={preferencesOpen} settings={settings} about={app.about}
          onThemeChange={app.setTheme}
          onRemindersOnChange={app.setRemindersOn}
          onReminderTimeChange={app.setReminderTime}
          onShowDataFolder={() => void app.revealDataFile()}
          transfer={app.transfer} topicCount={list.total} topicsReady={ready}
          onImport={(mode) => {
            setPreferencesOpen(false); // so the message and its Undo button can be reached
            void change(() => app.transfer.confirmImport(mode));
          }}
          onOpenAtLoginChange={app.setOpenAtLogin}
          onClose={() => setPreferencesOpen(false)} />
      )}
    </MotionConfig>
  );
}
