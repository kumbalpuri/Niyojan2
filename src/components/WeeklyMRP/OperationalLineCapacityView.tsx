import React, { useState, useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
  LabelList
} from 'recharts';
import {
  LineCapacityMasterItem,
  LineCapacityStudyConfig,
  CapacityUtilizationLevel
} from '../../types';
import {
  LineCapacityStudyResult,
  computeLineCapacityStudy,
  MondayCockpitSyncContext
} from '../../utils/lineCapacityEngine';
import { INITIAL_LINE_CAPACITY_CONFIG } from '../../data/sapInitialData';
import {
  Flag,
  CheckCircle2,
  Factory,
  X,
  Maximize2,
  Download,
  Search,
  Sun,
  Layers,
  ArrowRight,
  BarChart3,
  AlertTriangle,
  Grid,
  FileSearch,
  MessageSquareWarning
} from 'lucide-react';

interface OperationalLineCapacityViewProps {
  items: LineCapacityMasterItem[];
  onUpdateItems: (items: LineCapacityMasterItem[]) => void;
  config?: LineCapacityStudyConfig;
  onUpdateConfig?: (config: LineCapacityStudyConfig) => void;
  study?: LineCapacityStudyResult;
  cockpitContext?: MondayCockpitSyncContext;
  initialSelectedLine?: string | null;
  initialMiniFactory?: string;
  isModal?: boolean;
  onCloseModal?: () => void;
  onOpenFullScreen?: () => void;
  onNavigateToMasterInput?: () => void;
  onNavigateToMasterCapacity?: () => void;
  onNavigateToMondayCockpit?: () => void;
  onNavigateToCockpit?: () => void;
  onOpenPartShortageAnalysis?: (partNumber: string) => void;
  globalSearchTerm?: string;
}

export const OperationalLineCapacityView: React.FC<OperationalLineCapacityViewProps> = ({
  items,
  onUpdateItems,
  config = INITIAL_LINE_CAPACITY_CONFIG,
  onUpdateConfig = (_c: LineCapacityStudyConfig) => {},
  study: propStudy,
  cockpitContext,
  initialSelectedLine = null,
  initialMiniFactory,
  isModal = false,
  onCloseModal,
  onOpenFullScreen,
  onNavigateToMasterInput,
  onNavigateToMasterCapacity,
  onNavigateToMondayCockpit,
  onNavigateToCockpit,
  onOpenPartShortageAnalysis,
  globalSearchTerm = ''
}) => {
  const [selectedLineFilter, setSelectedLineFilter] = useState<string>(
    initialSelectedLine || 'ALL'
  );
  const [heatmapUtilFilter, setHeatmapUtilFilter] = useState<'ALL' | CapacityUtilizationLevel>('ALL');
  const [localSearch, setLocalSearch] = useState<string>('');
  const [chartMetric, setChartMetric] = useState<'PER_DAY_SHIFT' | 'TOTAL_SHIFTS'>('PER_DAY_SHIFT');

  const activeMiniFactory =
    initialMiniFactory || config.selectedMiniFactory || 'ALL';

  const handleSelectMiniFactory = (mf: string) => {
    setSelectedLineFilter('ALL');
    onUpdateConfig({
      ...config,
      selectedMiniFactory: mf
    });
  };

  // Toggle Sunday working for a specific production line
  const handleToggleLineSundayWorking = (
    miniFactory: string,
    line: string,
    e?: React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    const compositeKey = `${miniFactory}::${line}`;
    const currentMap = config.lineSundayWorking || {};
    const currentVal = Boolean(currentMap[compositeKey] ?? currentMap[line] ?? false);
    onUpdateConfig({
      ...config,
      lineSundayWorking: {
        ...currentMap,
        [compositeKey]: !currentVal,
        [line]: !currentVal
      }
    });
  };

  // Compute full operational study with strict Today -> Rest of Working Days & per-line Sunday toggles
  const study: LineCapacityStudyResult = useMemo(() => {
    if (
      propStudy &&
      propStudy.selectedMiniFactory === activeMiniFactory &&
      JSON.stringify(propStudy.config.lineSundayWorking || {}) ===
        JSON.stringify(config.lineSundayWorking || {})
    ) {
      return propStudy;
    }
    return computeLineCapacityStudy(
      items,
      {
        ...config,
        selectedMiniFactory: activeMiniFactory
      },
      cockpitContext
    );
  }, [propStudy, items, config, activeMiniFactory, cockpitContext]);

  const { workingDaysInfo } = study;

  // Dynamic list of Mini-Factories (>3 supported)
  const availableMiniFactories = useMemo(() => {
    return study.availableMiniFactories && study.availableMiniFactories.length > 0
      ? study.availableMiniFactories
      : ['MF1', 'MF2', 'MF3', 'MF4'];
  }, [study.availableMiniFactories]);

  // Group all lines by Mini-Factory for the Color-Coded Capacity Heatmap
  const heatmapByMiniFactory = useMemo(() => {
    const sourceLines =
      activeMiniFactory === 'ALL'
        ? study.allLineSummaries
        : study.allLineSummaries.filter((l) => l.miniFactory === activeMiniFactory);

    const filteredByUtil =
      heatmapUtilFilter === 'ALL'
        ? sourceLines
        : sourceLines.filter((l) => l.utilizationLevel === heatmapUtilFilter);

    const grouped = new Map<string, typeof study.allLineSummaries>();
    filteredByUtil.forEach((lineSum) => {
      const list = grouped.get(lineSum.miniFactory) || [];
      list.push(lineSum);
      grouped.set(lineSum.miniFactory, list);
    });
    return Array.from(grouped.entries());
  }, [study.allLineSummaries, activeMiniFactory, heatmapUtilFilter]);

  // Count of Low / Medium / Critical lines across active Mini-Factory selection
  const utilizationCounts = useMemo(() => {
    const sourceLines =
      activeMiniFactory === 'ALL'
        ? study.allLineSummaries
        : study.allLineSummaries.filter((l) => l.miniFactory === activeMiniFactory);
    return {
      total: sourceLines.length,
      low: sourceLines.filter((l) => l.utilizationLevel === 'LOW').length,
      medium: sourceLines.filter((l) => l.utilizationLevel === 'MEDIUM').length,
      critical: sourceLines.filter((l) => l.utilizationLevel === 'CRITICAL').length,
      sundayEnabledCount: sourceLines.filter((l) => l.includeSundayWorking).length
    };
  }, [study.allLineSummaries, activeMiniFactory]);

  // Chart dataset for Recharts with 3-shift threshold metrics
  const chartData = useMemo(() => {
    return study.lineSummaries.map((lineSum) => {
      const overload = Math.max(0, lineSum.perDayShift - 3.0);
      const headroom = Math.max(0, 3.0 - lineSum.perDayShift);
      return {
        line: lineSum.line,
        displayLine:
          activeMiniFactory === 'ALL'
            ? `${lineSum.miniFactory} ${lineSum.displayLine}`
            : lineSum.displayLine,
        miniFactory: lineSum.miniFactory,
        perDayShift: Number(lineSum.perDayShift.toFixed(2)),
        perDayShiftStandard: Number(lineSum.perDayShiftStandard.toFixed(2)),
        requiredShifts: Number(lineSum.requiredShifts.toFixed(1)),
        requiredHours: Number(lineSum.requiredHours.toFixed(1)),
        threshold: 3.0,
        isRedAlert: lineSum.isRedAlert,
        utilizationLevel: lineSum.utilizationLevel,
        utilizationPct: lineSum.utilizationPct,
        lineEfficiency: lineSum.lineEfficiency,
        includeSundayWorking: lineSum.includeSundayWorking,
        effectiveBalanceDays: lineSum.effectiveBalanceDays,
        overload: Number(overload.toFixed(2)),
        headroom: Number(headroom.toFixed(2)),
        partCount: lineSum.partsCount,
        isSelected: selectedLineFilter === 'ALL' || selectedLineFilter === lineSum.line
      };
    });
  }, [study.lineSummaries, selectedLineFilter, activeMiniFactory]);

  const effectiveSearch = (localSearch || globalSearchTerm).trim().toLowerCase();

  const displayedLineSummaries = useMemo(() => {
    return study.lineSummaries
      .filter((lineSum) => {
        if (selectedLineFilter !== 'ALL' && lineSum.line !== selectedLineFilter) {
          return false;
        }
        if (heatmapUtilFilter !== 'ALL' && lineSum.utilizationLevel !== heatmapUtilFilter) {
          return false;
        }
        return true;
      })
      .map((lineSum) => {
        if (!effectiveSearch) return lineSum;
        const filteredRows = lineSum.rows.filter(
          (r) =>
            r.partNo.toLowerCase().includes(effectiveSearch) ||
            r.description.toLowerCase().includes(effectiveSearch) ||
            r.line.toLowerCase().includes(effectiveSearch) ||
            r.miniFactory.toLowerCase().includes(effectiveSearch)
        );
        return {
          ...lineSum,
          rows: filteredRows
        };
      })
      .filter((lineSum) => lineSum.rows.length > 0);
  }, [study.lineSummaries, selectedLineFilter, heatmapUtilFilter, effectiveSearch]);

  const handleGoCockpit = onNavigateToCockpit || onNavigateToMondayCockpit;
  const handleGoMaster = onNavigateToMasterCapacity || onNavigateToMasterInput;

  const handleUpdateBalanceQty = (id: string, newBalanceQty: number) => {
    const updated = items.map((item) =>
      item.id === id ? { ...item, balanceQty: newBalanceQty } : item
    );
    onUpdateItems(updated);
  };

  const handleExportCSV = () => {
    const headers = [
      'Mini Factory',
      'Lines',
      'Part no.',
      'Description',
      'Output / Hr',
      'Line Efficiency (Master Data)',
      'Effective Output / Hr',
      'Balance Qty',
      'Hrs',
      'shifts (Hrs / 7.5)',
      'days (shifts / 3)',
      'Sunday Working (Line Toggle)',
      'Line Balance Working Days',
      'Line Required Shift',
      'Per day Shift',
      'Utilization Level',
      'Capacity Status'
    ];

    const rows: (string | number)[][] = [];
    study.lineSummaries.forEach((lineSum) => {
      lineSum.rows.forEach((r) => {
        rows.push([
          r.miniFactory,
          r.line,
          `"${r.partNo}"`,
          `"${r.description}"`,
          r.maxOutputPerHr,
          r.effectiveEfficiency,
          r.effectiveOutputPerHr,
          r.computedBalanceQty,
          r.requiredHours.toFixed(1),
          r.requiredShifts.toFixed(1),
          r.requiredDays.toFixed(1),
          lineSum.includeSundayWorking ? 'YES (+Sun)' : 'NO (Std)',
          lineSum.effectiveBalanceDays,
          lineSum.requiredShifts.toFixed(1),
          lineSum.perDayShift.toFixed(1),
          lineSum.utilizationLevel,
          lineSum.isRedAlert ? 'CRITICAL (>3 Shifts/Day)' : 'OK (<=3 Shifts/Day)'
        ]);
      });
    });

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `Operational_Line_Capacity_Study_${activeMiniFactory}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const content = (
    <div className="space-y-2.5 text-slate-900">
      {/* 1. COLOR-CODED CAPACITY UTILIZATION HEATMAP ACROSS ALL MINI-FACTORIES */}
      <div className="bg-white rounded-lg border border-slate-300 shadow-2xs overflow-hidden">
        {/* Unified Compact Header, Mini-Factory Filter & Quick Action Bar */}
        <div className="bg-slate-900 text-white px-3 py-2 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-6 h-6 rounded bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-300 shrink-0">
              <Grid className="w-3.5 h-3.5" />
            </div>
            <h2 className="font-extrabold text-sm text-white tracking-tight">
              Operational Capacity Heatmap
            </h2>

            {study.redAlertLines.length > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-extrabold bg-rose-600 text-white">
                <Flag className="w-3 h-3 fill-white" />
                {study.redAlertLines.length} Line(s) &gt;3 Sh/d
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-600/30 text-emerald-300 border border-emerald-500/40">
                <CheckCircle2 className="w-3 h-3" />
                All Lines ≤3 Sh/d
              </span>
            )}

            {/* Mini-Factory Filter Pills */}
            <div className="flex flex-wrap items-center gap-1 ml-1">
              <button
                type="button"
                onClick={() => handleSelectMiniFactory('ALL')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-extrabold transition cursor-pointer ${
                  activeMiniFactory === 'ALL'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <span>All MFs ({availableMiniFactories.length})</span>
              </button>
              {availableMiniFactories.map((mf) => {
                const mfLines = study.allLineSummaries.filter((l) => l.miniFactory === mf);
                const mfAlerts = mfLines.filter((l) => l.isRedAlert).length;
                return (
                  <button
                    key={mf}
                    type="button"
                    onClick={() => handleSelectMiniFactory(mf)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-extrabold transition cursor-pointer ${
                      activeMiniFactory === mf
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    <span>{mf}</span>
                    {mfAlerts > 0 && (
                      <span className="px-1 py-0.2 rounded-full text-[10px] font-black bg-rose-600 text-white">
                        {mfAlerts}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onOpenPartShortageAnalysis && (
              <button
                type="button"
                onClick={() => onOpenPartShortageAnalysis('7.11861.21.0')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition cursor-pointer"
              >
                <MessageSquareWarning className="w-3.5 h-3.5" />
                <span>Shortage RCA</span>
              </button>
            )}
            {handleGoCockpit && (
              <button
                type="button"
                onClick={handleGoCockpit}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Cockpit</span>
              </button>
            )}
            {handleGoMaster && (
              <button
                type="button"
                onClick={handleGoMaster}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition cursor-pointer"
              >
                <Factory className="w-3.5 h-3.5" />
                <span>Line Master</span>
              </button>
            )}
            {isModal && onOpenFullScreen && (
              <button
                type="button"
                onClick={onOpenFullScreen}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Full Screen</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            {isModal && onCloseModal && (
              <button
                type="button"
                onClick={onCloseModal}
                className="p-1 rounded bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white border border-slate-700 transition cursor-pointer"
                title="Close Pop-up"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Heatmap Legend & Utilization Level Quick Filter */}
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mr-1">
              Utilization Band:
            </span>
            <button
              type="button"
              onClick={() => setHeatmapUtilFilter('ALL')}
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                heatmapUtilFilter === 'ALL'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              All Lines ({utilizationCounts.total})
            </button>
            <button
              type="button"
              onClick={() =>
                setHeatmapUtilFilter(heatmapUtilFilter === 'LOW' ? 'ALL' : 'LOW')
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-extrabold transition cursor-pointer border ${
                heatmapUtilFilter === 'LOW'
                  ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs'
                  : 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span>LOW (&lt; 2.0 Sh/d • &lt;67%)</span>
              <span className="font-mono px-1.5 py-0.2 rounded bg-emerald-200/80 text-emerald-950 text-[10px]">
                {utilizationCounts.low}
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                setHeatmapUtilFilter(heatmapUtilFilter === 'MEDIUM' ? 'ALL' : 'MEDIUM')
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-extrabold transition cursor-pointer border ${
                heatmapUtilFilter === 'MEDIUM'
                  ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                  : 'bg-amber-50 text-amber-950 border-amber-300 hover:bg-amber-100'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span>MEDIUM (2.0 – 3.0 Sh/d • 67–100%)</span>
              <span className="font-mono px-1.5 py-0.2 rounded bg-amber-200/80 text-amber-950 text-[10px]">
                {utilizationCounts.medium}
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                setHeatmapUtilFilter(heatmapUtilFilter === 'CRITICAL' ? 'ALL' : 'CRITICAL')
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-extrabold transition cursor-pointer border ${
                heatmapUtilFilter === 'CRITICAL'
                  ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                  : 'bg-rose-50 text-rose-950 border-rose-300 hover:bg-rose-100'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping" />
              <span>CRITICAL (&gt; 3.0 Sh/d • &gt;100% Crunch)</span>
              <span className="font-mono px-1.5 py-0.2 rounded bg-rose-200/80 text-rose-950 text-[10px]">
                {utilizationCounts.critical}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="font-mono">
              Auto Calendar: <strong>{workingDaysInfo.todayDate}</strong> →{' '}
              <strong>{workingDaysInfo.periodEndDate}</strong> (Std{' '}
              <strong>{workingDaysInfo.standardWorkingDays}d</strong> / +Sun{' '}
              <strong>{workingDaysInfo.withSundayWorkingDays}d</strong>)
            </span>
          </div>
        </div>

        {/* Heatmap Matrix Rows Grouped by Mini-Factory */}
        <div className="p-4 space-y-3">
          {heatmapByMiniFactory.map(([mf, mfLines]) => {
            const mfCritical = mfLines.filter((l) => l.utilizationLevel === 'CRITICAL').length;
            const mfMedium = mfLines.filter((l) => l.utilizationLevel === 'MEDIUM').length;
            const mfLow = mfLines.filter((l) => l.utilizationLevel === 'LOW').length;

            return (
              <div
                key={mf}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex flex-col lg:flex-row lg:items-stretch gap-3"
              >
                {/* Left Mini-Factory Identity Card */}
                <div
                  onClick={() =>
                    handleSelectMiniFactory(activeMiniFactory === mf ? 'ALL' : mf)
                  }
                  className={`lg:w-52 shrink-0 p-3 rounded-lg border cursor-pointer transition flex flex-col justify-between ${
                    activeMiniFactory === mf
                      ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-blue-400'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-sm flex items-center gap-1.5">
                        <Factory className="w-4 h-4 text-blue-500 shrink-0" />
                        {mf}
                      </span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-bold ${
                          activeMiniFactory === mf
                            ? 'bg-slate-800 text-slate-200'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {mfLines.length} Lines
                      </span>
                    </div>
                    <p
                      className={`text-[11px] mt-1 ${
                        activeMiniFactory === mf ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {mf === 'MF1'
                        ? 'High-Pressure Pumps'
                        : mf === 'MF2'
                        ? 'Valves & Actuators'
                        : mf === 'MF3'
                        ? 'Oil & Thermal Systems'
                        : mf === 'MF4'
                        ? 'Turbo & E-Mobility'
                        : 'Production Unit'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 mt-3 pt-2 border-t border-slate-200/40 text-[10px] font-mono font-extrabold">
                    {mfCritical > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white">
                        {mfCritical} Crit
                      </span>
                    )}
                    {mfMedium > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950">
                        {mfMedium} Med
                      </span>
                    )}
                    {mfLow > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                        {mfLow} Low
                      </span>
                    )}
                  </div>
                </div>

                {/* Right Heatmap Cells for Lines in this Mini-Factory */}
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
                  {mfLines.map((lineSum) => {
                    const isSelected = selectedLineFilter === lineSum.line;
                    const utilLevel = lineSum.utilizationLevel;

                    const cellStyles =
                      utilLevel === 'CRITICAL'
                        ? 'bg-rose-50/95 border-rose-400 text-rose-950 hover:bg-rose-100/90'
                        : utilLevel === 'MEDIUM'
                        ? 'bg-amber-50/95 border-amber-400 text-amber-950 hover:bg-amber-100/90'
                        : 'bg-emerald-50/90 border-emerald-300 text-emerald-950 hover:bg-emerald-100/80';

                    const badgeStyles =
                      utilLevel === 'CRITICAL'
                        ? 'bg-rose-600 text-white'
                        : utilLevel === 'MEDIUM'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-emerald-600 text-white';

                    const barColor =
                      utilLevel === 'CRITICAL'
                        ? 'bg-rose-600'
                        : utilLevel === 'MEDIUM'
                        ? 'bg-amber-500'
                        : 'bg-emerald-600';

                    return (
                      <div
                        key={`${lineSum.miniFactory}-${lineSum.line}`}
                        onClick={() => {
                          if (activeMiniFactory !== 'ALL' && activeMiniFactory !== lineSum.miniFactory) {
                            handleSelectMiniFactory(lineSum.miniFactory);
                          }
                          setSelectedLineFilter(isSelected ? 'ALL' : lineSum.line);
                        }}
                        className={`p-3 rounded-xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-2 ${cellStyles} ${
                          isSelected ? 'ring-2 ring-blue-600 shadow-md' : 'shadow-2xs'
                        }`}
                      >
                        {/* Top Row: Line Name + Utilization Badge */}
                        <div className="flex items-start justify-between gap-1.5">
                          <div>
                            <div className="flex items-center gap-1.5">
                              {utilLevel === 'CRITICAL' && (
                                <Flag className="w-3.5 h-3.5 text-rose-600 fill-rose-600 shrink-0 animate-bounce" />
                              )}
                              <span className="font-black text-sm tracking-tight">
                                {lineSum.displayLine}
                              </span>
                              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-white/80 border border-current/20 font-bold">
                                Eff: {Math.round(lineSum.lineEfficiency * 100)}%
                              </span>
                            </div>
                            <div className="text-[11px] opacity-80 font-mono mt-0.5">
                              {lineSum.partsCount} Parts • {lineSum.requiredShifts.toFixed(1)} Req Sh
                            </div>
                          </div>

                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider shrink-0 ${badgeStyles}`}
                          >
                            {utilLevel}
                          </span>
                        </div>

                        {/* Middle Row: Shifts/Day Metric + Utilization Progress Bar */}
                        <div className="space-y-1">
                          <div className="flex items-baseline justify-between font-mono">
                            <span className="text-lg font-black">
                              {lineSum.perDayShift.toFixed(1)}{' '}
                              <span className="text-[11px] font-bold">Sh/Day</span>
                            </span>
                            <span className="text-xs font-extrabold">
                              {lineSum.utilizationPct}% util
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-white/80 overflow-hidden border border-black/10">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                              style={{ width: `${Math.min(100, lineSum.utilizationPct)}%` }}
                            />
                          </div>
                        </div>

                        {/* Bottom Row: Planner Per-Line Sunday Working Toggle Button */}
                        <div className="pt-1.5 border-t border-black/10 flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono font-bold">
                            Divisor: {lineSum.effectiveBalanceDays}d
                          </span>
                          <button
                            type="button"
                            onClick={(e) =>
                              handleToggleLineSundayWorking(lineSum.miniFactory, lineSum.line, e)
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-extrabold uppercase transition cursor-pointer border ${
                              lineSum.includeSundayWorking
                                ? 'bg-amber-500 text-slate-950 border-amber-700 shadow-2xs'
                                : 'bg-white/90 text-slate-700 border-slate-300 hover:bg-amber-50'
                            }`}
                            title="Planner Toggle: Include or Exclude Sunday Working specifically for this production line"
                          >
                            <Sun className="w-3 h-3" />
                            <span>
                              {lineSum.includeSundayWorking
                                ? `Sun ON (${lineSum.withSundayWorkingDays}d)`
                                : `+ Sunday (${lineSum.standardWorkingDays}d)`}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Top Grid: Left = Line Filter & Line-Level Controls | Right = Line Shift Summary Table with Per-Line Efficiency & Sunday Toggle */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 6 Cols: Operational Controls & Line-Level Summary */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                Line-Specific Master Efficiency &amp; Planner Sunday Working
              </h4>
              <p className="text-[11px] text-slate-500">
                No generalized efficiency or plant-wide Sunday override — each line uses its own Master Efficiency and individual Sunday toggle.
              </p>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Search part or line..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg w-44 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* 3 Operational Info Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  Calendar Window
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-800 uppercase">
                  Strict Today → End
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-mono font-black text-slate-900">
                  {workingDaysInfo.standardWorkingDays}d
                </span>
                <span className="text-xs font-bold text-slate-600">
                  Std (+{workingDaysInfo.sundaysCount} Sun = {workingDaysInfo.withSundayWorkingDays}d)
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1 font-mono">
                {workingDaysInfo.todayDate} → {workingDaysInfo.periodEndDate}
              </p>
            </div>

            <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wide text-amber-950 flex items-center gap-1">
                  <Sun className="w-3.5 h-3.5 text-amber-600" />
                  Per-Line Sunday
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-600 text-white">
                  {utilizationCounts.sundayEnabledCount} / {utilizationCounts.total} Lines ON
                </span>
              </div>
              <div className="mt-1.5 text-xs font-bold text-slate-900">
                Planner Line-Level Toggle
              </div>
              <p className="text-[11px] text-slate-600 mt-1">
                Toggle Sunday working on specific crunch lines in the table or heatmap.
              </p>
            </div>

            <div className="p-3 rounded-lg bg-blue-50/60 border border-blue-200">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wide text-blue-950">
                  Line Efficiency
                </span>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">
                  Master Data Driven
                </span>
              </div>
              <div className="mt-1.5 text-xs font-bold text-slate-900">
                75% – 88% Line-Specific
              </div>
              <p className="text-[11px] text-slate-600 mt-1">
                Defined per line in{' '}
                {handleGoMaster ? (
                  <button
                    type="button"
                    onClick={handleGoMaster}
                    className="underline font-bold text-blue-700 cursor-pointer"
                  >
                    Line Capacity Master
                  </button>
                ) : (
                  'Master Data'
                )}
                .
              </p>
            </div>
          </div>

          {/* Line Quick Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
            <span className="text-xs font-bold text-slate-600 mr-1">Focus Line:</span>
            <button
              type="button"
              onClick={() => setSelectedLineFilter('ALL')}
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                selectedLineFilter === 'ALL'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All Lines ({study.lineSummaries.length})
            </button>
            {study.lineSummaries.map((l) => (
              <button
                key={`${l.miniFactory}-${l.line}`}
                type="button"
                onClick={() =>
                  setSelectedLineFilter(selectedLineFilter === l.line ? 'ALL' : l.line)
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                  selectedLineFilter === l.line
                    ? l.isRedAlert
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-blue-600 text-white shadow-xs'
                    : l.isRedAlert
                    ? 'bg-rose-50 text-rose-800 border border-rose-300 hover:bg-rose-100'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {l.isRedAlert && <Flag className="w-3 h-3 fill-current" />}
                <span>
                  {activeMiniFactory === 'ALL' ? `${l.miniFactory} ${l.displayLine}` : l.displayLine}
                </span>
                <span className="font-mono text-[11px]">({l.perDayShift.toFixed(1)})</span>
              </button>
            ))}
          </div>
        </div>

        {/* Right 6 Cols: Top-Right Blue Summary Table with Per-Line Efficiency & Planner Sunday Toggle */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
          <div className="bg-sky-600 text-white px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider">
              {activeMiniFactory === 'ALL' ? 'All Mini-Factories' : activeMiniFactory} Line Shift Summary &amp; Sunday Toggle
            </span>
            <span className="text-[11px] font-mono bg-sky-800/70 px-2 py-0.5 rounded">
              Max: 3.0 Shifts/Day
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-sky-500 text-slate-950 font-extrabold border-b border-slate-300 text-center">
                  <th className="py-2 px-2.5 border-r border-slate-300 text-left">Line</th>
                  <th className="py-2 px-2 border-r border-slate-300 text-center">Master Eff.</th>
                  <th className="py-2 px-2.5 border-r border-slate-300 text-center">
                    Sunday Working (Line)
                  </th>
                  <th className="py-2 px-2.5 border-r border-slate-300 text-right">Req Shift</th>
                  <th className="py-2 px-2.5 border-r border-slate-300 text-right">Per day Shift</th>
                  <th className="py-2 px-2.5 text-center">Utilization</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono">
                {study.lineSummaries.map((lineSum) => {
                  const isSelected = selectedLineFilter === lineSum.line;
                  return (
                    <tr
                      key={`${lineSum.miniFactory}-${lineSum.line}`}
                      onClick={() =>
                        setSelectedLineFilter(isSelected ? 'ALL' : lineSum.line)
                      }
                      className={`cursor-pointer transition-colors ${
                        lineSum.isRedAlert
                          ? 'bg-rose-50/90 hover:bg-rose-100/80 text-rose-950 font-bold'
                          : lineSum.utilizationLevel === 'MEDIUM'
                          ? 'bg-amber-50/50 hover:bg-amber-100/60 text-slate-900'
                          : 'bg-sky-50/40 hover:bg-sky-100/50 text-slate-900'
                      } ${isSelected ? 'ring-2 ring-inset ring-blue-600' : ''}`}
                    >
                      <td className="py-2 px-2.5 border-r border-slate-300 font-sans font-bold flex items-center gap-1.5">
                        {lineSum.isRedAlert && (
                          <Flag className="w-3.5 h-3.5 text-rose-600 fill-rose-600 shrink-0 animate-bounce" />
                        )}
                        <span>{lineSum.displayLine}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200 text-slate-700 font-mono">
                          {lineSum.miniFactory}
                        </span>
                      </td>
                      <td className="py-2 px-2 border-r border-slate-300 text-center font-bold text-blue-900">
                        {Math.round(lineSum.lineEfficiency * 100)}%
                      </td>
                      <td
                        className="py-1.5 px-2 border-r border-slate-300 text-center font-sans"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={(e) =>
                            handleToggleLineSundayWorking(lineSum.miniFactory, lineSum.line, e)
                          }
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase transition cursor-pointer border ${
                            lineSum.includeSundayWorking
                              ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-2xs'
                              : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          <Sun className="w-3 h-3" />
                          <span>
                            {lineSum.includeSundayWorking
                              ? `ON (${lineSum.effectiveBalanceDays}d)`
                              : `OFF (${lineSum.effectiveBalanceDays}d)`}
                          </span>
                        </button>
                      </td>
                      <td className="py-2 px-2.5 border-r border-slate-300 text-right font-bold">
                        {lineSum.requiredShiftsSigned.toFixed(1)}
                      </td>
                      <td
                        className={`py-2 px-2.5 border-r border-slate-300 text-right font-extrabold text-sm ${
                          lineSum.isRedAlert
                            ? 'text-rose-700 bg-rose-100/80'
                            : lineSum.utilizationLevel === 'MEDIUM'
                            ? 'text-amber-800 bg-amber-100/60'
                            : 'text-emerald-800'
                        }`}
                      >
                        {lineSum.perDayShift.toFixed(1)}
                      </td>
                      <td className="py-2 px-2.5 text-center font-sans">
                        {lineSum.utilizationLevel === 'CRITICAL' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black bg-rose-600 text-white uppercase tracking-wider shadow-2xs">
                            <Flag className="w-3 h-3 fill-white" />
                            CRITICAL (&gt;3)
                          </span>
                        ) : lineSum.utilizationLevel === 'MEDIUM' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-400 uppercase">
                            MEDIUM (2–3)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 uppercase">
                            LOW (&lt;2)
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 2.5. Visual Capacity Crunch Bar Chart with 3-Shift Operational Limit (Recharts) */}
      <div className="bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
        <div className="bg-slate-900 text-white px-4 py-3 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-sm text-white tracking-tight">
                  Visual Capacity Crunch &amp; Shift Load vs. 3-Shift Threshold
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-slate-800 text-slate-300 font-mono">
                  {activeMiniFactory === 'ALL' ? 'All Mini-Factories' : activeMiniFactory}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Color-coded by utilization band: <strong className="text-emerald-400">Low (&lt;2.0)</strong>,{' '}
                <strong className="text-amber-300">Medium (2.0–3.0)</strong>, and{' '}
                <strong className="text-rose-400">Critical (&gt;3.0 Sh/d)</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center bg-slate-800 p-1 rounded-lg border border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => setChartMetric('PER_DAY_SHIFT')}
                className={`px-2.5 py-1 rounded font-bold transition cursor-pointer ${
                  chartMetric === 'PER_DAY_SHIFT'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Daily Shifts / Day
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('TOTAL_SHIFTS')}
                className={`px-2.5 py-1 rounded font-bold transition cursor-pointer ${
                  chartMetric === 'TOTAL_SHIFTS'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Cumulative Shifts
              </button>
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="w-full h-72 sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 25, right: 30, left: 10, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="displayLine"
                  tick={{ fill: '#334155', fontSize: 11, fontWeight: 700 }}
                  tickLine={false}
                  axisLine={{ stroke: '#cbd5e1' }}
                />
                <YAxis
                  domain={[
                    0,
                    (dataMax: number) =>
                      Math.max(
                        chartMetric === 'PER_DAY_SHIFT' ? 5.5 : 35,
                        Math.ceil(dataMax * 1.18)
                      )
                  ]}
                  tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }}
                  tickLine={false}
                  axisLine={{ stroke: '#cbd5e1' }}
                  label={{
                    value:
                      chartMetric === 'PER_DAY_SHIFT'
                        ? 'Projected Shifts / Day'
                        : 'Total Required Shifts',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#475569',
                    fontSize: 11,
                    fontWeight: 700,
                    offset: 5
                  }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-slate-950 text-slate-100 p-3.5 rounded-xl shadow-2xl border border-slate-700 text-xs space-y-2 min-w-[250px] z-50">
                          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                            <span className="font-extrabold text-sm text-white">
                              {data.displayLine}
                            </span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-800 text-slate-300">
                              Eff: {Math.round(data.lineEfficiency * 100)}%
                            </span>
                          </div>
                          <div className="space-y-1 font-mono">
                            <div className="flex justify-between">
                              <span className="text-slate-400">Projected Daily Shift:</span>
                              <span className="font-black text-white">
                                {data.perDayShift.toFixed(1)} Sh/Day ({data.utilizationLevel})
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-400">Sunday Working:</span>
                              <span className="text-amber-300 font-bold">
                                {data.includeSundayWorking
                                  ? `INCLUDED (${data.effectiveBalanceDays}d)`
                                  : `OFF (${data.effectiveBalanceDays}d)`}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-400">Total Shifts Required:</span>
                              <span className="text-slate-200">{data.requiredShifts.toFixed(1)} Sh</span>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                  cursor={{ fill: 'rgba(241, 245, 249, 0.7)' }}
                />

                <ReferenceLine
                  y={chartMetric === 'PER_DAY_SHIFT' ? 3.0 : workingDaysInfo.standardWorkingDays * 3.0}
                  stroke="#e11d48"
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                  label={{
                    value:
                      chartMetric === 'PER_DAY_SHIFT'
                        ? '3.0 SHIFT THRESHOLD'
                        : `MAX ${(workingDaysInfo.standardWorkingDays * 3).toFixed(0)} SHIFTS BUDGET`,
                    position: 'top',
                    fill: '#be123c',
                    fontSize: 11,
                    fontWeight: 800
                  }}
                />

                <Bar
                  dataKey={chartMetric === 'PER_DAY_SHIFT' ? 'perDayShift' : 'requiredShifts'}
                  radius={[6, 6, 0, 0]}
                  onClick={(entry: any) => {
                    if (entry && entry.line) {
                      setSelectedLineFilter(selectedLineFilter === entry.line ? 'ALL' : entry.line);
                    }
                  }}
                  cursor="pointer"
                >
                  {chartData.map((entry) => {
                    const isFaded =
                      selectedLineFilter !== 'ALL' && selectedLineFilter !== entry.line;
                    const fill =
                      entry.utilizationLevel === 'CRITICAL'
                        ? '#e11d48'
                        : entry.utilizationLevel === 'MEDIUM'
                        ? '#f59e0b'
                        : '#10b981';
                    const stroke =
                      entry.utilizationLevel === 'CRITICAL'
                        ? '#be123c'
                        : entry.utilizationLevel === 'MEDIUM'
                        ? '#d97706'
                        : '#059669';
                    return (
                      <Cell
                        key={`cell-${entry.miniFactory}-${entry.line}`}
                        fill={fill}
                        fillOpacity={isFaded ? 0.35 : 1}
                        stroke={stroke}
                        strokeWidth={entry.line === selectedLineFilter ? 2.5 : 1}
                      />
                    );
                  })}
                  <LabelList
                    dataKey={chartMetric === 'PER_DAY_SHIFT' ? 'perDayShift' : 'requiredShifts'}
                    position="top"
                    formatter={(val: any) =>
                      chartMetric === 'PER_DAY_SHIFT'
                        ? `${Number(val).toFixed(1)} sh/d`
                        : `${Number(val).toFixed(1)} sh`
                    }
                    style={{ fill: '#0f172a', fontSize: 11, fontWeight: 800 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 3. Full Operational Capacity Working Table with Line-Specific Efficiency, Per-Line Sunday Toggle & Part Shortage Root-Cause Button */}
      <div className="bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              {/* Cumulative Totals Row Above Hrs / shifts / days */}
              <tr className="bg-slate-50 border-b border-slate-300 font-mono text-sm font-extrabold text-slate-900">
                <th
                  colSpan={6}
                  className="py-2.5 px-3 text-right font-sans text-xs font-bold text-slate-500 border-r border-slate-300"
                >
                  Cumulative {activeMiniFactory === 'ALL' ? 'Plant' : activeMiniFactory} Totals:
                </th>
                <th className="py-2.5 px-3 text-center border-r border-slate-300 bg-amber-50/70 text-slate-900">
                  {study.totalRequiredHoursSigned.toFixed(1)}
                </th>
                <th className="py-2.5 px-3 text-center border-r border-slate-300 bg-amber-50/70 text-slate-900">
                  {study.totalRequiredShiftsSigned.toFixed(1)}
                </th>
                <th className="py-2.5 px-3 text-center border-r border-slate-300 bg-amber-50/70 text-slate-900">
                  {study.totalRequiredDaysSigned.toFixed(1)}
                </th>
                <th
                  colSpan={3}
                  className="py-2.5 px-3 text-center font-sans text-xs font-bold text-slate-600"
                >
                  Per-Line Balance Working Days &amp; Part Shortage Root-Cause
                </th>
              </tr>

              {/* Main Column Headers */}
              <tr className="bg-slate-100 border-b-2 border-slate-400 text-slate-900 font-extrabold text-center">
                <th className="py-3 px-3 border-r border-slate-300 text-left w-28">
                  Lines &amp; Sunday Toggle
                </th>
                <th className="py-3 px-3 border-r border-slate-300 text-left w-32">
                  Part no.
                </th>
                <th className="py-3 px-3 border-r border-slate-300 text-left">
                  Description &amp; Shortage Root-Cause
                </th>
                <th className="py-3 px-3 border-r border-slate-300 bg-sky-200/80 text-slate-950 w-24">
                  Output / Hr
                </th>
                <th className="py-3 px-3 border-r border-slate-300 bg-blue-100/70 text-blue-950 w-28">
                  <div>Line Eff. %</div>
                  <div className="text-[10px] font-normal text-blue-800">
                    (Eff. Output/Hr)
                  </div>
                </th>
                <th className="py-3 px-3 border-r border-slate-300 bg-amber-50 text-amber-950 w-28">
                  Balance Qty
                </th>
                <th className="py-3 px-3 border-r border-slate-300 w-20">Hrs</th>
                <th className="py-3 px-3 border-r border-slate-300 w-20">
                  <div>shifts</div>
                  <div className="text-[10px] font-normal text-slate-500">(÷ 7.5h)</div>
                </th>
                <th className="py-3 px-3 border-r border-slate-300 w-20">
                  <div>days</div>
                  <div className="text-[10px] font-normal text-slate-500">(÷ 3 sh)</div>
                </th>
                <th className="py-3 px-3 border-r border-slate-300 bg-sky-100 text-sky-950 w-24">
                  Line Req. Shift
                </th>
                <th className="py-3 px-3 border-r border-slate-300 bg-sky-200 text-sky-950 w-24">
                  <div>Per day Shift</div>
                  <div className="text-[10px] font-normal text-sky-900">
                    (÷ Line Bal Days)
                  </div>
                </th>
                <th className="py-3 px-3 w-36">Part Shortage &amp; Comm Log</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-300">
              {displayedLineSummaries.map((lineSum) => {
                const rowSpanCount = lineSum.rows.length;

                return lineSum.rows.map((row, rowIdx) => {
                  const isFirstInLine = rowIdx === 0;
                  return (
                    <tr
                      key={row.id}
                      className={`transition-colors ${
                        lineSum.isRedAlert
                          ? 'hover:bg-rose-50/40'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      {/* Merged Line Cell + Per-Line Sunday Working Toggle */}
                      {isFirstInLine && (
                        <td
                          rowSpan={rowSpanCount}
                          className={`py-3 px-3 border-r border-slate-300 font-extrabold text-center align-middle ${
                            lineSum.isRedAlert
                              ? 'bg-rose-50/70 text-rose-950'
                              : lineSum.utilizationLevel === 'MEDIUM'
                              ? 'bg-amber-50/50 text-amber-950'
                              : 'bg-white text-slate-900'
                          }`}
                        >
                          <div className="flex flex-col items-center gap-1.5">
                            <span className="text-sm font-black">{lineSum.displayLine}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-mono">
                              {lineSum.miniFactory}
                            </span>
                            <span className="text-[10px] font-mono font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                              Eff: {Math.round(lineSum.lineEfficiency * 100)}%
                            </span>

                            {/* Per-Line Planner Sunday Toggle */}
                            <button
                              type="button"
                              onClick={(e) =>
                                handleToggleLineSundayWorking(
                                  lineSum.miniFactory,
                                  lineSum.line,
                                  e
                                )
                              }
                              className={`mt-1 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-extrabold uppercase transition cursor-pointer border ${
                                lineSum.includeSundayWorking
                                  ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-2xs'
                                  : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-amber-50'
                              }`}
                              title="Toggle Sunday Working for this line"
                            >
                              <Sun className="w-3 h-3" />
                              <span>
                                {lineSum.includeSundayWorking
                                  ? `Sun ON (${lineSum.effectiveBalanceDays}d)`
                                  : `+Sun (${lineSum.effectiveBalanceDays}d)`}
                              </span>
                            </button>
                          </div>
                        </td>
                      )}

                      {/* Part no. */}
                      <td className="py-3 px-3 border-r border-slate-300 font-mono font-bold text-slate-900">
                        {row.partNo}
                      </td>

                      {/* Description & Bottleneck Warning */}
                      <td className="py-3 px-3 border-r border-slate-300 font-medium text-slate-800">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-bold">{row.description}</span>
                          {row.hasCockpitShortage && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                              <AlertTriangle className="w-3 h-3 text-rose-600" />
                              RM Shortage ({row.bottleneckComponentCode || 'Deficit'})
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Max Output / Hr */}
                      <td className="py-3 px-3 border-r border-slate-300 text-center font-mono font-bold text-slate-900 bg-sky-50/40">
                        {row.maxOutputPerHr}
                      </td>

                      {/* Master Line Efficiency & Effective Output / Hr */}
                      <td className="py-3 px-3 border-r border-slate-300 text-center font-mono bg-blue-50/30">
                        <div className="font-extrabold text-slate-900">
                          {row.effectiveOutputPerHr} /hr
                        </div>
                        <div className="text-[10px] font-bold text-blue-700">
                          ({Math.round(row.effectiveEfficiency * 100)}% Master)
                        </div>
                      </td>

                      {/* Balance Qty Available for Production */}
                      <td className="py-2 px-2 border-r border-slate-300 text-center bg-amber-50/30">
                        <input
                          type="number"
                          value={row.computedBalanceQty}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!isNaN(val)) {
                              handleUpdateBalanceQty(row.id, val);
                            }
                          }}
                          className="w-24 px-2 py-1 text-right font-mono font-bold text-xs bg-white border border-amber-300 rounded text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                      </td>

                      {/* Hrs */}
                      <td className="py-3 px-3 border-r border-slate-300 text-center font-mono font-semibold text-slate-800">
                        {row.requiredHoursSigned.toFixed(1)}
                      </td>

                      {/* shifts (Hrs / 7.5) */}
                      <td className="py-3 px-3 border-r border-slate-300 text-center font-mono font-bold text-slate-900">
                        {row.requiredShiftsSigned.toFixed(1)}
                      </td>

                      {/* days (shifts / 3) */}
                      <td className="py-3 px-3 border-r border-slate-300 text-center font-mono text-slate-700">
                        {row.requiredDaysSigned.toFixed(1)}
                      </td>

                      {/* Merged Line Required Shift */}
                      {isFirstInLine && (
                        <td
                          rowSpan={rowSpanCount}
                          className="py-3 px-3 border-r border-slate-300 text-center font-mono font-extrabold text-sm align-middle bg-sky-50/60 text-slate-900"
                        >
                          {lineSum.requiredShiftsSigned.toFixed(1)}
                        </td>
                      )}

                      {/* Merged Line Per Day Shift */}
                      {isFirstInLine && (
                        <td
                          rowSpan={rowSpanCount}
                          className={`py-3 px-3 border-r border-slate-300 text-center font-mono font-black text-base align-middle ${
                            lineSum.isRedAlert
                              ? 'bg-rose-100 text-rose-800'
                              : lineSum.utilizationLevel === 'MEDIUM'
                              ? 'bg-amber-100/70 text-amber-900'
                              : 'bg-sky-100/70 text-slate-900'
                          }`}
                        >
                          <div>{lineSum.perDayShift.toFixed(1)}</div>
                          <div className="text-[10px] font-sans font-bold opacity-75">
                            ÷ {lineSum.effectiveBalanceDays}d
                          </div>
                        </td>
                      )}

                      {/* Part Shortage Root-Cause & Communication Log Action */}
                      <td className="py-2.5 px-2.5 text-center align-middle">
                        {onOpenPartShortageAnalysis ? (
                          <button
                            type="button"
                            onClick={() => onOpenPartShortageAnalysis(row.partNo)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition cursor-pointer shadow-2xs ${
                              row.hasCockpitShortage
                                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                                : 'bg-slate-800 hover:bg-slate-700 text-white'
                            }`}
                            title="Inspect Opening Stock, Buyer Schedule, Actual MB51 Receipt, Schedule Revisions & Communication Log for this Part"
                          >
                            <FileSearch className="w-3.5 h-3.5 shrink-0" />
                            <span>Root-Cause &amp; Log</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
        <div className="bg-slate-100 rounded-2xl max-w-7xl w-full max-h-[92vh] overflow-y-auto p-4 sm:p-6 shadow-2xl border border-slate-700">
          {content}
        </div>
      </div>
    );
  }

  return content;
};
