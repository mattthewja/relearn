import { MotionConfig } from 'motion/react';
import { useEffect, useState } from 'react';
import type { Container } from '../composition/container';
import { AddTopicForm } from './components/AddTopicForm';
import { CalendarView } from './components/CalendarView';
import { LoadErrorBanner } from './components/LoadErrorBanner';
import { PastReviewsDialog } from './components/PastReviewsDialog';
import { PreferencesDialog } from './components/PreferencesDialog';
import { ToastBar } from './components/ToastBar';
import { TopicLists } from './components/TopicLists';
import { clockTime, longDate } from './format';
import { useRelearn } from './hooks/useRelearn';

function isTyping(target: EventTarget | null): boolean {
  return (target instanceof HTMLInputElement && target.type !== 'checkbox') || target instanceof HTMLTextAreaElement;
}

export function App({ container }: { container: Container }) {
  const app = useRelearn(container);
  const { status, list, settings, toast, query, setQuery, panel, setPanel, undo, change, topics } = app;
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const dialogOpen = preferencesOpen || app.pastReviewsOf !== null;
  const [view, setView] = useState<'lists' | 'calendar'>('lists');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialogOpen) return; // the dialog handles its own keys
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
  }, [undo, panel, setPanel, dialogOpen]);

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
          <CalendarView app={app} today={list.today} canAdd={ready} />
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

            <TopicLists id="lists" list={list} app={app}
              {...(list.total > 0 && !searching ? { nothingDueText: 'Nothing due. Nice work.' } : {})} />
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
      <PastReviewsDialog past={app.pastReviewsOf === null ? null : topics.pastReviews(app.pastReviewsOf)}
        noteEdits={app.noteEdits} onNoteEdit={app.setNoteEdit}
        onSaveNote={(id, index, note) => change(() => topics.setReviewNote(id, index, note), { inPlace: true })}
        onDeleteText={(id, index) => change(() => topics.deleteRecall(id, index), { inPlace: true })}
        onUndo={() => undo({ inPlace: true })}
        onClose={() => app.setPastReviewsOf(null)} />
      <ToastBar toast={toast} onUndo={() => void undo()} />
      {settings && (
        <PreferencesDialog open={preferencesOpen} settings={settings} about={app.about}
          onThemeChange={app.setTheme}
          onWeekStartChange={app.setWeekStart}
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
