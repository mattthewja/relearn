import { useState } from 'react';
import type { TopicListDto } from '../../application/dto';
import type { Relearn } from '../hooks/useRelearn';
import { Collapse } from './Collapse';
import { SubjectDot } from './Mark';
import { TopicLists } from './TopicLists';

interface Props {
  list: TopicListDto;
  app: Relearn;
  /** A search is on: what it finds is shown at once. */
  searching: boolean;
}

/** The archived topics, below the lists and closed until asked for. */
export function ArchivedTopics({ list, app, searching }: Props) {
  const [open, setOpen] = useState(false);
  const { archived, archivedSubjects } = list;
  if (archived.length === 0) return null;
  const cards = <TopicLists id="archived" list={{ ...list, due: [], later: [] }} app={app} />;
  if (searching) return cards;
  // One topic is restored from its own card.
  const groups = archivedSubjects.filter(({ count }) => count > 1);
  return (
    <div className="more-topics">
      <button type="button" aria-expanded={open} onClick={() => {
        if (open && archived.some((topic) => topic.id === app.panel?.id)) app.setPanel(null);
        setOpen(!open);
      }}>{open ? 'Hide archived' : `Show archived (${archived.length})`}</button>
      <Collapse open={open}>
        {groups.length > 0 && (
          <div className="inline restore-subjects">
            {groups.map(({ name, color, count }) => (
              <button key={name} type="button" onClick={() => void app.change(() => app.topics.restoreSubject(name))}>
                <SubjectDot color={color} /><span className="subject-name">Restore {name} ({count})</span>
              </button>
            ))}
          </div>
        )}
        {cards}
      </Collapse>
    </div>
  );
}
