// ============================================================================
// TABLE PAGING - one pager for every table and long list in the app
// ============================================================================
// const pager = usePagination(rows, { resetOn: [search, status] })
//   … render pager.pageRows …
// <TablePager pager={pager} noun="students" />
//
// Paging is done in the browser over the rows the page already has. The page
// goes back to 1 whenever a value in resetOn changes (filters, search, tabs).
// ============================================================================

import { useEffect, useState, type DependencyList } from 'react'

export const PAGE_SIZES = [10, 20, 50, 100]

export interface Pager<T> {
  pageRows: T[]
  page: number
  pageCount: number
  pageSize: number
  total: number
  first: number
  last: number
  setPage: (n: number) => void
  setPageSize: (n: number) => void
}

export function usePagination<T>(rows: readonly T[], opts: { pageSize?: number; resetOn?: DependencyList } = {}): Pager<T> {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(opts.pageSize ?? 10)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setPage(1), [pageSize, ...(opts.resetOn ?? [])])

  const total = rows.length
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const current = Math.min(page, pageCount)
  const pageRows = rows.slice((current - 1) * pageSize, current * pageSize)
  const first = total ? (current - 1) * pageSize + 1 : 0
  return { pageRows, page: current, pageCount, pageSize, total, first, last: first ? first + pageRows.length - 1 : 0, setPage, setPageSize }
}

/**
 * For lists the server pages (Spring Page: 0-based page, size, totalElements).
 * Send `apiPage` and `pageSize` with the query, then render <TablePager pager={pagerFor(total)} />.
 */
export function useServerPagination(opts: { pageSize?: number; resetOn?: DependencyList } = {}) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(opts.pageSize ?? 20)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setPage(1), [pageSize, ...(opts.resetOn ?? [])])
  /** The footer's state once the response says how many rows there are in all. */
  const pagerFor = (total: number): Pager<never> => {
    const pageCount = Math.max(1, Math.ceil(total / pageSize))
    const current = Math.min(page, pageCount)
    const first = total ? (current - 1) * pageSize + 1 : 0
    return { pageRows: [], page: current, pageCount, pageSize, total, first, last: first ? Math.min(total, current * pageSize) : 0, setPage, setPageSize }
  }
  return { apiPage: page - 1, pageSize, pagerFor }
}

/** 1 … 4 5 6 … 20: first, last and the pages either side of the current one. */
function pageNumbers(page: number, count: number) {
  return Array.from(new Set([1, page - 1, page, page + 1, count]))
    .filter((n) => n >= 1 && n <= count)
    .sort((a, b) => a - b)
}

export function TablePager<T>({
  pager,
  noun = 'records',
  onPageChange,
  inset = true,
  className = '',
}: {
  pager: Pager<T>
  /** Plural word after the count, e.g. "students". */
  noun?: string
  /** Called after the page changes, e.g. to close an opened row. */
  onPageChange?: (page: number) => void
  /** false inside dialogs and plain lists: no side padding or top border. */
  inset?: boolean
  className?: string
}) {
  const { page, pageCount, pageSize, total, first, last } = pager
  if (total === 0) return null
  const go = (n: number) => {
    pager.setPage(n)
    onPageChange?.(n)
  }
  const nums = pageNumbers(page, pageCount)
  const arrow =
    'w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent'

  return (
    <div className={`${inset ? 'px-5 border-t border-slate-100' : ''} py-3 flex flex-wrap items-center gap-3 text-sm text-slate-600 ${className}`}>
      <span>
        Showing <b className="text-slate-900">{first.toLocaleString()}–{last.toLocaleString()}</b> of{' '}
        <b className="text-slate-900">{total.toLocaleString()}</b> {noun}
      </span>
      <label className="flex items-center gap-2 ml-auto">
        Per page
        <select
          value={pageSize}
          onChange={(e) => pager.setPageSize(Number(e.target.value))}
          className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          aria-label={`${noun} per page`}
        >
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      {pageCount > 1 && (
        <nav className="flex items-center gap-1" aria-label="Pages">
          <button type="button" className={arrow} disabled={page === 1} onClick={() => go(page - 1)} aria-label="Previous page">
            <span className="material-symbols-outlined text-[18px]">chevron_left</span>
          </button>
          {nums.map((n, i) => (
            <span key={n} className="flex items-center gap-1">
              {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-slate-400">…</span>}
              <button
                type="button"
                onClick={() => go(n)}
                aria-current={n === page ? 'page' : undefined}
                className={`min-w-[32px] h-8 px-2 rounded-lg text-sm font-semibold ${n === page ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {n}
              </button>
            </span>
          ))}
          <button type="button" className={arrow} disabled={page === pageCount} onClick={() => go(page + 1)} aria-label="Next page">
            <span className="material-symbols-outlined text-[18px]">chevron_right</span>
          </button>
        </nav>
      )}
    </div>
  )
}
