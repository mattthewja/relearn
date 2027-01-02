import { useState } from 'react';
import type { Measure, ProgressRange, TopicListDto } from '../../application/dto';
import { dashesFor, MAX_NAMED } from '../chart';
import { countResults, periodText, withinSubject } from '../format';
import type { Relearn } from '../hooks/useRelearn';
import { Collapse } from './Collapse';
import { SubjectDot } from './Mark';
import { ProgressChart } from './ProgressChart';
import { TopicPicker } from './TopicPicker';

const MEASURES: readonly (readonly [Measure, string])[] = [['reviews', 'Reviews'], ['questions', 'Questions']];
const RANGES: readonly (readonly [ProgressRange, string])[] = [['month', 'Last 30 days'], ['quarter', 'Last 90 days'], ['year', 'Last year'], ['all', 'All time']];

/**
 * The user's results over time. One graph: what it shows depends only on the
 * filters, which are set by the way it was opened and can be changed here.
 */
export function ProgressView({ app, list }: { app: Relearn; list: TopicListDto }) {
  const { progressFilters: filters, setProgressFilters: setFilters } = app;
  const progress = app.topics.progress({ ...filters, subject: list.subjectFilter });
  const { choices, chosenIds, topics, total, average, today } = progress;
  const [picking, setPicking] = useState(false);
  const [pointedAt, setPointedAt] = useState<string | null>(null);
  const highlighted = topics.length > 1 && topics.some((t) => t.id === pointedAt) ? pointedAt : null;
  const dashes = dashesFor(topics.map((t) => t.subjectColor));
  const noun = filters.measure === 'reviews' ? 'review' : 'answer';
  const setChosen = (topicIds: readonly string[]) => setFilters({ topicIds });
  const only = chosenIds.length === 1 ? choices.find((t) => t.id === chosenIds[0]) : undefined;

  return (
    <div className="progress">
      <div className="progress-filters">
        <fieldset className="choices">
          <legend>What to show</legend>
          {MEASURES.map(([measure, label]) => (
            <label key={measure} className="choice">
              <input type="radio" name="measure" checked={filters.measure === measure} onChange={() => setFilters({ measure })} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <select aria-label="Time" value={filters.range} onChange={(e) => setFilters({ range: e.target.value as ProgressRange })}>
          {RANGES.map(([range, label]) => <option key={range} value={range}>{label}</option>)}
        </select>
        <button type="button" className="pick-topics" aria-expanded={picking} disabled={choices.length === 0} onClick={() => setPicking(!picking)}>
          <span>{only ? only.name : chosenIds.length > 0 ? `${chosenIds.length} topics` : 'All topics'}</span> {picking ? '▴' : '▾'}
        </button>
      </div>
      <Collapse open={picking}>
        <TopicPicker key={list.subjectFilter?.name ?? ''} topics={choices} chosen={chosenIds} onChange={setChosen} />
      </Collapse>

      {total ? (
        <>
          <p className="progress-total"><strong>{total.percent}%</strong> on average · {countResults(total.count, noun)}{chosenIds.length === 0 && withinSubject(list.subjectFilter)}</p>
          <ProgressChart progress={progress} noun={noun} highlighted={highlighted} />
          <ul className="legend">
            {topics.length > 1 && <li><span className="line-key average" />Average of each {progress.unit}</li>}
            {topics.length > MAX_NAMED && <li><span className="line-key" />One topic{list.usesSubjects && ", in its subject's color"}</li>}
            {topics.length === 1 && <li>Each dot is the average of a {progress.unit}</li>}
            {noun === 'review' && <li>Good 100%, Hard 50%, Forgot 0%</li>}
          </ul>
          <section>
            <h2>{topics.length === 1 ? 'Topic' : <>Topics <span className="count">({topics.length}), weakest first</span></>}</h2>
            <ul className="progress-topics" onPointerLeave={() => setPointedAt(null)}>
              {topics.map((t, i) => (
                <li key={t.id} onPointerEnter={() => setPointedAt(t.id)}>
                  {topics.length <= MAX_NAMED ? (
                    <svg className="topic-key" data-subject={t.subjectColor ?? 'none'} width="22" height="4" aria-hidden="true"><path d="M1 2h20" strokeDasharray={dashes[i]} /></svg>
                  ) : <SubjectDot color={t.subjectColor} />}
                  <button type="button" className="link" disabled={only?.id === t.id} title={only?.id === t.id ? undefined : `Show only ${t.name}`}
                    onFocus={() => setPointedAt(t.id)} onBlur={() => setPointedAt(null)} onClick={() => setChosen([t.id])}>{t.name}</button>
                  {t.archived && <span className="hint">Archived</span>}
                  <span className="progress-count">{countResults(t.count, noun)}</span>
                  <strong>{t.percent}%</strong>
                </li>
              ))}
            </ul>
            {chosenIds.length > 0 && <button type="button" onClick={() => setChosen([])}>Show all topics</button>}
          </section>
          <details>
            <summary>Average of each {progress.unit}, as a list</summary>
            <ul className="progress-topics">
              {[...average].reverse().map((p) => (
                <li key={p.to}>
                  <span>{periodText(p.from, p.to, progress.unit, today)}</span>
                  <span className="progress-count">{countResults(p.count, noun)}</span>
                  <strong>{p.percent}%</strong>
                </li>
              ))}
            </ul>
          </details>
        </>
      ) : (
        <p className="empty">
          {noun === 'review' ? 'No reviews' : 'No questions answered'} {filters.range === 'all' ? 'yet' : 'in this time'}
          {only ? ` for ${only.name}` : withinSubject(list.subjectFilter)}.
        </p>
      )}
    </div>
  );
}
