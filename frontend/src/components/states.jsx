import { CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert } from 'lucide-react';
import { Button } from './Button.jsx';

export function Loading({ label = 'Loading', className = 'min-h-60' }) {
  return (
    <div role="status" className={`grid place-items-center text-muted ${className}`}>
      <span className="flex items-center gap-3 text-sm font-semibold"><LoaderCircle size={20} className="animate-spin" aria-hidden />{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon = Info, title, message, children }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-2 px-6 py-14 text-center">
      <Icon size={30} aria-hidden className="text-gold" strokeWidth={1.5} />
      <p className="mt-2 font-serif text-xl font-bold text-burgundy">{title}</p>
      {message && <p className="text-muted">{message}</p>}
      {children && <div className="mt-4 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}

export function ErrorState({ title = 'This could not be loaded', message, onRetry, children }) {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-2 px-6 py-14 text-center">
      <CircleAlert size={30} aria-hidden className="text-danger" strokeWidth={1.5} />
      <h1 className="mt-2 text-xl">{title}</h1>
      <p className="text-muted">{message}</p>
      <div className="mt-4 flex gap-3">{onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}{children}</div>
    </div>
  );
}

/**
 * Shows the right state for a useApi() result, and the page once data exists.
 *   <Loaded {...orders}>{(data) => <List rows={data} />}</Loaded>
 */
export function Loaded({ data, meta, error, loading, reload, children }) {
  if (data === undefined) {
    return error && !loading ? <ErrorState message={error.message} onRetry={reload} /> : <Loading />;
  }
  return <div aria-busy={loading} className={`transition-opacity ${loading ? 'opacity-60' : ''}`}>{children(data, meta)}</div>;
}

const TONES = {
  info: ['border-info/30 bg-info-soft text-info', Info],
  success: ['border-success/30 bg-success-soft text-success', CircleCheck],
  warning: ['border-warning/30 bg-warning-soft text-warning', TriangleAlert],
  danger: ['border-danger/30 bg-danger-soft text-danger', CircleAlert],
};

export function Alert({ tone = 'info', title, children, className = '' }) {
  const [classes, Icon] = TONES[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : undefined} className={`flex gap-3 rounded-md border px-4 py-3.5 text-sm ${classes} ${className}`}>
      <Icon size={19} aria-hidden className="mt-0.5 shrink-0" />
      <div className="min-w-0 text-body">{title && <p className="font-bold">{title}</p>}{children}</div>
    </div>
  );
}

/** The message of a form that could not be saved. */
export const FormMessage = ({ form }) => (form.message ? <Alert tone="danger">{form.message}</Alert> : null);
