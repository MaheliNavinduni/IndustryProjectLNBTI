import { Link } from 'react-router';
import { LoaderCircle } from 'lucide-react';

const VARIANTS = {
  primary: 'bg-burgundy text-on-dark hover:bg-burgundy-bright',
  secondary: 'border border-line-strong text-burgundy hover:bg-burgundy hover:text-on-dark',
  ghost: 'text-burgundy hover:bg-burgundy/8',
  danger: 'bg-danger text-white hover:bg-[#6f1414]',
  light: 'bg-on-dark text-burgundy hover:bg-white',
};
const SIZES = { sm: 'min-h-9 px-3.5 text-sm', md: 'min-h-11 px-5 text-sm', lg: 'min-h-13 px-7 text-base' };

/** A button, or a link that looks like one when `to` (a page) or `href` is given. */
export function Button({ variant = 'primary', size = 'md', icon: Icon, busy = false, to, href, className = '', children, ...props }) {
  const classes = `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm font-bold transition-colors disabled:opacity-55 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;
  const content = (
    <>
      {busy ? <LoaderCircle size={17} className="animate-spin" aria-hidden /> : Icon && <Icon size={17} aria-hidden />}
      {children}
    </>
  );
  if (to) return <Link to={to} className={classes} {...props}>{content}</Link>;
  if (href) return <a href={href} className={classes} {...props}>{content}</a>;
  return <button type="button" className={classes} {...props} disabled={busy || props.disabled} aria-busy={busy || undefined}>{content}</button>;
}

/** A small square button that shows only an icon. The label is read aloud. */
export function IconButton({ icon: Icon, label, className = '', ...props }) {
  return (
    <button type="button" aria-label={label} title={label} className={`inline-grid size-10 place-items-center rounded-sm text-burgundy transition-colors hover:bg-burgundy/8 disabled:opacity-40 ${className}`} {...props}>
      <Icon size={18} aria-hidden />
    </button>
  );
}
