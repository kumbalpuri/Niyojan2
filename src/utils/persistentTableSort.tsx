import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, Pin, RotateCcw, Flame, Calendar, Snowflake, Eye, EyeOff, Search, X } from 'lucide-react';

export type SortDirection = 'asc' | 'desc';
export type GlobalDefaultSortPriority = 'CRITICALITY_FIRST' | 'DATE_OLDEST_FIRST';

export interface PersistentTableSortState {
  tableId: string;
  columnKey: string;
  direction: SortDirection;
  isPinned: boolean;
  updatedAt: string;
}

export interface SortColumnOption<T> {
  key: string;
  label: string;
  defaultDirection?: SortDirection;
  compare: (a: T, b: T) => number;
}

const STORAGE_KEY = 'niyojan_persistent_table_sorts_v1';
const GLOBAL_PRIORITY_KEY = 'niyojan_global_default_sort_priority_v1';
const SORT_CHANGE_EVENT = 'niyojan-table-sort-changed';

const HIDE_TCODE_HEADER_KEY = 'niyojan_hide_tcode_headers_default_v2';
export const HEADER_VISIBILITY_EVENT = 'niyojan-header-kpi-visibility-changed';

const FREEZE_TOP_ROW_KEY = 'niyojan_freeze_top_row_only_v1';
export const TABLE_FREEZE_EVENT = 'niyojan-table-freeze-changed';

export const TABLE_HEADER_SEARCH_EVENT = 'niyojan-table-header-search-changed';
let activeTableSearchQueryMemory = '';

export function getActiveTableSearchQuery(): string {
  return activeTableSearchQueryMemory;
}

export function setActiveTableSearchQuery(query: string): void {
  activeTableSearchQueryMemory = query;
  window.dispatchEvent(
    new CustomEvent(TABLE_HEADER_SEARCH_EVENT, { detail: { query } })
  );
}

export function doesItemMatchMaterialSearch(item: unknown, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  if (!item || typeof item !== 'object') return true;

  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;

  const rec = item as Record<string, unknown>;
  const searchableChunks: string[] = [];

  const priorityKeys = [
    'partNumber',
    'componentCode',
    'fgCode',
    'materialCode',
    'productNumber',
    'code',
    'materialDescription',
    'componentDescription',
    'fgDescription',
    'productName',
    'description',
    'name',
    'vendorName',
    'vendorCode',
    'buyerName',
    'customerName',
    'lineName'
  ];

  for (const key of priorityKeys) {
    const val = rec[key];
    if (typeof val === 'string' || typeof val === 'number') {
      searchableChunks.push(String(val).toLowerCase());
    }
  }

  // Fallback: collect all top-level string/number fields
  for (const val of Object.values(rec)) {
    if (typeof val === 'string' || typeof val === 'number') {
      searchableChunks.push(String(val).toLowerCase());
    } else if (Array.isArray(val)) {
      for (const sub of val) {
        if (sub && typeof sub === 'object') {
          const subRec = sub as Record<string, unknown>;
          for (const subKey of [
            'componentCode',
            'componentDescription',
            'partNumber',
            'materialDescription',
            'fgCode',
            'fgDescription'
          ]) {
            if (typeof subRec[subKey] === 'string') {
              searchableChunks.push(String(subRec[subKey]).toLowerCase());
            }
          }
        }
      }
    }
  }

  const combined = searchableChunks.join(' ');
  return tokens.every((tok) => combined.includes(tok));
}

/**
 * By default, returns true so bulky T-Code headers, filter bars & KPI cards are hidden across all T-Codes.
 * Users can unhide anytime.
 */
export function getIsTCodeHeaderHidden(): boolean {
  try {
    const val =
      sessionStorage.getItem(HIDE_TCODE_HEADER_KEY) ??
      localStorage.getItem(HIDE_TCODE_HEADER_KEY);
    if (val === 'false') return false;
    if (val === 'true') return true;
  } catch {
    // ignore storage errors
  }
  return true; // Default: HIDDEN to save vertical workspace across all T-Codes
}

export function setIsTCodeHeaderHidden(hidden: boolean): void {
  try {
    const str = String(hidden);
    sessionStorage.setItem(HIDE_TCODE_HEADER_KEY, str);
    localStorage.setItem(HIDE_TCODE_HEADER_KEY, str);
    // Also sync Daily Dispatch Command Center key
    localStorage.setItem('niyojan_hide_dispatch_command_center', str);
    window.dispatchEvent(
      new CustomEvent(HEADER_VISIBILITY_EVENT, { detail: { hidden } })
    );
  } catch {
    // ignore storage errors
  }
}

/**
 * Top Row Freeze (Default: true — freezes the top row of all tabular views when scrolling).
 */
export function getIsTopRowFrozen(): boolean {
  try {
    const val =
      sessionStorage.getItem(FREEZE_TOP_ROW_KEY) ??
      localStorage.getItem(FREEZE_TOP_ROW_KEY);
    if (val === 'false') return false;
    if (val === 'true') return true;
  } catch {
    // ignore
  }
  return true; // Default: ON
}

export function setIsTopRowFrozen(frozen: boolean): void {
  try {
    const str = String(frozen);
    sessionStorage.setItem(FREEZE_TOP_ROW_KEY, str);
    localStorage.setItem(FREEZE_TOP_ROW_KEY, str);
    window.dispatchEvent(
      new CustomEvent(TABLE_FREEZE_EVENT, { detail: { isTopRowFrozen: frozen } })
    );
  } catch {
    // ignore
  }
}

export function getGlobalSortPriority(): GlobalDefaultSortPriority {
  try {
    const val =
      sessionStorage.getItem(GLOBAL_PRIORITY_KEY) ||
      localStorage.getItem(GLOBAL_PRIORITY_KEY);
    if (val === 'DATE_OLDEST_FIRST' || val === 'CRITICALITY_FIRST') {
      return val;
    }
  } catch {
    // ignore storage errors
  }
  return 'CRITICALITY_FIRST';
}

export function setGlobalSortPriority(priority: GlobalDefaultSortPriority): void {
  try {
    sessionStorage.setItem(GLOBAL_PRIORITY_KEY, priority);
    localStorage.setItem(GLOBAL_PRIORITY_KEY, priority);
    window.dispatchEvent(new CustomEvent(SORT_CHANGE_EVENT, { detail: { priority } }));
  } catch {
    // ignore storage errors
  }
}

export function loadAllTableSortStates(): Record<string, PersistentTableSortState> {
  try {
    const raw =
      sessionStorage.getItem(STORAGE_KEY) || localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // ignore
  }
  return {};
}

export function saveTableSortState(state: PersistentTableSortState): void {
  try {
    const all = loadAllTableSortStates();
    all[state.tableId] = state;
    const serialized = JSON.stringify(all);
    sessionStorage.setItem(STORAGE_KEY, serialized);
    localStorage.setItem(STORAGE_KEY, serialized);
    window.dispatchEvent(new CustomEvent(SORT_CHANGE_EVENT, { detail: { tableId: state.tableId } }));
  } catch {
    // ignore
  }
}

export function clearTableSortState(tableId: string): void {
  try {
    const all = loadAllTableSortStates();
    delete all[tableId];
    const serialized = JSON.stringify(all);
    sessionStorage.setItem(STORAGE_KEY, serialized);
    localStorage.setItem(STORAGE_KEY, serialized);
    window.dispatchEvent(new CustomEvent(SORT_CHANGE_EVENT, { detail: { tableId } }));
  } catch {
    // ignore
  }
}

export function clearAllPinnedTableSorts(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(SORT_CHANGE_EVENT, { detail: { resetAll: true } }));
  } catch {
    // ignore
  }
}

/**
 * Hook for persistent sorting & column pinning on any typed React data table.
 */
export function usePersistentTableSort<T>(
  tableId: string,
  items: T[],
  columns: SortColumnOption<T>[],
  defaultColumnKey: string,
  defaultDirection: SortDirection = 'asc'
) {
  const [globalPriority, setGlobalPriorityState] = useState<GlobalDefaultSortPriority>(() =>
    getGlobalSortPriority()
  );
  const [searchQuery, setSearchQueryState] = useState<string>(() =>
    getActiveTableSearchQuery()
  );

  const [sortState, setSortState] = useState<PersistentTableSortState>(() => {
    const saved = loadAllTableSortStates()[tableId];
    if (saved && columns.some((c) => c.key === saved.columnKey)) {
      return saved;
    }
    return {
      tableId,
      columnKey: defaultColumnKey,
      direction: defaultDirection,
      isPinned: true,
      updatedAt: new Date().toISOString()
    };
  });

  useEffect(() => {
    const handleStorageUpdate = () => {
      setGlobalPriorityState(getGlobalSortPriority());
      const saved = loadAllTableSortStates()[tableId];
      if (saved && columns.some((c) => c.key === saved.columnKey)) {
        setSortState(saved);
      }
    };
    const handleSearchUpdate = () => {
      setSearchQueryState(getActiveTableSearchQuery());
    };
    window.addEventListener(SORT_CHANGE_EVENT, handleStorageUpdate);
    window.addEventListener(TABLE_HEADER_SEARCH_EVENT, handleSearchUpdate);
    return () => {
      window.removeEventListener(SORT_CHANGE_EVENT, handleStorageUpdate);
      window.removeEventListener(TABLE_HEADER_SEARCH_EVENT, handleSearchUpdate);
    };
  }, [tableId, columns]);

  const handleSelectColumn = useCallback(
    (columnKey: string, explicitDirection?: SortDirection) => {
      setSortState((prev) => {
        const colDef = columns.find((c) => c.key === columnKey);
        const nextDir: SortDirection =
          explicitDirection ||
          (prev.columnKey === columnKey
            ? prev.direction === 'asc'
              ? 'desc'
              : 'asc'
            : colDef?.defaultDirection || 'asc');
        const nextState: PersistentTableSortState = {
          tableId,
          columnKey,
          direction: nextDir,
          isPinned: prev.isPinned,
          updatedAt: new Date().toISOString()
        };
        saveTableSortState(nextState);
        return nextState;
      });
    },
    [tableId, columns]
  );

  const handleTogglePin = useCallback(
    (columnKey?: string) => {
      setSortState((prev) => {
        const targetKey = columnKey || prev.columnKey;
        const nextPinned = targetKey === prev.columnKey ? !prev.isPinned : true;
        const nextState: PersistentTableSortState = {
          tableId,
          columnKey: targetKey,
          direction: prev.direction,
          isPinned: nextPinned,
          updatedAt: new Date().toISOString()
        };
        saveTableSortState(nextState);
        return nextState;
      });
    },
    [tableId]
  );

  const handleResetDefault = useCallback(() => {
    const nextState: PersistentTableSortState = {
      tableId,
      columnKey: defaultColumnKey,
      direction: defaultDirection,
      isPinned: true,
      updatedAt: new Date().toISOString()
    };
    saveTableSortState(nextState);
    setSortState(nextState);
  }, [tableId, defaultColumnKey, defaultDirection]);

  const sortedItems = useMemo(() => {
    const filtered = searchQuery.trim()
      ? items.filter((item) => doesItemMatchMaterialSearch(item, searchQuery))
      : [...items];
    const list = [...filtered];
    // If user hasn't overridden with a non-default column and global priority switches between CRITICALITY and DATE
    let effectiveKey = sortState.columnKey;
    if (
      (sortState.columnKey === 'CRITICALITY' || sortState.columnKey === 'DATE') &&
      columns.some((c) => c.key === 'CRITICALITY') &&
      columns.some((c) => c.key === 'DATE')
    ) {
      if (!loadAllTableSortStates()[tableId]) {
        effectiveKey = globalPriority === 'DATE_OLDEST_FIRST' ? 'DATE' : 'CRITICALITY';
      }
    }

    const activeCol =
      columns.find((c) => c.key === effectiveKey) ||
      columns.find((c) => c.key === defaultColumnKey) ||
      columns[0];

    if (!activeCol) return list;

    const dirMultiplier = sortState.direction === 'asc' ? 1 : -1;
    const criticalityFallback = columns.find((c) => c.key === 'CRITICALITY');
    const dateFallback = columns.find((c) => c.key === 'DATE');

    list.sort((a, b) => {
      const primary = activeCol.compare(a, b) * dirMultiplier;
      if (primary !== 0) return primary;
      if (criticalityFallback && activeCol.key !== 'CRITICALITY') {
        const sec = criticalityFallback.compare(a, b);
        if (sec !== 0) return sec;
      }
      if (dateFallback && activeCol.key !== 'DATE') {
        const dt = dateFallback.compare(a, b);
        if (dt !== 0) return dt;
      }
      return 0;
    });

    return list;
  }, [items, columns, sortState, defaultColumnKey, globalPriority, tableId, searchQuery]);

  return {
    sortedItems,
    sortState,
    handleSelectColumn,
    handleTogglePin,
    handleResetDefault,
    globalPriority,
    searchQuery,
    setSearchQuery: setActiveTableSearchQuery
  };
}

/**
 * Compact Sort, Real-Time Material Search & Session Pin Toolbar for any data table
 */
interface TableSortPinBarProps<T> {
  tableLabel?: string;
  columns: SortColumnOption<T>[];
  sortState: PersistentTableSortState;
  onSelectColumn: (colKey: string, dir?: SortDirection) => void;
  onTogglePin: (colKey?: string) => void;
  onResetDefault: () => void;
  rowCount?: number;
}

export function TableSortPinBar<T>({
  tableLabel,
  columns,
  sortState,
  onSelectColumn,
  onTogglePin,
  onResetDefault,
  rowCount
}: TableSortPinBarProps<T>) {
  const activeCol = columns.find((c) => c.key === sortState.columnKey) || columns[0];
  const [isHeaderHidden, setIsHeaderHiddenState] = useState<boolean>(() =>
    getIsTCodeHeaderHidden()
  );
  const [isTopRowFrozen, setIsTopRowFrozenState] = useState<boolean>(() =>
    getIsTopRowFrozen()
  );
  const [searchQuery, setSearchQueryState] = useState<string>(() =>
    getActiveTableSearchQuery()
  );

  useEffect(() => {
    const syncHeaderVis = () => setIsHeaderHiddenState(getIsTCodeHeaderHidden());
    const syncFreeze = () => setIsTopRowFrozenState(getIsTopRowFrozen());
    const syncSearch = () => setSearchQueryState(getActiveTableSearchQuery());
    window.addEventListener(HEADER_VISIBILITY_EVENT, syncHeaderVis);
    window.addEventListener(TABLE_FREEZE_EVENT, syncFreeze);
    window.addEventListener(TABLE_HEADER_SEARCH_EVENT, syncSearch);
    return () => {
      window.removeEventListener(HEADER_VISIBILITY_EVENT, syncHeaderVis);
      window.removeEventListener(TABLE_FREEZE_EVENT, syncFreeze);
      window.removeEventListener(TABLE_HEADER_SEARCH_EVENT, syncSearch);
    };
  }, []);

  return (
    <div
      data-niyojan-keep-visible="true"
      data-niyojan-table-bar="true"
      className="bg-[#eef3f8] dark:bg-slate-900 border-b border-[#b0bac5] dark:border-slate-700 px-2.5 py-1 flex flex-wrap items-center justify-between gap-1.5 text-[11px] select-none"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Real-Time Material Code / Description Search Input in Table Header */}
        <div className="relative inline-flex items-center">
          <Search className="w-3 h-3 text-[#1d446e] dark:text-blue-400 absolute left-2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setActiveTableSearchQuery(e.target.value)}
            placeholder="Filter Material Code / Description..."
            className="pl-6 pr-5 py-0.5 w-48 sm:w-60 rounded-xs font-mono text-[10.5px] font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-[#7b91ab] dark:border-slate-700 focus:outline-none focus:border-[#1d446e] focus:bg-[#fff8dc] dark:focus:bg-slate-900 shadow-2xs"
            title="Real-time table filter by Material Code or Material Description"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setActiveTableSearchQuery('')}
              className="absolute right-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
              title="Clear material filter"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <span className="inline-flex items-center gap-1 font-mono font-bold text-[#142d4c] dark:text-slate-200 bg-[#dce6f2] dark:bg-slate-800 px-1.5 py-0.5 rounded-xs border border-[#8da0b8] dark:border-slate-700">
          <ArrowUpDown className="w-3 h-3 text-[#1d446e] dark:text-blue-400" />
          <span>{tableLabel ? `${tableLabel} Sort:` : 'Primary Sort:'}</span>
        </span>

        {/* Column Selector Pills */}
        <div className="inline-flex flex-wrap items-center gap-1">
          {columns.map((col) => {
            const isActive = sortState.columnKey === col.key;
            const isCrit = col.key === 'CRITICALITY';
            const isDate = col.key === 'DATE';

            return (
              <button
                key={col.key}
                type="button"
                onClick={() => onSelectColumn(col.key)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xs font-mono text-[10.5px] font-bold border transition cursor-pointer ${
                  isActive
                    ? isCrit
                      ? 'bg-rose-700 text-white border-rose-800 shadow-2xs'
                      : 'bg-[#1d446e] text-white border-[#142d4c] shadow-2xs'
                    : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-[#b0bac5] dark:border-slate-700 hover:bg-[#dce6f2]'
                }`}
                title={`Sort by ${col.label} (${isActive ? (sortState.direction === 'asc' ? 'Ascending / Priority First' : 'Descending') : 'Click to sort'})`}
              >
                {isCrit && <Flame className="w-2.5 h-2.5 shrink-0" />}
                {isDate && <Calendar className="w-2.5 h-2.5 shrink-0" />}
                <span>{col.label}</span>
                {isActive &&
                  (sortState.direction === 'asc' ? (
                    <ArrowUp className="w-2.5 h-2.5 shrink-0" />
                  ) : (
                    <ArrowDown className="w-2.5 h-2.5 shrink-0" />
                  ))}
              </button>
            );
          })}
        </div>

        {/* Freeze Top Row Toggle */}
        <div className="inline-flex items-center gap-1 pl-1.5 border-l border-[#b0bac5] dark:border-slate-700">
          <button
            type="button"
            onClick={() => setIsTopRowFrozen(!isTopRowFrozen)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xs font-mono text-[10.5px] font-bold border transition cursor-pointer ${
              isTopRowFrozen
                ? 'bg-sky-700 text-white border-sky-800 shadow-2xs'
                : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-[#b0bac5] dark:border-slate-700 hover:bg-sky-50'
            }`}
            title="Freeze or unfreeze the top row across all tabular views when scrolling"
          >
            <Snowflake className="w-3 h-3 shrink-0" />
            <span>Freeze Top Row: {isTopRowFrozen ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      </div>

      {/* Right: Unhide/Hide T-Code Header & KPIs + Session Pin Status & Reset */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setIsTCodeHeaderHidden(!isHeaderHidden)}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xs font-mono text-[10.5px] font-bold border transition cursor-pointer ${
            isHeaderHidden
              ? 'bg-amber-600 hover:bg-amber-700 text-white border-amber-700 shadow-2xs'
              : 'bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-800 dark:text-slate-200 border-slate-400 dark:border-slate-600'
          }`}
          title={
            isHeaderHidden
              ? 'Top T-Code Header, Filters, Upload Buttons & KPI Cards are HIDDEN to save space. Click to UNHIDE.'
              : 'Click to HIDE the top T-Code Header, Filters & KPI Summary Cards to maximize table space.'
          }
        >
          {isHeaderHidden ? (
            <>
              <Eye className="w-3 h-3 shrink-0" />
              <span>Unhide Header &amp; KPIs</span>
            </>
          ) : (
            <>
              <EyeOff className="w-3 h-3 shrink-0" />
              <span>Hide Header &amp; KPIs</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => onTogglePin(sortState.columnKey)}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xs font-mono text-[10.5px] font-bold border transition cursor-pointer ${
            sortState.isPinned
              ? 'bg-amber-100 text-amber-900 border-amber-500'
              : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
          }`}
          title={
            sortState.isPinned
              ? `Primary sort column "${activeCol?.label}" is PINNED to your browser session. Click to unpin.`
              : `Click to pin "${activeCol?.label}" as primary sorting column in your browser session.`
          }
        >
          <Pin className={`w-2.5 h-2.5 ${sortState.isPinned ? 'fill-amber-600 text-amber-800' : ''}`} />
          <span>
            {sortState.isPinned
              ? `Pinned: ${activeCol?.label}`
              : `Pin "${activeCol?.label}"`}
          </span>
        </button>

        <button
          type="button"
          onClick={onResetDefault}
          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-xs font-mono text-[10px] text-slate-600 hover:text-slate-900 bg-white border border-slate-300 hover:bg-slate-100 cursor-pointer"
          title="Reset table sort to default (Criticality / Oldest Date first)"
        >
          <RotateCcw className="w-2.5 h-2.5" />
          <span>Default</span>
        </button>

        {rowCount !== undefined && (
          <span className="text-[10px] font-mono text-slate-500 pl-1">
            {rowCount} rows
          </span>
        )}
      </div>
    </div>
  );
}
