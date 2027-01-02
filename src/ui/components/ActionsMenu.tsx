// The ⋯ button of a topic card and its menu. The menu floats over the page,
// outside the card, so opening it never moves anything.
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { TopicDto } from '../../application/dto';

interface Actions {
  topic: TopicDto;
  /** False when the topic was studied or reviewed today: nothing earlier can be added. */
  canLog: boolean;
  onRename: () => void;
  onSubject: () => void;
  onNotes: () => void;
  onQuestions: () => void;
  onPastReviews: () => void;
  onProgress: () => void;
  onLog: () => void;
  onChangeDate: () => void;
  onRestart: () => void;
  onArchive: () => void;
  onDelete: () => void;
}

/** Space kept between the menu and the button, and the menu and the window's edges. */
const GAP = 4;
const EDGE = 8;

export function ActionsMenu(props: Actions) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={buttonRef} type="button" className="link" title="More actions"
        aria-label={`More actions for ${props.topic.name}`} aria-haspopup="menu" aria-expanded={open}
        onClick={() => setOpen(!open)}>⋯</button>
      {createPortal(
        <AnimatePresence>
          {open && <Menu {...props} buttonRef={buttonRef} onClose={() => setOpen(false)} />}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}

interface Place { left: number; top: number; maxHeight: number; transformOrigin: string }

/** Below the button, or above it when there is more room there. In page positions, so it scrolls with its card. */
function placeMenu(button: HTMLElement, menu: HTMLElement): Place {
  const at = button.getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  const below = clientHeight - EDGE - (at.bottom + GAP);
  const above = at.top - GAP - EDGE;
  const up = menu.offsetHeight > below && above > below;
  const maxHeight = Math.max(up ? above : below, 0);
  const height = Math.min(menu.offsetHeight, maxHeight);
  return {
    left: Math.max(EDGE, Math.min(at.right, clientWidth - EDGE) - menu.offsetWidth) + window.scrollX,
    top: (up ? at.top - GAP - height : at.bottom + GAP) + window.scrollY,
    maxHeight,
    transformOrigin: up ? 'bottom right' : 'top right',
  };
}

function Menu({ topic, canLog, buttonRef, onClose, ...on }: Actions & { buttonRef: RefObject<HTMLButtonElement | null>; onClose: () => void }) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<Place>();
  const present = useIsPresent(); // false while it fades out
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const items = () => [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
  const focusButton = () => buttonRef.current?.focus({ preventScroll: true });

  useLayoutEffect(() => {
    if (!present || !buttonRef.current || !menuRef.current) return;
    setPlace(placeMenu(buttonRef.current, menuRef.current));
    items()[0]?.focus({ preventScroll: true });
  }, [present, buttonRef]);

  useEffect(() => {
    if (!present) return;
    const close = () => closeRef.current();
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) close();
    };
    // Before the app's own Escape, which would also close the card's open panel.
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      focusButton();
      close();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', close);
    };
  }, [present, buttonRef]);

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Tab') { // continues from the button
      focusButton();
      onClose();
      return;
    }
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    const next = {
      ArrowDown: (at + 1) % all.length,
      ArrowUp: (at <= 0 ? all.length : at) - 1,
      Home: 0,
      End: all.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    all[next]?.focus();
  }

  /** Focus goes back to the button first, so a dialog that opens returns it there. */
  const choose = (action: () => void) => () => {
    focusButton();
    onClose();
    action();
  };
  const item = { type: 'button', role: 'menuitem', tabIndex: -1 } as const;

  return (
    <motion.div ref={menuRef} className="menu" role="menu" aria-label={`Actions for ${topic.name}`}
      onKeyDown={onKeyDown} style={{ ...place, pointerEvents: present ? 'auto' : 'none' }}
      initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.1 } }}
      transition={{ type: 'spring', stiffness: 600, damping: 38 }}>
      <button {...item} onClick={choose(on.onRename)}>Rename</button>
      <button {...item} onClick={choose(on.onSubject)}>{topic.subject ? 'Change subject' : 'Set subject'}</button>
      <button {...item} onClick={choose(on.onNotes)}>{topic.notes ? 'Edit notes' : 'Add notes'}</button>
      <button {...item} aria-haspopup="dialog" onClick={choose(on.onQuestions)}>{topic.questionCount > 0 ? `Edit questions (${topic.questionCount})` : 'Add questions'}</button>
      <hr />
      <button {...item} aria-haspopup="dialog" onClick={choose(on.onPastReviews)}>Past reviews</button>
      <button {...item} onClick={choose(on.onProgress)}>Progress</button>
      {/* An archived topic's schedule stands still; its card has Restore. */}
      {topic.section !== 'archived' && (
        <>
          <button {...item} disabled={!canLog} onClick={choose(on.onLog)}
            title={canLog ? undefined : 'Already studied or reviewed today'}>Log a past review</button>
          <hr />
          <button {...item} onClick={choose(on.onChangeDate)}>Change next date</button>
          <button {...item} onClick={choose(on.onRestart)}>Restart at 1 day</button>
        </>
      )}
      <hr />
      {topic.section !== 'archived' && <button {...item} onClick={choose(on.onArchive)}>Archive</button>}
      <button {...item} className="danger" onClick={choose(on.onDelete)}>Delete</button>
    </motion.div>
  );
}
