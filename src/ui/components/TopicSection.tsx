import { AnimatePresence } from 'motion/react';
import type { TopicDto } from '../../application/dto';
import type { Relearn } from '../hooks/useRelearn';
import { TopicCard } from './TopicCard';

interface Props {
  title: string;
  topics: readonly TopicDto[];
  today: string;
  app: Relearn;
  /** Shown when the list is empty; without it an empty section is hidden. */
  emptyText?: string;
}

export function TopicSection({ title, topics, today, app, emptyText }: Props) {
  if (topics.length === 0 && !emptyText) return null;
  return (
    <section>
      <h2>{title} {topics.length > 0 && <span className="count">({topics.length})</span>}</h2>
      {topics.length === 0 && <p className="empty">{emptyText}</p>}
      <ul className="topics">
        <AnimatePresence initial={false} mode="popLayout">
          {topics.map((t) => <TopicCard key={t.id} topic={t} today={today} app={app} />)}
        </AnimatePresence>
      </ul>
    </section>
  );
}
