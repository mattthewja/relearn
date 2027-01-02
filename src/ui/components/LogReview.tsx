import { useEffect, useRef, useState } from 'react';
import type { SubjectFilter } from '../../application/dto';
import { countTopics, shortDate, withinSubject } from '../format';
import type { Relearn } from '../hooks/useRelearn';
import { TopicLists } from './TopicLists';

interface Props {
  /** The day the review was done. */
  day: string;
  subject: SubjectFilter;
  app: Relearn;
}

/** Find a topic and record a review done on an earlier day, from the same cards as everywhere else. */
export function LogReview({ day, subject, app }: Props) {
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => searchRef.current?.focus({ preventScroll: true }), []);

  const { list, unavailable } = app.topics.loggable(day, query, subject);
  const found = list.due.length + list.later.length;

  return (
    <div className="log-review">
      <input ref={searchRef} className="search" type="search" placeholder="Search topics" aria-label="Search topics to log a review of"
        value={query} onChange={(e) => setQuery(e.target.value)} />
      {found === 0 && unavailable.length === 0 && <p className="empty">No topics match your search{withinSubject(subject)}.</p>}
      <TopicLists id={`log-${day}`} list={list} app={app} logDay={day} />
      {unavailable.length > 0 && (
        // Open when it is the whole answer; the key makes that follow the search.
        <details key={String(found === 0)} open={found === 0} className="unavailable">
          <summary>{countTopics(unavailable.length)} can’t be chosen</summary>
          <ul>
            {unavailable.map(({ topicId, name, lastReviewed }) => (
              <li key={topicId}><strong>{name}</strong>: studied or reviewed later, on {shortDate(lastReviewed, list.today)}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
