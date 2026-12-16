import { useId, useState } from 'react';
import { Eye, EyeOff, Search, Upload } from 'lucide-react';

const box = (error) =>
  `w-full rounded-sm border bg-white px-3.5 text-base text-body transition-colors placeholder:text-faint disabled:bg-warm-gray/40 ${
    error ? 'border-danger' : 'border-warm-gray-deep hover:border-line-strong focus:border-burgundy-bright'}`;

function Field({ id, label, hint, error, optional, hideLabel, className = '', children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'mb-1.5 block text-sm font-bold text-body'}>
        {label}{optional && <span className="font-medium text-muted"> (optional)</span>}
      </label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1.5 text-sm font-semibold text-danger">{error}</p>}
    </div>
  );
}

const aria = (id, hint, error) => ({
  id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `${id}-error` : hint ? `${id}-hint` : undefined,
});

export function Input({ label, hint, error, optional, hideLabel, className, prefix, ...props }) {
  const id = useId();
  const input = <input {...aria(id, hint, error)} className={`${box(error)} h-11 ${prefix ? 'pl-12' : ''}`} {...props} />;
  return (
    <Field {...{ id, label, hint, error, optional, hideLabel, className }}>
      {prefix ? <div className="relative"><span className="pointer-events-none absolute inset-y-0 left-3.5 grid place-items-center text-sm text-muted">{prefix}</span>{input}</div> : input}
    </Field>
  );
}

export function PasswordInput({ label = 'Password', hint, error, className, ...props }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <Field {...{ id, label, hint, error, className }}>
      <div className="relative">
        <input {...aria(id, hint, error)} type={visible ? 'text' : 'password'} className={`${box(error)} h-11 pr-12`} {...props} />
        <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide the password' : 'Show the password'} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-sm text-muted hover:text-burgundy"><Icon size={18} /></button>
      </div>
    </Field>
  );
}

export function Textarea({ label, hint, error, optional, hideLabel, className, ...props }) {
  const id = useId();
  return (
    <Field {...{ id, label, hint, error, optional, hideLabel, className }}>
      <textarea {...aria(id, hint, error)} rows={4} className={`${box(error)} py-2.5`} {...props} />
    </Field>
  );
}

/** options: ['A', 'B'] or [{ value, label }] */
export function Select({ label, hint, error, optional, hideLabel, className, options, placeholder, ...props }) {
  const id = useId();
  return (
    <Field {...{ id, label, hint, error, optional, hideLabel, className }}>
      <select {...aria(id, hint, error)} className={`${box(error)} h-11 pr-8`} {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => {
          const { value, label: text } = typeof option === 'object' ? option : { value: option, label: option };
          return <option key={value} value={value}>{text}</option>;
        })}
      </select>
    </Field>
  );
}

export function Checkbox({ label, error, className = '', ...props }) {
  const id = useId();
  return (
    <div className={className}>
      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <input type="checkbox" {...aria(id, null, error)} className="mt-0.5 size-5 shrink-0 accent-burgundy" {...props} />
        <span>{label}</span>
      </label>
      {error && <p id={`${id}-error`} className="mt-1.5 text-sm font-semibold text-danger">{error}</p>}
    </div>
  );
}

export function SearchInput({ label, className = '', ...props }) {
  const id = useId();
  return (
    <div className={`relative ${className}`}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <Search size={17} aria-hidden className="pointer-events-none absolute left-3.5 top-3 text-muted" />
      <input id={id} type="search" placeholder={label} className={`${box()} h-11 pl-10`} {...props} />
    </div>
  );
}

/** A large area that opens the file chooser. onFile receives the chosen file. */
export function FileInput({ label, hint, accept, file, onFile, error, disabled }) {
  const id = useId();
  return (
    <div>
      <label
        htmlFor={id}
        className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-md border border-dashed px-5 py-7 text-center transition-colors focus-within:border-burgundy-bright hover:bg-ivory-soft ${error ? 'border-danger' : 'border-line-strong'}`}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => { event.preventDefault(); if (!disabled && event.dataTransfer.files[0]) onFile(event.dataTransfer.files[0]); }}
      >
        <Upload size={22} aria-hidden className="text-burgundy-bright" />
        <span className="font-bold text-burgundy">{file ? file.name : label}</span>
        <span className="text-sm text-muted">{file ? 'Choose a different file' : hint}</span>
        <input
          id={id} type="file" accept={accept} disabled={disabled} className="sr-only"
          onChange={(event) => { if (event.target.files[0]) onFile(event.target.files[0]); event.target.value = ''; }}
        />
      </label>
      {error && <p role="alert" className="mt-1.5 text-sm font-semibold text-danger">{error}</p>}
    </div>
  );
}

/** From and To dates, used by every report and list. */
export function DateRange({ from, to, onChange, errors = {} }) {
  return (
    <>
      <Input type="date" label="From" value={from ?? ''} max={to || undefined} error={errors.from} onChange={(event) => onChange({ from: event.target.value })} />
      <Input type="date" label="To" value={to ?? ''} min={from || undefined} error={errors.to} onChange={(event) => onChange({ to: event.target.value })} />
    </>
  );
}
