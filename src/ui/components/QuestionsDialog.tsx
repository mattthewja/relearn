import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { ListedQuestionDto, QuestionSort } from '../../application/dto';
import type { QuestionDraft } from '../drafts';
import { countQuestions, shortDate } from '../format';
import type { Relearn } from '../hooks/useRelearn';
import { AnswerCounts, AnswerMark } from './AnswerList';
import { Collapse } from './Collapse';
import { Dialog } from './Dialog';
import { StudyPanel } from './StudyPanel';
import { UndoRow } from './UndoRow';

/** A topic's own questions: write them, and go through them at any time. */
export function QuestionsDialog({ app }: { app: Relearn }) {
  const { topics, studying } = app;
  const { id = null, fromReview = false, adding = false } = app.questionsOf ?? {};
  const open = id === null || adding ? undefined : studying[id];
  function close() {
    if (id === null) return;
    // What is unfinished stays for next time. A result that was read, or an empty form, doesn't.
    const key = adding ? addKey(id) : id;
    const draft = app.questionDrafts[key];
    if (open?.session.phase === 'done') app.setStudying(id, null);
    if (draft && !draft.question.trim() && !draft.answer.trim()) app.setQuestionDraft(key, null);
    app.setQuestionsOf(null);
  }
  return (
    <Dialog open={id !== null} title={adding ? 'Add a question' : open ? 'Study questions' : id !== null && topics.questions(id).total === 0 ? 'Add questions' : 'Edit questions'} onClose={close}>
      {id !== null && (adding ? <AddQuestions id={id} app={app} onDone={close} /> : open ? (
        <>
          <p className="past-topic">{topics.questions(id).name}</p>
          <StudyPanel study={topics.study(id, open.session)} text={open.text} revealed={open.revealed}
            onText={(text) => app.setStudying(id, { ...open, text })}
            onReveal={() => app.setStudying(id, { ...open, revealed: true })}
            onAnswer={(result) => void app.stepStudy(id, (session) => topics.answerQuestion(id, session, result, open.text))}
            onFinish={() => void app.stepStudy(id, (session) => topics.finishStudy(id, session))}
            onKeepStudying={() => app.setStudying(id, { session: topics.keepStudying(open.session), text: '', revealed: false })}
            doneText={fromReview ? 'Return to review' : 'Done'} onDone={fromReview ? close : () => app.setStudying(id, null)} />
        </>
      ) : <Questions key={id} id={id} app={app} />)}
    </Dialog>
  );
}

const NEW: QuestionDraft = { questionId: null, question: '', answer: '' };

/** What is typed during a review is kept apart from a question being edited in the list. */
const addKey = (id: string) => `${id}+`;

/** Only the form: during a review, the other questions could give away what to write. */
function AddQuestions({ id, app, onDone }: { id: string; app: Relearn; onDone: () => void }) {
  const { topics, change } = app;
  const [added, setAdded] = useState(0);
  const formRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const setDraft = (draft: QuestionDraft | null) => app.setQuestionDraft(addKey(id), draft);

  async function run(action: () => Promise<boolean>) {
    if (busy.current) return false;
    busy.current = true;
    const done = await action();
    busy.current = false;
    return done;
  }

  return (
    <div ref={formRef}>
      <p className="past-topic">{topics.questions(id).name}</p>
      <QuestionForm draft={app.questionDrafts[addKey(id)] ?? NEW} onChange={setDraft} onCancel={onDone} cancelText={added ? 'Done' : 'Cancel'}
        onSave={async ({ question, answer }) => {
          const saved = await run(() => change(() => topics.addQuestion(id, question, answer), { inPlace: true }));
          if (saved) { setDraft(null); setAdded(added + 1); }
          return saved;
        }} />
      {added > 0 && (
        <UndoRow key={added} message="Question added." takeFocus={false} onUndo={() => void run(() => app.undo({ inPlace: true })).then((done) => {
          if (!done) return;
          setAdded(0);
          formRef.current?.querySelector('textarea')?.focus();
        })} />
      )}
    </div>
  );
}

const SORTS: Readonly<Record<QuestionSort, string>> = { newest: 'Newest first', weakest: 'Weakest first', strongest: 'Strongest first' };

function Questions({ id, app }: { id: string; app: Relearn }) {
  const { topics, change } = app;
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<QuestionSort>('newest');
  const { name, today, total, questions, weakCount, score } = topics.questions(id, { query, sort, editing: app.questionDrafts[id]?.questionId ?? null });
  const [changed, setChanged] = useState<{ count: number; message: string; takeFocus: boolean } | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const draft = app.questionDrafts[id] ?? (total === 0 ? NEW : null);
  const setDraft = (next: QuestionDraft | null) => app.setQuestionDraft(id, next);
  /** After the button or form with the keyboard is gone: to the open form, or to the button that opens one. */
  const refocus = () => requestAnimationFrame(() => topRef.current?.querySelector<HTMLElement>('form textarea, [data-add]')?.focus());
  // Back from a result, whose button is gone.
  useEffect(() => { if (document.activeElement === document.body) refocus(); }, []);

  async function run(action: () => Promise<boolean>, message: string | null, takeFocus = true) {
    if (busy.current) return false;
    busy.current = true;
    const done = await action();
    if (done) setChanged(message === null ? null : { count: (changed?.count ?? 0) + 1, message, takeFocus });
    busy.current = false;
    return done;
  }

  async function save({ questionId, question, answer }: QuestionDraft) {
    const saved = await run(() => change(() => (questionId === null
      ? topics.addQuestion(id, question, answer) : topics.changeQuestion(id, questionId, question, answer)), { inPlace: true }),
    questionId === null ? 'Question added.' : 'Question saved.', questionId !== null);
    // Ready for the next one: questions are often written several at a time.
    if (saved) setDraft(questionId === null ? NEW : null);
    if (saved && questionId === null) setQuery(''); // so the new one shows
    return saved;
  }

  const form = draft && (
    <QuestionForm key={draft.questionId ?? 'new'} draft={draft} onChange={setDraft} onSave={save}
      {...(total > 0 ? { onCancel: () => { setDraft(null); refocus(); } } : {})} />
  );

  return (
    <div ref={topRef}>
      <p className="past-topic">{name}</p>
      {total > 0 && (
        <>
          <div className="entry-row">
            <span className="hint">{countQuestions(total)}{score ? ` · ${score.percent}% on average` : ''}</span>
            {score && (
              <button type="button" className="link" onClick={() => { app.setQuestionsOf(null); app.showProgress([id], 'questions'); }}>Show progress</button>
            )}
          </div>
          <div className="inline">
            <button type="button" className="primary" onClick={() => app.startStudy(id, 'all')}>Study all ({total})</button>
            {weakCount > 0 && weakCount < total && (
              <button type="button" onClick={() => app.startStudy(id, 'weak')}>Study missed or partly ({weakCount})</button>
            )}
            {!draft && <button data-add type="button" onClick={() => setDraft(NEW)}>Add question</button>}
          </div>
        </>
      )}
      {draft?.questionId === null && form}
      {changed && (
        <UndoRow key={changed.count} message={changed.message} takeFocus={changed.takeFocus}
          onUndo={() => void run(() => app.undo({ inPlace: true }), null).then(refocus)} />
      )}
      {total > 1 && (
        <div className="question-tools">
          <input type="search" placeholder="Search questions" aria-label="Search questions" value={query} onChange={(e) => setQuery(e.target.value)} />
          <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as QuestionSort)}>
            {Object.entries(SORTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      )}
      {total > 0 && questions.length === 0 && <p className="empty">No questions match your search.</p>}
      <ol className="questions">
        {questions.map((q) => (
          <li key={q.id}>
            {draft?.questionId === q.id ? form : (
              <QuestionRow question={q} today={today}
                onEdit={() => { setChanged(null); setDraft({ questionId: q.id, question: q.question, answer: q.answer }); }}
                onDelete={() => void run(() => change(() => topics.deleteQuestion(id, q.id), { inPlace: true }), 'Question deleted.')} />
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Without its answer: reading it here would spoil studying. */
function QuestionRow({ question: { question, last, stats, history }, today, onEdit, onDelete }: {
  question: ListedQuestionDto; today: string; onEdit: () => void; onDelete: () => void;
}) {
  const [statsOpen, setStatsOpen] = useState(false);
  return (
    <>
      <div className="question-text">{question}</div>
      <div className="entry-row">
        {stats && last
          ? <><span>{stats.percent}%</span><span className="hint">Last time:</span><AnswerMark result={last.result} /></>
          : <span className="hint">Not answered yet</span>}
        <span className="past-actions">
          {stats && (
            <button type="button" className="link" aria-expanded={statsOpen} onClick={() => setStatsOpen(!statsOpen)}
              aria-label={`Stats: ${question}`}>{statsOpen ? 'Hide stats' : 'Stats'}</button>
          )}
          <button type="button" className="link" onClick={onEdit} aria-label={`Edit: ${question}`}>Edit</button>
          <button type="button" className="link" onClick={onDelete} aria-label={`Delete: ${question}`}>Delete</button>
        </span>
      </div>
      <Collapse open={statsOpen && stats !== null}>
        {stats && (
          <div className="stats">
            <div>Answered {stats.answered === 1 ? 'once' : `${stats.answered} times`} · {stats.percent}% on average</div>
            <div className="round"><AnswerCounts counts={stats.counts} /></div>
            <ol>
              {history.map(({ date, result, text }, i) => (
                <li key={i}>
                  <div className="entry-row"><AnswerMark result={result} /><span className="muted">{shortDate(date, today)}</span></div>
                  {text !== null && <div className="notes-box">{text}</div>}
                </li>
              ))}
            </ol>
          </div>
        )}
      </Collapse>
    </>
  );
}

function QuestionForm({ draft, onChange, onSave, onCancel, cancelText = 'Cancel' }: {
  draft: QuestionDraft; onChange: (draft: QuestionDraft) => void; onSave: (draft: QuestionDraft) => Promise<boolean>; onCancel?: () => void; cancelText?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  useEffect(() => ref.current?.focus(), []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await onSave(draft)) ref.current?.focus();
  }

  return (
    <form className="question-form" onSubmit={(e) => void submit(e)}
      onKeyDown={(e) => { if (e.key === 'Enter' && e.ctrlKey && !e.repeat) void submit(e); }}>
      <label className="label" htmlFor={`${id}q`}>Question</label>
      <textarea id={`${id}q`} ref={ref} rows={2} value={draft.question} onChange={(e) => onChange({ ...draft, question: e.target.value })} />
      <label className="label" htmlFor={`${id}a`}>Answer</label>
      <textarea id={`${id}a`} rows={3} value={draft.answer} onChange={(e) => onChange({ ...draft, answer: e.target.value })} />
      <div className="inline">
        <button type="submit" className="primary" title="Ctrl+Enter" disabled={!draft.question.trim() || !draft.answer.trim()}>
          {draft.questionId === null ? 'Add question' : 'Save question'}
        </button>
        {onCancel && <button type="button" className="link" onClick={onCancel}>{cancelText}</button>}
      </div>
    </form>
  );
}
