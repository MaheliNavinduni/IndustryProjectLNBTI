import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from './api.js';

/**
 * Loads data from the API.
 *   const { data, meta, loading, error, reload } = useApi('/orders?page=1');
 * Old data stays visible while new data loads. Pass null to load nothing.
 */
export function useApi(path) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState({});
  const key = path === null ? null : `${version} ${path}`;

  useEffect(() => {
    if (key === null) return undefined;
    const controller = new AbortController();
    api.get(path, { signal: controller.signal }).then(
      ({ data, meta }) => setResult({ key, data, meta }),
      (error) => { if (!controller.signal.aborted) setResult({ key, error }); },
    );
    return () => controller.abort();
  }, [key, path]);

  const reload = useCallback(() => setVersion((old) => old + 1), []);
  const setData = useCallback((data) => setResult((old) => ({ ...old, data })), []);
  const { data, meta, error } = result;
  return { data, meta, error, loading: key !== null && result.key !== key, reload, setData };
}

/** Filters live in the address, so Back, Refresh and shared links keep them. */
export function useFilters(defaults = {}) {
  const [params, setParams] = useSearchParams();
  const values = { ...defaults, ...Object.fromEntries(params) };
  const setFilters = (changes) => {
    setParams((old) => {
      const next = new URLSearchParams(old);
      if (!('page' in changes)) next.delete('page'); // a new filter starts at page 1
      for (const [name, value] of Object.entries(changes)) {
        if (value === '' || value === null || value === undefined || String(value) === String(defaults[name] ?? '')) next.delete(name);
        else next.set(name, value);
      }
      return next;
    }, { replace: !('page' in changes), preventScrollReset: !('page' in changes) });
  };
  const isFiltered = [...params.keys()].some((name) => name !== 'page');
  return [values, setFilters, isFiltered];
}

/**
 * Keeps the values and errors of a form.
 *   const form = useForm({ name: '' }, async (values) => { await api.post(...) });
 *   <form {...form.props}><Input label="Name" {...form.bind('name')} /></form>
 */
export function useForm(initial, onSubmit) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const element = useRef(null);

  const set = (changes) => {
    setValues((old) => ({ ...old, ...changes }));
    setErrors((old) => Object.fromEntries(Object.entries(old).filter(([name]) => !(name in changes))));
  };

  const submit = async (event) => {
    event?.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    setMessage('');
    try {
      await onSubmit(values, { set });
    } catch (error) {
      if (typeof error.details === 'object' && error.details !== null) {
        setErrors(error.details);
        const first = Object.keys(error.details).find((name) => element.current?.elements[name]);
        if (first) requestAnimationFrame(() => element.current?.elements[first]?.focus?.());
      }
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  return {
    values, errors, message, busy, set, submit,
    props: { ref: element, onSubmit: submit, noValidate: true },
    bind: (name) => ({
      name, value: values[name] ?? '', error: errors[name], onChange: (event) => set({ [name]: event.target.value }),
    }),
    bindCheck: (name) => ({
      name, checked: Boolean(values[name]), error: errors[name], onChange: (event) => set({ [name]: event.target.checked }),
    }),
  };
}

export function useTitle(title) {
  useEffect(() => { document.title = title ? `${title} | VINT Wine` : 'VINT Wine'; }, [title]);
}

/** Returns the value after the user has stopped typing for a moment. */
export function useDebounced(value, delay = 350) {
  const [late, setLate] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setLate(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return late;
}
