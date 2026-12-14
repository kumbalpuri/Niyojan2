import React, { useState } from 'react';
import { SAP_TCODE_REGISTRY, SAPTCodeDefinition } from '../../data/sapTCodeRegistry';
import { SubViewTab } from '../Sidebar';
import {
  FolderOpen,
  Play,
  Star,
  Terminal,
  Database,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Search,
  Clock
} from 'lucide-react';

interface SAPEasyAccessWorkspaceProps {
  onExecuteTCode: (tcode: string, subView: SubViewTab) => void;
  favorites: string[];
  onToggleFavorite: (tcode: string) => void;
  recentTCodes: string[];
  counts: {
    bomCount: number;
    vendorCount: number;
    workCenterCount: number;
    stockCount: number;
    mb51Count: number;
    shortageCount: number;
    overloadLinesCount: number;
    dailyPlanCount: number;
    auditCount: number;
  };
  selectedMonth: string;
}

export const SAPEasyAccessWorkspace: React.FC<SAPEasyAccessWorkspaceProps> = ({
  onExecuteTCode,
  favorites,
  onToggleFavorite,
  recentTCodes,
  counts,
  selectedMonth
}) => {
  const [filterText, setFilterText] = useState('');
  const [selectedModule, setSelectedModule] = useState<'ALL' | 'PP' | 'MM' | 'SCM' | 'LIS' | 'BC'>('ALL');

  const transactions = SAP_TCODE_REGISTRY.filter((t) => t.tcode !== 'SESSION_MANAGER').filter(
    (t) => {
      if (selectedModule !== 'ALL' && t.module !== selectedModule) return false;
      if (!filterText.trim()) return true;
      const q = filterText.toLowerCase();
      return (
        t.tcode.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.shortTitle.toLowerCase().includes(q) ||
        t.sapTableNames.some((tb) => tb.toLowerCase().includes(q)) ||
        t.aliases.some((a) => a.toLowerCase().includes(q))
      );
    }
  );

  const getRecordBadge = (tcode: string) => {
    switch (tcode) {
      case 'CS03':
        return { label: `${counts.bomCount} STPO Rows`, status: 'OK' as const };
      case 'XK03':
        return { label: `${counts.vendorCount} LFA1 Vendors`, status: 'OK' as const };
      case 'CR03':
        return { label: `${counts.workCenterCount} CRHD Lines`, status: 'OK' as const };
      case 'MB52':
        return { label: `${counts.stockCount} MARD Lots`, status: 'OK' as const };
      case 'MB51':
        return { label: `${counts.mb51Count} MSEG Docs`, status: 'OK' as const };
      case 'MD07':
      case 'CO24':
      case 'ZCRIT':
        return {
          label: `${counts.shortageCount} Shortages`,
          status: counts.shortageCount > 0 ? ('ERROR' as const) : ('OK' as const)
        };
      case 'CM01':
        return {
          label: `${counts.overloadLinesCount} Lines >3Sh`,
          status: counts.overloadLinesCount > 0 ? ('WARN' as const) : ('OK' as const)
        };
      case 'MF50':
        return { label: `${counts.dailyPlanCount} Planned FGs`, status: 'OK' as const };
      case 'AUT10':
        return { label: `${counts.auditCount} CDHDR Logs`, status: 'OK' as const };
      case 'SE16N':
        return { label: '9 Live Tables', status: 'OK' as const };
      default:
        return { label: `Period ${selectedMonth}`, status: 'OK' as const };
    }
  };

  const renderTrafficLight = (status: 'OK' | 'WARN' | 'ERROR') => {
    if (status === 'ERROR') {
      return (
        <span
          className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-rose-700 dark:text-rose-300"
          title="Niyojan 2.0 Exception @0A@: Critical Action Required"
        >
          <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 fill-rose-100 dark:fill-rose-950" />
          <span>@0A@</span>
        </span>
      );
    }
    if (status === 'WARN') {
      return (
        <span
          className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-amber-700 dark:text-amber-300"
          title="Niyojan 2.0 Warning @09@: Capacity / Schedule Warning"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 fill-amber-100 dark:fill-amber-950" />
          <span>@09@</span>
        </span>
      );
    }
    return (
      <span
        className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300"
        title="Niyojan 2.0 Status @08@: Green / Ready"
      >
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>@08@</span>
      </span>
    );
  };

  const favoriteDefs = SAP_TCODE_REGISTRY.filter((d) => favorites.includes(d.tcode));

  return (
    <div className="space-y-3">
      {/* Niyojan 2.0 Easy Access Top Banner */}
      <div className="bg-[#dce6f2] dark:bg-slate-900 border border-[#8da0b8] dark:border-slate-700 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="px-2.5 py-1 bg-[#1d446e] text-white font-mono font-bold text-xs tracking-wider border border-[#0d1d30]">
            NIYOJAN 2.0 EASY ACCESS
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#142d4c] dark:text-slate-100">
              Niyojan 2.0 Cockpit · Pierburg India Pvt. Ltd. — Plant 1000 (Chakan) · Client 800 [PRD]
            </h2>
            <p className="text-xs text-slate-700 dark:text-slate-300">
              Double-click any transaction row below, hover the left auto-collapsible Niyojan 2.0 Menu tree, or enter a T-Code (e.g.{' '}
              <span className="font-mono font-bold">MF50</span>,{' '}
              <span className="font-mono font-bold">MD04</span>,{' '}
              <span className="font-mono font-bold">MD07</span>,{' '}
              <span className="font-mono font-bold">MB52</span>,{' '}
              <span className="font-mono font-bold">CS03</span>,{' '}
              <span className="font-mono font-bold">SE16N</span>) in the top Command Field.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onExecuteTCode('SE16N', 'sap_table_browser')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-bold bg-[#eef3f8] dark:bg-slate-800 hover:bg-[#d0dfef] dark:hover:bg-slate-700 text-[#142d4c] dark:text-slate-100 border border-[#7b91ab] dark:border-slate-600 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
            <span>[SE16N] Table Browser</span>
          </button>
          <button
            type="button"
            onClick={() => onExecuteTCode('MF50', 'daily_production_plan')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-bold bg-[#1d446e] hover:bg-[#152e4a] text-white border border-[#0d1d30] cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>[MF50] Planning Table</span>
          </button>
        </div>
      </div>

      {/* Favorites & Recently Executed T-Codes Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Favorites Folder Box */}
        <div className="bg-white dark:bg-slate-900 border border-[#8da0b8] dark:border-slate-700">
          <div className="px-3 py-1.5 bg-[#e4ecf5] dark:bg-slate-800 border-b border-[#8da0b8] dark:border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#142d4c] dark:text-slate-100">
              <Star className="w-3.5 h-3.5 text-amber-600 fill-amber-400" />
              <span>Niyojan 2.0 Favorites ({favoriteDefs.length})</span>
            </div>
            <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
              Ctrl+Shift+F6
            </span>
          </div>
          <div className="p-2 flex flex-wrap gap-1.5">
            {favoriteDefs.map((fav) => (
              <button
                key={fav.tcode}
                type="button"
                onClick={() => onExecuteTCode(fav.tcode, fav.subView)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-[#f4f7fb] dark:bg-slate-800 hover:bg-[#dce6f2] dark:hover:bg-slate-700 border border-[#9eb0c7] dark:border-slate-600 text-slate-900 dark:text-slate-100 cursor-pointer"
                title={fav.title}
              >
                <span className="font-mono font-bold text-[#1d446e] dark:text-blue-300">
                  {fav.tcode}
                </span>
                <span className="text-slate-400">·</span>
                <span className="truncate max-w-[180px]">{fav.shortTitle.replace(`${fav.tcode} - `, '')}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Command History / Recent Transactions */}
        <div className="bg-white dark:bg-slate-900 border border-[#8da0b8] dark:border-slate-700">
          <div className="px-3 py-1.5 bg-[#e4ecf5] dark:bg-slate-800 border-b border-[#8da0b8] dark:border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#142d4c] dark:text-slate-100">
              <Clock className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
              <span>OK-Code Call History &amp; Quick Prefixes</span>
            </div>
            <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
              /nXXXX · /oXXXX · SE16N
            </span>
          </div>
          <div className="p-2 flex flex-wrap items-center gap-1.5">
            {recentTCodes.map((code) => {
              const def = SAP_TCODE_REGISTRY.find((d) => d.tcode === code);
              if (!def) return null;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => onExecuteTCode(def.tcode, def.subView)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-mono bg-[#f4f7fb] dark:bg-slate-800 hover:bg-[#dce6f2] dark:hover:bg-slate-700 border border-[#b0bac5] dark:border-slate-600 text-slate-800 dark:text-slate-200 cursor-pointer"
                  title={`Execute /n${def.tcode} — ${def.title}`}
                >
                  <Terminal className="w-3 h-3 text-slate-500" />
                  <span className="font-bold">/n{def.tcode}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filter Bar for Complete Niyojan 2.0 Transaction Directory (Table TSTC) */}
      <div className="bg-white dark:bg-slate-900 border border-[#8da0b8] dark:border-slate-700">
        <div className="px-3 py-2 bg-[#dce6f2] dark:bg-slate-800 border-b border-[#8da0b8] dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-[#1d446e] dark:text-blue-400" />
            <span className="text-xs font-bold text-[#142d4c] dark:text-slate-100">
              Niyojan 2.0 Transaction Directory (Table TSTC / TSTCT) — {transactions.length} Executable Transactions
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Module Filter Buttons */}
            <div className="flex items-center border border-[#8da0b8] dark:border-slate-600 bg-[#eef3f8] dark:bg-slate-900">
              {(['ALL', 'PP', 'MM', 'SCM', 'LIS', 'BC'] as const).map((mod) => (
                <button
                  key={mod}
                  type="button"
                  onClick={() => setSelectedModule(mod)}
                  className={`px-2.5 py-1 text-xs font-mono font-bold cursor-pointer border-r last:border-r-0 border-[#8da0b8] dark:border-slate-600 ${
                    selectedModule === mod
                      ? 'bg-[#1d446e] text-white'
                      : 'text-[#142d4c] dark:text-slate-300 hover:bg-[#d0dfef] dark:hover:bg-slate-800'
                  }`}
                >
                  {mod}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filter T-Code, Table (MARD, STPO)..."
                className="pl-8 pr-2.5 py-1 text-xs bg-white dark:bg-slate-950 border border-[#7b91ab] dark:border-slate-600 text-slate-900 dark:text-slate-100 w-60 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Grid Table of All Niyojan 2.0 Transactions */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#e4ecf5] dark:bg-slate-800 text-[#142d4c] dark:text-slate-200 border-b border-[#8da0b8] dark:border-slate-700 font-bold">
                <th className="py-1.5 px-2.5 border-r border-[#b0bac5] dark:border-slate-700 w-10 text-center">
                  Fav
                </th>
                <th className="py-1.5 px-2.5 border-r border-[#b0bac5] dark:border-slate-700 w-24">
                  T-Code
                </th>
                <th className="py-1.5 px-2.5 border-r border-[#b0bac5] dark:border-slate-700 w-16 text-center">
                  Module
                </th>
                <th className="py-1.5 px-2.5 border-r border-[#b0bac5] dark:border-slate-700">
                  Niyojan 2.0 Transaction Title (TSTCT-TTEXT)
                </th>
                <th className="py-1.5 px-2.5 border-r border-[#b0bac5] dark:border-slate-700 w-44">
                  Program / Screen
                </th>
                <th className="py-1.5 px-2.5 border-r border-[#b0bac5] dark:border-slate-700 w-48">
                  Transparent Tables
                </th>
                <th className="py-1.5 px-2.5 border-r border-[#b0bac5] dark:border-slate-700 w-40">
                  Live Plant Status
                </th>
                <th className="py-1.5 px-2.5 text-center w-24">Execute (F8)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#cbd5e1] dark:divide-slate-800">
              {transactions.map((item: SAPTCodeDefinition) => {
                const isFav = favorites.includes(item.tcode);
                const badge = getRecordBadge(item.tcode);
                return (
                  <tr
                    key={item.tcode}
                    onDoubleClick={() => onExecuteTCode(item.tcode, item.subView)}
                    className="hover:bg-[#e8f0f8] dark:hover:bg-slate-800/80 cursor-pointer transition-colors"
                    title="Double-click row or click [F8] to launch transaction"
                  >
                    <td
                      className="py-1.5 px-2.5 border-r border-[#cbd5e1] dark:border-slate-800 text-center"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(item.tcode);
                      }}
                    >
                      <button
                        type="button"
                        className="p-0.5 cursor-pointer"
                        title={isFav ? 'Remove from Niyojan 2.0 Favorites' : 'Add to Niyojan 2.0 Favorites'}
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            isFav
                              ? 'text-amber-500 fill-amber-400'
                              : 'text-slate-300 dark:text-slate-600 hover:text-amber-500'
                          }`}
                        />
                      </button>
                    </td>
                    <td className="py-1.5 px-2.5 border-r border-[#cbd5e1] dark:border-slate-800 font-mono font-bold text-[#1d446e] dark:text-blue-300">
                      {item.tcode}
                    </td>
                    <td className="py-1.5 px-2.5 border-r border-[#cbd5e1] dark:border-slate-800 text-center font-mono font-semibold text-slate-700 dark:text-slate-300">
                      {item.module}
                    </td>
                    <td className="py-1.5 px-2.5 border-r border-[#cbd5e1] dark:border-slate-800">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.sapMenuPath}
                      </div>
                    </td>
                    <td className="py-1.5 px-2.5 border-r border-[#cbd5e1] dark:border-slate-800 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      {item.programName} · <span className="text-slate-500">Dyn {item.screenNumber}</span>
                    </td>
                    <td className="py-1.5 px-2.5 border-r border-[#cbd5e1] dark:border-slate-800 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      {item.sapTableNames.join(' · ')}
                    </td>
                    <td className="py-1.5 px-2.5 border-r border-[#cbd5e1] dark:border-slate-800">
                      <div className="flex items-center justify-between gap-1.5">
                        {renderTrafficLight(badge.status)}
                        <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                          {badge.label}
                        </span>
                      </div>
                    </td>
                    <td className="py-1.5 px-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => onExecuteTCode(item.tcode, item.subView)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold bg-[#eef3f8] dark:bg-slate-800 hover:bg-[#1d446e] hover:text-white text-[#142d4c] dark:text-slate-200 border border-[#7b91ab] dark:border-slate-600 cursor-pointer"
                      >
                        <Play className="w-2.5 h-2.5" />
                        <span>Run</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
