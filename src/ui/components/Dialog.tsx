// A modal overlay: dims the app, keeps keyboard focus inside, closes with
// Escape or a click outside, and gives focus back to whatever opened it,
// or to [data-return-focus] if that is gone.
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function Dialog({ open, title, onClose, children }: Props) {
  return (
    <AnimatePresence>
      {open && <DialogContent title={title} onClose={onClose}>{children}</DialogContent>}
    </AnimatePresence>
  );
}

function DialogContent({ title, onClose, children }: Omit<Props, 'open'>) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // Read while rendering: by the time effects run, a field inside may have the focus.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);

  useEffect(() => {
    const panel = panelRef.current;
    // Start on the first field if there is one, else the first button.
    const first = panel?.querySelector<HTMLElement>('.dialog-body :is(input:not([type=radio]), input[type=radio]:checked, select, textarea):not(:disabled)')
      ?? panel?.querySelector<HTMLElement>(`${FOCUSABLE}:not(:disabled)`);
    (first ?? panel)?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      (opener?.isConnected ? opener : document.querySelector<HTMLElement>('[data-return-focus]'))?.focus();
    };
  }, [opener]);

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !panelRef.current) return;
    // Keep Tab and Shift+Tab inside the dialog.
    const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.hasAttribute('disabled'));
    const first = items[0];
    const last = items.at(-1);
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  return (
    <motion.div className="dialog-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
      <motion.div ref={panelRef} className="dialog" role="dialog" aria-modal="true" aria-labelledby={titleId}
        tabIndex={-1} onKeyDown={onKeyDown}
        initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }} transition={{ type: 'spring', stiffness: 500, damping: 38 }}>
        <div className="dialog-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="link" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        <div className="dialog-body">{children}</div>
      </motion.div>
    </motion.div>
  );
}
