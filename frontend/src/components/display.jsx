import { Link } from 'react-router';
import { ChevronLeft, ChevronRight, Star, Wine } from 'lucide-react';
import { money } from '../lib/format.js';
import { IconButton } from './Button.jsx';

export function Card({ title, action, className = '', flush = false, children }) {
  return (
    <section className={`rounded-md border border-line bg-white ${flush ? '' : 'p-5 sm:p-6'} ${className}`}>
      {(title || action) && (
        <div className={`flex flex-wrap items-center justify-between gap-3 ${flush ? 'border-b border-line px-5 py-4' : 'mb-4'}`}>
          {title && <h2 className="text-lg">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** The photo heading of a staff dashboard. */
export const DashboardHeader = ({ title, description, image, position = 'center', flip = false, children }) => (
  <div className="relative mb-6 overflow-hidden rounded-lg bg-ink text-on-dark">
    <img src={`/images/site/${image}.webp`} alt="" className={`absolute inset-0 size-full object-cover ${flip ? '-scale-x-100' : ''}`} style={{ objectPosition: position }} />
    <div className="absolute inset-0 bg-linear-to-r from-ink/90 via-ink/55 to-ink/10" />
    <div className="relative flex min-h-44 flex-wrap items-end justify-between gap-4 p-6 sm:p-8">
      <div><h1 className="text-2xl text-on-dark">{title}</h1>{description && <p className="mt-1.5 max-w-xl text-on-dark/85">{description}</p>}</div>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </div>
  </div>
);

/** The heading of a staff page. */
export function PageHeader({ title, description, back, children }) {
  return (
    <div className="mb-7">
      {back && <Link to={back.to} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-burgundy"><ChevronLeft size={16} aria-hidden />{back.label}</Link>}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0"><h1 className="text-2xl">{title}</h1>{description && <p className="mt-1.5 max-w-2xl text-muted">{description}</p>}</div>
        {children && <div className="flex flex-wrap gap-3">{children}</div>}
      </div>
    </div>
  );
}

/** One headline number. With `to` it becomes a link to the list behind it. */
export function StatTile({ label, value, note, to, tone, icon: Icon }) {
  const content = (
    <>
      <p className="flex items-start justify-between gap-3 text-sm font-semibold text-muted">{label}{Icon && <span className={`grid size-9 shrink-0 place-items-center rounded-sm ${tone === 'danger' ? 'bg-danger-soft text-danger' : tone === 'warning' ? 'bg-warning-soft text-warning' : 'bg-burgundy/8 text-burgundy'}`}><Icon size={18} aria-hidden /></span>}</p>
      <p className={`mt-1.5 text-[1.3rem] sm:text-[1.7rem] font-extrabold leading-tight ${tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : 'text-body'}`}>{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </>
  );
  const classes = 'block rounded-md border border-line bg-white p-5';
  return to ? <Link to={to} className={`${classes} transition-colors hover:border-line-strong hover:bg-ivory-soft`}>{content}</Link> : <div className={classes}>{content}</div>;
}

const TONES = {
  neutral: 'bg-warm-gray/60 text-body',
  info: 'bg-info-soft text-info',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
};
export const Badge = ({ tone = 'neutral', children }) => (
  <span className={`inline-flex items-center whitespace-nowrap rounded-xs px-2 py-0.5 text-xs font-bold ${TONES[tone]}`}>{children}</span>
);
/** <StatusBadge map={ORDER_STATUS} value="PACKED" /> */
export const StatusBadge = ({ map, value }) => <Badge tone={map[value]?.tone}>{map[value]?.label ?? value}</Badge>;

/** A small product picture for tables and lists. */
export const Thumb = ({ image }) => (
  <span className="grid size-14 shrink-0 place-items-center rounded-sm bg-cream-deep text-faint">
    {image ? <img src={image.url} alt="" className="h-12 w-11 object-contain mix-blend-multiply" /> : <Wine size={20} aria-hidden />}
  </span>
);

/** A list of names and values. Empty values are left out. */
export const Details = ({ items, className = '' }) => (
  <dl className={`grid gap-x-6 gap-y-3 text-sm ${className}`}>
    {items.filter(([, value]) => value !== null && value !== undefined && value !== '').map(([label, value]) => (
      <div key={label}><dt className="text-muted">{label}</dt><dd className="mt-0.5 break-words font-semibold">{value}</dd></div>
    ))}
  </dl>
);

/** The lines from subtotal to total, the same in the cart, checkout and orders. */
export function Totals({ subtotal, discountAmount = 0, discountCode, deliveryFee, total }) {
  const line = 'flex justify-between gap-4';
  return (
    <dl className="space-y-2 text-sm">
      <div className={line}><dt className="text-muted">Subtotal</dt><dd className="tabular-nums">{money(subtotal)}</dd></div>
      {discountAmount > 0 && <div className={`${line} text-success`}><dt>Discount{discountCode && ` (${discountCode})`}</dt><dd className="tabular-nums">-{money(discountAmount)}</dd></div>}
      <div className={line}><dt className="text-muted">Delivery</dt><dd className="tabular-nums">{deliveryFee === null || deliveryFee === undefined ? 'Choose a district' : money(deliveryFee)}</dd></div>
      <div className={`${line} border-t border-line pt-3 text-base font-bold`}><dt>Total</dt><dd className="font-serif text-xl text-burgundy">{money(total)}</dd></div>
    </dl>
  );
}

export function Stars({ value, size = 16 }) {
  return (
    <span role="img" aria-label={`${value} out of 5 stars`} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star key={star} size={size} aria-hidden className={star <= Math.round(value) ? 'fill-gold text-gold' : 'text-warm-gray-deep'} />
      ))}
    </span>
  );
}

export function Pagination({ meta, onPage }) {
  if (!meta || meta.total === 0) return null;
  const first = (meta.page - 1) * meta.pageSize + 1;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4 border-t border-line px-4 py-3 text-sm text-muted">
      <span>{first} to {Math.min(meta.total, meta.page * meta.pageSize)} of {meta.total}</span>
      {meta.totalPages > 1 && (
        <span className="flex items-center gap-1">
          <IconButton icon={ChevronLeft} label="Previous page" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)} />
          <span className="px-1 tabular-nums">Page {meta.page} of {meta.totalPages}</span>
          <IconButton icon={ChevronRight} label="Next page" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)} />
        </span>
      )}
    </nav>
  );
}

/** <Tabs value="a" options={[{ value: 'a', label: 'All' }]} onChange={...} /> */
export const Tabs = ({ label, value, options, onChange }) => (
  <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
    {options.map((option) => (
      <button
        key={option.value} type="button" aria-pressed={value === option.value} onClick={() => onChange(option.value)}
        className={`min-h-9 rounded-sm px-3.5 text-sm font-bold transition-colors ${value === option.value ? 'bg-burgundy text-on-dark' : 'text-muted hover:bg-burgundy/8 hover:text-burgundy'}`}
      >
        {option.label}
      </button>
    ))}
  </div>
);
