import type { ReactNode } from 'react';

export interface ResponsiveComparisonRow {
  id: string;
  cells: ReactNode[];
}

export function ResponsiveComparisonTable({
  label,
  columns,
  rows,
  className = '',
}: {
  label: string;
  columns: ReactNode[];
  rows: ResponsiveComparisonRow[];
  className?: string;
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <ul aria-label={label} className="space-y-2 lg:hidden">
        {rows.map((row) => (
          <li key={row.id} className="min-w-0 rounded-lg border bg-muted/20 p-3">
            <h3 className="mb-2 break-words font-semibold">{columns[0]}: {row.cells[0]}</h3>
            <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-x-3 gap-y-2">
              {columns.slice(1).map((column, index) => (
                <div key={`${row.id}-${index}`} className="min-w-0">
                  <dt className="break-words text-xs leading-tight text-muted-foreground">{column}</dt>
                  <dd className="mt-0.5 break-words text-sm">{row.cells[index + 1]}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>

      <div className="hidden min-w-0 overflow-x-auto scrollbar-styled lg:block">
        <table aria-label={label} className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b">
              {columns.map((column, index) => (
                <th key={index} scope="col" className="py-1 pr-2 font-medium">{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b last:border-b-0">
                {row.cells.map((cell, index) => index === 0
                  ? <th key={index} scope="row" className="py-1 pr-2 font-medium">{cell}</th>
                  : <td key={index} className="py-1 pr-2">{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
