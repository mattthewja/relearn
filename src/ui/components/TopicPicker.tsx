import { useState } from 'react';
import type { ProgressTopicDto } from '../../application/dto';
import { SubjectDot } from './Mark';

interface Props {
  topics: readonly ProgressTopicDto[];
  /** None means all. */
  chosen: readonly string[];
  onChange: (ids: readonly string[]) => void;
}

/** Choose which topics to show. */
export function TopicPicker({ topics, chosen, onChange }: Props) {
  const [query, setQuery] = useState('');
  const wanted = query.trim().toLocaleLowerCase();
  const found = topics.filter((t) => t.name.toLocaleLowerCase().includes(wanted));
  return (
    <div className="topic-picker">
      <input type="search" placeholder="Search topics" aria-label="Search topics" value={query} onChange={(e) => setQuery(e.target.value)} />
      <label><input type="checkbox" checked={chosen.length === 0} disabled={chosen.length === 0} onChange={() => onChange([])} />All topics</label>
      <ul>
        {found.map((t) => (
          <li key={t.id}>
            <label>
              <input type="checkbox" checked={chosen.includes(t.id)}
                onChange={(e) => onChange(e.target.checked ? [...chosen, t.id] : chosen.filter((id) => id !== t.id))} />
              <SubjectDot color={t.subjectColor} /><span>{t.name}</span>{t.archived && <span className="hint">Archived</span>}
            </label>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p className="hint">No topics match your search.</p>}
    </div>
  );
}
