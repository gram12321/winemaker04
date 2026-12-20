import React from 'react';
import { UnifiedTooltip } from '@/components/ui/shadCN/tooltip';
import { Button } from '@/components/ui/shadCN/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/shadCN/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/shadCN/table';

export interface MarketOfferTableColumn<RowType> {
  key: string;
  header: string;
  description?: string;
  className?: string;
  sortable?: boolean;
  mobileSummary?: boolean | 'full';
  render: (row: RowType) => React.ReactNode;
}

function ColumnLabel({ column, children }: {
  column: { header: string; description?: string };
  children?: React.ReactNode;
}) {
  const label = children ?? <span>{column.header}</span>;
  if (!column.description) return label;
  return (
    <UnifiedTooltip title={column.header} content={column.description} contentClassName="max-w-xs"
      triggerClassName="decoration-dotted underline-offset-2 lg:underline">
      {label}
    </UnifiedTooltip>
  );
}

interface MarketOfferTableProps<RowType> {
  rows: RowType[];
  columns: MarketOfferTableColumn<RowType>[];
  rowKey: (row: RowType) => string;
  className?: string;
  sortKey?: string;
  sortDirection?: 'asc' | 'desc' | null;
  onSort?: (columnKey: string) => void;
  selectedRowKey?: string | null;
  onRowClick?: (row: RowType) => void;
}

export function MarketOfferTable<RowType>({
  rows,
  columns,
  rowKey,
  className,
  sortKey,
  sortDirection,
  onSort,
  selectedRowKey,
  onRowClick,
}: MarketOfferTableProps<RowType>) {
  const tableId = React.useId();
  const summaryColumns = columns.slice(1).filter((column) => column.mobileSummary);
  const detailColumns = columns.slice(1).filter((column) => !column.mobileSummary);
  const getSortIndicator = (columnKey: string): string => {
    if (!sortKey || sortKey !== columnKey || !sortDirection) {
      return '↑↓';
    }
    return sortDirection === 'asc' ? '↑' : '↓';
  };

  return (
    <>
      <div className="space-y-3 p-3 lg:hidden">
        {onSort && (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2" aria-label="Sort offers">
            <label className="grid min-w-0 gap-1 text-xs text-gray-400">
              Sort offers by
              <Select value={sortKey ?? columns.find((column) => column.sortable)?.key ?? ''} onValueChange={onSort}>
                <SelectTrigger className="max-lg:min-h-11 min-w-0 border-gray-600 bg-gray-800 text-white" aria-label="Sort offers by">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {columns.filter((column) => column.sortable).map((column) => (
                    <SelectItem key={column.key} value={column.key}>{column.header}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-11 border-gray-600 bg-gray-800 text-white"
              onClick={() => sortKey && onSort(sortKey)}
              aria-label={`Change sort direction, currently ${sortDirection ?? 'off'}`}
              title={`Sort ${sortDirection ?? 'off'}`}
            >
              {getSortIndicator(sortKey ?? '')}
            </Button>
          </div>
        )}
        {rows.map((row, index) => {
          const key = rowKey(row);
          const isSelected = selectedRowKey === key;
          const sourceId = `${tableId}-source-${index}`;
          return (
            <article key={key} className={`min-w-0 rounded-lg border p-3 ${isSelected ? 'border-amber-500 bg-slate-700/55' : 'border-gray-600 bg-gray-900/50'}`}>
              <div className="mb-2 flex flex-wrap items-start gap-2">
                <div id={sourceId} className="min-w-0 flex-[1_1_8rem] text-sm text-white [overflow-wrap:anywhere]">
                  {columns[0]?.description && (
                    <div className="text-xs font-medium text-gray-400"><ColumnLabel column={columns[0]} /></div>
                  )}
                  {columns[0]?.render(row) ?? `Offer ${index + 1}`}
                </div>
                {onRowClick && (
                  <button type="button" onClick={() => onRowClick(row)} aria-pressed={isSelected} aria-describedby={sourceId}
                    className="min-h-11 shrink-0 rounded border border-gray-500 px-3 py-2 text-xs font-medium text-amber-300">
                    {isSelected ? 'Selected' : 'Select'}
                  </button>
                )}
              </div>
              <dl className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-x-3 gap-y-2 [overflow-wrap:anywhere] sm:grid-cols-2">
                {summaryColumns.map((column) => (
                  <div key={column.key} className={`min-w-0 space-y-1 ${column.mobileSummary === 'full' ? 'col-span-full' : ''}`}>
                    <dt className="text-xs font-medium text-gray-400"><ColumnLabel column={column} /></dt>
                    <dd className="min-w-0 break-words text-sm text-gray-100">{column.render(row)}</dd>
                  </div>
                ))}
              </dl>
              {detailColumns.length > 0 && (
                <details className="mt-2 border-t border-gray-700 pt-2">
                  <summary className="min-h-11 cursor-pointer py-2 text-xs font-medium text-gray-300">More offer details</summary>
                  <dl className="grid min-w-0 grid-cols-1 gap-x-3 gap-y-2 pt-1 sm:grid-cols-2">
                    {detailColumns.map((column) => (
                      <div key={column.key} className="min-w-0 space-y-1">
                        <dt className="text-xs font-medium text-gray-400"><ColumnLabel column={column} /></dt>
                        <dd className="min-w-0 break-words text-sm text-gray-200">{column.render(row)}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}
            </article>
          );
        })}
      </div>
      <div className="hidden lg:block">
        <Table className={className}>
          <TableHeader className="sticky top-0 z-10 bg-gray-900/95 backdrop-blur-sm">
            <TableRow>
              {columns.map((column) => (
                <TableHead
                  key={column.key} className={column.className}
                  aria-sort={sortKey === column.key && sortDirection ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  {column.sortable && onSort ? (
                    <ColumnLabel column={column}>
                      <button type="button" onClick={() => onSort(column.key)} aria-label={`Sort by ${column.header}`}
                        className="inline-flex items-center gap-1 text-gray-200 hover:text-white">
                        {column.header}
                        <span className="text-[10px] text-gray-400" aria-hidden="true">{getSortIndicator(column.key)}</span>
                      </button>
                    </ColumnLabel>
                  ) : <ColumnLabel column={column} />}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => {
              const key = rowKey(row);
              const isSelected = selectedRowKey === key;

              return (
                <TableRow
                  key={key}
                  data-state={isSelected ? 'selected' : undefined}
                  className={onRowClick ? 'cursor-pointer hover:bg-slate-800/60 data-[state=selected]:bg-slate-700/55 data-[state=selected]:hover:bg-slate-700/70' : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                >
                  {columns.map((column, columnIndex) => (
                    <TableCell key={column.key} className={column.className}>
                      {columnIndex === 0 && onRowClick ? (
                        <>
                          <button type="button" className="sr-only focus:not-sr-only" aria-pressed={isSelected}
                            aria-describedby={`${tableId}-desktop-source-${index}`}>Select offer</button>
                          <div id={`${tableId}-desktop-source-${index}`}>{column.render(row)}</div>
                        </>
                      ) : column.render(row)}
                    </TableCell>
                  ))}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
