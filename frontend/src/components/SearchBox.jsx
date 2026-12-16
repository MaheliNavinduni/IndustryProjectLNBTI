import { useEffect, useState } from 'react';
import { useDebounced } from '../app/hooks.js';
import { SearchInput } from './fields.jsx';

/** A search box that waits until the user stops typing before it searches. */
export function SearchBox({ value = '', onChange, label }) {
  const [text, setText] = useState(value);
  const late = useDebounced(text);
  useEffect(() => {
    if (late !== value) onChange(late);
    // Only typing starts a search. onChange is a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [late]);
  return <SearchInput label={label} value={text} onChange={(event) => setText(event.target.value)} />;
}
