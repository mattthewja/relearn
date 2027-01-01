import { AnimatePresence } from 'motion/react';
import type { TopicDto } from '../../application/dto';
import type { Relearn } from '../hooks/useRelearn';
import { TopicCard } from './TopicCard';
import type { DoneByTopic } from './TopicLists';

interface Props {
  title: string;
  topics: readonly TopicDto[];
  today: string;
  app: Relearn;
  /** Shown when the list is empty; without it an empty section is hidden. */
  emptyText?: string;
  /** What was done on the day being looked at, by topic id. */
  doneThatDay?: DoneByTopic;
  /** Reviews are logged on this day instead of made now. */
  logDay?: string;
}

export function TopicSection({ title, topics, today, app, emptyText, doneThatDay, logDay }: Props) {
  if (topics.length === 0 && !emptyText) return null;
  return (
    <section>
      <h2>{title} {topics.length > 0 && <span className="count">({topics.length})</span>}</h2>
      {topics.length === 0 && <p className="empty">{emptyText}</p>}
      <ul className="topics">
        <AnimatePresence initial={false} mode="popLayout">
          {topics.map((t) => (
            <TopicCard key={t.id} topic={t} today={today} app={app} done={doneThatDay?.get(t.id) ?? []} {...(logDay ? { logDay } : {})} />
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}
