import { useEffect, useRef, useState } from 'react';
import type { UnavailableTopicDto } from '../../application/dto';
import { countTopics, shortDate } from '../format';
import type { Relearn } from '../hooks/useRelearn';
import { TopicLists } from './TopicLists';

interface Props {
  /** The day the review was done. */
  day: string;
  app: Relearn;
}

/** Find a topic and record a review done on an earlier day, from the same cards as everywhere else. */
export function LogReview({ day, app }: Props) {
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => searchRef.current?.focus({ preventScroll: true }), []);

  const { list, unavailable } = app.topics.loggable(day, query);
  const found = list.due.length + list.later.length;
  const reason = ({ problem, lastReviewed }: UnavailableTopicDto) => (problem === 'done-since'
    ? `studied or reviewed later, on ${shortDate(lastReviewed, list.today)}` : 'pick its next date first');

  return (
    <div className="log-review">
      <input ref={searchRef} className="search" type="search" placeholder="Search topics" aria-label="Search topics to log a review of"
        value={query} onChange={(e) => setQuery(e.target.value)} />
      {found === 0 && unavailable.length === 0 && <p className="empty">No topics match your search.</p>}
      <TopicLists id={`log-${day}`} list={list} app={app} logDay={day} />
      {unavailable.length > 0 && (
        // Open when it is the whole answer; the key makes that follow the search.
        <details key={String(found === 0)} open={found === 0} className="unavailable">
          <summary>{countTopics(unavailable.length)} can’t be chosen</summary>
          <ul>
            {unavailable.map((topic) => <li key={topic.topicId}><strong>{topic.name}</strong>: {reason(topic)}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}
