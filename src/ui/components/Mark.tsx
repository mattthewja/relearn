import type { CalendarEntryDto, SubjectColor } from '../../application/dto';

interface Props {
  kind: CalendarEntryDto['kind'];
  /** The subject's color, or null for topics without one. Left out: a color for what was done, for lists without subjects. */
  color?: SubjectColor | null | undefined;
}

/** Each result has its own shape, so it can be told apart without color. */
const SHAPES = {
  good: <circle cx="5" cy="5" r="4.4" />,
  hard: <path d="M5 .4 9.8 9.2H.2Z" />,
  forgot: <path className="stroke" d="M1.5 1.5l7 7m0-7l-7 7" strokeWidth="2.6" />,
  studied: <path d="M5 0l5 5-5 5-5-5Z" />,
  due: <circle className="stroke" cx="5" cy="5" r="3.8" strokeWidth="1.9" />,
} as const;

/** What was done on a topic, or that a review is due, as a small shape. Needs words beside it or in a label. */
export function Mark({ kind, color }: Props) {
  return (
    <svg className={`mark ${kind}`} viewBox="0 0 10 10" aria-hidden="true"
      {...(color === undefined ? {} : { 'data-subject': color ?? 'none' })}>{SHAPES[kind]}</svg>
  );
}

/** A subject's color, next to its name. */
export function SubjectDot({ color }: { color: SubjectColor | null }) {
  return <span className="subject-dot" data-subject={color ?? 'none'} aria-hidden="true" />;
}
