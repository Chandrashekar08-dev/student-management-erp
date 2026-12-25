import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import LoadingSpinner from './LoadingSpinner'
import EmptyState from './EmptyState'

export default function DataTable({
  columns,
  data = [],
  loading = false,
  search,
  onSearchChange,
  searchPlaceholder = 'Search records...',
  filters,
  pagination,
  onPageChange,
  emptyTitle = 'No data available',
  emptyDescription = 'No records match your current criteria.',
}) {
  return (
    <div className="erp-card overflow-hidden">
      {(onSearchChange || filters) && (
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
          {onSearchChange && (
            <div className="relative w-full md:max-w-xs">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="erp-input pl-9 py-2"
              />
            </div>
          )}
          {filters && <div className="flex flex-wrap items-center gap-2.5">{filters}</div>}
        </div>
      )}

      {loading ? (
        <LoadingSpinner />
      ) : data.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                {columns.map((col, idx) => (
                  <th
                    key={col.key || idx}
                    className={`px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap ${
                      col.className || ''
                    }`}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {data.map((row, rIdx) => (
                <tr
                  key={row.id || rIdx}
                  className="hover:bg-brand-50/40 dark:hover:bg-slate-800/40 transition"
                >
                  {columns.map((col, cIdx) => (
                    <td
                      key={col.key || cIdx}
                      className={`px-4 py-3.5 text-sm text-slate-700 dark:text-slate-200 align-middle ${
                        col.cellClassName || ''
                      }`}
                    >
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pagination && pagination.total_pages > 1 && (
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            Page <strong className="text-slate-800 dark:text-slate-100">{pagination.current_page}</strong> of{' '}
            <strong className="text-slate-800 dark:text-slate-100">{pagination.total_pages}</strong> ({pagination.count}{' '}
            total)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              className="erp-btn-secondary px-2.5 py-1.5 text-xs"
              disabled={!pagination.previous}
              onClick={() => onPageChange?.(pagination.current_page - 1)}
            >
              <ChevronLeft className="h-4 w-4" /> Prev
            </button>
            <button
              className="erp-btn-secondary px-2.5 py-1.5 text-xs"
              disabled={!pagination.next}
              onClick={() => onPageChange?.(pagination.current_page + 1)}
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
