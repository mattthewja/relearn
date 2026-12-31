import { useEffect, useRef, useState } from 'react';

interface Props {
  initial: string;
  onSave: (notes: string) => void;
  onCancel: () => void;
}

export function NotesEditor({ initial, onSave, onCancel }: Props) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { ref.current?.focus(); }, []);

  const save = () => (value.trim() === initial ? onCancel() : onSave(value));

  return (
    <div className="panel">
      <textarea ref={ref} rows={4} maxLength={5000} aria-label="Notes" value={value}
        placeholder="Where the material is (chapter, pages, file, link) or key points."
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel();
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
        }} />
      <div className="inline">
        <button type="button" className="primary" onClick={save}>Save notes</button>
        <button type="button" className="link" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
