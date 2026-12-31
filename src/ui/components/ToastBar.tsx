import { AnimatePresence, motion } from 'motion/react';
import type { Toast } from '../hooks/useRelearn';

interface Props {
  toast: Toast | null;
  onUndo: () => void;
}

export function ToastBar({ toast, onUndo }: Props) {
  return (
    <div className="toast-anchor" role="status" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div key={toast.id} className="toast"
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}
            transition={{ type: 'spring', stiffness: 500, damping: 35 }}>
            <span>{toast.message}</span>
            {toast.canUndo && <button type="button" onClick={onUndo}>Undo</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
