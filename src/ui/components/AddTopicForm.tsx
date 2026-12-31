import { useRef, useState, type FormEvent } from 'react';

interface Props {
  today: string;
  onAdd: (name: string, studied: string) => Promise<boolean>;
}

export function AddTopicForm({ today, onAdd }: Props) {
  const [name, setName] = useState('');
  const [studied, setStudied] = useState(today);
  const nameRef = useRef<HTMLInputElement>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await onAdd(name, studied)) {
      setName('');
      setStudied(today);
      nameRef.current?.focus();
    }
  }

  return (
    <form className="add" onSubmit={submit} autoComplete="off">
      <label className="grow">
        <span className="label">What did you study?</span>
        <input ref={nameRef} type="text" required maxLength={200} placeholder="e.g. Cell respiration"
          value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        <span className="label">Studied on</span>
        <input type="date" required max={today} value={studied} onChange={(e) => setStudied(e.target.value)} />
      </label>
      <button type="submit" className="primary">Add</button>
    </form>
  );
}
