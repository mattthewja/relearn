import { motion } from 'motion/react';
import { useState } from 'react';
import type { CalendarEntryDto, TopicDto } from '../../application/dto';
import { draftKey, draftOf, hasDraft } from '../drafts';
import { KIND_LABELS, relativeDays, reviewName, shortDate } from '../format';
import type { OpenPanel, Relearn } from '../hooks/useRelearn';
import { addDays } from '../months';
import { ActionsMenu } from './ActionsMenu';
import { Collapse } from './Collapse';
import { DateEditor } from './DateEditor';
import { LogPanel } from './LogPanel';
import { Mark, SubjectDot } from './Mark';
import { NameEditor } from './NameEditor';
import { NotesEditor } from './NotesEditor';
import { ReviewPanel } from './ReviewPanel';
import { SubjectEditor } from './SubjectEditor';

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
  const { due, daysUntilDue: days } = topic;
  if (topic.section === 'archived') return <>Archived · last studied {shortDate(topic.lastReviewed, today)}</>;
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
  /** The day chosen for logging a past review, until the card goes away. */
  const [pastDay, setPastDay] = useState<string | null>(null);
  const yesterday = addDays(today, -1);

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
              {done.map((kind, i) => <span key={i}><Mark kind={kind} color={app.list?.usesSubjects ? topic.subjectColor : undefined} />{KIND_LABELS[kind]}</span>)}
            </div>
          )}
          <div className="topic-meta">{topic.subject && <><span className="topic-subject"><SubjectDot color={topic.subjectColor} />{topic.subject}</span> · </>}<Meta topic={topic} today={today} /></div>
          {topic.workOn && !open('review') && <div className="topic-notes work-on">Work on: {topic.workOn}</div>}
          {topic.notes && !open('notes') && !open('review') && <div className="topic-notes">{topic.notes}</div>}
        </div>
        {topic.section === 'archived' ? (
          <motion.button type="button" aria-label={`Restore ${topic.name}`} whileTap={{ scale: 0.96 }}
            onClick={() => change(() => topics.restore(topic.id))}>Restore</motion.button>
        ) : !open('review') && (
          <motion.button type="button" className={topic.section === 'due' ? 'primary' : ''}
            aria-label={`${started ? 'Continue review of' : logDay ? 'Log review of' : 'Review'} ${topic.name}`} whileTap={{ scale: 0.96 }} onClick={() => show('review')}>
            {started ? 'Continue review' : reviewText}
          </motion.button>
        )}
        <ActionsMenu topic={topic} canLog={topic.lastReviewed <= yesterday}
          onRename={() => show('rename')}
          onSubject={() => show('subject')}
          onNotes={() => show('notes')}
          onQuestions={() => app.setQuestionsOf({ id: topic.id })}
          onPastReviews={() => app.setPastReviewsOf(topic.id)}
          onProgress={() => app.showProgress([topic.id])}
          onLog={() => show(logDay ? 'review' : 'log')}
          onChangeDate={() => show('date')}
          onRestart={() => change(() => topics.restart(topic.id))}
          onArchive={() => change(() => topics.archive(topic.id))}
          onDelete={() => change(() => topics.remove(topic.id))} />
      </div>

      <Collapse open={open('log')}>
        <LogPanel topic={topic} today={today} app={app} day={pastDay ?? yesterday} onDay={setPastDay} onCancel={close} />
      </Collapse>
      <Collapse open={open('subject')}>
        <SubjectEditor initial={topic.subject ?? ''} subjects={app.list?.subjects ?? []} onCancel={close}
          colors={topics.subjectColors} colorOf={(subject) => topics.subjectColor(topic.id, subject)}
          onSave={(subject, color) => change(() => topics.setSubject(topic.id, subject, color))} />
      </Collapse>
      <Collapse open={open('date')}>
        <DateEditor min={today} initial={topic.due} onCancel={close}
          onSave={(date) => change(() => topics.setNextDate(topic.id, date))} />
      </Collapse>
      <Collapse open={open('notes')}>
        <NotesEditor initial={topic.notes ?? ''} onCancel={close}
          onSave={(notes) => change(() => topics.setNotes(topic.id, notes))} />
      </Collapse>
      <Collapse open={open('review')}>
        <ReviewPanel topic={topic} today={today} onCancel={close}
          draft={draftOf(drafts, key)} onDraft={(part) => app.setDraft(key, part)}
          waitEnds={(wait) => topics.waitEnds(logDay ?? today, wait)}
          onRate={(rating, wait) => void app.rate(topic.id, rating, wait, logDay)} {...(logDay ? { logDay } : {})}
          studying={topic.id in app.studying} onQuestions={() => app.studyInReview(topic.id)}
          onAddQuestion={() => app.setQuestionsOf({ id: topic.id, adding: true })} />
      </Collapse>
    </motion.li>
  );
}
