import type { SubjectColor, SubjectFilter, TopicListDto } from '../../application/dto';
import { SubjectDot } from './Mark';

interface Props {
  list: TopicListDto;
  onChange: (filter: SubjectFilter) => void;
  /** Archive every topic in a subject. */
  onArchive: (subject: string) => void;
}

/** Shows one subject's topics, in Lists and Calendar, and which color each subject has. Hidden until a topic has a subject. */
export function SubjectFilterBar({ list: { subjects, someWithoutSubject, subjectFilter }, onChange, onArchive }: Props) {
  if (subjects.length === 0) return null;
  const choice = (label: string, filter: SubjectFilter, color?: SubjectColor | null) => {
    const active = filter?.name === subjectFilter?.name; // undefined for everything, null for no subject
    return (
      <button key={filter ? `subject-${filter.name ?? ''}` : 'all'} type="button" aria-pressed={active} title={label}
        onClick={() => { if (!active) onChange(filter); }}>
        {color !== undefined && <SubjectDot color={color} />}<span className="subject-name">{label}</span>
      </button>
    );
  };
  return (
    <div className="subject-filter" role="group" aria-label="Show subject">
      {choice('All', null)}
      {subjects.map(({ name, color }) => choice(name, { name }, color))}
      {someWithoutSubject && choice('No subject', { name: null }, null)}
      {subjectFilter?.name != null && (
        <button type="button" className="link" title={`Archive every topic in ${subjectFilter.name}`}
          onClick={() => onArchive(subjectFilter.name!)}><span className="subject-name">Archive {subjectFilter.name}</span></button>
      )}
    </div>
  );
}
