import React, { useState, useRef, useEffect } from 'react';
import { UserRole, LineCapacityStudyConfig } from '../types';
import { LineCapacityStudyResult } from '../utils/lineCapacityEngine';
import { CapacityForecastResult } from '../utils/capacityForecastEngine';
import {
  SAP_TCODE_REGISTRY,
  SAPTCodeDefinition
} from '../data/sapTCodeRegistry';
import { SubViewTab } from './Sidebar';
import {
  Check,
  ArrowLeft,
  LogOut,
  XCircle,
  Play,
  Save,
  Search,
  Printer,
  HelpCircle,
  Database,
  Factory,
  ChevronDown,
  Sun,
  ExternalLink,
  Star,
  Calendar,
  PanelLeft
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  currentRole: UserRole;
  setCurrentRole: (role: UserRole) => void;
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  isSidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onResetData: () => void;
  criticalShortageCount: number;
  activeViewTitle?: string;
  globalSearchTerm: string;
  setGlobalSearchTerm: (term: string) => void;
  redAlertLinesCount?: number;
  redAlertLinesText?: string;
  lineCapacityStudy?: LineCapacityStudyResult;
  lineCapacityConfig?: LineCapacityStudyConfig;
  onUpdateLineCapacityConfig?: (config: LineCapacityStudyConfig) => void;
  onOpenCapacityModal?: (lineCode?: string, miniFactory?: string) => void;
  onNavigateToOperationalCapacity?: () => void;
  capacityForecast?: CapacityForecastResult;
  onNavigateToCockpitWeek?: (weekId: string) => void;
  onOpenHelp?: () => void;
  // Niyojan 2.0 T-Code props
  activeTCodeDef: SAPTCodeDefinition;
  onExecuteTCodeCommand: (rawCmd: string) => void;
  onNavigateBack: () => void;
  onNavigateExit: () => void;
  onSelectSubView: (subView: SubViewTab) => void;
  recentTCodes: string[];
  favorites: string[];
  onToggleFavorite: (tcode: string) => void;
  loggedInUserId?: string;
  onLogout?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentRole,
  selectedMonth,
  setSelectedMonth,
  onToggleSidebar,
  onResetData,
  globalSearchTerm,
  setGlobalSearchTerm,
  redAlertLinesCount = 0,
  lineCapacityStudy,
  lineCapacityConfig,
  onUpdateLineCapacityConfig,
  onOpenCapacityModal,
  onNavigateToOperationalCapacity,
  onOpenHelp,
  activeTCodeDef,
  onExecuteTCodeCommand,
  onNavigateBack,
  onNavigateExit,
  onSelectSubView,
  favorites,
  onToggleFavorite,
  loggedInUserId = 'D_PLANNER',
  onLogout
}) => {
  const [commandInput, setCommandInput] = useState(activeTCodeDef.tcode);
  const [isTCodeLookupOpen, setIsTCodeLookupOpen] = useState(false);
  const [tcodeFilter, setTcodeFilter] = useState('');
  const [openTopMenu, setOpenTopMenu] = useState<string | null>(null);
  const [isSystemStatusOpen, setIsSystemStatusOpen] = useState(false);
  const [isAlertSummaryOpen, setIsAlertSummaryOpen] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const lookupRef = useRef<HTMLDivElement>(null);
  const topMenuRef = useRef<HTMLDivElement>(null);
  const okCodeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setCommandInput(activeTCodeDef.tcode);
  }, [activeTCodeDef.tcode]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsAlertSummaryOpen(false);
      }
      if (lookupRef.current && !lookupRef.current.contains(event.target as Node)) {
        setIsTCodeLookupOpen(false);
      }
      if (topMenuRef.current && !topMenuRef.current.contains(event.target as Node)) {
        setOpenTopMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Global Keyboard Shortcuts (Ctrl+/ focuses OK-Code)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault();
        okCodeInputRef.current?.focus();
        okCodeInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onExecuteTCodeCommand(commandInput);
    setIsTCodeLookupOpen(false);
  };

  const activeRedAlerts = lineCapacityStudy ? lineCapacityStudy.redAlertLines : [];
  const displayAlertCount = lineCapacityStudy ? activeRedAlerts.length : redAlertLinesCount;
  const activeMF = lineCapacityConfig?.selectedMiniFactory || 'MF2';

  const filteredLookupTCodes = SAP_TCODE_REGISTRY.filter((item) => {
    if (!tcodeFilter.trim()) return true;
    const q = tcodeFilter.toLowerCase();
    return (
      item.tcode.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q) ||
      item.shortTitle.toLowerCase().includes(q) ||
      item.sapTableNames.some((tb) => tb.toLowerCase().includes(q))
    );
  });

  const sapToolbarBtnClass =
    'inline-flex items-center justify-center w-6 h-6 bg-[#eef3f8] dark:bg-slate-800 hover:bg-[#d0dfef] dark:hover:bg-slate-700 active:translate-y-[0.5px] border border-[#7b91ab] dark:border-slate-600 text-[#142d4c] dark:text-slate-100 cursor-pointer shrink-0 transition-colors';

  return (
    <header className="bg-[#d5e0ed] dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-b border-[#7b91ab] dark:border-slate-700 sticky top-0 z-30 select-none">
      {/* =====================================================================
          TIER 1: NIYOJAN 2.0 SYSTEM MENU BAR (Menu | Edit | Favorites | Extras | System | Help)
          ===================================================================== */}
      <div
        ref={topMenuRef}
        className="px-3 py-1 bg-[#c5d4e6] dark:bg-slate-950 border-b border-[#8da0b8] dark:border-slate-800 flex items-center justify-between text-xs relative"
      >
        <div className="flex items-center gap-1">
          {/* Niyojan 2.0 Badge Box */}
          <div className="px-2 py-0.5 bg-[#1d446e] text-white font-mono font-extrabold text-[11px] tracking-wider mr-1.5 border border-[#0d1d30]">
            NIYOJAN 2.0
          </div>

          {/* Menu Dropdowns */}
          {(['Menu', 'Edit', 'Favorites', 'Extras', 'System', 'Help'] as const).map((menuName) => (
            <div key={menuName} className="relative">
              <button
                type="button"
                onClick={() => setOpenTopMenu(openTopMenu === menuName ? null : menuName)}
                className={`px-2 py-0.5 text-xs font-medium cursor-pointer ${
                  openTopMenu === menuName
                    ? 'bg-[#1d446e] text-white'
                    : 'text-[#142d4c] dark:text-slate-200 hover:bg-[#dce6f2] dark:hover:bg-slate-800'
                }`}
              >
                {menuName}
              </button>

              {openTopMenu === menuName && (
                <div className="absolute left-0 mt-0.5 w-60 bg-[#f4f7fb] dark:bg-slate-900 border border-[#7b91ab] dark:border-slate-700 shadow-lg z-50 py-1 text-xs">
                  {menuName === 'Menu' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSubView('sap_easy_access');
                          setOpenTopMenu(null);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[#1d446e] hover:text-white flex items-center justify-between cursor-pointer"
                      >
                        <span>Niyojan 2.0 Easy Access Menu</span>
                        <span className="font-mono text-[10px] opacity-75">/n</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSubView('daily_production_plan');
                          setOpenTopMenu(null);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[#1d446e] hover:text-white flex items-center justify-between cursor-pointer"
                      >
                        <span>Daily Shift Planning Table</span>
                        <span className="font-mono text-[10px] opacity-75">MF50</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSubView('weekly_rm_matrix');
                          setOpenTopMenu(null);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[#1d446e] hover:text-white flex items-center justify-between cursor-pointer"
                      >
                        <span>Collective MRP Evaluation</span>
                        <span className="font-mono text-[10px] opacity-75">MD07</span>
                      </button>
                      <div className="my-1 border-t border-[#cbd5e1] dark:border-slate-700" />
                      <button
                        type="button"
                        onClick={() => {
                          setOpenTopMenu(null);
                          onResetData();
                        }}
                        className="w-full px-3 py-1.5 text-left text-rose-700 dark:text-rose-400 hover:bg-rose-700 hover:text-white cursor-pointer"
                      >
                        Reset Plant 1000 Demo Data
                      </button>
                    </>
                  )}

                  {menuName === 'Edit' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onExecuteTCodeCommand(activeTCodeDef.tcode);
                          setOpenTopMenu(null);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[#1d446e] hover:text-white flex items-center justify-between cursor-pointer"
                      >
                        <span>Execute Transaction</span>
                        <span className="font-mono text-[10px] opacity-75">F8</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setGlobalSearchTerm('');
                          setOpenTopMenu(null);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[#1d446e] hover:text-white flex items-center justify-between cursor-pointer"
                      >
                        <span>Cancel / Clear Selection</span>
                        <span className="font-mono text-[10px] opacity-75">F12</span>
                      </button>
                    </>
                  )}

                  {menuName === 'Favorites' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onToggleFavorite(activeTCodeDef.tcode);
                          setOpenTopMenu(null);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[#1d446e] hover:text-white flex items-center justify-between cursor-pointer"
                      >
                        <span>
                          {favorites.includes(activeTCodeDef.tcode)
                            ? `Remove ${activeTCodeDef.tcode} from Favorites`
                            : `Add ${activeTCodeDef.tcode} to Favorites`}
                        </span>
                        <Star className="w-3.5 h-3.5 text-amber-500" />
                      </button>
                      <div className="my-1 border-t border-[#cbd5e1] dark:border-slate-700" />
                      {favorites.map((favCode) => {
                        const def = SAP_TCODE_REGISTRY.find((d) => d.tcode === favCode);
                        if (!def) return null;
                        return (
                          <button
                            key={favCode}
                            type="button"
                            onClick={() => {
                              onSelectSubView(def.subView);
                              setOpenTopMenu(null);
                            }}
                            className="w-full px-3 py-1 text-left hover:bg-[#1d446e] hover:text-white flex items-center justify-between cursor-pointer font-mono"
                          >
                            <span className="truncate">{def.shortTitle}</span>
                          </button>
                        );
                      })}
                    </>
                  )}

                  {menuName === 'Extras' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSubView('sap_table_browser');
                          setOpenTopMenu(null);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[#1d446e] hover:text-white flex items-center justify-between cursor-pointer"
                      >
                        <span>General Table Display</span>
                        <span className="font-mono text-[10px] opacity-75">SE16N</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenCapacityModal) onOpenCapacityModal();
                          setOpenTopMenu(null);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[#1d446e] hover:text-white flex items-center justify-between cursor-pointer"
                      >
                        <span>Work Center Shift Study</span>
                        <span className="font-mono text-[10px] opacity-75">CM01</span>
                      </button>
                    </>
                  )}

                  {menuName === 'System' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setIsSystemStatusOpen(true);
                          setOpenTopMenu(null);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[#1d446e] hover:text-white flex items-center justify-between cursor-pointer"
                      >
                        <span>Status...</span>
                        <span className="font-mono text-[10px] opacity-75">Shift+F1</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSubView('audit_log');
                          setOpenTopMenu(null);
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[#1d446e] hover:text-white flex items-center justify-between cursor-pointer"
                      >
                        <span>Change Documents Log</span>
                        <span className="font-mono text-[10px] opacity-75">AUT10</span>
                      </button>
                      {onLogout && (
                        <>
                          <div className="my-1 border-t border-[#cbd5e1] dark:border-slate-700" />
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopMenu(null);
                              onLogout();
                            }}
                            className="w-full px-3 py-1.5 text-left text-rose-700 dark:text-rose-400 hover:bg-rose-700 hover:text-white flex items-center justify-between cursor-pointer font-semibold"
                          >
                            <span>Log Off ({loggedInUserId})</span>
                            <span className="font-mono text-[10px] opacity-75">/nex</span>
                          </button>
                        </>
                      )}
                    </>
                  )}

                  {menuName === 'Help' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenHelp) onOpenHelp();
                        setOpenTopMenu(null);
                      }}
                      className="w-full px-3 py-1.5 text-left hover:bg-[#1d446e] hover:text-white flex items-center justify-between cursor-pointer"
                    >
                      <span>Application Help & RBAC Guide</span>
                      <span className="font-mono text-[10px] opacity-75">F1</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Right: Niyojan 2.0 Session Title & Log Off */}
        <div className="flex items-center gap-2">
          <span className="hidden md:inline font-mono text-[11px] font-semibold text-[#142d4c] dark:text-slate-300">
            Niyojan 2.0 · Client 800 · User: <strong className="text-[#1d446e] dark:text-amber-300">{loggedInUserId}</strong>
          </span>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-mono font-bold border border-rose-950 cursor-pointer"
              title="Log Off and return to Niyojan 2.0 Logon Screen (/nex)"
            >
              <LogOut className="w-3 h-3" />
              <span>Log Off</span>
            </button>
          )}
          <BrandLogo variant="icon" size="sm" showAppName={false} className="hidden sm:inline-flex" />
        </div>
      </div>

      {/* =====================================================================
          TIER 2: STANDARD TOOLBAR (Green Enter + OK-Code T-Code Input + Standard Icons)
          ===================================================================== */}
      <div className="px-3 py-1.5 bg-[#d5e0ed] dark:bg-slate-900 border-b border-[#8da0b8] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Toggle Niyojan 2.0 Easy Access Tree Button */}
          <button
            type="button"
            onClick={onToggleSidebar}
            className={sapToolbarBtnClass}
            title="Show/Hide Niyojan 2.0 Navigation Tree (Ctrl+F1)"
          >
            <PanelLeft className="w-3.5 h-3.5" />
          </button>

          {/* Green Checkmark (Enter) + OK-Code / T-Code Command Field */}
          <form onSubmit={handleCommandSubmit} className="flex items-center gap-1">
            <button
              type="submit"
              className="inline-flex items-center justify-center w-6 h-6 bg-[#eef3f8] dark:bg-slate-800 hover:bg-emerald-100 border border-[#7b91ab] dark:border-slate-600 text-emerald-700 dark:text-emerald-400 cursor-pointer"
              title="Enter / Execute T-Code Command"
            >
              <Check className="w-4 h-4 stroke-[3]" />
            </button>

            <div className="relative" ref={lookupRef}>
              <div className="flex items-center">
                <input
                  ref={okCodeInputRef}
                  id="sap-okcode-input"
                  type="text"
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value.toUpperCase())}
                  onFocus={(e) => e.target.select()}
                  placeholder="Enter T-Code (e.g. MF50, MD04)"
                  aria-label="Niyojan 2.0 Command Field (OK-Code)"
                  className="w-36 sm:w-44 h-6 px-2 text-xs font-mono font-bold bg-white dark:bg-slate-950 border border-[#5c7491] dark:border-slate-600 text-slate-900 dark:text-slate-100 focus:bg-[#fff8dc] dark:focus:bg-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setIsTCodeLookupOpen((prev) => !prev)}
                  className="h-6 px-1.5 bg-[#eef3f8] dark:bg-slate-800 hover:bg-[#d0dfef] border-y border-r border-[#5c7491] dark:border-slate-600 text-[10px] font-mono font-bold text-[#142d4c] dark:text-slate-200 cursor-pointer flex items-center gap-0.5"
                  title="F4 Value Help: Browse All Niyojan 2.0 Transaction Codes"
                >
                  <span>F4</span>
                  <ChevronDown className="w-3 h-3" />
                </button>
              </div>

              {/* F4 Matchcode T-Code Directory Dropdown */}
              {isTCodeLookupOpen && (
                <div className="absolute left-0 mt-1 w-[460px] max-w-[94vw] bg-[#f4f7fb] dark:bg-slate-900 border-2 border-[#1d446e] shadow-2xl z-50">
                  <div className="px-3 py-1.5 bg-[#1d446e] text-white text-xs font-bold flex items-center justify-between">
                    <span>Restrict Value Range (F4) — Niyojan 2.0 Transaction Codes (TSTC)</span>
                    <button
                      type="button"
                      onClick={() => setIsTCodeLookupOpen(false)}
                      className="font-mono text-xs px-1 hover:bg-white/20 cursor-pointer"
                    >
                      [X]
                    </button>
                  </div>
                  <div className="p-2 border-b border-[#9eb0c7] dark:border-slate-700 bg-[#e4ecf5] dark:bg-slate-800">
                    <input
                      type="text"
                      value={tcodeFilter}
                      onChange={(e) => setTcodeFilter(e.target.value)}
                      placeholder="Filter by T-Code (MF50, MD04, MB52, CS03, SE16N) or description..."
                      className="w-full px-2.5 py-1 text-xs font-mono bg-white dark:bg-slate-950 border border-[#7b91ab] dark:border-slate-600 text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#cbd5e1] dark:divide-slate-800 text-xs">
                    {filteredLookupTCodes.map((item) => (
                      <button
                        key={item.tcode}
                        type="button"
                        onClick={() => {
                          setCommandInput(item.tcode);
                          onExecuteTCodeCommand(item.tcode);
                          setIsTCodeLookupOpen(false);
                        }}
                        className={`w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 hover:bg-[#dce6f2] dark:hover:bg-slate-800 cursor-pointer ${
                          activeTCodeDef.tcode === item.tcode
                            ? 'bg-[#e1ebf5] dark:bg-slate-800/90 font-bold'
                            : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-[#1d446e] dark:text-blue-300 w-16 shrink-0">
                              {item.tcode}
                            </span>
                            <span className="text-slate-900 dark:text-slate-100 truncate">
                              {item.shortTitle.replace(`${item.tcode} - `, '')}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-500 pl-18 truncate">
                            Tables: {item.sapTableNames.join(', ')} · Prog: {item.programName}
                          </div>
                        </div>
                        <span className="px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-950 border border-[#9eb0c7] dark:border-slate-700 text-slate-700 dark:text-slate-300 shrink-0">
                          {item.module}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </form>

          {/* Divider */}
          <div className="h-5 w-[1px] bg-[#8da0b8] dark:bg-slate-700 mx-0.5" />

          {/* Standard Niyojan 2.0 Toolbar Icon Buttons */}
          <button
            type="button"
            onClick={() => onExecuteTCodeCommand(activeTCodeDef.tcode)}
            className={sapToolbarBtnClass}
            title="Save / Commit Changes (Ctrl+S)"
          >
            <Save className="w-3.5 h-3.5 text-blue-800 dark:text-blue-300" />
          </button>

          <button
            type="button"
            onClick={onNavigateBack}
            className={sapToolbarBtnClass}
            title="Back (F3) — Return to Previous Screen or Easy Access"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 stroke-[2.5]" />
          </button>

          <button
            type="button"
            onClick={onNavigateExit}
            className={sapToolbarBtnClass}
            title="Exit Transaction (Shift+F3) — Return to Niyojan 2.0 Easy Access (/n)"
          >
            <LogOut className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          </button>

          <button
            type="button"
            onClick={() => setGlobalSearchTerm('')}
            className={sapToolbarBtnClass}
            title="Cancel / Clear Filter (F12)"
          >
            <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
          </button>

          {/* Divider */}
          <div className="h-5 w-[1px] bg-[#8da0b8] dark:bg-slate-700 mx-0.5" />

          <button
            type="button"
            onClick={() => onExecuteTCodeCommand(activeTCodeDef.tcode)}
            className="inline-flex items-center gap-1 px-2 h-6 bg-[#eef3f8] dark:bg-slate-800 hover:bg-[#d0dfef] border border-[#7b91ab] dark:border-slate-600 text-xs font-mono font-bold text-[#142d4c] dark:text-slate-100 cursor-pointer"
            title="Execute Transaction (F8)"
          >
            <Play className="w-3 h-3 text-emerald-700 dark:text-emerald-400 fill-emerald-600" />
            <span className="hidden sm:inline">Execute (F8)</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSubView('sap_table_browser')}
            className="inline-flex items-center gap-1 px-2 h-6 bg-[#eef3f8] dark:bg-slate-800 hover:bg-[#d0dfef] border border-[#7b91ab] dark:border-slate-600 text-xs font-mono font-bold text-[#142d4c] dark:text-slate-100 cursor-pointer"
            title="Open General Table Display (SE16N)"
          >
            <Database className="w-3 h-3 text-blue-700 dark:text-blue-400" />
            <span className="hidden md:inline">SE16N</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className={sapToolbarBtnClass}
            title="Print / Spool Output (Ctrl+P)"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>

          {/* Global Find Box */}
          <div className="relative ml-1">
            <Search className="w-3 h-3 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Find MATNR / LIFNR (Ctrl+F)..."
              value={globalSearchTerm}
              onChange={(e) => setGlobalSearchTerm(e.target.value)}
              className="w-40 sm:w-52 h-6 pl-6 pr-2 text-xs font-mono bg-white dark:bg-slate-950 border border-[#7b91ab] dark:border-slate-600 text-slate-900 dark:text-slate-100 focus:bg-[#fff8dc] dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>
        </div>

        {/* Right side of Standard Toolbar: Capacity CM01 Drawer, Period & F1 Help */}
        <div className="flex items-center gap-1.5">
          {/* CM01 Line Capacity Quick Drawer */}
          {onOpenCapacityModal && (
            <div className="relative" ref={dropdownRef}>
              <div className="flex items-center">
                <button
                  onClick={() => onOpenCapacityModal()}
                  title="Open CM01 Work Center Capacity Evaluation"
                  className="flex items-center gap-1 px-2 h-6 text-xs font-mono font-bold border border-[#7b91ab] dark:border-slate-600 bg-[#eef3f8] dark:bg-slate-800 hover:bg-[#d0dfef] text-[#142d4c] dark:text-slate-200 cursor-pointer"
                >
                  <Factory className="w-3 h-3 text-blue-700 dark:text-blue-400 shrink-0" />
                  <span>
                    CM01: {activeMF === 'ALL' ? 'All MFs' : activeMF}
                    {displayAlertCount > 0 ? ` (${displayAlertCount} >3Sh)` : ' (OK)'}
                  </span>
                </button>
                <button
                  onClick={() => setIsAlertSummaryOpen((prev) => !prev)}
                  title="Switch Mini-Factory & Line Capacity Summary"
                  className="px-1 h-6 border-y border-r border-[#7b91ab] dark:border-slate-600 bg-[#eef3f8] dark:bg-slate-800 hover:bg-[#d0dfef] text-[#142d4c] dark:text-slate-200 text-xs cursor-pointer flex items-center"
                >
                  <ChevronDown className="w-3 h-3" />
                </button>
              </div>

              {isAlertSummaryOpen && lineCapacityStudy && (
                <div className="absolute right-0 mt-1 w-[380px] max-w-[92vw] bg-[#f4f7fb] dark:bg-slate-900 border-2 border-[#1d446e] shadow-xl z-50 text-slate-900 dark:text-slate-100">
                  <div className="px-3 py-1.5 bg-[#1d446e] text-white flex items-center justify-between text-xs font-bold">
                    <span>[CM01] Work Center Capacity Load Summary</span>
                    <span className="font-mono text-[11px]">
                      {lineCapacityStudy.workingDaysInfo?.standardWorkingDays ?? 6}d Std
                    </span>
                  </div>

                  {lineCapacityConfig && onUpdateLineCapacityConfig && (
                    <div className="p-2 border-b border-[#9eb0c7] dark:border-slate-800 flex items-center justify-between gap-2 bg-[#e4ecf5] dark:bg-slate-800">
                      <span className="text-xs font-mono font-bold text-[#142d4c] dark:text-slate-300">
                        Mini-Factory:
                      </span>
                      <div className="flex items-center gap-1">
                        {[
                          ...(lineCapacityStudy.availableMiniFactories &&
                          lineCapacityStudy.availableMiniFactories.length > 0
                            ? lineCapacityStudy.availableMiniFactories
                            : ['MF1', 'MF2', 'MF3', 'MF4']),
                          'ALL'
                        ].map((mf) => {
                          const isSelected = lineCapacityConfig.selectedMiniFactory === mf;
                          return (
                            <button
                              key={mf}
                              onClick={() =>
                                onUpdateLineCapacityConfig({
                                  ...lineCapacityConfig,
                                  selectedMiniFactory: mf
                                })
                              }
                              className={`px-2 py-0.5 text-xs font-mono font-bold border cursor-pointer ${
                                isSelected
                                  ? 'bg-[#1d446e] text-white border-[#0d1d30]'
                                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-[#7b91ab]'
                              }`}
                            >
                              {mf}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="max-h-56 overflow-y-auto divide-y divide-[#cbd5e1] dark:divide-slate-800">
                    {lineCapacityStudy.lineSummaries.map((line) => (
                      <div
                        key={`${line.miniFactory}-${line.line}`}
                        onClick={() => {
                          setIsAlertSummaryOpen(false);
                          onOpenCapacityModal(line.line, line.miniFactory);
                        }}
                        className="px-3 py-1.5 flex items-center justify-between gap-2 hover:bg-[#dce6f2] dark:hover:bg-slate-800 cursor-pointer text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900 dark:text-slate-100">
                            {line.displayLine}{' '}
                            <span className="font-mono font-normal text-slate-500">
                              ({line.miniFactory})
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {line.partsCount ?? line.partCount ?? 0} FGs ·{' '}
                            {Math.abs(line.requiredHours ?? line.totalRequiredHours ?? 0).toFixed(1)}h
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {lineCapacityConfig && onUpdateLineCapacityConfig && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const key = `${line.miniFactory}::${line.line}`;
                                const currentMap = lineCapacityConfig.lineSundayWorking || {};
                                const cur = Boolean(currentMap[key] ?? currentMap[line.line] ?? false);
                                onUpdateLineCapacityConfig({
                                  ...lineCapacityConfig,
                                  lineSundayWorking: {
                                    ...currentMap,
                                    [key]: !cur,
                                    [line.line]: !cur
                                  }
                                });
                              }}
                              className={`px-1.5 py-0.5 text-[10px] font-mono font-bold border cursor-pointer flex items-center gap-1 ${
                                line.includeSundayWorking
                                  ? 'bg-[#1d446e] text-white border-[#0d1d30]'
                                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-[#7b91ab]'
                              }`}
                            >
                              <Sun className="w-3 h-3" />
                              <span>{line.includeSundayWorking ? 'Sun ON' : '+Sun'}</span>
                            </button>
                          )}
                          <span className="font-mono font-bold text-xs">
                            {(line.perDayShift ?? 0).toFixed(1)} Sh/d
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="p-2 bg-[#e4ecf5] dark:bg-slate-950 border-t border-[#9eb0c7] dark:border-slate-800 flex items-center gap-2">
                    <button
                      onClick={() => {
                        setIsAlertSummaryOpen(false);
                        onOpenCapacityModal();
                      }}
                      className="flex-1 px-2 py-1 bg-[#1d446e] text-white text-xs font-mono font-bold cursor-pointer"
                    >
                      Capacity Detail
                    </button>
                    {onNavigateToOperationalCapacity && (
                      <button
                        onClick={() => {
                          setIsAlertSummaryOpen(false);
                          onNavigateToOperationalCapacity();
                        }}
                        className="flex-1 px-2 py-1 bg-white dark:bg-slate-800 border border-[#7b91ab] text-xs font-mono font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <span>Open CM01</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Planning Month (PERXX) */}
          <div className="flex items-center gap-1 bg-white dark:bg-slate-950 border border-[#7b91ab] dark:border-slate-600 px-2 h-6 text-xs">
            <Calendar className="w-3 h-3 text-[#1d446e] dark:text-blue-400" />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-transparent border-none text-slate-900 dark:text-slate-100 text-xs font-mono font-bold focus:outline-none cursor-pointer"
            />
          </div>

          {/* F1 Help Button */}
          {onOpenHelp && (
            <button
              type="button"
              onClick={onOpenHelp}
              className="inline-flex items-center gap-1 px-2.5 h-6 bg-[#1d446e] hover:bg-[#152e4a] text-white text-xs font-mono font-bold border border-[#0d1d30] cursor-pointer shrink-0"
              title="F1 Application Help — Tabular Step-by-Step Guide"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>F1 Help</span>
            </button>
          )}
        </div>
      </div>

      {/* =====================================================================
          TIER 3: TRANSACTION TITLE BAR (Active T-Code + Official Screen Title)
          ===================================================================== */}
      <div className="px-3 py-1 bg-[#e4ecf5] dark:bg-slate-950 border-t border-[#b0bac5] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 bg-[#1d446e] text-amber-200 font-mono font-bold text-xs border border-[#0d1d30] shrink-0">
            {activeTCodeDef.tcode}
          </span>
          <h1 className="text-xs sm:text-sm font-bold text-[#142d4c] dark:text-slate-100 truncate">
            {activeTCodeDef.title}
          </h1>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-400 shrink-0">
          <span className="hidden lg:inline">
            Tables: <strong className="text-[#142d4c] dark:text-slate-200">{activeTCodeDef.sapTableNames.slice(0, 3).join(', ')}</strong>
          </span>
          <span className="hidden sm:inline">·</span>
          <span className="hidden sm:inline">
            Prog: <strong className="text-[#142d4c] dark:text-slate-200">{activeTCodeDef.programName}</strong> ({activeTCodeDef.screenNumber})
          </span>
        </div>
      </div>

      {/* Niyojan 2.0 System Status Modal (System -> Status...) */}
      {isSystemStatusOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="w-[520px] max-w-full bg-[#f4f7fb] dark:bg-slate-900 border-2 border-[#1d446e] shadow-2xl text-xs">
            <div className="px-3 py-1.5 bg-[#1d446e] text-white font-bold flex items-center justify-between">
              <span>System: Status — Niyojan 2.0 Logistics Execution</span>
              <button
                type="button"
                onClick={() => setIsSystemStatusOpen(false)}
                className="font-mono font-bold px-1.5 hover:bg-white/20 cursor-pointer"
              >
                [X]
              </button>
            </div>
            <div className="p-4 space-y-3 font-mono text-slate-800 dark:text-slate-200">
              <div className="border border-[#9eb0c7] dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 space-y-1">
                <div className="font-bold text-[#1d446e] dark:text-blue-300 border-b border-[#cbd5e1] pb-1 mb-1">
                  Niyojan 2.0 Usage Data
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <span>Client (MANDT):</span>
                  <span className="font-bold">800 (Pierburg India Production)</span>
                  <span>User (SY-UNAME):</span>
                  <span className="font-bold">{currentRole.toUpperCase()}</span>
                  <span>Plant (WERKS):</span>
                  <span className="font-bold">1000 (Chakan Facility)</span>
                  <span>Logon Language:</span>
                  <span className="font-bold">EN</span>
                </div>
              </div>

              <div className="border border-[#9eb0c7] dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 space-y-1">
                <div className="font-bold text-[#1d446e] dark:text-blue-300 border-b border-[#cbd5e1] pb-1 mb-1">
                  Repository Data (SY-TCODE / SY-REPID)
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <span>Transaction (T-Code):</span>
                  <span className="font-bold">{activeTCodeDef.tcode}</span>
                  <span>Program (Screen):</span>
                  <span className="font-bold">{activeTCodeDef.programName}</span>
                  <span>Screen Number:</span>
                  <span className="font-bold">{activeTCodeDef.screenNumber}</span>
                  <span>Transparent Tables:</span>
                  <span className="font-bold">{activeTCodeDef.sapTableNames.join(', ')}</span>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsSystemStatusOpen(false)}
                  className="px-4 py-1 bg-[#1d446e] text-white font-bold cursor-pointer"
                >
                  Continue (Enter)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
