import type { AnswerDto, AnswerResult } from '../../application/dto';
import { ANSWER_LABELS } from '../format';
import { Mark } from './Mark';

/** The same shapes as for reviews. */
const MARKS = { missed: 'forgot', partly: 'hard', got: 'good' } as const;

/** `count`: how many went like this. */
export function AnswerMark({ result, count }: { result: AnswerResult; count?: number }) {
  return <span className="answer-mark"><Mark kind={MARKS[result]} />{count !== undefined && `${count} `}{ANSWER_LABELS[result]}</span>;
}

/** How many went each way. */
export function AnswerCounts({ counts }: { counts: Readonly<Record<AnswerResult, number>> }) {
  return <>{(['missed', 'partly', 'got'] as const).map((result) => counts[result] > 0 && <AnswerMark key={result} result={result} count={counts[result]} />)}</>;
}

/** Each question answered, how it went, and what the user wrote. */
export function AnswerList({ answers }: { answers: readonly AnswerDto[] }) {
  return (
    <ul className="answers">
      {answers.map(({ question, result, text }, i) => (
        <li key={i}>
          <div className="question-text">{question}</div>
          <AnswerMark result={result} />
          {text !== null && <div className="notes-box">{text}</div>}
        </li>
      ))}
    </ul>
  );
}
