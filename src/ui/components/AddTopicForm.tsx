import { useRef, useState, type FormEvent } from 'react';
import type { SubjectDto } from '../../application/dto';
import { SubjectInput } from './SubjectInput';

interface Props {
  today: string;
  subjects: readonly SubjectDto[];
  /** The subject being shown, so a new topic doesn't vanish from view. */
  defaultSubject: string;
  onAdd: (name: string, studied: string, subject: string) => Promise<boolean>;
}

export function AddTopicForm({ today, subjects, defaultSubject, onAdd }: Props) {
  const [name, setName] = useState('');
  const [studied, setStudied] = useState(today);
  /** null until the user changes it, so it follows the subject being shown. */
  const [typedSubject, setTypedSubject] = useState<string | null>(null);
  const subject = typedSubject ?? defaultSubject;
  const nameRef = useRef<HTMLInputElement>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await onAdd(name, studied, subject)) {
      setName('');
      setStudied(today);
      setTypedSubject(null);
      nameRef.current?.focus();
    }
  }

  return (
    <form className="add" onSubmit={submit} autoComplete="off">
      <label className="whole">
        <span className="label">What did you study?</span>
        <input ref={nameRef} type="text" required maxLength={200} placeholder="e.g. Cell respiration"
          value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="grow">
        <span className="label">Subject (Optional)</span>
        <SubjectInput subjects={subjects} placeholder="e.g. Biology" value={subject} onChange={(e) => setTypedSubject(e.target.value)} />
      </label>
      <label>
        <span className="label">Studied on</span>
        <input type="date" required max={today} value={studied} onChange={(e) => setStudied(e.target.value)} />
      </label>
      <button type="submit" className="primary">Add</button>
    </form>
  );
}
