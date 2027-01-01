import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import type { TopicDto } from '../../application/dto';
import { daysFrom, relativeDays, shortDate, stepWait } from '../format';

const RATINGS = [
  { rating: 'forgot', label: 'Forgot' },
  { rating: 'hard', label: 'Hard' },
  { rating: 'good', label: 'Good' },
] as const;

interface Props {
  topic: TopicDto;
  today: string;
  /** What the user has written so far. It is kept when the panel closes. */
  draft: string;
  onDraft: (text: string) => void;
  onRate: (rating: 'forgot' | 'hard' | 'good') => void;
  onCancel: () => void;
}

export function ReviewPanel({ topic, today, draft, onDraft, onRate, onCancel }: Props) {
  // Hidden until asked for: seeing it first would turn recalling into reading.
  const [checking, setChecking] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const id = useId();

  useEffect(() => {
    const box = ref.current;
    box?.focus();
    box?.setSelectionRange(box.value.length, box.value.length); // continue a draft at its end
  }, []);

  const outcome = (rating: 'forgot' | 'hard' | 'good') => {
    const due = topic.ratingOutcomes?.[rating] ?? null;
    return due === null ? 'pick a date' : `due ${relativeDays(daysFrom(today, due))}`;
  };

  const wait = stepWait(topic);

  return (
    <div className="panel review">
      <label className="label" htmlFor={id}>What do you remember? (Saved with this review)</label>
      <textarea id={id} ref={ref} rows={4} value={draft} onChange={(e) => onDraft(e.target.value)}
        placeholder="Write down everything you remember, before you look anything up." />

      {!topic.notes && (
        <p className="hint">Then check it against your material. Add notes from ⋯ to see them here next time.</p>
      )}
      {(topic.notes || topic.lastRecall) && !checking && (
        <button type="button" className="self-start" onClick={() => setChecking(true)}>
          {topic.notes ? 'Check my notes' : 'Compare with last time'}
        </button>
      )}
      <AnimatePresence>
        {topic.notes && checking && (
          <motion.div key="notes" className="notes-box" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}>
            <span className="label">Your notes</span>
            <div>{topic.notes}</div>
          </motion.div>
        )}
        {topic.lastRecall && checking && (
          <motion.div key="recall" className="notes-box" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}>
            <span className="label">What you wrote on {shortDate(topic.lastRecall.date, today)}</span>
            <div>{topic.lastRecall.text}</div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="label">How did it go?</div>
      {topic.reviewIsEarly && wait && <p className="hint">This review is early, so Good keeps the {wait} wait.</p>}
      <div className="ratings">
        {RATINGS.map(({ rating, label }) => (
          <motion.button key={rating} type="button" className={rating === 'good' ? 'primary' : ''}
            whileTap={{ scale: 0.96 }} onClick={() => onRate(rating)}>
            <span className="rating-name">{label}</span>
            <span className="rating-next">{outcome(rating)}</span>
          </motion.button>
        ))}
        <button type="button" className="link" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
