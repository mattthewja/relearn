import { motion } from 'motion/react';
import type { CalendarEntryDto, TopicDto } from '../../application/dto';
import { draftKey, draftOf, hasDraft } from '../drafts';
import { KIND_LABELS, nextDay, relativeDays, reviewName, shortDate } from '../format';
import type { OpenPanel, Relearn } from '../hooks/useRelearn';
import { ActionsMenu } from './ActionsMenu';
import { Collapse } from './Collapse';
import { DateEditor } from './DateEditor';
import { NameEditor } from './NameEditor';
import { NotesEditor } from './NotesEditor';
import { ReviewPanel } from './ReviewPanel';

interface Props {
  topic: TopicDto;
  today: string;
  app: Relearn;
  /** What was done on the calendar day being looked at. */
  done?: readonly CalendarEntryDto['kind'][];
  /** Reviews are logged on this day instead of made now. */
  logDay?: string;
}

function Meta({ topic, today }: { topic: TopicDto; today: string }) {
  if (topic.section === 'pick') return <>Reviewed {shortDate(topic.lastReviewed, today)}. All fixed steps done.</>;
  const due = topic.due!;
  const days = topic.daysUntilDue!;
  if (topic.section === 'due') {
    const when = days === 0 ? 'Due today' : `Due ${shortDate(due, today)}`;
    const late = -days;
    return (
      <>
        {late > 0 ? <span className="late">{when}, {late} {late === 1 ? 'day' : 'days'} late</span> : when}
        {' · '}{reviewName(topic)}
      </>
    );
  }
  return <>Due {shortDate(due, today)}, {relativeDays(days)} · {reviewName(topic)}</>;
}

export function TopicCard({ topic, today, app, done = [], logDay }: Props) {
  const { panel, setPanel, change, topics, drafts } = app;
  const open = (kind: NonNullable<OpenPanel>['kind']) => panel?.id === topic.id && panel.kind === kind && panel.logDay === logDay;
  const show = (kind: NonNullable<OpenPanel>['kind']) => setPanel({ id: topic.id, kind, logDay });
  const close = () => setPanel(null);
  const key = draftKey(topic.id, logDay);
  const started = hasDraft(drafts, key);
  const reviewText = logDay ? 'Log review' : 'Review';
  const menuOpen = open('menu');

  return (
    <motion.li
      className="topic"
      data-topic={topic.id}
      layout="position"
      layoutId={topic.id}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
      transition={{ type: 'spring', stiffness: 500, damping: 40 }}
    >
      <div className="topic-row">
        <div className="topic-main">
          {open('rename')
            ? <NameEditor initial={topic.name} onCancel={close} onSave={(name) => change(() => topics.rename(topic.id, name))} />
            : <div className="topic-name">{topic.name}</div>}
          {done.length > 0 && (
            <div className="topic-done">
              {done.map((kind, i) => <span key={i}><span className={`dot ${kind}`} aria-hidden="true" />{KIND_LABELS[kind]}</span>)}
            </div>
          )}
          <div className="topic-meta"><Meta topic={topic} today={today} /></div>
          {topic.workOn && !open('review') && <div className="topic-notes work-on">Work on: {topic.workOn}</div>}
          {topic.notes && !open('notes') && !open('review') && <div className="topic-notes">{topic.notes}</div>}
        </div>
        {topic.section !== 'pick' && !open('review') && (
          <motion.button type="button" className={topic.section === 'due' ? 'primary' : ''}
            aria-label={`${started ? 'Continue review of' : logDay ? 'Log review of' : 'Review'} ${topic.name}`} whileTap={{ scale: 0.96 }} onClick={() => show('review')}>
            {started ? 'Continue review' : reviewText}
          </motion.button>
        )}
        <button type="button" className="link" title="More actions" aria-label={`More actions for ${topic.name}`}
          aria-expanded={menuOpen} onClick={() => (menuOpen ? close() : show('menu'))}>⋯</button>
      </div>

      {topic.section === 'pick' && !open('date') && (
        <DateEditor mode="pick" min={nextDay(today)} initial="" buttonText="Set date"
          onSave={(date) => change(() => topics.setNextDate(topic.id, date))} />
      )}

      <Collapse open={menuOpen}>
        <ActionsMenu topic={topic}
          onRename={() => show('rename')}
          onNotes={() => show('notes')}
          onPastReviews={() => app.setPastReviewsOf(topic.id)}
          onChangeDate={() => show('date')}
          onRestart={() => change(() => topics.restart(topic.id))}
          onDelete={() => change(() => topics.remove(topic.id))} />
      </Collapse>
      <Collapse open={open('date')}>
        <DateEditor mode="change" min={today} initial={topic.due ?? ''} buttonText="Save" onCancel={close}
          onSave={(date) => change(() => topics.setNextDate(topic.id, date))} />
      </Collapse>
      <Collapse open={open('notes')}>
        <NotesEditor initial={topic.notes ?? ''} onCancel={close}
          onSave={(notes) => change(() => topics.setNotes(topic.id, notes))} />
      </Collapse>
      <Collapse open={open('review') && topic.section !== 'pick'}>
        <ReviewPanel topic={topic} today={today} onCancel={close}
          draft={draftOf(drafts, key)} onDraft={(part) => app.setDraft(key, part)}
          onRate={(rating) => void app.rate(topic.id, rating, logDay)} {...(logDay ? { logDay } : {})} />
      </Collapse>
    </motion.li>
  );
}
