import { useEffect, useId, useRef, useState } from 'react';
import type { PastReviewDto, PastReviewsDto, PastStudyDto, ScoredAnswersDto, SubjectColor } from '../../application/dto';
import { noteEditKey, type NoteEdits } from '../drafts';
import { KIND_LABELS, scoreText, shortDate } from '../format';
import { AnswerList } from './AnswerList';
import { Dialog } from './Dialog';
import { Mark } from './Mark';
import { UndoRow } from './UndoRow';

interface Props {
  /** Null while closed. */
  past: PastReviewsDto | null;
  /** Marks have their subject's color, not one for the result. */
  bySubject: boolean;
  /** Notes being edited. They stay when the dialog closes. */
  noteEdits: NoteEdits;
  onNoteEdit: (topicId: string, index: number, text: string | null) => void;
  onSaveNote: (topicId: string, index: number, note: string) => Promise<boolean>;
  onDeleteText: (topicId: string, index: number) => Promise<boolean>;
  /** Undo the last change. */
  onUndo: () => Promise<boolean>;
  onClose: () => void;
}

/** Everything done on one topic, newest first, with what the user wrote each time. */
export function PastReviewsDialog({ past, onClose, ...rest }: Props) {
  return (
    <Dialog open={past !== null} title="Past reviews" onClose={onClose}>
      {past && <PastReviews past={past} {...rest} />}
    </Dialog>
  );
}

function PastReviews({ past, bySubject, noteEdits, onNoteEdit, onSaveNote, onDeleteText, onUndo }:
  Omit<Props, 'past' | 'onClose'> & { past: PastReviewsDto }) {
  // Nothing else can change while the dialog is open, so Undo always reverses this change.
  const [changed, setChanged] = useState<{ index: number; message: string } | null>(null);
  const busy = useRef(false);

  async function run(action: () => Promise<boolean>, after: typeof changed) {
    if (busy.current) return false;
    busy.current = true;
    const done = await action();
    if (done) setChanged(after);
    busy.current = false;
    return done;
  }

  return (
    <>
      <p className="past-topic">{past.name}</p>
      {past.entries.length === 0 && <p className="empty">No reviews yet.</p>}
      <ol className="past-reviews">
        {past.entries.map((entry) => {
          if (entry.result === 'questions') return <PastStudy key={`questions-${entry.index}`} study={entry} today={past.today} />;
          const { index } = entry;
          return (
            <PastReview key={index} entry={entry} color={bySubject ? past.subjectColor : undefined} today={past.today}
              message={changed?.index === index ? changed.message : null}
              edit={noteEdits[noteEditKey(past.topicId, index)] ?? null}
              onEdit={(text) => onNoteEdit(past.topicId, index, text)}
              onSaveNote={async (note) => {
                const message = note.trim() ? 'Note saved.' : 'Note removed.';
                if (await run(() => onSaveNote(past.topicId, index, note), { index, message })) onNoteEdit(past.topicId, index, null);
              }}
              onDeleteText={() => void run(() => onDeleteText(past.topicId, index), { index, message: 'Text deleted.' })}
              onUndo={() => run(onUndo, null)} />
          );
        })}
      </ol>
    </>
  );
}

/** The questions were studied outside a review. */
function PastStudy({ study, today }: { study: PastStudyDto; today: string }) {
  return (
    <li>
      <div className="entry-row">
        <span className="past-result">Questions</span>
        <span>{scoreText(study.score, study.unanswered)}</span>
        <span className="muted">{shortDate(study.date, today)}</span>
      </div>
      <Answers of={study} />
    </li>
  );
}

const Answers = ({ of }: { of: ScoredAnswersDto }) => (
  <details>
    <summary>Answers</summary>
    <AnswerList answers={of.answers} />
  </details>
);

interface EntryProps {
  entry: PastReviewDto;
  color: SubjectColor | null | undefined;
  today: string;
  /** What was just changed here, while it can be undone. */
  message: string | null;
  /** The note being typed; null when it isn't being edited. */
  edit: string | null;
  onEdit: (text: string | null) => void;
  onSaveNote: (note: string) => Promise<void>;
  onDeleteText: () => void;
  onUndo: () => Promise<boolean>;
}

function PastReview({ entry, color, today, message, edit, onEdit, onSaveNote, onDeleteText, onUndo }: EntryProps) {
  const noteButton = useRef<HTMLButtonElement>(null);
  const date = shortDate(entry.date, today);
  const isReview = entry.result !== 'studied';

  const closeEditor = () => {
    onEdit(null);
    requestAnimationFrame(() => noteButton.current?.focus());
  };

  return (
    <li>
      <div className="entry-row">
        <Mark kind={entry.result} color={color} />
        <span className="past-result">{KIND_LABELS[entry.result]}</span>
        <span className="muted">{date}</span>
        <span className="past-actions">
          {isReview && edit === null && (
            <button ref={noteButton} type="button" className="link" onClick={() => onEdit(entry.note ?? '')}
              aria-label={`${entry.note ? 'Edit the note' : 'Add a note'} from ${date}`}>
              {entry.note ? 'Edit note' : 'Add note'}
            </button>
          )}
          {entry.recall !== null && (
            <button type="button" className="link" onClick={onDeleteText} aria-label={`Delete the text from ${date}`}>
              Delete text
            </button>
          )}
        </span>
      </div>
      {entry.recall !== null && <div className="notes-box">{entry.recall}</div>}
      {edit !== null
        ? <NoteEditor value={edit} onChange={onEdit} onCancel={closeEditor}
            onSave={() => (edit.trim() === (entry.note ?? '') ? closeEditor() : void onSaveNote(edit))} />
        : entry.note !== null && <div className="past-note">Work on: {entry.note}</div>}
      {entry.questions && (
        <div>
          <div className="past-note">Questions: {scoreText(entry.questions.score, entry.questions.unanswered)}</div>
          <Answers of={entry.questions} />
        </div>
      )}
      {message !== null && edit === null && (
        <UndoRow key={message} message={message} onUndo={async () => { if (await onUndo()) noteButton.current?.focus(); }} />
      )}
    </li>
  );
}

function NoteEditor({ value, onChange, onSave, onCancel }: {
  value: string; onChange: (text: string) => void; onSave: () => void; onCancel: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  useEffect(() => {
    ref.current?.focus();
    ref.current?.setSelectionRange(ref.current.value.length, ref.current.value.length);
  }, []);

  return (
    <div>
      <label className="label" htmlFor={id}>What to work on</label>
      <textarea id={id} ref={ref} rows={2} value={value} onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          if (!e.repeat) onSave();
        }} />
      <div className="inline">
        <button type="button" className="primary" onClick={onSave}>Save note</button>
        <button type="button" className="link" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
