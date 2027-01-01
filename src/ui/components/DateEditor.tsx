import { useEffect, useRef, useState } from 'react';

interface Props {
  /** Earliest date allowed. */
  min: string;
  initial: string;
  onSave: (date: string) => void;
  onCancel: () => void;
}

export function DateEditor({ min, initial, onSave, onCancel }: Props) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => ref.current?.focus(), []);

  const submit = () => {
    if (!value || value < min) {
      ref.current?.reportValidity();
      return;
    }
    onSave(value);
  };

  return (
    <div className="inline">
      <span className="label">Next review on</span>
      <input ref={ref} type="date" min={min} required aria-label="Next review on" value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') submit();
          if (e.key === 'Escape') onCancel();
        }} />
      <button type="button" onClick={submit}>Save</button>
      <button type="button" className="link" onClick={onCancel}>Cancel</button>
    </div>
  );
}
