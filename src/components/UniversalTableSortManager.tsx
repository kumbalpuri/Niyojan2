import React, { useEffect } from 'react';
import {
  getGlobalSortPriority,
  loadAllTableSortStates,
  saveTableSortState,
  SortDirection,
  getIsTCodeHeaderHidden,
  setIsTCodeHeaderHidden,
  HEADER_VISIBILITY_EVENT,
  getIsTopRowFrozen,
  setIsTopRowFrozen,
  TABLE_FREEZE_EVENT,
  getActiveTableSearchQuery,
  setActiveTableSearchQuery,
  TABLE_HEADER_SEARCH_EVENT
} from '../utils/persistentTableSort';

interface UniversalTableSortManagerProps {
  activeTab: string;
}

const SHORTAGE_KEYWORDS = [
  'SHORTAGE',
  'CRITICAL',
  'DEFICIT',
  'BREACH',
  'DELAY',
  'STOP',
  'OVERLOAD',
  'OUT OF STOCK',
  'HIGH RISK',
  'UNCOVERED',
  'ACTION REQ',
  'PAST DUE',
  'OPEN'
];

const WARNING_KEYWORDS = [
  'WARNING',
  'LOW',
  'WATCH',
  'PARTIAL',
  'AT RISK',
  'MEDIUM',
  'PENDING',
  'TENTATIVE',
  'BUFFER'
];

const MATERIAL_HEADER_KEYWORDS = [
  'PART',
  'MATERIAL',
  'COMPONENT',
  'FG',
  'PRODUCT',
  'DESCRIPTION',
  'ITEM',
  'CODE',
  'SKU'
];

function extractCriticalityScore(row: HTMLTableRowElement): number {
  const text = (row.innerText || '').toUpperCase();
  const className = (row.className || '').toLowerCase();

  let score = 50;
  if (className.includes('rose-') || className.includes('red-')) {
    score -= 30;
  } else if (
    className.includes('amber-') ||
    className.includes('yellow-') ||
    className.includes('orange-')
  ) {
    score -= 15;
  }

  for (const kw of SHORTAGE_KEYWORDS) {
    if (text.includes(kw)) {
      score -= 25;
      break;
    }
  }
  for (const kw of WARNING_KEYWORDS) {
    if (text.includes(kw)) {
      score -= 10;
      break;
    }
  }

  const cells = Array.from(row.querySelectorAll('td'));
  let minNegative = 0;
  for (const cell of cells) {
    const raw = (cell.textContent || '').trim().replace(/,/g, '');
    const match = raw.match(/^(-?\d+(\.\d+)?)$/);
    if (match) {
      const val = parseFloat(match[1]);
      if (val < minNegative) {
        minNegative = val;
      }
    }
  }

  if (minNegative < 0) {
    score -= 20;
    score += Math.max(-19, minNegative / 10000);
  }

  return score;
}

function parseCellDateTimestamp(text: string): number | null {
  const clean = text.trim();
  if (!clean) return null;

  const isoMatch = clean.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (isoMatch) {
    const ts = Date.parse(`${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}T00:00:00Z`);
    if (!Number.isNaN(ts)) return ts;
  }

  const dmyMatch = clean.match(/\b(\d{2})[-/.](\d{2})[-/.](\d{4})\b/);
  if (dmyMatch) {
    const ts = Date.parse(`${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}T00:00:00Z`);
    if (!Number.isNaN(ts)) return ts;
  }

  const parsed = Date.parse(clean);
  if (!Number.isNaN(parsed) && clean.length >= 6 && /\d{4}/.test(clean)) {
    return parsed;
  }
  return null;
}

function extractOldestDateTimestamp(row: HTMLTableRowElement): number {
  const cells = Array.from(row.querySelectorAll('td'));
  let oldest = Number.MAX_SAFE_INTEGER;
  for (const cell of cells) {
    const ts = parseCellDateTimestamp(cell.textContent || '');
    if (ts !== null && ts < oldest) {
      oldest = ts;
    }
  }
  return oldest;
}

function compareCells(cellA: HTMLElement | undefined, cellB: HTMLElement | undefined): number {
  const rawA = (cellA?.textContent || '').trim();
  const rawB = (cellB?.textContent || '').trim();

  const dateA = parseCellDateTimestamp(rawA);
  const dateB = parseCellDateTimestamp(rawB);
  if (dateA !== null && dateB !== null && dateA !== dateB) {
    return dateA - dateB;
  }

  const cleanNumA = rawA.replace(/[₹$,%\s,+]/g, '');
  const cleanNumB = rawB.replace(/[₹$,%\s,+]/g, '');
  const numA = parseFloat(cleanNumA);
  const numB = parseFloat(cleanNumB);

  if (
    !Number.isNaN(numA) &&
    !Number.isNaN(numB) &&
    /^-?\d+(\.\d+)?$/.test(cleanNumA) &&
    /^-?\d+(\.\d+)?$/.test(cleanNumB)
  ) {
    return numA - numB;
  }

  return rawA.localeCompare(rawB, undefined, { numeric: true, sensitivity: 'base' });
}

function extractRowSearchableText(row: HTMLTableRowElement): string {
  const parts: string[] = [row.textContent || ''];
  const inputs = Array.from(
    row.querySelectorAll('input[type="text"], input:not([type]), textarea, select')
  ) as (HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement)[];
  for (const inp of inputs) {
    if (inp.value) parts.push(inp.value);
  }
  return parts.join(' ').toLowerCase();
}

/**
 * Universal DOM-level manager for:
 * 1. Hiding wasted top T-Code Headers, Filter Bars & KPI Summary Cards by default (with 1-click Unhide).
 * 2. Universal Top Row Freeze (Sticky Table Header Row across all tabular views).
 * 3. Real-Time Material Code / Description Search Input embedded in the table header of the active view.
 * 4. Automatic Persistent Sorting across all HTML tables.
 */
export const UniversalTableSortManager: React.FC<UniversalTableSortManagerProps> = ({
  activeTab
}) => {
  useEffect(() => {
    const applyWorkspaceHeaderVisibility = () => {
      const mainEl = document.getElementById('sap-dynpro-main');
      if (!mainEl) return;

      const isHidden = getIsTCodeHeaderHidden();
      mainEl.setAttribute('data-hide-tcode-headers', isHidden ? 'true' : 'false');

      mainEl
        .querySelectorAll('[data-niyojan-collapsible-header="true"]')
        .forEach((el) => el.removeAttribute('data-niyojan-collapsible-header'));

      const tables = Array.from(mainEl.querySelectorAll('table')).filter(
        (t) =>
          !t.closest('.fixed') &&
          !t.parentElement?.closest('table') &&
          t.getAttribute('data-niyojan-no-sort') !== 'true'
      );

      tables.forEach((table) => {
        let curr: HTMLElement | null = table;
        while (curr && curr.parentElement && curr.parentElement !== mainEl) {
          if (curr.hasAttribute('data-niyojan-keep-visible')) break;
          const parent = curr.parentElement;
          if (parent.hasAttribute('data-niyojan-keep-visible')) break;

          const children = Array.from(parent.children) as HTMLElement[];
          const currIdx = children.indexOf(curr);

          for (let i = 0; i < currIdx; i++) {
            const sibling = children[i];
            const tag = sibling.tagName;
            if (
              tag !== 'THEAD' &&
              tag !== 'TBODY' &&
              tag !== 'TFOOT' &&
              tag !== 'CAPTION' &&
              tag !== 'COLGROUP' &&
              !sibling.classList.contains('fixed') &&
              !sibling.hasAttribute('data-niyojan-keep-visible') &&
              !sibling.querySelector('[data-niyojan-keep-visible="true"]') &&
              !sibling.querySelector('table')
            ) {
              sibling.setAttribute('data-niyojan-collapsible-header', 'true');
            }
          }
          curr = parent;
        }
      });
    };

    const syncAllSearchInputValues = () => {
      const currentQuery = getActiveTableSearchQuery();
      const inputs = Array.from(
        document.querySelectorAll('.niyojan-table-header-search-input')
      ) as HTMLInputElement[];

      inputs.forEach((inp) => {
        if (document.activeElement !== inp && inp.value !== currentQuery) {
          inp.value = currentQuery;
        }
        const clearBtn = inp.parentElement?.querySelector(
          '.niyojan-table-header-search-clear'
        ) as HTMLElement | null;
        if (clearBtn) {
          clearBtn.style.display = currentQuery ? 'inline-flex' : 'none';
        }
      });
    };

    const applyTableMaterialSearchFilter = (table: HTMLTableElement) => {
      if (table.closest('.fixed') || table.getAttribute('data-niyojan-no-sort') === 'true') {
        return;
      }
      // Tables with data-custom-sort="true" already filter their React items via usePersistentTableSort
      if (table.getAttribute('data-custom-sort') === 'true') {
        return;
      }

      const tbody = table.querySelector('tbody');
      if (!tbody) return;

      const rawQuery = getActiveTableSearchQuery().trim().toLowerCase();
      const tokens = rawQuery ? rawQuery.split(/\s+/).filter(Boolean) : [];
      const rows = Array.from(tbody.querySelectorAll(':scope > tr')) as HTMLTableRowElement[];

      let totalDataRows = 0;
      let visibleDataRows = 0;
      let lastParentRowMatched = true;
      let lastParentRow: HTMLTableRowElement | null = null;

      rows.forEach((row) => {
        const isSingleCellDetailOrEmpty =
          row.children.length === 1 &&
          ((row.children[0] as HTMLTableCellElement).colSpan || 1) > 1;

        if (isSingleCellDetailOrEmpty) {
          if (tokens.length === 0) {
            row.style.display = '';
            return;
          }
          const detailText = extractRowSearchableText(row);
          const detailMatches = tokens.every((tok) => detailText.includes(tok));
          if (lastParentRowMatched || detailMatches) {
            row.style.display = '';
            if (detailMatches && lastParentRow && lastParentRow.style.display === 'none') {
              lastParentRow.style.display = '';
              visibleDataRows++;
            }
          } else {
            row.style.display = 'none';
          }
          return;
        }

        totalDataRows++;
        lastParentRow = row;

        if (tokens.length === 0) {
          row.style.display = '';
          lastParentRowMatched = true;
          visibleDataRows++;
          return;
        }

        const rowText = extractRowSearchableText(row);
        const matches = tokens.every((tok) => rowText.includes(tok));
        lastParentRowMatched = matches;
        row.style.display = matches ? '' : 'none';
        if (matches) {
          visibleDataRows++;
        }
      });

      const scrollWrap = table.parentElement;
      const cardEl = scrollWrap?.parentElement;
      const countBadge = cardEl?.querySelector(
        '.niyojan-auto-table-row-count'
      ) as HTMLElement | null;
      if (countBadge) {
        countBadge.textContent =
          tokens.length > 0
            ? `${visibleDataRows} / ${totalDataRows} rows`
            : `${totalDataRows} rows`;
      }
    };

    const ensureTheadMaterialSearchInput = (table: HTMLTableElement) => {
      if (
        table.closest('.fixed') ||
        table.parentElement?.closest('table') ||
        table.getAttribute('data-niyojan-no-sort') === 'true'
      ) {
        return;
      }

      const thead = table.querySelector('thead');
      if (!thead) return;

      const headerRows = Array.from(thead.querySelectorAll('tr'));
      if (headerRows.length === 0) return;

      // Find the best column header cell (Material / Part / Component / FG / Description) in the last header row
      const targetRow = headerRows[headerRows.length - 1];
      const ths = Array.from(targetRow.querySelectorAll('th')) as HTMLTableCellElement[];
      if (ths.length < 2) return;

      let targetTh: HTMLTableCellElement | null = null;
      for (const th of ths) {
        const txt = (th.textContent || '').toUpperCase();
        if (MATERIAL_HEADER_KEYWORDS.some((kw) => txt.includes(kw))) {
          targetTh = th;
          break;
        }
      }
      if (!targetTh) {
        targetTh = ths[0].offsetWidth < 48 && ths.length > 1 ? ths[1] : ths[0];
      }

      let wrap = thead.querySelector(
        '.niyojan-thead-inline-search-wrap'
      ) as HTMLElement | null;

      if (!wrap) {
        wrap = document.createElement('div');
        wrap.className =
          'niyojan-thead-inline-search-wrap relative flex items-center mt-1 font-normal normal-case';
        wrap.addEventListener('click', (e) => e.stopPropagation());
        wrap.addEventListener('mousedown', (e) => e.stopPropagation());

        const input = document.createElement('input');
        input.type = 'text';
        input.value = getActiveTableSearchQuery();
        input.placeholder = 'Search code / desc...';
        input.title = 'Real-time filter rows by Material Code or Description';
        input.className =
          'niyojan-table-header-search-input w-full min-w-[130px] px-1.5 pr-5 py-0.5 text-[10px] font-mono font-semibold rounded-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-[#7b91ab] dark:border-slate-600 focus:outline-none focus:border-[#1d446e] focus:bg-[#fff8dc] dark:focus:bg-slate-900 shadow-2xs';

        input.addEventListener('click', (e) => e.stopPropagation());
        input.addEventListener('keydown', (e) => e.stopPropagation());
        input.addEventListener('input', (e) => {
          e.stopPropagation();
          const val = (e.target as HTMLInputElement).value;
          setActiveTableSearchQuery(val);
        });

        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.textContent = '×';
        clearBtn.title = 'Clear search';
        clearBtn.style.display = getActiveTableSearchQuery() ? 'inline-flex' : 'none';
        clearBtn.className =
          'niyojan-table-header-search-clear absolute right-1 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-rose-600 px-0.5 cursor-pointer';
        clearBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          setActiveTableSearchQuery('');
          input.focus();
        });

        wrap.appendChild(input);
        wrap.appendChild(clearBtn);
        targetTh.appendChild(wrap);
      }
    };

    const ensureAutoTableControlBar = (table: HTMLTableElement) => {
      if (table.closest('.fixed') || table.parentElement?.closest('table')) return;
      const scrollWrap = table.parentElement;
      if (!scrollWrap) return;

      scrollWrap.classList.add('niyojan-table-scroll-viewport');

      const cardEl = scrollWrap.parentElement;
      if (!cardEl) return;

      const existingBar = cardEl.querySelector(
        '[data-niyojan-table-bar="true"]'
      ) as HTMLElement | null;
      if (existingBar && !existingBar.classList.contains('niyojan-auto-table-bar')) {
        return;
      }

      const isTopRowFrozen = getIsTopRowFrozen();
      const isHeaderHidden = getIsTCodeHeaderHidden();
      const currentQuery = getActiveTableSearchQuery();

      let autoBar = cardEl.querySelector('.niyojan-auto-table-bar') as HTMLElement | null;
      if (!autoBar) {
        autoBar = document.createElement('div');
        autoBar.className =
          'niyojan-auto-table-bar bg-[#eef3f8] dark:bg-slate-900 border-b border-[#b0bac5] dark:border-slate-700 px-2.5 py-1 flex flex-wrap items-center justify-between gap-1.5 text-[11px] select-none';
        autoBar.setAttribute('data-niyojan-keep-visible', 'true');
        autoBar.setAttribute('data-niyojan-table-bar', 'true');

        // Left section: Real-Time Material Code / Description Search + Freeze Top Row toggle
        const leftDiv = document.createElement('div');
        leftDiv.className = 'flex flex-wrap items-center gap-1.5';

        const searchWrap = document.createElement('div');
        searchWrap.className = 'relative inline-flex items-center';

        const searchIcon = document.createElement('span');
        searchIcon.className =
          'absolute left-1.5 text-[10px] pointer-events-none text-[#1d446e] dark:text-blue-400';
        searchIcon.textContent = '🔍';

        const searchInput = document.createElement('input');
        searchInput.type = 'text';
        searchInput.value = currentQuery;
        searchInput.placeholder = 'Filter Material Code / Description...';
        searchInput.title =
          'Real-time filter rows by Material Code or Material Description';
        searchInput.className =
          'niyojan-table-header-search-input pl-5 pr-5 py-0.5 w-48 sm:w-60 rounded-xs font-mono text-[10.5px] font-semibold bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-[#7b91ab] dark:border-slate-700 focus:outline-none focus:border-[#1d446e] focus:bg-[#fff8dc] dark:focus:bg-slate-900 shadow-2xs';

        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.textContent = '×';
        clearBtn.title = 'Clear material filter';
        clearBtn.style.display = currentQuery ? 'inline-flex' : 'none';
        clearBtn.className =
          'niyojan-table-header-search-clear absolute right-1.5 text-xs font-bold text-slate-400 hover:text-rose-600 cursor-pointer';

        searchInput.addEventListener('input', (e) => {
          e.stopPropagation();
          const val = (e.target as HTMLInputElement).value;
          setActiveTableSearchQuery(val);
        });

        clearBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          setActiveTableSearchQuery('');
          searchInput.focus();
        });

        searchWrap.appendChild(searchIcon);
        searchWrap.appendChild(searchInput);
        searchWrap.appendChild(clearBtn);
        leftDiv.appendChild(searchWrap);

        const freezeBtn = document.createElement('button');
        freezeBtn.type = 'button';
        freezeBtn.setAttribute('data-niyojan-role', 'freeze-top-row-btn');
        freezeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          setIsTopRowFrozen(!getIsTopRowFrozen());
        });
        leftDiv.appendChild(freezeBtn);

        const rowCountSpan = document.createElement('span');
        rowCountSpan.className =
          'niyojan-auto-table-row-count text-[10px] font-mono text-slate-500 pl-1';
        leftDiv.appendChild(rowCountSpan);

        // Right section: Unhide / Hide T-Code Header & KPIs
        const rightDiv = document.createElement('div');
        rightDiv.className = 'flex items-center gap-1.5';

        const toggleHeaderBtn = document.createElement('button');
        toggleHeaderBtn.type = 'button';
        toggleHeaderBtn.setAttribute('data-niyojan-role', 'toggle-header-btn');
        toggleHeaderBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          setIsTCodeHeaderHidden(!getIsTCodeHeaderHidden());
        });
        rightDiv.appendChild(toggleHeaderBtn);

        autoBar.appendChild(leftDiv);
        autoBar.appendChild(rightDiv);
        cardEl.insertBefore(autoBar, scrollWrap);
      }

      // Update dynamic button labels/styles in-place without destroying input focus
      const freezeBtn = autoBar.querySelector(
        '[data-niyojan-role="freeze-top-row-btn"]'
      ) as HTMLButtonElement | null;
      if (freezeBtn) {
        freezeBtn.className = `inline-flex items-center gap-1 px-2 py-0.5 rounded-xs font-mono text-[10.5px] font-bold border transition cursor-pointer ${
          isTopRowFrozen
            ? 'bg-sky-700 text-white border-sky-800 shadow-2xs'
            : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-[#b0bac5] dark:border-slate-700 hover:bg-sky-50'
        }`;
        freezeBtn.textContent = `❄️ Freeze Top Row: ${isTopRowFrozen ? 'ON' : 'OFF'}`;
        freezeBtn.title = 'Freeze or unfreeze the top row of the table when scrolling';
      }

      const toggleHeaderBtn = autoBar.querySelector(
        '[data-niyojan-role="toggle-header-btn"]'
      ) as HTMLButtonElement | null;
      if (toggleHeaderBtn) {
        toggleHeaderBtn.className = `inline-flex items-center gap-1 px-2 py-0.5 rounded-xs font-mono text-[10.5px] font-bold border transition cursor-pointer ${
          isHeaderHidden
            ? 'bg-amber-600 hover:bg-amber-700 text-white border-amber-700 shadow-2xs'
            : 'bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-800 dark:text-slate-200 border-slate-400'
        }`;
        toggleHeaderBtn.textContent = isHeaderHidden
          ? '👁️ Unhide Header, Filters & KPIs'
          : '👁️‍🗨️ Hide Header & KPIs';
        toggleHeaderBtn.title = isHeaderHidden
          ? 'Unhide top T-Code Header, Filters, Upload Buttons & KPI Cards'
          : 'Hide top T-Code Header, Filters & KPI Cards to save space';
      }
    };

    const applyStickyTopRow = (table: HTMLTableElement) => {
      if (table.closest('.fixed')) return;
      const thead = table.querySelector('thead');
      if (!thead) return;

      const isTopRowFrozen = getIsTopRowFrozen();

      if (isTopRowFrozen) {
        let cumulativeHeaderTop = 0;
        thead.style.position = 'sticky';
        thead.style.top = '0px';
        thead.style.zIndex = '26';

        const headerRows = Array.from(thead.querySelectorAll('tr'));
        headerRows.forEach((tr) => {
          const ths = Array.from(tr.querySelectorAll('th, td')) as HTMLElement[];
          ths.forEach((th) => {
            th.style.position = 'sticky';
            th.style.top = `${cumulativeHeaderTop}px`;
            if (!th.style.zIndex || Number(th.style.zIndex) < 25) {
              th.style.zIndex = '26';
            }
          });
          const rowH = Math.round(tr.getBoundingClientRect().height || tr.offsetHeight || 26);
          cumulativeHeaderTop += rowH;
        });
      } else {
        thead.style.position = '';
        thead.style.top = '';
        thead.style.zIndex = '';

        const headerRows = Array.from(thead.querySelectorAll('tr'));
        headerRows.forEach((tr) => {
          const ths = Array.from(tr.querySelectorAll('th, td')) as HTMLElement[];
          ths.forEach((th) => {
            th.style.position = '';
            th.style.top = '';
            th.style.zIndex = '';
          });
        });
      }
    };

    const enhanceAllTables = () => {
      applyWorkspaceHeaderVisibility();

      const tables = Array.from(document.querySelectorAll('main table')) as HTMLTableElement[];
      const allSaved = loadAllTableSortStates();
      const globalPriority = getGlobalSortPriority();

      tables.forEach((table, tableIndex) => {
        const thead = table.querySelector('thead');
        const tbody = table.querySelector('tbody');
        if (!thead || !tbody) return;

        if (table.getAttribute('data-niyojan-no-sort') === 'true') {
          thead.querySelectorAll('.niyojan-sort-pin-badge').forEach((b) => b.remove());
          applyStickyTopRow(table);
          return;
        }

        const headerRows = Array.from(thead.querySelectorAll('tr'));
        if (headerRows.length === 0) return;

        const primaryHeaderRow = headerRows[0];
        const thElements = Array.from(primaryHeaderRow.querySelectorAll('th'));
        if (thElements.length < 2) return;

        const tableId =
          table.getAttribute('data-niyojan-table-id') ||
          `dom-table-${activeTab}-${tableIndex}`;
        table.setAttribute('data-niyojan-table-id', tableId);

        ensureAutoTableControlBar(table);
        ensureTheadMaterialSearchInput(table);

        thElements.forEach((th, colIdx) => {
          const label = (th.textContent || '').replace(/[▲▼📌]/g, '').trim();
          if (!label) return;

          if (!th.hasAttribute('data-niyojan-sort-bound')) {
            th.setAttribute('data-niyojan-sort-bound', 'true');
            th.style.cursor = 'pointer';
            th.title = `Click to sort & pin "${label}" in browser session`;

            th.addEventListener('click', (e) => {
              const target = e.target as HTMLElement;
              if (
                target.closest(
                  'input, select, button, a, .niyojan-thead-inline-search-wrap'
                )
              ) {
                return;
              }

              const currentSaved = loadAllTableSortStates()[tableId];
              const colKey = `COL_${colIdx}`;
              const nextDir: SortDirection =
                currentSaved && currentSaved.columnKey === colKey
                  ? currentSaved.direction === 'asc'
                    ? 'desc'
                    : 'asc'
                  : 'asc';

              saveTableSortState({
                tableId,
                columnKey: colKey,
                direction: nextDir,
                isPinned: true,
                updatedAt: new Date().toISOString()
              });

              sortTableDOM(table, colIdx, nextDir);
              updateHeaderBadges(thElements, colIdx, nextDir);
              applyStickyTopRow(table);
              applyTableMaterialSearchFilter(table);
            });
          }
        });

        const savedState = allSaved[tableId];
        if (savedState && savedState.columnKey.startsWith('COL_')) {
          const colIdx = parseInt(savedState.columnKey.replace('COL_', ''), 10);
          if (!Number.isNaN(colIdx) && colIdx < thElements.length) {
            sortTableDOM(table, colIdx, savedState.direction);
            updateHeaderBadges(thElements, colIdx, savedState.direction);
            applyStickyTopRow(table);
            applyTableMaterialSearchFilter(table);
            return;
          }
        }

        const signature = `${globalPriority}-${tbody.children.length}`;
        if (table.getAttribute('data-niyojan-auto-sorted') !== signature) {
          sortTableByDefaultRule(table, globalPriority);
          table.setAttribute('data-niyojan-auto-sorted', signature);
        }

        applyStickyTopRow(table);
        applyTableMaterialSearchFilter(table);
      });

      syncAllSearchInputValues();
    };

    const updateHeaderBadges = (
      thElements: HTMLTableCellElement[],
      activeIdx: number,
      dir: SortDirection
    ) => {
      thElements.forEach((th, idx) => {
        const existingBadge = th.querySelector('.niyojan-sort-pin-badge');
        if (existingBadge) existingBadge.remove();

        if (idx === activeIdx) {
          const badge = document.createElement('span');
          badge.className =
            'niyojan-sort-pin-badge inline-flex items-center gap-0.5 ml-1 text-[10px] font-mono text-amber-600 dark:text-amber-300 font-extrabold';
          badge.textContent = dir === 'asc' ? '▲📌' : '▼📌';
          badge.title = 'Pinned primary sort column for this session';
          const inlineSearch = th.querySelector('.niyojan-thead-inline-search-wrap');
          if (inlineSearch) {
            th.insertBefore(badge, inlineSearch);
          } else {
            th.appendChild(badge);
          }
        }
      });
    };

    const sortTableDOM = (
      table: HTMLTableElement,
      colIdx: number,
      direction: SortDirection
    ) => {
      if (table.getAttribute('data-custom-sort') === 'true') return;
      const tbody = table.querySelector('tbody');
      if (!tbody) return;

      const allRows = Array.from(tbody.querySelectorAll(':scope > tr')) as HTMLTableRowElement[];
      if (allRows.length <= 1) return;

      const sortableRows = allRows.filter((r) => r.children.length > 1);
      if (sortableRows.length !== allRows.length) return;

      const mult = direction === 'asc' ? 1 : -1;

      sortableRows.sort((rowA, rowB) => {
        const cellA = rowA.children[colIdx] as HTMLElement | undefined;
        const cellB = rowB.children[colIdx] as HTMLElement | undefined;
        const cmp = compareCells(cellA, cellB) * mult;
        if (cmp !== 0) return cmp;
        return extractCriticalityScore(rowA) - extractCriticalityScore(rowB);
      });

      sortableRows.forEach((row) => tbody.appendChild(row));
    };

    const sortTableByDefaultRule = (
      table: HTMLTableElement,
      priority: 'CRITICALITY_FIRST' | 'DATE_OLDEST_FIRST'
    ) => {
      if (table.getAttribute('data-custom-sort') === 'true') return;
      const tbody = table.querySelector('tbody');
      if (!tbody) return;

      const allRows = Array.from(tbody.querySelectorAll(':scope > tr')) as HTMLTableRowElement[];
      if (allRows.length <= 1) return;

      const sortableRows = allRows.filter((r) => r.children.length > 1);
      if (sortableRows.length !== allRows.length) return;

      sortableRows.sort((rowA, rowB) => {
        if (priority === 'DATE_OLDEST_FIRST') {
          const dtA = extractOldestDateTimestamp(rowA);
          const dtB = extractOldestDateTimestamp(rowB);
          if (dtA !== dtB) return dtA - dtB;
          return extractCriticalityScore(rowA) - extractCriticalityScore(rowB);
        } else {
          const critA = extractCriticalityScore(rowA);
          const critB = extractCriticalityScore(rowB);
          if (critA !== critB) return critA - critB;
          const dtA = extractOldestDateTimestamp(rowA);
          const dtB = extractOldestDateTimestamp(rowB);
          return dtA - dtB;
        }
      });

      sortableRows.forEach((row) => tbody.appendChild(row));
    };

    const timer = setTimeout(enhanceAllTables, 60);

    const handleChange = () => {
      document.querySelectorAll('main table').forEach((t) => {
        t.removeAttribute('data-niyojan-auto-sorted');
      });
      enhanceAllTables();
    };

    const handleSearchFilterChange = () => {
      syncAllSearchInputValues();
      const tables = Array.from(document.querySelectorAll('main table')) as HTMLTableElement[];
      tables.forEach((t) => applyTableMaterialSearchFilter(t));
    };

    window.addEventListener('niyojan-table-sort-changed', handleChange);
    window.addEventListener(HEADER_VISIBILITY_EVENT, handleChange);
    window.addEventListener(TABLE_FREEZE_EVENT, handleChange);
    window.addEventListener(TABLE_HEADER_SEARCH_EVENT, handleSearchFilterChange);

    const mainEl = document.querySelector('main');
    let observer: MutationObserver | null = null;
    if (mainEl) {
      let debounceTimer: ReturnType<typeof setTimeout> | null = null;
      observer = new MutationObserver(() => {
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(enhanceAllTables, 100);
      });
      observer.observe(mainEl, { childList: true, subtree: true });
    }

    return () => {
      clearTimeout(timer);
      window.removeEventListener('niyojan-table-sort-changed', handleChange);
      window.removeEventListener(HEADER_VISIBILITY_EVENT, handleChange);
      window.removeEventListener(TABLE_FREEZE_EVENT, handleChange);
      window.removeEventListener(TABLE_HEADER_SEARCH_EVENT, handleSearchFilterChange);
      if (observer) observer.disconnect();
    };
  }, [activeTab]);

  return null;
};
