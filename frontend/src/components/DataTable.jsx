import { EmptyState } from './states.jsx';
import { Pagination } from './display.jsx';

/**
 * columns: [{ label, render: (row) => ..., number: true, full: true }]
 *   number  right-aligned digits     full  takes the whole card on a phone
 */
export function DataTable({ caption, columns, rows, rowKey = (row) => row.id, empty, meta, onPage }) {
  if (!rows.length) return empty ?? <EmptyState title="Nothing to show" message="Try other filters." />;
  return (
    <>
      <div className="md:overflow-x-auto"><table className="data-table">
        <caption className="sr-only">{caption}</caption>
        <thead><tr>{columns.map((column, index) => <th key={index} scope="col" className={column.number ? 'number' : undefined}>{column.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column, index) => (
                <td key={index} data-label={column.label ?? ''} className={`${column.number ? 'number' : ''} ${column.full ? 'full' : ''}`}>{column.render(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table></div>
      {meta && <Pagination meta={meta} onPage={onPage} />}
    </>
  );
}

/** One row of filters above a list. */
export const FilterBar = ({ children }) => (
  <div className="mb-5 grid items-end gap-3 sm:grid-cols-2 [&>:has([type=search])]:sm:col-span-2 lg:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">{children}</div>
);
