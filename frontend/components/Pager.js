'use client';

import { useEffect, useState } from 'react';

// Splits a long list into pages. Goes back to page 1 when the list changes size (for example after a search).
export function usePaged(items, size = 10) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(items.length / size));
  useEffect(() => { setPage(1); }, [items.length]);
  const current = Math.min(page, pages);
  return { page: current, setPage, pages, size, total: items.length, rows: items.slice((current - 1) * size, current * size) };
}

export default function Pager({ paged }) {
  if (paged.total <= paged.size) return null;
  const from = (paged.page - 1) * paged.size + 1;
  const to = Math.min(paged.total, paged.page * paged.size);
  return (
    <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-olive/15 px-4 py-3 text-sm" aria-label="Pages">
      <span className="text-olive/70">Showing {from}-{to} of {paged.total}</span>
      <span className="flex items-center gap-2">
        <button type="button" className="btn-secondary !px-3 !py-1.5" disabled={paged.page <= 1} onClick={() => paged.setPage(paged.page - 1)}>Previous</button>
        <span className="font-semibold">Page {paged.page} of {paged.pages}</span>
        <button type="button" className="btn-secondary !px-3 !py-1.5" disabled={paged.page >= paged.pages} onClick={() => paged.setPage(paged.page + 1)}>Next</button>
      </span>
    </nav>
  );
}
