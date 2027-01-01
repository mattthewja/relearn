import { useRef, useState } from 'react';
import type { PastReviewDto, PastReviewsDto } from '../../application/dto';
import { KIND_LABELS, shortDate } from '../format';
import { Dialog } from './Dialog';

interface Props {
  /** Null while closed. */
  past: PastReviewsDto | null;
  onDeleteText: (topicId: string, index: number) => Promise<boolean>;
  /** Undo the last change. */
  onUndo: () => Promise<boolean>;
  onClose: () => void;
}

/** Everything done on one topic, newest first, with what the user wrote each time. */
export function PastReviewsDialog({ past, onDeleteText, onUndo, onClose }: Props) {
  return (
    <Dialog open={past !== null} title="Past reviews" onClose={onClose}>
      {past && <PastReviews past={past} onDeleteText={onDeleteText} onUndo={onUndo} />}
    </Dialog>
  );
}

function PastReviews({ past, onDeleteText, onUndo }: Omit<Props, 'past' | 'onClose'> & { past: PastReviewsDto }) {
  // Nothing else can change while the dialog is open, so Undo always reverses this deletion.
  const [deleted, setDeleted] = useState<number | null>(null);
  const busy = useRef(false);

  async function toggle(index: number) {
    if (busy.current) return;
    busy.current = true;
    const undoing = deleted === index;
    const done = undoing ? await onUndo() : await onDeleteText(past.topicId, index);
    if (done) setDeleted(undoing ? null : index);
    busy.current = false;
  }

  return (
    <>
      <p className="past-topic">{past.name}</p>
      {past.entries.length === 0 && <p className="empty">No reviews yet.</p>}
      <ol className="past-reviews">
        {past.entries.map((entry) => (
          <PastReview key={entry.index} entry={entry} today={past.today} deleted={deleted === entry.index}
            onToggle={() => void toggle(entry.index)} />
        ))}
      </ol>
    </>
  );
}

interface EntryProps {
  entry: PastReviewDto;
  today: string;
  /** Its text was just deleted, and can be brought back. */
  deleted: boolean;
  onToggle: () => void;
}

function PastReview({ entry, today, deleted, onToggle }: EntryProps) {
  const date = shortDate(entry.date, today);
  return (
    <li>
      <div className="entry-row">
        <span className={`dot ${entry.result}`} aria-hidden="true" />
        <span className="past-result">{KIND_LABELS[entry.result]}</span>
        <span className="muted">{date}</span>
        {/* One button for both, so the keyboard stays on it. */}
        {(entry.recall !== null || deleted) && (
          <button type="button" className="link" onClick={onToggle}
            aria-label={deleted ? `Undo deleting the text from ${date}` : `Delete the text from ${date}`}>
            {deleted ? 'Undo' : 'Delete text'}
          </button>
        )}
      </div>
      {entry.recall !== null && <div className="notes-box">{entry.recall}</div>}
      {deleted && <p className="hint" role="status">Text deleted.</p>}
    </li>
  );
}
