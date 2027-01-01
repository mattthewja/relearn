import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import type { TopicDto } from '../../application/dto';
import type { Draft } from '../drafts';
import { daysFrom, KIND_LABELS, longDate, relativeDays, shortDate, stepWait } from '../format';

const RATINGS = ['forgot', 'hard', 'good'] as const;
type Rating = (typeof RATINGS)[number];

const NOTE_QUESTIONS = { hard: 'What should you work on?', forgot: 'What did you miss?' } as const;

interface Props {
  topic: TopicDto;
  today: string;
  /** What the user has written so far. It is kept when the panel closes. */
  draft: Draft;
  onDraft: (part: Partial<Draft>) => void;
  onRate: (rating: Rating) => void;
  onCancel: () => void;
  /** The review was done on this day: there is nothing to recall any more, only its rating and note. */
  logDay?: string;
}

export function ReviewPanel({ topic, today, draft, onDraft, onRate, onCancel, logDay }: Props) {
  // Hidden until asked for: seeing it first would turn recalling into reading.
  const [checking, setChecking] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const noteId = useId();

  // Start in the box being filled in. After going back from the note, start on the rating chosen before.
  const wasChosen = useRef<Draft['rating']>(null);
  useEffect(() => {
    const back = draft.rating === null ? wasChosen.current : null;
    wasChosen.current = draft.rating;
    const target = panelRef.current?.querySelector<HTMLElement>(
      back ? `[data-rating="${back}"]` : draft.rating ? '[data-box="note"]' : '[data-box="recall"], [data-rating]',
    );
    target?.focus();
    // Continue a draft at its end.
    if (target instanceof HTMLTextAreaElement) target.setSelectionRange(target.value.length, target.value.length);
  }, [draft.rating]);

  const outcome = (rating: Rating) => {
    const due = topic.ratingOutcomes?.[rating] ?? null;
    if (due === null) return 'pick a date';
    // A logged review can be due again on a day that has passed.
    return `due ${logDay ? shortDate(due, today) : relativeDays(daysFrom(today, due))}`;
  };

  const wait = stepWait(topic);
  const { rating: chosen } = draft;

  return (
    <div className="panel review" ref={panelRef}>
      {!logDay && (
        <>
          <label className="label" htmlFor={id}>What do you remember? (Saved with this review)</label>
          <textarea id={id} data-box="recall" rows={4} value={draft.recall} onChange={(e) => onDraft({ recall: e.target.value })}
            placeholder="Write down everything you remember, before you look anything up." />

          {!topic.notes && (
            <p className="hint">Then check it against your material. Add notes from ⋯ to see them here next time.</p>
          )}
          {(topic.notes || topic.lastRecall || topic.workOn) && !checking && (
            <button type="button" className="self-start" onClick={() => setChecking(true)}>
              {topic.notes ? 'Check my notes' : topic.lastRecall ? 'Compare with last time' : 'Show what to work on'}
            </button>
          )}
          <AnimatePresence>
            {topic.notes && checking && (
              <motion.div key="notes" className="notes-box" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}>
                <span className="label">Your notes</span>
                <div>{topic.notes}</div>
              </motion.div>
            )}
            {topic.workOn && checking && (
              <motion.div key="work-on" className="notes-box" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}>
                <span className="label">What to work on</span>
                <div>{topic.workOn}</div>
              </motion.div>
            )}
            {topic.lastRecall && checking && (
              <motion.div key="recall" className="notes-box" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}>
                <span className="label">What you wrote on {shortDate(topic.lastRecall.date, today)}</span>
                <div>{topic.lastRecall.text}</div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      {chosen ? (
        <>
          <label className="label" htmlFor={noteId}>{NOTE_QUESTIONS[chosen]} (Optional)</label>
          <textarea id={noteId} data-box="note" rows={2} value={draft.note} onChange={(e) => onDraft({ note: e.target.value })}
            onKeyDown={(e) => {
              // Enter saves, so skipping the note takes one key. Ignored while held down from choosing the rating.
              if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
              e.preventDefault();
              if (!e.repeat) onRate(chosen);
            }} />
          <div className="ratings">
            <motion.button type="button" className="primary" whileTap={{ scale: 0.96 }} onClick={() => onRate(chosen)}>
              <span className="rating-name">Save as {KIND_LABELS[chosen]}</span>
              <span className="rating-next">{outcome(chosen)}</span>
            </motion.button>
            <button type="button" className="link" onClick={() => onDraft({ rating: null })}>Back</button>
          </div>
        </>
      ) : (
        <>
          <div className="label">How did it go{logDay && ` on ${longDate(logDay, today)}`}?</div>
          {topic.reviewIsEarly && wait && <p className="hint">This review {logDay ? 'was' : 'is'} early, so Good keeps the {wait} wait.</p>}
          <div className="ratings">
            {RATINGS.map((rating) => (
              <motion.button key={rating} type="button" data-rating={rating} className={rating === 'good' ? 'primary' : ''}
                whileTap={{ scale: 0.96 }} onClick={() => (rating === 'good' ? onRate(rating) : onDraft({ rating }))}>
                <span className="rating-name">{KIND_LABELS[rating]}</span>
                <span className="rating-next">{outcome(rating)}</span>
              </motion.button>
            ))}
            <button type="button" className="link" onClick={onCancel}>Cancel</button>
          </div>
        </>
      )}
    </div>
  );
}
