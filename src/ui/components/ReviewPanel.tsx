import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import type { TopicDto } from '../../application/dto';
import type { Draft, DraftWait } from '../drafts';
import { daysFrom, KIND_LABELS, longDate, relativeDays, scoreText, shortDate, stepWait } from '../format';

const RATINGS = ['forgot', 'hard', 'good'] as const;
type Rating = (typeof RATINGS)[number];

const UNITS = ['day', 'week', 'month', 'year'] as const;

const NOTE_QUESTIONS = { hard: 'What should you work on?', forgot: 'What did you miss?' } as const;

interface Props {
  topic: TopicDto;
  today: string;
  /** What the user has written so far. It is kept when the panel closes. */
  draft: Draft;
  onDraft: (part: Partial<Draft>) => void;
  /** The day a wait ends; null if it can't be chosen. */
  waitEnds: (wait: DraftWait) => string | null;
  /** `wait` is null where the next date is fixed. */
  onRate: (rating: Rating, wait: DraftWait | null) => void;
  onCancel: () => void;
  /** Answer the topic's own questions, and come back. Left out where a past review is logged. */
  onQuestions?: () => void;
  /** Write a new question, and come back. */
  onAddQuestion?: () => void;
  /** Some of them are answered already. */
  studying?: boolean;
  /** The review was done on this day: there is nothing to recall any more, only its rating and note. */
  logDay?: string;
  /** Leave the keyboard where it is until a rating is chosen. */
  keepFocus?: boolean;
}

export function ReviewPanel({ topic, today, draft, onDraft, waitEnds, onRate, onCancel, onQuestions, onAddQuestion, studying = false, logDay, keepFocus = false }: Props) {
  // Hidden until asked for: seeing it first would turn recalling into reading.
  const [checking, setChecking] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const noteId = useId();
  const waitId = useId();

  // Start in the box being filled in. After going back from the note, start on the rating chosen before.
  const wasChosen = useRef<Draft['rating']>(null);
  useEffect(() => {
    const back = draft.rating === null ? wasChosen.current : null;
    wasChosen.current = draft.rating;
    if (keepFocus && !back && !draft.rating) return;
    const target = panelRef.current?.querySelector<HTMLElement>(
      back ? `[data-rating="${back}"]` : draft.rating ? '[data-box="note"], [data-box="wait"]' : '[data-box="recall"], [data-rating]',
    );
    target?.focus();
    // Continue a draft at its end.
    if (target instanceof HTMLTextAreaElement) target.setSelectionRange(target.value.length, target.value.length);
    if (target instanceof HTMLInputElement) target.select();
  }, [draft.rating, keepFocus]);

  const { rating: chosen } = draft;
  // After the fixed steps the user chooses the wait, starting from a suggestion.
  const suggested = chosen && topic.suggestedWaits[chosen];
  const nextWait = suggested && (draft.wait ?? { count: String(suggested.count), unit: suggested.unit });
  const nextDay = nextWait && waitEnds(nextWait);

  const outcome = (rating: Rating) => {
    const due = topic.ratingOutcomes[rating];
    if (due === null) return rating !== chosen ? 'you choose when' : nextDay ? `due ${shortDate(nextDay, today)}` : 'choose when';
    // A logged review can be due again on a day that has passed.
    return `due ${logDay ? shortDate(due, today) : relativeDays(daysFrom(today, due))}`;
  };

  // The score of the questions, once they were answered for this review.
  const answered = logDay ? null : topic.reviewScore;
  const wait = stepWait(topic);
  const save = () => {
    if (chosen && (!nextWait || nextDay)) onRate(chosen, nextWait);
  };
  // Enter saves, so the suggestion or an empty note takes one key. Ignored while held down from choosing the rating.
  const saveOnEnter = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    if (!e.repeat) save();
  };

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
          {/* After the box: the questions could give away what to write in it. */}
          <div className="review-tools">
            {topic.questionCount > 0 && onQuestions && (studying || !answered || answered.unanswered > 0) && (
              <button type="button" aria-haspopup="dialog" onClick={onQuestions}>
                {studying ? 'Continue the questions' : `Answer my questions (${topic.questionCount})`}
              </button>
            )}
            {(topic.notes || topic.lastRecall || topic.workOn) && !checking && (
              <button type="button" onClick={() => setChecking(true)}>
                {topic.notes ? 'Check my notes' : topic.lastRecall ? 'Compare with last time' : 'Show what to work on'}
              </button>
            )}
            {onAddQuestion && <button type="button" aria-haspopup="dialog" onClick={onAddQuestion}>Add a question</button>}
          </div>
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
          {chosen !== 'good' && (
            <>
              <label className="label" htmlFor={noteId}>{NOTE_QUESTIONS[chosen]} (Optional)</label>
              <textarea id={noteId} data-box="note" rows={2} value={draft.note} onChange={(e) => onDraft({ note: e.target.value })}
                onKeyDown={saveOnEnter} />
            </>
          )}
          {nextWait && (
            <>
              <div className="wait">
                <label className="label" htmlFor={waitId}>Review again in</label>
                <input id={waitId} data-box="wait" type="number" min={1} step={1} required value={nextWait.count}
                  aria-invalid={!nextDay} onKeyDown={saveOnEnter}
                  onChange={(e) => onDraft({ wait: { ...nextWait, count: e.target.value } })} />
                <select aria-label="Unit" value={nextWait.unit}
                  onChange={(e) => onDraft({ wait: { ...nextWait, unit: e.target.value } })}>
                  {UNITS.map((unit) => <option key={unit} value={`${unit}s`}>{nextWait.count === '1' ? unit : `${unit}s`}</option>)}
                </select>
              </div>
              {!nextDay && <p className="hint" role="alert">Choose a whole number, from 1 day to 10 years.</p>}
            </>
          )}
          <div className="ratings">
            <motion.button type="button" className="primary" whileTap={{ scale: 0.96 }} disabled={!!nextWait && !nextDay} onClick={save}>
              <span className="rating-name">Save as {KIND_LABELS[chosen]}</span>
              <span className="rating-next">{outcome(chosen)}</span>
            </motion.button>
            <button type="button" className="link" onClick={() => onDraft({ rating: null, wait: null })}>Back</button>
          </div>
        </>
      ) : (
        <>
          <div className="label">How did it go{logDay && ` on ${longDate(logDay, today)}`}?</div>
          {topic.reviewIsEarly && wait && <p className="hint">This review {logDay ? 'was' : 'is'} early, so Good keeps the {wait} wait.</p>}
          {answered && (
            <p className="hint" data-return-focus tabIndex={-1}>
              Your questions: {scoreText(answered.score, answered.unanswered)}.
              {answered.suggested && <> This suggests <strong>{KIND_LABELS[answered.suggested]}</strong>.</>}
            </p>
          )}
          <div className="ratings">
            {RATINGS.map((rating) => (
              <motion.button key={rating} type="button" data-rating={rating} className={rating === (answered?.suggested ?? 'good') ? 'primary' : ''}
                whileTap={{ scale: 0.96 }} onClick={() => (rating === 'good' && !topic.suggestedWaits.good ? onRate(rating, null) : onDraft({ rating }))}>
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
