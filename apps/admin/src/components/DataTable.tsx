'use client';

import React, { useState } from 'react';
import {
  ColumnDef,
  SortingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';

export function DataTable<TData>({
  columns,
  data,
  searchPlaceholder = 'Search records...',
  toolbar,
  initialPageSize = 10,
}: {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  searchPlaceholder?: string;
  toolbar?: React.ReactNode;
  initialPageSize?: number;
}) {
  const [globalFilter, setGlobalFilter] = useState('');
  const [sorting, setSorting] = useState<SortingState>([]);

  const table = useReactTable({
    data,
    columns,
    initialState: {
      pagination: { pageSize: initialPageSize },
    },
    state: { globalFilter, sorting },
    onGlobalFilterChange: setGlobalFilter,
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const filteredTotal = table.getFilteredRowModel().rows.length;

  return (
    <div className="rounded-2xl border border-[#E6DEC8] bg-white shadow-sm dark:border-[#242E38] dark:bg-[#141A20]">
      <div className="flex flex-col gap-3 border-b border-[#EFE9D8] px-4 py-3 dark:border-[#242E38] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              value={globalFilter ?? ''}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF8F3] py-2 pl-8 pr-3 text-xs outline-none focus:border-[#A57C36] dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-100"
            />
          </div>
          {toolbar}
        </div>
        <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-slate-400">
          <span>
            Showing {table.getRowModel().rows.length} of {filteredTotal}
            {filteredTotal !== data.length ? ` (filtered from ${data.length})` : ' records'}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#FDF3DB]/60 text-xs uppercase text-gray-600 dark:bg-[#1A222A] dark:text-slate-300">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sortDir = header.column.getIsSorted();
                  return (
                    <th key={header.id} className="whitespace-nowrap px-4 py-3 font-semibold">
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex items-center gap-1.5 text-left transition hover:text-[#A57C36] dark:hover:text-[#E5BD6B]"
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {sortDir === 'asc' ? (
                            <ArrowUp className="h-3 w-3 text-[#A57C36] dark:text-[#E5BD6B]" />
                          ) : sortDir === 'desc' ? (
                            <ArrowDown className="h-3 w-3 text-[#A57C36] dark:text-[#E5BD6B]" />
                          ) : (
                            <ArrowUpDown className="h-3 w-3 opacity-40" />
                          )}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-[#EFE9D8] dark:divide-[#242E38]">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-8 text-center text-xs text-gray-500 dark:text-slate-400"
                >
                  No records match your criteria.
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className="transition-colors hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.03]"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3 text-xs text-gray-800 dark:text-slate-200">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE9D8] px-4 py-2.5 text-xs dark:border-[#242E38] dark:text-slate-300">
        <div className="flex items-center gap-2">
          <span>
            Page {table.getState().pagination.pageIndex + 1} of {Math.max(1, table.getPageCount())}
          </span>
          <select
            aria-label="Rows per page"
            value={table.getState().pagination.pageSize}
            onChange={(e) => table.setPageSize(Number(e.target.value))}
            className="rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] px-2 py-1 text-[11px] dark:border-[#2D3844] dark:bg-[#192028]"
          >
            {[10, 20, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size} / page
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            className="rounded-lg border border-[#E6DEC8] px-3 py-1 font-medium transition hover:bg-[#FAF8F3] disabled:opacity-40 dark:border-[#2D3844] dark:hover:bg-white/5"
          >
            Previous
          </button>
          <button
            type="button"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            className="rounded-lg border border-[#E6DEC8] px-3 py-1 font-medium transition hover:bg-[#FAF8F3] disabled:opacity-40 dark:border-[#2D3844] dark:hover:bg-white/5"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
