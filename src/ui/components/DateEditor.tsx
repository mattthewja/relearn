import { useEffect, useRef, useState } from 'react';

interface Props {
  /** Earliest date allowed. */
  min: string;
  initial: string;
  buttonText: string;
  /** Picking (a primary action) or changing (can be cancelled). */
  mode: 'pick' | 'change';
  onSave: (date: string) => void;
  onCancel?: () => void;
}

export function DateEditor({ min, initial, buttonText, mode, onSave, onCancel }: Props) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => { if (mode === 'change') ref.current?.focus(); }, [mode]);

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
          if (e.key === 'Escape') onCancel?.();
        }} />
      <button type="button" className={mode === 'pick' ? 'primary' : ''} onClick={submit}>{buttonText}</button>
      {onCancel && <button type="button" className="link" onClick={onCancel}>Cancel</button>}
    </div>
  );
}
