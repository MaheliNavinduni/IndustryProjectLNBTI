import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

const SIZES = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl' };

/**
 * A window on top of the page. The browser's own <dialog> keeps the keyboard
 * inside it, closes it with Escape and returns the focus afterwards.
 */
export function Modal({ open, title, onClose, size = 'md', children }) {
  const dialog = useRef(null);
  const titleId = useId();
  useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal();
    if (!open && dialog.current.open) dialog.current.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onMouseDown={(event) => event.target === dialog.current && onClose()}
      className={`w-[calc(100%-2rem)] ${SIZES[size]} max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-lg bg-white p-0 text-body shadow-lg backdrop:bg-ink/55`}
    >
      {open && (
        <div className="p-6 sm:p-7">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-xl">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 -mt-1 rounded-sm p-2 text-muted hover:bg-burgundy/8 hover:text-burgundy"><X size={20} /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
