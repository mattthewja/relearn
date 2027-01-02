import { MotionConfig } from 'motion/react';
import { useEffect, useState } from 'react';
import type { Container } from '../composition/container';
import { AddTopicForm } from './components/AddTopicForm';
import { ArchivedTopics } from './components/ArchivedTopics';
import { CalendarView } from './components/CalendarView';
import { Intro } from './components/Intro';
import { LoadErrorBanner } from './components/LoadErrorBanner';
import { PastReviewsDialog } from './components/PastReviewsDialog';
import { PreferencesDialog } from './components/PreferencesDialog';
import { ProgressView } from './components/ProgressView';
import { QuestionsDialog } from './components/QuestionsDialog';
import { SubjectFilterBar } from './components/SubjectFilterBar';
import { ToastBar } from './components/ToastBar';
import { TopicLists } from './components/TopicLists';
import { clockTime, longDate, withinSubject } from './format';
import { useRelearn } from './hooks/useRelearn';

function isTyping(target: EventTarget | null): boolean {
  return (target instanceof HTMLInputElement && target.type !== 'checkbox') || target instanceof HTMLTextAreaElement;
}

export function App({ container }: { container: Container }) {
  const app = useRelearn(container);
  const { status, list, settings, toast, view, query, setQuery, panel, setPanel, undo, change, topics } = app;
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const dialogOpen = preferencesOpen || app.pastReviewsOf !== null || app.questionsOf !== null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialogOpen) return; // the dialog handles its own keys
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !isTyping(e.target)) {
        e.preventDefault();
        void undo();
      }
      if (e.key === 'Escape' && panel && (['review', 'log'].includes(panel.kind) || !isTyping(e.target))) {
        setPanel(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [undo, panel, setPanel, dialogOpen]);

  const showView = (next: 'calendar' | 'lists') => { if (next !== view) app.showView(next); };

  if (!list) return null;
  const ready = status.kind === 'ready';
  const searching = query.trim() !== '';
  const shown = list.due.length + list.later.length + list.archived.length;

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
              <button type="button" aria-pressed={view === 'calendar'} onClick={() => showView('calendar')}>
                Calendar
              </button>
              <button type="button" aria-pressed={view === 'lists'} onClick={() => showView('lists')}>Lists</button>
              <button type="button" aria-pressed={view === 'progress'} onClick={() => app.showProgress([])}>Progress</button>
            </div>
            <button type="button" className="link" aria-haspopup="dialog"
              onClick={() => { app.refreshSettings(); setPreferencesOpen(true); }}>Preferences</button>
          </div>
        </header>

        {status.kind === 'unreadable' && (
          <LoadErrorBanner location={status.location} reason={status.reason} onShowFile={() => void app.revealDataFile()} />
        )}

        <SubjectFilterBar list={list} onChange={app.showSubject}
          onArchive={(subject) => void change(() => topics.archiveSubject(subject))} />

        {view === 'calendar' ? (
          <CalendarView app={app} list={list} canAdd={ready} />
        ) : view === 'progress' ? (
          list.total === 0 ? ready && <Intro /> : <ProgressView app={app} list={list} />
        ) : (
          <>
            {ready && <AddTopicForm today={list.today} subjects={list.subjects} defaultSubject={list.subjectFilter?.name ?? ''}
              onAdd={(name, studied, subject) => change(() => topics.add(name, studied, subject))} />}

            {list.total > 0 && (
              <input className="search" type="search" placeholder="Search topics" aria-label="Search topics"
                value={query} onChange={(e) => setQuery(e.target.value)} />
            )}

            {ready && list.total === 0 && <Intro />}
            {searching && shown === 0 && <p className="empty">No topics match your search{withinSubject(list.subjectFilter)}.</p>}

            <TopicLists id="lists" list={{ ...list, archived: [] }} app={app}
              {...(list.total > 0 && !searching ? { nothingDueText: list.subjectFilter ? `Nothing due${withinSubject(list.subjectFilter)}.` : 'Nothing due. Nice work.' } : {})} />
            <ArchivedTopics list={list} app={app} searching={searching} />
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
        bySubject={list.usesSubjects} noteEdits={app.noteEdits} onNoteEdit={app.setNoteEdit}
        onSaveNote={(id, index, note) => change(() => topics.setReviewNote(id, index, note), { inPlace: true })}
        onDeleteText={(id, index) => change(() => topics.deleteRecall(id, index), { inPlace: true })}
        onUndo={() => undo({ inPlace: true })}
        onClose={() => app.setPastReviewsOf(null)} />
      <QuestionsDialog app={app} />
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
