import { LayoutGroup } from 'motion/react';
import type { CalendarEntryDto, TopicListDto } from '../../application/dto';
import type { Relearn } from '../hooks/useRelearn';
import { TopicSection } from './TopicSection';

interface Props {
  /** Names this place, so cards only animate between lists shown together. */
  id: string;
  list: TopicListDto;
  app: Relearn;
  /** Shown when nothing is due; without it an empty list is hidden. */
  nothingDueText?: string;
  /** What was done on the day being looked at, by topic id. */
  doneThatDay?: DoneByTopic;
  /** Reviews are logged on this day instead of made now. */
  logDay?: string;
}

export type DoneByTopic = ReadonlyMap<string, readonly CalendarEntryDto['kind'][]>;

/** The two lists of topic cards, and archived ones, for Lists and for a day in the calendar. */
export function TopicLists({ id, list, app, nothingDueText, doneThatDay, logDay }: Props) {
  const shared = { today: list.today, app, ...(doneThatDay ? { doneThatDay } : {}), ...(logDay ? { logDay } : {}) };
  return (
    <LayoutGroup id={id}>
      <TopicSection title="Due now" topics={list.due} {...shared} {...(nothingDueText ? { emptyText: nothingDueText } : {})} />
      <TopicSection title="Coming up" topics={list.later} {...shared} />
      <TopicSection title="Archived" topics={list.archived} {...shared} />
    </LayoutGroup>
  );
}
