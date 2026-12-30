'use client';

import React, { useEffect, useMemo, useState } from 'react';

export function usePagination<T>(items: T[], defaultPageSize = 12) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
    if (page < 1) setPage(1);
  }, [page, totalPages]);

  const paginatedItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, page, pageSize]);

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setPage(1);
  };

  const startIndex = (page - 1) * pageSize;

  return {
    page,
    setPage,
    pageSize,
    setPageSize: handlePageSizeChange,
    totalItems,
    totalPages,
    startIndex,
    paginatedItems,
  };
}

interface AdminPaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  pageSizeOptions?: number[];
}

function getPageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  if (current > 3) pages.push('ellipsis');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) {
    pages.push(i);
  }
  if (current < total - 2) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export function AdminPagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [12, 24, 48, 100],
}: AdminPaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const [gotoInput, setGotoInput] = useState(String(page));

  useEffect(() => {
    setGotoInput(String(page));
  }, [page]);

  if (totalItems === 0) return null;

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(totalItems, page * pageSize);
  const pages = getPageNumbers(page, totalPages);

  const handleGo = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Math.max(1, Math.min(totalPages, parseInt(gotoInput, 10) || 1));
    onPageChange(target);
    setGotoInput(String(target));
  };

  return (
    <div className="zora-pagination-bar">
      <div className="zora-pagination-info">
        Showing {from}–{to} of {totalItems.toLocaleString()}
      </div>

      <div className="zora-pagination-controls">
        <div className="zora-pagination-size">
          <span className="zora-pagination-label">Rows per page</span>
          <select
            className="form-select zora-page-select"
            value={pageSize}
            aria-label="Rows per page"
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="zora-pagination-buttons" role="navigation" aria-label="Pagination">
          <button
            type="button"
            className="zora-page-btn"
            disabled={page <= 1}
            aria-label="First page"
            onClick={() => onPageChange(1)}
          >
            «
          </button>
          <button
            type="button"
            className="zora-page-btn"
            disabled={page <= 1}
            aria-label="Previous page"
            onClick={() => onPageChange(page - 1)}
          >
            ‹
          </button>

          {pages.map((p, idx) =>
            p === 'ellipsis' ? (
              <span key={`el-${idx}`} className="zora-page-ellipsis">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                className={`zora-page-btn${p === page ? ' is-active' : ''}`}
                aria-current={p === page ? 'page' : undefined}
                onClick={() => onPageChange(p)}
              >
                {p}
              </button>
            )
          )}

          <button
            type="button"
            className="zora-page-btn"
            disabled={page >= totalPages}
            aria-label="Next page"
            onClick={() => onPageChange(page + 1)}
          >
            ›
          </button>
          <button
            type="button"
            className="zora-page-btn"
            disabled={page >= totalPages}
            aria-label="Last page"
            onClick={() => onPageChange(totalPages)}
          >
            »
          </button>
        </div>

        <form onSubmit={handleGo} className="zora-pagination-goto">
          <span className="zora-pagination-label">Go to</span>
          <input
            type="number"
            min={1}
            max={totalPages}
            className="form-control zora-page-goto-input"
            value={gotoInput}
            aria-label="Go to page"
            onChange={(e) => setGotoInput(e.target.value)}
          />
          <button type="submit" className="zora-page-go-btn">
            Go
          </button>
        </form>
      </div>
    </div>
  );
}

export default AdminPagination;
