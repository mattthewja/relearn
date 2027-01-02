import { useEffect, useRef } from 'react';

interface Props {
  message: string;
  onUndo: () => void;
  /** Move the keyboard to Undo, when the button or box used for the change is gone. */
  takeFocus?: boolean;
}

/** Says what changed inside a dialog, where the usual message can't be reached. */
export function UndoRow({ message, onUndo, takeFocus = true }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (takeFocus) ref.current?.focus(); }, [takeFocus]);
  return (
    <div className="entry-row">
      <span className="hint" role="status">{message}</span>
      <button ref={ref} type="button" className="link" onClick={onUndo}>Undo</button>
    </div>
  );
}
