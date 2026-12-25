'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Column,
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, Filter, Search, X } from 'lucide-react';

function ColumnFilterPopover<TData>({
  column,
  rows,
  anchorRect,
  popoverRef,
  onClose,
}: {
  column: Column<TData, unknown>;
  rows: Array<{ getValue: (colId: string) => unknown }>;
  anchorRect: DOMRect;
  popoverRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
}) {
  const currentVal = String((column.getFilterValue() as string) ?? '');
  const [draft, setDraft] = useState(currentVal);

  useEffect(() => {
    setDraft(String((column.getFilterValue() as string) ?? ''));
  }, [column]);

  const uniqueValues = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      try {
        const raw = r.getValue(column.id);
        if (
          typeof raw === 'string' ||
          typeof raw === 'number' ||
          typeof raw === 'boolean'
        ) {
          const text = String(raw).trim();
          if (text) set.add(text);
        }
      } catch {
        // Ignore accessor edge cases
      }
      if (set.size >= 50) break;
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows, column.id]);

  const filteredOptions = useMemo(() => {
    const q = draft.trim().toLowerCase();
    if (!q) return uniqueValues;
    return uniqueValues.filter((v) => v.toLowerCase().includes(q));
  }, [uniqueValues, draft]);

  // Compute safe fixed coordinates inside the viewport so popover never clips
  const POPOVER_WIDTH = 256;
  const VIEWPORT_PADDING = 12;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  const preferredLeft = anchorRect.right - POPOVER_WIDTH;
  const left = Math.max(
    VIEWPORT_PADDING,
    Math.min(preferredLeft, vw - POPOVER_WIDTH - VIEWPORT_PADDING),
  );

  const spaceBelow = vh - anchorRect.bottom - VIEWPORT_PADDING;
  const spaceAbove = anchorRect.top - VIEWPORT_PADDING;
  const openAbove = spaceBelow < 230 && spaceAbove > spaceBelow;
  const availableHeight = Math.max(180, Math.min(340, openAbove ? spaceAbove - 6 : spaceBelow - 6));

  const style: React.CSSProperties = {
    position: 'fixed',
    left,
    width: POPOVER_WIDTH,
    maxHeight: availableHeight,
    zIndex: 80,
    ...(openAbove
      ? { bottom: vh - anchorRect.top + 6 }
      : { top: anchorRect.bottom + 6 }),
  };

  const content = (
    <div
      ref={popoverRef}
      style={style}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="flex flex-col rounded-xl border border-[#E6DEC8] bg-white p-3 text-left text-xs font-normal normal-case shadow-2xl dark:border-[#2D3844] dark:bg-[#141A20]"
    >
      <div className="mb-2 flex shrink-0 items-center justify-between border-b border-[#EFE9D8] pb-1.5 dark:border-[#242E38]">
        <span className="text-[11px] font-bold text-gray-800 dark:text-slate-100">
          Filter Column
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-0.5 text-gray-400 hover:text-gray-700 dark:hover:text-white"
          aria-label="Close column filter"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="relative mb-2 shrink-0">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-gray-400" />
        <input
          autoFocus
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            column.setFilterValue(e.target.value || undefined);
          }}
          placeholder="Type or select value..."
          className="w-full rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] py-1.5 pl-7 pr-2 text-[11px] text-gray-900 outline-none focus:border-[#A57C36] dark:border-[#2D3844] dark:bg-[#192028] dark:text-slate-100"
        />
      </div>

      {filteredOptions.length > 0 && (
        <div className="mb-2.5 min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
          {filteredOptions.map((val) => {
            const active = currentVal.toLowerCase() === val.toLowerCase();
            return (
              <button
                key={val}
                type="button"
                onClick={() => {
                  const next = active ? '' : val;
                  setDraft(next);
                  column.setFilterValue(next || undefined);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] transition ${
                  active
                    ? 'bg-[#1D4ED8] font-bold text-white'
                    : 'text-gray-700 hover:bg-[#FAF8F3] dark:text-slate-200 dark:hover:bg-[#192028]'
                }`}
              >
                <span className="truncate">{val}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-auto flex shrink-0 items-center justify-between gap-2 border-t border-[#EFE9D8] pt-2 dark:border-[#242E38]">
        <button
          type="button"
          onClick={() => {
            setDraft('');
            column.setFilterValue(undefined);
            onClose();
          }}
          className="rounded-lg border border-[#E6DEC8] px-2.5 py-1 text-[11px] font-semibold text-gray-700 hover:bg-[#FAF8F3] dark:border-[#2D3844] dark:text-slate-200"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg bg-[#A57C36] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#8E682B]"
        >
          Apply
        </button>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(content, document.body);
}

export function DataTable<TData>({
  columns,
  data,
  searchPlaceholder = 'Search records...',
  toolbar,
  initialPageSize = 10,
  enableColumnFilters = true,
  fillHeight = true,
}: {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  searchPlaceholder?: string;
  toolbar?: React.ReactNode;
  initialPageSize?: number;
  enableColumnFilters?: boolean;
  fillHeight?: boolean;
}) {
  const [globalFilter, setGlobalFilter] = useState('');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [openFilterState, setOpenFilterState] = useState<{
    colId: string;
    rect: DOMRect;
  } | null>(null);

  const popoverRef = useRef<HTMLDivElement | null>(null);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const refreshPopoverRect = useCallback(() => {
    setOpenFilterState((prev) => {
      if (!prev) return null;
      const btn = triggerRefs.current[prev.colId];
      if (!btn) return null;
      return { colId: prev.colId, rect: btn.getBoundingClientRect() };
    });
  }, []);

  useEffect(() => {
    if (!openFilterState) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (popoverRef.current?.contains(target)) return;
      const triggerBtn = triggerRefs.current[openFilterState.colId];
      if (triggerBtn?.contains(target)) return;
      setOpenFilterState(null);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenFilterState(null);
    };
    const handleReposition = () => refreshPopoverRect();

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [openFilterState, refreshPopoverRect]);

  const table = useReactTable({
    data,
    columns,
    initialState: {
      pagination: { pageSize: initialPageSize },
    },
    state: { globalFilter, sorting, columnFilters },
    onGlobalFilterChange: setGlobalFilter,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const filteredTotal = table.getFilteredRowModel().rows.length;
  const preFilteredRows = table.getPreFilteredRowModel().flatRows;
  const openColumn = openFilterState
    ? table.getColumn(openFilterState.colId)
    : undefined;

  return (
    <div
      className={`flex flex-col rounded-2xl border border-[#E6DEC8] bg-white shadow-sm dark:border-[#242E38] dark:bg-[#141A20] ${
        fillHeight ? 'min-h-[200px] flex-1' : ''
      }`}
    >
      <div className="flex shrink-0 flex-col gap-3 border-b border-[#EFE9D8] px-4 py-3 dark:border-[#242E38] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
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
        <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-slate-400">
          {columnFilters.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setColumnFilters([]);
                setOpenFilterState(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-200"
            >
              <Filter className="h-3 w-3" />
              Clear Filters ({columnFilters.length})
              <X className="h-3 w-3" />
            </button>
          )}
          <span>
            Showing {table.getRowModel().rows.length} of {filteredTotal}
            {filteredTotal !== data.length ? ` (filtered from ${data.length})` : ' records'}
          </span>
        </div>
      </div>

      <div ref={scrollContainerRef} className="flex-1 overflow-auto">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 z-10 border-b border-[#E6DEC8] bg-[#FDF3DB] text-sm font-bold text-gray-900 dark:border-[#242E38] dark:bg-[#1A222A] dark:text-white">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => {
                  const colId = header.column.id;
                  const canSort = header.column.getCanSort();
                  const canFilter =
                    enableColumnFilters &&
                    header.column.getCanFilter() &&
                    colId !== 'select' &&
                    colId !== 'actions';
                  const sortDir = header.column.getIsSorted();
                  const colFilterVal = header.column.getFilterValue();
                  const isFilterActive = Boolean(colFilterVal && String(colFilterVal).trim());
                  const isPopoverOpen = openFilterState?.colId === colId;

                  return (
                    <th
                      key={header.id}
                      className="whitespace-nowrap px-4 py-3 text-sm font-bold normal-case tracking-normal text-gray-900 dark:text-white"
                    >
                      <div className="inline-flex items-center gap-1.5">
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="inline-flex items-center gap-1.5 text-left text-sm font-bold normal-case text-gray-900 transition hover:text-[#A57C36] dark:text-white dark:hover:text-[#E5BD6B]"
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {sortDir === 'asc' ? (
                              <ArrowUp className="h-3.5 w-3.5 text-[#A57C36] dark:text-[#E5BD6B]" />
                            ) : sortDir === 'desc' ? (
                              <ArrowDown className="h-3.5 w-3.5 text-[#A57C36] dark:text-[#E5BD6B]" />
                            ) : (
                              <ArrowUpDown className="h-3.5 w-3.5 opacity-45" />
                            )}
                          </button>
                        ) : (
                          <span className="inline-flex items-center text-sm font-bold normal-case">
                            {flexRender(header.column.columnDef.header, header.getContext())}
                          </span>
                        )}

                        {canFilter && (
                          <button
                            ref={(el) => {
                              triggerRefs.current[colId] = el;
                            }}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const rect = e.currentTarget.getBoundingClientRect();
                              setOpenFilterState((prev) =>
                                prev?.colId === colId ? null : { colId, rect },
                              );
                            }}
                            title="Filter column"
                            aria-label={`Filter ${colId}`}
                            className={`relative rounded p-1 transition ${
                              isFilterActive || isPopoverOpen
                                ? 'bg-[#1D4ED8] text-white'
                                : 'text-gray-400 hover:bg-black/5 hover:text-gray-700 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white'
                            }`}
                          >
                            <Filter className="h-3 w-3" />
                            {isFilterActive && (
                              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#C89F4E]" />
                            )}
                          </button>
                        )}
                      </div>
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
                  className="px-4 py-10 text-center text-xs text-gray-500 dark:text-slate-400"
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

      {openColumn && openFilterState && (
        <ColumnFilterPopover
          column={openColumn}
          rows={preFilteredRows}
          anchorRect={openFilterState.rect}
          popoverRef={popoverRef}
          onClose={() => setOpenFilterState(null)}
        />
      )}

      <div className="mt-auto flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#EFE9D8] px-4 py-2.5 text-xs dark:border-[#242E38] dark:text-slate-300">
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
