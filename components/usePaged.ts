'use client'

import { useState } from 'react'

/**
 * Client-side paging for a list that is already in memory: 10 per page by default.
 * The page number is kept in range on its own (for example after deleting the last item on a page).
 */
export function usePaged<T>(items: T[], pageSize = 10) {
  const [requested, setPage] = useState(1)
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
  const page = Math.min(Math.max(1, requested), totalPages)
  const pageItems = items.slice((page - 1) * pageSize, page * pageSize)
  return { page, setPage, pageItems, total: items.length, pageSize, offset: (page - 1) * pageSize }
}
