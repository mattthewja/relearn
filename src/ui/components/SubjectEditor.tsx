import { useEffect, useId, useRef, useState } from 'react';
import type { SubjectColor, SubjectDto } from '../../application/dto';
import { SubjectDot } from './Mark';
import { SubjectInput } from './SubjectInput';

interface Props {
  initial: string;
  subjects: readonly SubjectDto[];
  colors: readonly SubjectColor[];
  /** The color a subject has, or would get. */
  colorOf: (subject: string) => SubjectColor | null;
  /** Empty removes it. `color`: a new color for the whole subject, or null to leave it. */
  onSave: (subject: string, color: SubjectColor | null) => void;
  onCancel: () => void;
}

export function SubjectEditor({ initial, subjects, colors, colorOf, onSave, onCancel }: Props) {
  const [value, setValue] = useState(initial);
  const [picked, setPicked] = useState<SubjectColor | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  const group = useId();
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);

  const current = colorOf(value);
  const newColor = picked !== current ? picked : null;

  return (
    <form className="subject-edit" autoComplete="off" onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }} onSubmit={(e) => {
      e.preventDefault();
      if (value.trim() === initial && !newColor) onCancel();
      else onSave(value, newColor);
    }}>
      <SubjectInput ref={ref} subjects={subjects} aria-label="Subject" placeholder="e.g. Biology" value={value}
        onChange={(e) => { setValue(e.target.value); setPicked(null); }} />
      {current && (
        <fieldset className="colors">
          <legend className="label">Color for everything in {value.trim()}</legend>
          {colors.map((color) => (
            <label key={color} title={color}>
              <input type="radio" name={group} aria-label={color} checked={(picked ?? current) === color} onChange={() => setPicked(color)} />
              <SubjectDot color={color} />
            </label>
          ))}
        </fieldset>
      )}
      <div className="inline">
        <button type="submit" className="primary">Save</button>
        {initial && <button type="button" onClick={() => onSave('', null)}>Remove subject</button>}
        <button type="button" className="link" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
