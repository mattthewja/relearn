import { useEffect, useId, useRef } from 'react';
import type { AnswerResult, StudyDto } from '../../application/dto';
import { ANSWER_LABELS, scoreText, shortDate } from '../format';
import { AnswerCounts, AnswerList, AnswerMark } from './AnswerList';

const RESULTS = ['missed', 'partly', 'got'] as const;

interface Props {
  study: StudyDto;
  /** What the user has written for the question being asked. */
  text: string;
  onText: (text: string) => void;
  /** The answer is shown. */
  revealed: boolean;
  onReveal: () => void;
  onAnswer: (result: AnswerResult) => void;
  /** Stop before the end. */
  onFinish: () => void;
  /** Another round, from the summary. */
  onKeepStudying: () => void;
  /** Leave the summary. */
  doneText: string;
  onDone: () => void;
}

/** One question at a time, then a summary. */
export function StudyPanel(props: Props) {
  const { study } = props;
  return study.current ? <Asking key={`${study.round}-${study.number}`} {...props} question={study.current} />
    : <Summary {...props} />;
}

function Asking({ study, question, text, onText, revealed, onReveal, onAnswer, onFinish }:
  Props & { question: NonNullable<StudyDto['current']> }) {
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const { last } = question;

  // Write first, then read the answer. Not on a button, where a held key would choose it.
  useEffect(() => {
    if (revealed) answerRef.current?.focus();
    else {
      boxRef.current?.focus();
      boxRef.current?.setSelectionRange(boxRef.current.value.length, boxRef.current.value.length);
    }
  }, [revealed]);

  return (
    <div className="study">
      <div className="entry-row">
        <span className="hint" role="status">
          {study.phase === 'practicing' && 'Extra practice · '}Question {study.number} of {study.total}
        </span>
        {/* An answer that was shown has to be rated first. */}
        {!revealed && <button type="button" className="link past-actions" onClick={onFinish}>Stop here</button>}
      </div>
      <div className="question-text asked">{question.question}</div>
      {!revealed ? (
        <>
          <label className="label" htmlFor={id}>Your answer (Optional)</label>
          <textarea id={id} ref={boxRef} rows={4} value={text} onChange={(e) => onText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && e.ctrlKey && !e.repeat) { e.preventDefault(); onReveal(); } }} />
          <div className="inline">
            <button type="button" className="primary" title="Ctrl+Enter" onClick={onReveal}>Show answer</button>
          </div>
        </>
      ) : (
        <>
          {text.trim() && <div className="notes-box"><span className="label">Your answer</span><div>{text}</div></div>}
          <div ref={answerRef} tabIndex={-1} className="notes-box right-answer">
            <span className="label">Answer</span><div>{question.answer}</div>
          </div>
          {last && (
            <div className="last-answer">
              <div className="entry-row"><span className="hint">Last time, {shortDate(last.date, study.today)}:</span> <AnswerMark result={last.result} /></div>
              {last.text !== null && <div className="notes-box">{last.text}</div>}
            </div>
          )}
          <div className="label">Grade your answer to go on</div>
          <div className="ratings">
            {RESULTS.map((result) => (
              <button key={result} type="button" data-result={result} className={result === 'got' ? 'primary' : ''} onClick={() => onAnswer(result)}>
                <span className="rating-name">{ANSWER_LABELS[result]}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** A short summary. Each answer is a click away. */
function Summary({ study, onKeepStudying, doneText, onDone }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const { score, results, round } = study;
  return (
    <div className="study">
      <div role="status">
        <div className="score">{score ? scoreText(score, study.unanswered) : 'No questions answered'}</div>
        {score && (
          <div className="round">
            {round > 1 && <span className="hint">Extra practice:</span>}
            <AnswerCounts counts={results} />
          </div>
        )}
      </div>
      {score && round === 1 && (
        <details>
          <summary>Answers</summary>
          <AnswerList answers={study.answers} />
        </details>
      )}
      <div className="inline">
        <button ref={ref} type="button" className="primary" onClick={onDone}>{doneText}</button>
        {study.canKeepStudying && <button type="button" onClick={onKeepStudying}>Keep studying</button>}
      </div>
    </div>
  );
}
