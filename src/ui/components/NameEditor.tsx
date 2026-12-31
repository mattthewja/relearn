import { useEffect, useRef, useState } from 'react';

interface Props {
  initial: string;
  onSave: (name: string) => void;
  onCancel: () => void;
}

export function NameEditor({ initial, onSave, onCancel }: Props) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);

  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);

  const finish = (keep: boolean) => {
    if (done.current) return;
    done.current = true;
    if (keep && value.trim() && value.trim() !== initial) onSave(value);
    else onCancel();
  };

  return (
    <input ref={ref} type="text" aria-label="Topic name" maxLength={200} value={value}
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish(true);
        if (e.key === 'Escape') finish(false);
      }}
      onBlur={() => finish(true)} />
  );
}
