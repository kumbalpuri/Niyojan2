import React, { useState, useEffect } from 'react';
import { Filter, Factory, Truck, Package, RotateCcw, FlaskConical, Sliders, Rows2, Rows3, Pin, Flame, Calendar, BellRing, BarChart3, Eye, EyeOff, Snowflake } from 'lucide-react';
import {
  getGlobalSortPriority,
  setGlobalSortPriority,
  GlobalDefaultSortPriority,
  clearAllPinnedTableSorts,
  getIsTCodeHeaderHidden,
  setIsTCodeHeaderHidden,
  HEADER_VISIBILITY_EVENT,
  getIsTopRowFrozen,
  setIsTopRowFrozen,
  TABLE_FREEZE_EVENT
} from '../utils/persistentTableSort';

export type GlobalMaterialCategoryFilter = 'ALL' | 'FG' | 'RM' | 'PM';

export interface VendorFilterOption {
  code: string;
  name: string;
  category: 'RM' | 'PM';
}

export interface LineFilterOption {
  value: string;
  label: string;
  miniFactory?: string;
}

interface GlobalFilterBarProps {
  selectedLine: string;
  onSelectLine: (line: string) => void;
  lineOptions: LineFilterOption[];
  selectedVendor: string;
  onSelectVendor: (vendorCode: string) => void;
  vendorOptions: VendorFilterOption[];
  selectedCategory: GlobalMaterialCategoryFilter;
  onSelectCategory: (category: GlobalMaterialCategoryFilter) => void;
  onResetFilters: () => void;
  matchingFGCount: number;
  matchingComponentCount: number;
  isSimulationMode?: boolean;
  onToggleSimulationMode?: () => void;
  onOpenSimulationModal?: () => void;
  simulationModificationsCount?: number;
  onResetSimulation?: () => void;
  isCompactMode?: boolean;
  onToggleCompactMode?: () => void;
  alertBreachCount?: number;
  onOpenAlertManagement?: () => void;
  onOpenMaterialTrendExplorer?: () => void;
}

export const GlobalFilterBar: React.FC<GlobalFilterBarProps> = ({
  selectedLine,
  onSelectLine,
  lineOptions,
  selectedVendor,
  onSelectVendor,
  vendorOptions,
  selectedCategory,
  onSelectCategory,
  onResetFilters,
  matchingFGCount,
  matchingComponentCount,
  isSimulationMode = false,
  onToggleSimulationMode,
  onOpenSimulationModal,
  simulationModificationsCount = 0,
  onResetSimulation,
  isCompactMode = true,
  onToggleCompactMode,
  alertBreachCount = 0,
  onOpenAlertManagement,
  onOpenMaterialTrendExplorer
}) => {
  const [sortPriority, setSortPriorityState] = useState<GlobalDefaultSortPriority>(() =>
    getGlobalSortPriority()
  );
  const [isHeaderHidden, setIsHeaderHiddenState] = useState<boolean>(() =>
    getIsTCodeHeaderHidden()
  );
  const [isTopRowFrozen, setIsTopRowFrozenState] = useState<boolean>(() =>
    getIsTopRowFrozen()
  );

  useEffect(() => {
    const syncSort = () => setSortPriorityState(getGlobalSortPriority());
    const syncHeaderVis = () => setIsHeaderHiddenState(getIsTCodeHeaderHidden());
    const syncFreeze = () => setIsTopRowFrozenState(getIsTopRowFrozen());
    window.addEventListener('niyojan-table-sort-changed', syncSort);
    window.addEventListener(HEADER_VISIBILITY_EVENT, syncHeaderVis);
    window.addEventListener(TABLE_FREEZE_EVENT, syncFreeze);
    return () => {
      window.removeEventListener('niyojan-table-sort-changed', syncSort);
      window.removeEventListener(HEADER_VISIBILITY_EVENT, syncHeaderVis);
      window.removeEventListener(TABLE_FREEZE_EVENT, syncFreeze);
    };
  }, []);

  const handleToggleSortPriority = () => {
    const next: GlobalDefaultSortPriority =
      sortPriority === 'CRITICALITY_FIRST' ? 'DATE_OLDEST_FIRST' : 'CRITICALITY_FIRST';
    setSortPriorityState(next);
    clearAllPinnedTableSorts();
    setGlobalSortPriority(next);
  };

  const hasActiveFilter =
    selectedLine !== 'ALL' || selectedVendor !== 'ALL' || selectedCategory !== 'ALL';

  return (
    <div className="bg-[#eef3f8] dark:bg-slate-900 border-b border-[#8da0b8] dark:border-slate-800 px-2.5 py-1 shrink-0 z-20 select-none">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        {/* Left: Compact Single-Row Selection Screen Parameters */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <div className="flex items-center gap-1 font-mono font-bold text-[#142d4c] dark:text-slate-300 bg-[#dce6f2] dark:bg-slate-800 px-1.5 py-0.5 border border-[#8da0b8] dark:border-slate-700">
            <Filter className="w-3 h-3 text-[#1d446e] dark:text-blue-400" />
            <span>WERKS: 1000</span>
          </div>

          {/* 1. Work Center / Production Line (ARBPL) */}
          <div className="flex items-center gap-1">
            <label
              htmlFor="global-filter-production-line"
              className="flex items-center gap-0.5 text-[11px] font-mono font-bold text-[#142d4c] dark:text-slate-300"
            >
              <Factory className="w-3 h-3 text-slate-500" />
              <span>Line:</span>
            </label>
            <select
              id="global-filter-production-line"
              value={selectedLine}
              onChange={(e) => onSelectLine(e.target.value)}
              className={`text-[11px] font-mono px-1.5 py-0.5 border focus:outline-none cursor-pointer max-w-[165px] truncate ${
                selectedLine !== 'ALL'
                  ? 'bg-[#fff8dc] dark:bg-blue-950/70 border-[#1d446e] text-[#142d4c] dark:text-blue-200 font-bold'
                  : 'bg-white dark:bg-slate-950 border-[#7b91ab] dark:border-slate-700 text-slate-900 dark:text-slate-200'
              }`}
            >
              <option value="ALL">* (All Lines)</option>
              {lineOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Vendor Account (LIFNR) */}
          <div className="flex items-center gap-1">
            <label
              htmlFor="global-filter-vendor"
              className="flex items-center gap-0.5 text-[11px] font-mono font-bold text-[#142d4c] dark:text-slate-300"
            >
              <Truck className="w-3 h-3 text-slate-500" />
              <span>Vendor:</span>
            </label>
            <select
              id="global-filter-vendor"
              value={selectedVendor}
              onChange={(e) => onSelectVendor(e.target.value)}
              className={`text-[11px] font-mono px-1.5 py-0.5 border focus:outline-none cursor-pointer max-w-[175px] truncate ${
                selectedVendor !== 'ALL'
                  ? 'bg-[#fff8dc] dark:bg-blue-950/70 border-[#1d446e] text-[#142d4c] dark:text-blue-200 font-bold'
                  : 'bg-white dark:bg-slate-950 border-[#7b91ab] dark:border-slate-700 text-slate-900 dark:text-slate-200'
              }`}
            >
              <option value="ALL">* (All Vendors: {vendorOptions.length})</option>
              {vendorOptions.map((v) => (
                <option key={v.code} value={v.code}>
                  {v.code} · {v.name} ({v.category})
                </option>
              ))}
            </select>
          </div>

          {/* 3. Material Type (MTART) */}
          <div className="flex items-center gap-1">
            <label
              htmlFor="global-filter-material-category"
              className="flex items-center gap-0.5 text-[11px] font-mono font-bold text-[#142d4c] dark:text-slate-300"
            >
              <Package className="w-3 h-3 text-slate-500" />
              <span>Type:</span>
            </label>
            <select
              id="global-filter-material-category"
              value={selectedCategory}
              onChange={(e) =>
                onSelectCategory(e.target.value as GlobalMaterialCategoryFilter)
              }
              className={`text-[11px] font-mono px-1.5 py-0.5 border focus:outline-none cursor-pointer max-w-[155px] truncate ${
                selectedCategory !== 'ALL'
                  ? 'bg-[#fff8dc] dark:bg-blue-950/70 border-[#1d446e] text-[#142d4c] dark:text-blue-200 font-bold'
                  : 'bg-white dark:bg-slate-950 border-[#7b91ab] dark:border-slate-700 text-slate-900 dark:text-slate-200'
              }`}
            >
              <option value="ALL">* (FERT, ROH, VERP)</option>
              <option value="FG">FERT — Finished Goods</option>
              <option value="RM">ROH — Raw Materials</option>
              <option value="PM">VERP — Packaging</option>
            </select>
          </div>
        </div>

        {/* Right: Active Selection Scope, Persistent Sort Pin, Compact Mode & Simulation Mode Toggle */}
        <div className="flex items-center gap-1.5">
          <div className="hidden xl:flex items-center gap-1 text-[10px] font-mono text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-950 px-1.5 py-0.5 border border-[#b0bac5] dark:border-slate-700">
            <span className="font-bold text-[#1d446e] dark:text-blue-300">
              {matchingFGCount} FERT
            </span>
            <span>·</span>
            <span className="font-bold text-[#1d446e] dark:text-blue-300">
              {matchingComponentCount} ROH/VERP
            </span>
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-mono font-bold bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200 border border-amber-500 hover:bg-amber-200 cursor-pointer"
              title="Reset Niyojan 2.0 Selection Screen Variant (/DEFAULT)"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}

          {/* Persistent Table Sort Priority (Criticality Shortages First vs Date Oldest First — Session Pinned) */}
          <button
            type="button"
            onClick={handleToggleSortPriority}
            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold border transition cursor-pointer shadow-2xs ${
              sortPriority === 'CRITICALITY_FIRST'
                ? 'bg-rose-700 text-white border-rose-800 hover:bg-rose-800'
                : 'bg-[#1d446e] text-white border-[#142d4c] hover:bg-[#142d4c]'
            }`}
            title="Persistent Primary Table Sort Rule (Pinned to Browser Session). Click to switch default table sort between Criticality (Shortages First) and Date (Oldest First)."
          >
            <Pin className="w-2.5 h-2.5 fill-amber-300 text-amber-300" />
            {sortPriority === 'CRITICALITY_FIRST' ? (
              <>
                <Flame className="w-3 h-3 text-amber-300" />
                <span>Sort: Criticality (Shortages)</span>
              </>
            ) : (
              <>
                <Calendar className="w-3 h-3 text-amber-300" />
                <span>Sort: Date (Oldest First)</span>
              </>
            )}
          </button>

          {/* Global T-Code Header, Filters & KPI Summary Space Toggle (Default: HIDDEN) */}
          <button
            type="button"
            onClick={() => setIsTCodeHeaderHidden(!isHeaderHidden)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold border transition cursor-pointer shadow-2xs whitespace-nowrap ${
              isHeaderHidden
                ? 'bg-amber-600 text-white border-amber-700 hover:bg-amber-700'
                : 'bg-emerald-700 text-white border-emerald-800 hover:bg-emerald-800'
            }`}
            title={
              isHeaderHidden
                ? 'T-Code Headers, Local Filters & KPI Cards are HIDDEN across all T-Codes to save space. Click to UNHIDE.'
                : 'T-Code Headers, Local Filters & KPI Cards are VISIBLE. Click to HIDE them across all T-Codes.'
            }
          >
            {isHeaderHidden ? (
              <>
                <Eye className="w-3 h-3 text-amber-100" />
                <span>Unhide Header &amp; KPIs</span>
              </>
            ) : (
              <>
                <EyeOff className="w-3 h-3 text-emerald-100" />
                <span>Hide Header &amp; KPIs</span>
              </>
            )}
          </button>

          {/* Universal Tabular Top Row Freeze Toggle */}
          <button
            type="button"
            onClick={() => setIsTopRowFrozen(!isTopRowFrozen)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold border transition cursor-pointer shadow-2xs whitespace-nowrap ${
              isTopRowFrozen
                ? 'bg-sky-700 text-white border-sky-800 hover:bg-sky-800'
                : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-[#7b91ab] dark:border-slate-700 hover:bg-[#dce6f2]'
            }`}
            title="Freeze or unfreeze the top row across all tabular views when scrolling"
          >
            <Snowflake className="w-3 h-3 shrink-0" />
            <span>Freeze Top Row: {isTopRowFrozen ? 'ON' : 'OFF'}</span>
          </button>

          {/* Density Mode Toggle ('Comfortable' vs 'Compact') for All Data Tables */}
          {onToggleCompactMode && (
            <button
              type="button"
              onClick={onToggleCompactMode}
              data-testid="global-density-toggle"
              aria-label={`Toggle row density mode (currently ${isCompactMode ? 'Compact' : 'Comfortable'})`}
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-mono font-bold border transition cursor-pointer shadow-2xs whitespace-nowrap ${
                isCompactMode
                  ? 'bg-[#1d446e] text-white border-[#142d4c] hover:bg-[#142d4c]'
                  : 'bg-teal-700 text-white border-teal-900 hover:bg-teal-800'
              }`}
              title={`Current Density: ${
                isCompactMode ? 'Compact' : 'Comfortable'
              } Mode — Click to switch to ${
                isCompactMode ? 'Comfortable' : 'Compact'
              } row heights across all tables`}
            >
              {isCompactMode ? (
                <Rows3 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Rows2 className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>Density: {isCompactMode ? 'Compact' : 'Comfortable'}</span>
              <span className="px-1 py-0 text-[9px] rounded-2xs bg-black/20 text-white/90 font-normal">
                Switch to {isCompactMode ? 'Comfortable' : 'Compact'}
              </span>
            </button>
          )}

          {/* Material Trend Explorer (MB51 Monthly Inflow vs Outflow) */}
          {onOpenMaterialTrendExplorer && (
            <button
              type="button"
              onClick={onOpenMaterialTrendExplorer}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold border transition cursor-pointer shadow-2xs whitespace-nowrap shrink-0 bg-white dark:bg-slate-950 text-[#1d446e] dark:text-blue-300 border-[#7b91ab] dark:border-slate-700 hover:bg-[#dce6f2] dark:hover:bg-slate-800"
              title="Open Material Trend Explorer: Analyze MB51 historical monthly inflow vs. outflow trends for any part"
            >
              <BarChart3 className="w-3 h-3" />
              <span>Material Trends</span>
            </button>
          )}

          {/* Alert Management Button (Stock Level & Production Delay Thresholds) */}
          {onOpenAlertManagement && (
            <button
              type="button"
              onClick={onOpenAlertManagement}
              className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold border transition cursor-pointer shadow-2xs whitespace-nowrap shrink-0 ${
                alertBreachCount > 0
                  ? 'bg-rose-700 text-white border-rose-900 hover:bg-rose-800'
                  : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-[#7b91ab] dark:border-slate-700 hover:bg-[#dce6f2] dark:hover:bg-slate-800'
              }`}
              title="Open Alert Management Panel: Configure stock level & production delay thresholds and toast notifications"
            >
              <BellRing className="w-3 h-3" />
              <span>Alert Management ({alertBreachCount})</span>
            </button>
          )}

          {/* Simulation Mode Toggle (What-If Sandbox with localStorage Master Protection) */}
          {onToggleSimulationMode && (
            <div className="flex items-center">
              {!isSimulationMode ? (
                <button
                  type="button"
                  onClick={onToggleSimulationMode}
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border border-[#7b91ab] dark:border-slate-700 hover:bg-[#dce6f2] dark:hover:bg-slate-800 transition cursor-pointer shadow-2xs"
                  title="Activate MRP Simulation Mode: Temporarily adjust MRP parameters without overwriting master state in localStorage"
                >
                  <FlaskConical className="w-3 h-3 text-slate-500" />
                  <span>Simulation: OFF</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-1 p-0.5 bg-amber-100 dark:bg-amber-950/90 border border-amber-500 rounded shadow-2xs">
                  <button
                    type="button"
                    onClick={onToggleSimulationMode}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-mono font-extrabold bg-amber-500 hover:bg-amber-600 text-white rounded-xs transition cursor-pointer"
                    title="Simulation Mode is ACTIVE (Memory-Only Sandbox). Click to exit and restore Master state."
                  >
                    <FlaskConical className="w-3 h-3" />
                    <span>SIM: ON</span>
                  </button>

                  {onOpenSimulationModal && (
                    <button
                      type="button"
                      onClick={onOpenSimulationModal}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-mono font-bold bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-200 border border-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/40 rounded-xs cursor-pointer"
                      title="Open Simulation Sandbox & Recharts Stock Sparklines"
                    >
                      <Sliders className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                      <span>Adjust MRP</span>
                      {simulationModificationsCount > 0 && (
                        <span className="bg-amber-600 text-white rounded-full text-[9px] px-1 font-mono font-extrabold leading-none py-0.5">
                          {simulationModificationsCount}
                        </span>
                      )}
                    </button>
                  )}

                  {onResetSimulation && (
                    <button
                      type="button"
                      onClick={onResetSimulation}
                      className="inline-flex items-center gap-0.5 px-1 py-0.5 text-[11px] font-mono text-amber-900 dark:text-amber-200 hover:bg-amber-200 dark:hover:bg-amber-900 rounded-xs cursor-pointer"
                      title="Discard simulated adjustments and revert to master baseline"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

