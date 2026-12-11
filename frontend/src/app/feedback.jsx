// Short messages at the bottom of the screen, and "are you sure?" questions.
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { Button } from '../components/Button.jsx';
import { Modal } from '../components/Modal.jsx';

const FeedbackContext = createContext(null);
export const useFeedback = () => useContext(FeedbackContext);

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [question, setQuestion] = useState(null);
  const nextId = useRef(0);

  const close = useCallback((id) => setToasts((list) => list.filter((toast) => toast.id !== id)), []);
  const show = useCallback((tone, message) => {
    const id = (nextId.current += 1);
    setToasts((list) => [...list.slice(-2), { id, tone, message }]);
    setTimeout(() => close(id), tone === 'error' ? 8000 : 4500);
  }, [close]);

  const value = useMemo(() => ({
    success: (message) => show('success', message),
    error: (error) => show('error', typeof error === 'string' ? error : error.message),
    /** const yes = await confirm({ title, message, action, danger }) */
    confirm: (options) => new Promise((resolve) => setQuestion({ ...options, resolve })),
  }), [show]);

  const answer = (yes) => {
    question?.resolve(yes);
    setQuestion(null);
  };

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <Modal open={Boolean(question)} title={question?.title} onClose={() => answer(false)} size="sm">
        <p className="text-muted">{question?.message}</p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="ghost" onClick={() => answer(false)}>{question?.cancel ?? 'Cancel'}</Button>
          <Button variant={question?.danger ? 'danger' : 'primary'} onClick={() => answer(true)}>{question?.action ?? 'Continue'}</Button>
        </div>
      </Modal>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:items-end">
        {toasts.map(({ id, tone, message }) => {
          const Icon = tone === 'error' ? CircleAlert : CircleCheck;
          return (
            <div key={id} className="appear on-dark pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-md bg-ink px-4 py-3 text-sm text-on-dark shadow-lg">
              <Icon size={18} aria-hidden className={`mt-0.5 shrink-0 ${tone === 'error' ? 'text-[#f0a3a3]' : 'text-[#9ed3ab]'}`} />
              <span className="grow">{tone === 'error' && <span className="sr-only">Problem: </span>}{message}</span>
              <button type="button" onClick={() => close(id)} aria-label="Close message" className="-m-1 rounded p-1 hover:bg-white/10"><X size={16} /></button>
            </div>
          );
        })}
      </div>
    </FeedbackContext.Provider>
  );
}
