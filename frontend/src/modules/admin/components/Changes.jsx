/** Shows the old and the new value of everything that was changed. */
const text = (value) => {
  if (value === null || value === undefined || value === '') return 'empty';
  if (Array.isArray(value)) return value.join(', ') || 'none';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
};

export function Changes({ log }) {
  const names = [...new Set([...Object.keys(log.oldValues ?? {}), ...Object.keys(log.newValues ?? {})])];
  if (!names.length) return <span className="text-muted">-</span>;
  return (
    <ul className="space-y-1 text-left text-xs">
      {names.map((name) => (
        <li key={name} className="break-words">
          <span className="text-muted">{name}: </span>
          {log.oldValues && name in log.oldValues && <><span className="line-through opacity-70">{text(log.oldValues[name])}</span> → </>}
          <span className="font-semibold">{text(log.newValues?.[name])}</span>
        </li>
      ))}
    </ul>
  );
}
