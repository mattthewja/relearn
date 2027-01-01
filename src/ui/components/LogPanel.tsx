import { useEffect, useId, useRef } from 'react';
import type { TopicDto } from '../../application/dto';
import { draftKey, draftOf, EMPTY_DRAFT, hasDraft } from '../drafts';
import { shortDate } from '../format';
import type { Relearn } from '../hooks/useRelearn';
import { addDays } from '../months';
import { ReviewPanel } from './ReviewPanel';

interface Props {
  topic: TopicDto;
  today: string;
  app: Relearn;
  /** The chosen day, as in the field. Kept by the card, so it is still there when the panel opens again. */
  day: string;
  onDay: (day: string) => void;
  onCancel: () => void;
}

/** Record a review of this topic done on an earlier day: choose the day, then rate it. */
export function LogPanel({ topic, today, app, day, onDay, onCancel }: Props) {
  const { topics, drafts, setDraft } = app;
  const dayId = useId();
  const dayRef = useRef<HTMLInputElement>(null);
  useEffect(() => dayRef.current?.focus(), []);

  const earliest = topic.lastReviewed;
  const latest = addDays(today, -1);
  const isValid = (value: string) => value >= earliest && value <= latest;
  const onThatDay = isValid(day) ? topics.loggableTopic(topic.id, day) : null;
  const key = draftKey(topic.id, day);

  // What was chosen and typed moves along when the day is corrected.
  const lastKey = useRef(key);
  function changeDay(next: string) {
    onDay(next);
    if (!isValid(next)) return;
    const nextKey = draftKey(topic.id, next);
    if (nextKey !== lastKey.current && hasDraft(drafts, lastKey.current)) {
      setDraft(nextKey, draftOf(drafts, lastKey.current));
      setDraft(lastKey.current, EMPTY_DRAFT);
    }
    lastKey.current = nextKey;
  }

  return (
    <>
      <div className="inline">
        <label className="label" htmlFor={dayId}>Reviewed on</label>
        <input ref={dayRef} id={dayId} type="date" required min={earliest} max={latest} value={day}
          onChange={(e) => changeDay(e.target.value)} />
        {!onThatDay && <button type="button" className="link" onClick={onCancel}>Cancel</button>}
      </div>
      {onThatDay ? (
        <ReviewPanel topic={onThatDay} today={today} logDay={day} keepFocus onCancel={onCancel}
          draft={draftOf(drafts, key)} onDraft={(part) => setDraft(key, part)}
          waitEnds={(wait) => topics.waitEnds(day, wait)}
          onRate={(rating, wait) => void app.rate(topic.id, rating, wait, day)} />
      ) : (
        <p className="hint" role="alert">
          {earliest === latest ? `Only ${shortDate(latest, today)} can be chosen.` : `Choose a day from ${shortDate(earliest, today)} to ${shortDate(latest, today)}.`}{' '}
          It can’t be before you last studied or reviewed this topic.
        </p>
      )}
    </>
  );
}
