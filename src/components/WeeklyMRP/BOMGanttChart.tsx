import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Truck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowRight,
  ShieldAlert,
  Zap,
  TrendingDown,
  Layers,
  Sparkles,
  Check,
  Sliders,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  PackageCheck,
  AlertOctagon,
  BarChart3,
  ExternalLink,
  X,
  Flame,
  GitCommit,
  ArrowRightCircle,
  Filter,
  Lock
} from 'lucide-react';
import {
  ExplodedBOMComponentSummary,
  WeekDefinition,
  VendorDeliverySchedule,
  BOMGanttTimelineResult,
  BOMGanttDaySimulation,
  StockReportItem
} from '../../types';
import { simulateBOMComponentDailyTimeline, formatGanttDate } from '../../utils/bomGanttEngine';
import { getLineItemMB52UploadDate, normalizeToISODate } from '../../utils/mb52LockEngine';

interface BOMGanttChartProps {
  component: ExplodedBOMComponentSummary;
  fgCode: string;
  fgDescription: string;
  fgTotalGrossTarget: number;
  week: WeekDefinition;
  deliverySchedules: VendorDeliverySchedule[];
  stockList?: StockReportItem[];
  openingStockDate?: string;
  onUpdateSchedule?: (updatedSchedule: VendorDeliverySchedule) => void;
  onOpenDeliveryModal?: (comp: ExplodedBOMComponentSummary, existingSched?: VendorDeliverySchedule) => void;
  onOpenDiscussModal?: (comp: ExplodedBOMComponentSummary) => void;
  compact?: boolean;
  defaultHighlightCriticalPath?: boolean;
}

export const BOMGanttChart: React.FC<BOMGanttChartProps> = ({
  component,
  fgCode,
  fgDescription,
  fgTotalGrossTarget,
  week,
  deliverySchedules,
  stockList,
  openingStockDate,
  onUpdateSchedule,
  onOpenDeliveryModal,
  onOpenDiscussModal,
  defaultHighlightCriticalPath = true
}) => {
  const [horizonDays, setHorizonDays] = useState<number>(week.daysCount || 7);
  
  // State for showing the detailed timeline track popup/drawer
  const [showTimelineTrack, setShowTimelineTrack] = useState<boolean>(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  // Visual toggle for Critical Path highlighting
  const [highlightCriticalPath, setHighlightCriticalPath] = useState<boolean>(defaultHighlightCriticalPath);

  // Determine effective stock date (MB52 upload baseline date)
  const effectiveStockDate = useMemo(() => {
    if (component.stockDate) return normalizeToISODate(component.stockDate);
    if (component.uploadDate) return normalizeToISODate(component.uploadDate);
    if (stockList && stockList.length > 0) {
      return getLineItemMB52UploadDate(component.componentCode, stockList, openingStockDate, week);
    }
    return normalizeToISODate(openingStockDate) || week.startDate;
  }, [component, stockList, openingStockDate, week]);

  // Interactive Simulation State (What-If Analysis)
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const primarySched = component.deliverySchedules[0] || deliverySchedules.find(s => s.componentCode === component.componentCode);
  
  const [simulatedDate, setSimulatedDate] = useState<string>(
    primarySched ? primarySched.expectedDeliveryDate : (week.startDate || '2026-08-08')
  );
  const [simulatedQty, setSimulatedQty] = useState<number>(
    primarySched ? primarySched.promisedQty : Math.max(500, Math.abs(component.stockDeficit) || 1000)
  );

  // Effective delivery schedules
  const effectiveDeliveries = useMemo(() => {
    if (!isSimulating) {
      return deliverySchedules;
    }
    const otherSchedules = deliverySchedules.filter(
      (s) => s.componentCode !== component.componentCode || (primarySched && s.id !== primarySched.id)
    );
    const simulatedSchedule: VendorDeliverySchedule = {
      id: primarySched ? primarySched.id : 'sim-sched-01',
      poNumber: primarySched ? primarySched.poNumber : 'SIM-PO-EXPEDITE',
      componentCode: component.componentCode,
      vendorCode: component.vendorCode,
      vendorName: component.vendorName,
      buyerName: component.buyerName,
      expectedDeliveryDate: simulatedDate,
      weekId: week.id,
      promisedQty: simulatedQty,
      deliveryStatus: 'CONFIRMED_ON_TRACK',
      notes: 'Simulated Expedited Delivery Date for Production Run'
    };
    return [...otherSchedules, simulatedSchedule];
  }, [isSimulating, deliverySchedules, component, primarySched, simulatedDate, simulatedQty, week.id]);

  // Run calculation engine with effectiveStockDate and stockList
  const timelineResult: BOMGanttTimelineResult = useMemo(() => {
    return simulateBOMComponentDailyTimeline(
      component,
      fgCode,
      fgDescription,
      fgTotalGrossTarget,
      week,
      effectiveDeliveries,
      {
        horizonDays,
        effectiveStockDate,
        stockList
      }
    );
  }, [component, fgCode, fgDescription, fgTotalGrossTarget, week, effectiveDeliveries, horizonDays, effectiveStockDate, stockList]);

  const { days, isFeasible, firstStockoutDate, criticalPath } = timelineResult;
  const isCriticalPathComp = criticalPath?.isCriticalPath ?? !isFeasible;

  // Calculate coverage percentage (guard against undefined / NaN and clamp to 0..100)
  const totalRequired = fgTotalGrossTarget * component.bomQty;
  const expectedDeliveries = component.totalScheduledInward ?? component.expectedDeliveriesTotal ?? 0;
  const coveragePercent = totalRequired > 0
    ? Math.max(0, Math.min(100, Math.round((((component.currentStock ?? 0) + expectedDeliveries) / totalRequired) * 100)))
    : 100;

  const handleDateClick = (dateStr: string) => {
    setSelectedDate(dateStr);
    setShowTimelineTrack(true);
  };

  const handleApplySimulatedSchedule = () => {
    if (!onUpdateSchedule || !primarySched) return;
    const updated: VendorDeliverySchedule = {
      ...primarySched,
      expectedDeliveryDate: simulatedDate,
      promisedQty: simulatedQty,
      notes: `Expedited arrival adjusted to meet per-day production requirement on ${simulatedDate}`
    };
    onUpdateSchedule(updated);
    setIsSimulating(false);
  };

  const selectedDaySimulation = useMemo(() => {
    if (!selectedDate) {
      const effectiveDay = days.find((d) => d.isEffectiveStockDate) || days.find((d) => !d.isFrozen) || days[0];
      return effectiveDay || null;
    }
    return days.find((d) => d.date === selectedDate) || days[0] || null;
  }, [days, selectedDate]);

  return (
    <div
      className={`bg-white border rounded-md shadow-2xs overflow-hidden text-xs font-sans transition-all ${
        highlightCriticalPath && isCriticalPathComp
          ? 'border-rose-300 ring-1 ring-rose-400/50'
          : 'border-slate-200'
      }`}
    >
      {/* 1. ULTRA-COMPACT GANTT SPREADSHEET */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left min-w-[640px]">
          {/* Calendar Header */}
          <thead>
            {/* Top Tier: Month / Week + Critical Path Toggle */}
            <tr className="bg-slate-100 text-slate-700 text-xs font-bold uppercase tracking-wider border-b border-slate-200">
              <th className="py-2.5 px-3 w-72 border-r border-slate-200">
                <div className="flex items-center justify-between">
                  <span>Component / Resource</span>
                  <span className="text-[11px] font-semibold text-slate-500">Coverage</span>
                </div>
              </th>
              <th colSpan={days.length} className="py-2.5 px-3 bg-slate-100/90">
                <div className="flex items-center justify-between px-1 flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs sm:text-sm font-bold">{week.month || 'AUG 2026'} — WEEK {week.weekNo}</span>
                    {highlightCriticalPath && isCriticalPathComp && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-black tracking-wide shadow-2xs animate-pulse">
                        <Zap className="w-3 h-3 fill-current" />
                        <span>CRITICAL PATH</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 font-normal normal-case text-xs">
                    {/* Critical Path Visual Toggle */}
                    <button
                      type="button"
                      onClick={() => setHighlightCriticalPath(!highlightCriticalPath)}
                      className={`px-2.5 py-1 rounded font-bold cursor-pointer inline-flex items-center gap-1.5 text-xs transition-all ${
                        highlightCriticalPath
                          ? 'bg-rose-600 text-white shadow-2xs ring-1 ring-rose-400'
                          : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-200'
                      }`}
                      title="Toggle highlighting of Critical Path dependencies that impact final FG delivery date"
                    >
                      <Zap className={`w-3.5 h-3.5 ${highlightCriticalPath ? 'fill-current text-amber-300' : 'text-slate-500'}`} />
                      <span>{highlightCriticalPath ? 'Critical Path Highlight: ON' : 'Highlight Critical Path'}</span>
                    </button>

                    <div className="hidden sm:flex items-center gap-3">
                      <span className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded-sm bg-emerald-600 inline-block" />
                        <span className="text-emerald-900 font-semibold">Green (OK)</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded-sm bg-rose-600 inline-block" />
                        <span className="text-rose-900 font-semibold">Red (Stockout)</span>
                      </span>
                    </div>
                  </div>
                </div>
              </th>
            </tr>

            {/* Bottom Tier: Dates */}
            <tr className="bg-slate-50 text-slate-700 text-xs border-b border-slate-200 font-semibold">
              <th className="py-2 px-3 border-r border-slate-200 font-mono text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold">{component.componentCode}</span>
                  {criticalPath && (
                    <span
                      className={`text-xs font-bold px-1.5 py-0.5 rounded ${
                        criticalPath.slackDays < 0
                          ? 'bg-rose-100 text-rose-800'
                          : criticalPath.slackDays <= 1
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                      title={criticalPath.impactOnFinalDelivery}
                    >
                      Slack: {criticalPath.slackDays}d
                    </span>
                  )}
                </div>
              </th>
              {days.map((day) => {
                const isSelected = selectedDate === day.date && showTimelineTrack;
                const isDayOnCriticalPath = highlightCriticalPath && (day.isStockout || (isCriticalPathComp && day.totalInwardToday > 0));

                return (
                  <th
                    key={day.date}
                    onClick={() => handleDateClick(day.date)}
                    className={`py-1.5 px-1 text-center border-r border-slate-200 cursor-pointer transition-colors hover:bg-indigo-50 min-w-[76px] sm:min-w-[84px] ${
                      isSelected
                        ? 'bg-indigo-100 text-indigo-900 font-bold'
                        : isDayOnCriticalPath
                        ? 'bg-rose-50/70 text-rose-950 font-bold'
                        : ''
                    }`}
                    title={`Click to inspect ${day.dayLabel} timeline track`}
                  >
                    <div className="flex items-center justify-center gap-1">
                      {isDayOnCriticalPath && (
                        <Zap className="w-2.5 h-2.5 text-rose-600 fill-current shrink-0" />
                      )}
                      <span className="font-bold text-slate-800 text-xs leading-tight">
                        {day.date.split('-')[2] || day.dayLabel.split(' ')[0]}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 font-medium uppercase leading-tight mt-0.5">
                      {day.dayOfWeek}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          {/* Compact Gantt Data Row */}
          <tbody>
            <tr
              className={`border-b border-slate-200 transition-colors h-11 ${
                highlightCriticalPath && isCriticalPathComp
                  ? 'bg-rose-50/30 hover:bg-rose-50/60'
                  : 'hover:bg-slate-50/60'
              }`}
            >
              {/* Left Column: Component Details & Coverage Pill */}
              <td className="py-2 px-3 border-r border-slate-200 align-middle">
                <div className="flex items-center justify-between gap-2">
                  <div className="truncate pr-1">
                    <div className="flex items-center gap-1.5">
                      {highlightCriticalPath && isCriticalPathComp && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-black uppercase tracking-tight shrink-0">
                          CRITICAL
                        </span>
                      )}
                      <span className="font-semibold text-slate-900 text-xs sm:text-sm truncate" title={component.componentDescription}>
                        {component.componentDescription}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {component.vendorName} • {component.bomQty} {component.uom}/FG
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-bold font-mono ${
                        coveragePercent >= 100
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : coveragePercent >= 60
                          ? 'bg-amber-100 text-amber-800 border border-amber-300'
                          : 'bg-rose-100 text-rose-800 border border-rose-300'
                      }`}
                    >
                      {coveragePercent}%
                    </span>

                    <button
                      type="button"
                      onClick={() => setShowTimelineTrack(!showTimelineTrack)}
                      className={`p-1.5 rounded cursor-pointer transition-colors ${
                        showTimelineTrack
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                      title={showTimelineTrack ? 'Hide detailed timeline track' : 'Click to show timeline track'}
                    >
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showTimelineTrack ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                </div>
              </td>

              {/* Right Gantt Date Columns: Pure Green / Red Horizontal Bar Segments */}
              {days.map((day) => {
                const isCritical = day.status === 'CRITICAL_STOPPAGE';
                const isWarning = day.status === 'WARNING';
                const isSelected = selectedDate === day.date && showTimelineTrack;
                const hasInward = day.totalInwardToday > 0;
                const isCriticalDelivery = highlightCriticalPath && isCriticalPathComp && hasInward;

                return (
                  <td
                    key={day.date}
                    onClick={() => handleDateClick(day.date)}
                    className={`py-1 px-1 border-r border-slate-200 text-center align-middle cursor-pointer relative ${
                      isSelected ? 'bg-indigo-50/60' : ''
                    }`}
                  >
                    {/* Compact Horizontal Bar Pill (Green, Red, or Frozen) */}
                    <div
                      className={`w-full h-8.5 sm:h-9 rounded flex items-center justify-center px-1.5 text-xs font-bold transition-all shadow-xs relative ${
                        day.isFrozen
                          ? 'bg-slate-700/80 hover:bg-slate-700 text-slate-200 border border-slate-600'
                          : isCritical
                          ? 'bg-rose-600 hover:bg-rose-700 text-white'
                          : isWarning
                          ? 'bg-amber-500 hover:bg-amber-600 text-white'
                          : day.isWorkingDay
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-slate-300 text-slate-700'
                      } ${
                        isSelected
                          ? 'ring-2 ring-indigo-500 ring-offset-1 z-10'
                          : highlightCriticalPath && isCritical
                          ? 'ring-2 ring-rose-500 ring-offset-1 ring-dashed animate-pulse'
                          : highlightCriticalPath && isCriticalDelivery
                          ? 'ring-2 ring-amber-400 ring-offset-1'
                          : ''
                      }`}
                      title={`${day.dayLabel}: ${
                        day.isFrozen
                          ? `Historical Pre-Upload: Calculation frozen prior to MB52 upload baseline (${effectiveStockDate || 'baseline'})`
                          : isCritical
                          ? `Critical Path Bottleneck: -${day.deficitToday} ${component.uom} deficit (Delays FG Delivery)`
                          : hasInward
                          ? `Vendor Delivery: +${day.totalInwardToday.toLocaleString()} ${component.uom} (${isCriticalDelivery ? 'Gating Task on Critical Path' : 'Safe Inward'})`
                          : `Projected Stock: ${day.endingStock} ${component.uom}`
                      } (Click to open timeline track)`}
                    >
                      {day.isFrozen ? (
                        <div className="flex items-center gap-1 text-[11px] text-slate-200">
                          <Lock className="w-3 h-3 text-slate-300" />
                          <span>FROZEN</span>
                        </div>
                      ) : hasInward ? (
                        <div className="flex items-center gap-1 truncate text-xs font-mono">
                          {isCriticalDelivery && (
                            <Zap className="w-3 h-3 text-amber-300 fill-current shrink-0" />
                          )}
                          <Truck className="w-3 h-3 shrink-0" />
                          <span>+{day.totalInwardToday.toLocaleString()}</span>
                        </div>
                      ) : isCritical ? (
                        <div className="flex items-center gap-1">
                          {highlightCriticalPath && <Zap className="w-2.5 h-2.5 fill-current shrink-0" />}
                          <span className="text-xs uppercase font-black tracking-wide">STOP</span>
                        </div>
                      ) : day.isWorkingDay ? (
                        <span className="text-xs font-semibold opacity-95">
                          {day.isEffectiveStockDate ? 'OK ★' : 'OK'}
                        </span>
                      ) : (
                        <span className="text-[11px] opacity-75 font-semibold">OFF</span>
                      )}
                    </div>
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>

      {/* 2. CRITICAL PATH DEPENDENCY IMPACT CALLOUT (Visible when Critical Path is toggled ON) */}
      {highlightCriticalPath && isCriticalPathComp && criticalPath && (
        <div className="px-3 py-2 bg-rose-50/90 border-t border-rose-200 text-rose-950 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2">
            <span className="p-1 rounded bg-rose-600 text-white shrink-0">
              <Zap className="w-3.5 h-3.5 fill-current" />
            </span>
            <div>
              <span className="font-bold text-rose-900 block leading-tight">
                Critical Path Dependency Impact on Final FG Delivery:
              </span>
              <span className="text-rose-800 text-[10px]">
                {criticalPath.impactOnFinalDelivery}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[10px]">
            {criticalPath.delayInFgDays > 0 ? (
              <span className="px-2 py-0.5 rounded bg-rose-200 text-rose-900 font-bold border border-rose-300">
                🚨 FG Delay: +{criticalPath.delayInFgDays} Day(s)
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-900 font-bold border border-amber-300">
                ⚠️ Tight Slack: {criticalPath.slackDays}d Float
              </span>
            )}

            <button
              type="button"
              onClick={() => setIsSimulating(true)}
              className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded font-bold cursor-pointer inline-flex items-center gap-1 shadow-2xs"
            >
              <Sliders className="w-2.5 h-2.5" />
              <span>Simulate Expedite to Clear Critical Path</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. SLIM FOOTER BAR: Verdict & Quick Action Buttons */}
      <div className="px-2.5 py-1.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5">
          {isFeasible ? (
            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Gantt status is Green: Continuous production guaranteed.</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
              <AlertOctagon className="w-3.5 h-3.5 text-rose-600 animate-pulse" />
              <span>Red stockout on {formatGanttDate(firstStockoutDate || '').label}: Vendor arrival delayed.</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsSimulating(!isSimulating)}
            className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer inline-flex items-center gap-1 transition-all ${
              isSimulating
                ? 'bg-amber-500 text-white border-amber-600'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            <Sliders className="w-2.5 h-2.5" />
            <span>{isSimulating ? 'Close Simulator' : 'What-If Expedite'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTimelineTrack(!showTimelineTrack)}
            className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer inline-flex items-center gap-0.5"
          >
            <span>{showTimelineTrack ? 'Hide Timeline Track ▲' : 'Click to View Timeline Track ▼'}</span>
          </button>
        </div>
      </div>

      {/* 4. INTERACTIVE WHAT-IF SIMULATOR */}
      {isSimulating && (
        <div className="bg-amber-50/90 border-t border-amber-200 p-2 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="font-semibold text-amber-900 text-[11px]">Expedite PO Date:</span>
            <input
              type="date"
              value={simulatedDate}
              onChange={(e) => setSimulatedDate(e.target.value)}
              className="bg-white border border-amber-300 rounded px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-900"
            />
            <input
              type="number"
              value={simulatedQty}
              onChange={(e) => setSimulatedQty(Number(e.target.value))}
              step={50}
              className="bg-white border border-amber-300 rounded px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-900 w-20"
              title="Promised quantity"
            />
            <span className="text-[10px] text-amber-800">
              (Target date to eliminate critical path: <strong>{firstStockoutDate || week.startDate}</strong>)
            </span>
          </div>

          <div className="flex items-center gap-2">
            {onUpdateSchedule && primarySched && (
              <button
                type="button"
                onClick={handleApplySimulatedSchedule}
                className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold text-[11px] cursor-pointer inline-flex items-center gap-1 shadow-2xs"
              >
                <Check className="w-3 h-3" />
                <span>Save to ERP</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSimulatedDate(primarySched ? primarySched.expectedDeliveryDate : (week.startDate || '2026-08-08'));
                setSimulatedQty(primarySched ? primarySched.promisedQty : 1000);
                setIsSimulating(false);
              }}
              className="px-2 py-0.5 bg-white text-amber-900 border border-amber-300 rounded text-[11px] cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>
      )}

      {/* 5. EXPANDABLE DETAILED TIMELINE TRACK */}
      {showTimelineTrack && (
        <div
          data-niyojan-keep-visible="true"
          className="p-4 bg-slate-900 text-white border-t border-slate-700 space-y-3.5"
        >
          {/* Header of Timeline Track */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-sm">
            <div className="flex items-center gap-2.5">
              <BarChart3 className="w-4 h-4 text-indigo-400" />
              <span className="font-bold text-slate-100 text-sm sm:text-base">
                Timeline Track Analysis: {component.componentCode} ({component.componentDescription})
              </span>
              {isCriticalPathComp && (
                <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-bold">
                  ⚡ Critical Path Task
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowTimelineTrack(false)}
              className="text-slate-400 hover:text-white cursor-pointer p-1 rounded hover:bg-slate-800 transition-colors"
              title="Close timeline track"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Selected Date Metric Cards */}
          {selectedDaySimulation && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-1">
                    <span>1. Opening Inventory:</span>
                    {selectedDaySimulation.isEffectiveStockDate ? (
                      <span className="px-1.5 py-0.5 rounded bg-teal-900 text-teal-300 text-[10px] font-bold">MB52 Baseline</span>
                    ) : !selectedDaySimulation.isFrozen ? (
                      <span className="px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800/60 text-[10px] font-bold">Carried Forward</span>
                    ) : null}
                  </div>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span
                      className={`text-sm sm:text-base font-bold ${
                        selectedDaySimulation.isFrozen
                          ? 'text-slate-400'
                          : selectedDaySimulation.openingStock < 0
                          ? 'text-rose-400'
                          : 'text-white'
                      }`}
                    >
                      {selectedDaySimulation.isFrozen
                        ? 'Frozen'
                        : `${selectedDaySimulation.openingStock.toLocaleString()} ${component.uom}`}
                    </span>
                    {!selectedDaySimulation.isFrozen &&
                      selectedDaySimulation.isEffectiveStockDate &&
                      component.inQualityInsp &&
                      component.inQualityInsp > 0 && (
                        <span className="text-xs text-teal-400 font-sans font-normal" title="Unrestricted Stock + In-Quality Inspection">
                          ({component.unrestrictedStock?.toLocaleString() || (component.totalPhysicalStock - component.inQualityInsp).toLocaleString()} + {component.inQualityInsp.toLocaleString()} QI)
                        </span>
                      )}
                  </div>
                </div>
                <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
                  <span className="text-slate-400 block text-xs font-semibold mb-1">2. Vendor Deliveries:</span>
                  <span className={`text-sm sm:text-base font-bold ${selectedDaySimulation.isFrozen ? 'text-slate-400' : 'text-emerald-400'}`}>
                    {selectedDaySimulation.isFrozen
                      ? 'Frozen'
                      : `+${selectedDaySimulation.totalInwardToday.toLocaleString()} ${component.uom}`}
                  </span>
                </div>
                <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
                  <span className="text-slate-400 block text-xs font-semibold mb-1">3. Production Consumption:</span>
                  <span className={`text-sm sm:text-base font-bold ${selectedDaySimulation.isFrozen ? 'text-slate-400' : 'text-rose-300'}`}>
                    {selectedDaySimulation.isFrozen
                      ? 'Frozen'
                      : `-${selectedDaySimulation.dailyReq.toLocaleString()} ${component.uom}`}
                  </span>
                </div>
                <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
                  <span className="text-slate-400 block text-xs font-semibold mb-1">4. Projected Ending Balance:</span>
                  <span
                    className={`text-sm sm:text-base font-bold ${
                      selectedDaySimulation.isFrozen
                        ? 'text-slate-400'
                        : selectedDaySimulation.endingStock < 0
                        ? 'text-rose-400 font-black'
                        : 'text-emerald-400'
                    }`}
                  >
                    {selectedDaySimulation.isFrozen
                      ? 'Frozen'
                      : `${selectedDaySimulation.endingStock > 0 ? '+' : ''}${selectedDaySimulation.endingStock.toLocaleString()} ${component.uom}`}
                  </span>
                </div>
              </div>
              {effectiveStockDate && days.some((d) => d.isFrozen) && (
                <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-800/90 rounded-lg text-xs text-teal-300 border border-teal-800/50">
                  <Lock className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                  <span>
                    New opening stock ({days.find((d) => d.isEffectiveStockDate)?.openingStock.toLocaleString() || '3,000'} {component.uom}) is effective from <strong>{days.find((d) => d.isEffectiveStockDate)?.dayLabel || effectiveStockDate}</strong>. All previous calculations are frozen.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Full Week Timeline Table */}
          <div className="overflow-x-auto rounded-lg border border-slate-700">
            <table
              data-niyojan-no-sort="true"
              className="w-full text-xs font-mono border-collapse min-w-[640px]"
            >
              <thead>
                <tr className="bg-slate-800 text-white text-center text-xs font-bold border-b border-slate-700">
                  <th className="py-2.5 px-3 text-left w-44 font-sans bg-slate-800 text-white font-bold">
                    Track Metric
                  </th>
                  {days.map((d) => (
                    <th
                      key={d.date}
                      className="py-2.5 px-2 border-l border-slate-700 bg-slate-800 text-white font-bold"
                    >
                      <div className="text-white font-bold">{d.dayLabel}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-center">
                {/* Line Status */}
                <tr>
                  <td className="py-2.5 px-3 text-left font-sans text-slate-300 bg-slate-800/60 font-semibold">
                    Line Status
                  </td>
                  {days.map((d) => (
                    <td key={d.date} className="py-2 px-2 border-l border-slate-800">
                      <span
                        className={`inline-block px-2 py-1 rounded text-xs font-bold ${
                          d.isFrozen
                            ? 'bg-slate-700 text-slate-300 border border-slate-600'
                            : d.status === 'CRITICAL_STOPPAGE'
                            ? 'bg-rose-600 text-white'
                            : d.isWorkingDay
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-700 text-slate-400'
                        }`}
                      >
                        {d.isFrozen ? 'FROZEN' : d.status === 'CRITICAL_STOPPAGE' ? 'HALTED' : d.isWorkingDay ? 'RUNNING' : 'OFF'}
                      </span>
                    </td>
                  ))}
                </tr>

                {/* 1. Opening Stock (NEW ROW ABOVE VENDOR ARRIVALS) */}
                <tr>
                  <td className="py-2.5 px-3 text-left font-sans text-slate-300 bg-slate-800/60 font-semibold">
                    Opening Stock
                  </td>
                  {days.map((d) => (
                    <td
                      key={d.date}
                      className={`py-2 px-2 border-l border-slate-800 font-bold text-xs ${
                        d.isFrozen
                          ? 'text-slate-500'
                          : d.isEffectiveStockDate
                          ? 'text-teal-300 bg-teal-950/60'
                          : 'text-slate-200'
                      }`}
                    >
                      {d.isFrozen ? (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Lock className="w-3 h-3" />
                          <span>Frozen</span>
                        </span>
                      ) : (
                        <span>
                          {d.openingStock.toLocaleString()}
                          {d.isEffectiveStockDate && (
                            <span className="ml-1 text-[10px] text-teal-400 font-normal" title={`MB52 Opening Stock baseline takes effect on ${d.dayLabel}`}>★</span>
                          )}
                        </span>
                      )}
                    </td>
                  ))}
                </tr>

                {/* 2. Inward Arrival */}
                <tr>
                  <td className="py-2.5 px-3 text-left font-sans text-slate-300 bg-slate-800/60">
                    Vendor Arrivals
                  </td>
                  {days.map((d) => (
                    <td key={d.date} className="py-2 px-2 border-l border-slate-800 text-emerald-400 font-bold text-xs">
                      {d.isFrozen ? (
                        <span className="text-slate-500 text-xs">Frozen</span>
                      ) : d.totalInwardToday > 0 ? (
                        `+${d.totalInwardToday.toLocaleString()}`
                      ) : (
                        '—'
                      )}
                    </td>
                  ))}
                </tr>

                {/* 3. Consumption */}
                <tr>
                  <td className="py-2.5 px-3 text-left font-sans text-slate-300 bg-slate-800/60">
                    Daily Burn Req
                  </td>
                  {days.map((d) => (
                    <td key={d.date} className="py-2 px-2 border-l border-slate-800 text-rose-300 text-xs">
                      {d.isFrozen ? (
                        <span className="text-slate-500 text-xs">Frozen</span>
                      ) : d.dailyReq > 0 ? (
                        `-${d.dailyReq.toLocaleString()}`
                      ) : (
                        '—'
                      )}
                    </td>
                  ))}
                </tr>

                {/* 4. Ending Balance */}
                <tr>
                  <td className="py-2.5 px-3 text-left font-sans text-slate-300 bg-slate-800/60 font-semibold">
                    Projected Stock
                  </td>
                  {days.map((d) => (
                    <td
                      key={d.date}
                      className={`py-2 px-2 border-l border-slate-800 font-bold text-xs ${
                        d.isFrozen
                          ? 'text-slate-500'
                          : d.endingStock < 0
                          ? 'text-rose-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {d.isFrozen ? (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Lock className="w-3 h-3" />
                          <span>Frozen</span>
                        </span>
                      ) : (
                        d.endingStock.toLocaleString()
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Multi-Component Compact Master Gantt Table
 * Displays all components of a Finished Good in one unified compact spreadsheet sheet,
 * featuring Critical Path highlights, Slack calculation, and dependency impact indicators.
 */
interface MultiComponentMasterGanttProps {
  fgCode: string;
  fgDescription: string;
  fgTotalGrossTarget: number;
  week: WeekDefinition;
  allMonthWeeks?: WeekDefinition[];
  components: ExplodedBOMComponentSummary[];
  deliverySchedules: VendorDeliverySchedule[];
  stockList?: StockReportItem[];
  openingStockDate?: string;
  onUpdateSchedule?: (updatedSchedule: VendorDeliverySchedule) => void;
  defaultHighlightCriticalPath?: boolean;
  defaultFilterCriticalOnly?: boolean;
  defaultBalanceMonthMode?: boolean;
}

export const MultiComponentMasterGantt: React.FC<MultiComponentMasterGanttProps> = ({
  fgCode,
  fgDescription,
  fgTotalGrossTarget,
  week,
  allMonthWeeks,
  components,
  deliverySchedules,
  stockList,
  openingStockDate,
  onUpdateSchedule,
  defaultHighlightCriticalPath = true,
  defaultFilterCriticalOnly = true,
  defaultBalanceMonthMode = false
}) => {
  const [selectedCompId, setSelectedCompId] = useState<string | null>(null);
  const [highlightCriticalPath, setHighlightCriticalPath] = useState<boolean>(defaultHighlightCriticalPath);
  const [filterCriticalOnly, setFilterCriticalOnly] = useState<boolean>(defaultFilterCriticalOnly);
  const [isBalanceMonthMode, setIsBalanceMonthMode] = useState<boolean>(defaultBalanceMonthMode);

  // Determine effective MB52 upload baseline date and month-end date for Balance Month View
  const effectiveBaselineDate = useMemo(() => {
    const raw =
      (stockList && stockList.length > 0
        ? getLineItemMB52UploadDate(components[0]?.componentCode || '', stockList, openingStockDate, week)
        : openingStockDate) || week.startDate;
    return normalizeToISODate(raw) || week.startDate;
  }, [components, stockList, openingStockDate, week]);

  const monthEndDate = useMemo(() => {
    if (allMonthWeeks && allMonthWeeks.length > 0) {
      const sorted = [...allMonthWeeks].sort((a, b) => a.weekNo - b.weekNo);
      return sorted[sorted.length - 1].endDate;
    }
    const monthPrefix = (week.month || week.startDate.slice(0, 7));
    if (monthPrefix === '2026-08') return '2026-08-31';
    if (monthPrefix === '2026-07') return '2026-07-31';
    if (monthPrefix === '2026-09') return '2026-09-30';
    return week.endDate;
  }, [allMonthWeeks, week]);

  const activeSimulationWeek: WeekDefinition = useMemo(() => {
    if (!isBalanceMonthMode) return week;
    const start = effectiveBaselineDate < monthEndDate ? effectiveBaselineDate : week.startDate;
    const sDate = new Date(`${start}T00:00:00`);
    const eDate = new Date(`${monthEndDate}T00:00:00`);
    const diffDays = Math.max(1, Math.round((eDate.getTime() - sDate.getTime()) / (1000 * 60 * 60 * 24)) + 1);
    return {
      ...week,
      id: `${week.id}-balance-month`,
      weekLabel: `Balance Month (${start} to ${monthEndDate})`,
      startDate: start,
      endDate: monthEndDate,
      daysCount: diffDays,
      workingDays: Math.max(1, Math.round((diffDays * 6) / 7))
    };
  }, [isBalanceMonthMode, week, effectiveBaselineDate, monthEndDate]);

  // Pre-calculate simulation for each component
  const evaluatedComponents = useMemo(() => {
    return components.map((comp) => {
      const compEffectiveDate =
        comp.stockDate ||
        comp.uploadDate ||
        (stockList && stockList.length > 0
          ? getLineItemMB52UploadDate(comp.componentCode, stockList, openingStockDate)
          : openingStockDate);

      const sim = simulateBOMComponentDailyTimeline(
        comp,
        fgCode,
        fgDescription,
        fgTotalGrossTarget,
        activeSimulationWeek,
        deliverySchedules,
        {
          horizonDays: activeSimulationWeek.daysCount || 7,
          effectiveStockDate: compEffectiveDate ? normalizeToISODate(compEffectiveDate) : undefined,
          stockList,
          monthWeeks: allMonthWeeks
        }
      );
      const totalRequired = fgTotalGrossTarget * comp.bomQty;
      const expectedDeliveries = comp.totalScheduledInward ?? comp.expectedDeliveriesTotal ?? 0;
      const coveragePercent =
        totalRequired > 0
          ? Math.max(
              0,
              Math.min(100, Math.round((((comp.currentStock ?? 0) + expectedDeliveries) / totalRequired) * 100))
            )
          : 100;

      const isCriticalPath =
        (sim.criticalPath?.isCriticalPath ?? !sim.isFeasible) ||
        comp.stockDeficit < 0 ||
        comp.scheduleHealth === 'INADEQUATE' ||
        comp.scheduleHealth === 'CRITICAL_NO_DELIVERY';

      return {
        comp,
        sim,
        coveragePercent,
        isCriticalPath,
        slackDays: sim.criticalPath?.slackDays ?? (sim.isFeasible ? 3 : -1),
        impact: sim.criticalPath?.impactOnFinalDelivery || ''
      };
    });
  }, [
    components,
    fgCode,
    fgDescription,
    fgTotalGrossTarget,
    activeSimulationWeek,
    deliverySchedules,
    stockList,
    openingStockDate,
    allMonthWeeks
  ]);

  // Critical path summary for Finished Good
  const criticalCount = evaluatedComponents.filter((c) => c.isCriticalPath).length;
  const maxDelayDays = Math.max(0, ...evaluatedComponents.map((c) => c.sim.criticalPath?.delayInFgDays || 0));
  const bottleneckItem = evaluatedComponents.find(
    (c) => (c.sim.criticalPath?.delayInFgDays || 0) === maxDelayDays && maxDelayDays > 0
  );

  const displayList = useMemo(() => {
    const filtered =
      filterCriticalOnly && criticalCount > 0
        ? evaluatedComponents.filter((c) => c.isCriticalPath)
        : evaluatedComponents;
    return [...filtered].sort((a, b) => {
      if (a.isCriticalPath !== b.isCriticalPath) return a.isCriticalPath ? -1 : 1;
      if (a.slackDays !== b.slackDays) return a.slackDays - b.slackDays;
      if (a.coveragePercent !== b.coveragePercent) return a.coveragePercent - b.coveragePercent;
      const dateA =
        a.sim.firstStockoutDate ||
        a.comp.deliverySchedules[0]?.expectedDeliveryDate ||
        '9999-12-31';
      const dateB =
        b.sim.firstStockoutDate ||
        b.comp.deliverySchedules[0]?.expectedDeliveryDate ||
        '9999-12-31';
      return dateA.localeCompare(dateB);
    });
  }, [evaluatedComponents, filterCriticalOnly, criticalCount]);

  const daysHeader = evaluatedComponents[0]?.sim.days || [];

  return (
    <div
      className={`bg-white border rounded-md shadow-2xs overflow-hidden text-xs font-sans transition-all ${
        highlightCriticalPath && criticalCount > 0
          ? 'border-rose-300 ring-1 ring-rose-400/40'
          : 'border-slate-200'
      }`}
    >
      {/* Top Banner: Compact Critical Path & Horizon Bar */}
      <div className="bg-slate-900 text-white px-2.5 py-1.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="p-1 rounded bg-rose-600 text-white flex items-center justify-center">
            <Zap className="w-3 h-3 fill-current" />
          </span>
          <span className="font-bold text-white">Compact Gantt Matrix</span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
              criticalCount > 0 ? 'bg-rose-500 text-white' : 'bg-emerald-600 text-white'
            }`}
          >
            {criticalCount > 0 ? `${criticalCount} Critical Bottlenecks` : 'All Dependencies On-Track'}
          </span>
          {criticalCount > 0 && bottleneckItem && (
            <span className="text-slate-300 text-[10px] hidden xl:inline">
              • Delay Risk: <strong className="text-rose-300">+{maxDelayDays}d</strong> ({bottleneckItem.comp.componentDescription})
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[11px] flex-wrap">
          {/* Horizon Toggle: Week View vs Balance Month from MB52 Upload */}
          <div className="inline-flex rounded bg-slate-800 p-0.5 border border-slate-700">
            <button
              type="button"
              onClick={() => setIsBalanceMonthMode(false)}
              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${
                !isBalanceMonthMode ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Week {week.weekNo} ({week.daysCount}d)
            </button>
            <button
              type="button"
              onClick={() => setIsBalanceMonthMode(true)}
              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${
                isBalanceMonthMode ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
              title={`Show complete balance month daily timeline from MB52 upload date (${effectiveBaselineDate}) to ${monthEndDate}`}
            >
              Balance Month (MB52 {effectiveBaselineDate.slice(5)} → {monthEndDate.slice(5)})
            </button>
          </div>

          {/* Filter Critical Only (Default ON when criticalCount > 0) */}
          {criticalCount > 0 && (
            <button
              type="button"
              onClick={() => setFilterCriticalOnly(!filterCriticalOnly)}
              className={`px-2 py-0.5 rounded font-semibold cursor-pointer inline-flex items-center gap-1 border transition-colors text-[10px] ${
                filterCriticalOnly
                  ? 'bg-rose-600 text-white border-rose-500'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <Filter className="w-3 h-3" />
              <span>
                {filterCriticalOnly
                  ? `Critical Rows (${criticalCount}/${evaluatedComponents.length}) — Show All`
                  : `Critical Only (${criticalCount})`}
              </span>
            </button>
          )}

          {/* Toggle Critical Path Highlight */}
          <button
            type="button"
            onClick={() => setHighlightCriticalPath(!highlightCriticalPath)}
            className={`px-2 py-0.5 rounded font-bold cursor-pointer inline-flex items-center gap-1 transition-all text-[10px] ${
              highlightCriticalPath
                ? 'bg-amber-400 text-slate-950'
                : 'bg-slate-800 text-slate-300 border border-slate-700'
            }`}
          >
            <Zap className="w-3 h-3 fill-current" />
            <span>Critical Path: {highlightCriticalPath ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      </div>

      {/* Dense Spreadsheet Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left min-w-[680px]">
          <thead>
            {/* Header Tier 1: Horizon & Legend */}
            <tr className="bg-slate-100 text-slate-700 text-[11px] font-bold uppercase tracking-wider border-b border-slate-200">
              <th className="py-1.5 px-2.5 w-64 border-r border-slate-200 sticky left-0 bg-slate-100 z-10">
                <div className="flex items-center justify-between">
                  <span>BOM Component ({displayList.length})</span>
                  <span className="text-[10px] font-semibold text-slate-500">MB52 / Cov</span>
                </div>
              </th>
              <th colSpan={daysHeader.length} className="py-1.5 px-2.5 bg-slate-100/90">
                <div className="flex items-center justify-between px-1 flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold">
                      {isBalanceMonthMode
                        ? `COMPLETE BALANCE MONTH PLAN FROM MB52 UPLOAD (${effectiveBaselineDate} TO ${monthEndDate} • ${daysHeader.length} DAYS)`
                        : `${week.month || 'AUG 2026'} — WEEK ${week.weekNo} (${week.startDate} to ${week.endDate})`}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 font-normal normal-case text-[10px]">
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                      <span className="text-emerald-900 font-semibold">OK</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-rose-600 inline-block" />
                      <span className="text-rose-900 font-semibold">Deficit (STOP)</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 border border-amber-600 inline-block" />
                      <span className="text-amber-900 font-bold">Inward PO</span>
                    </span>
                  </div>
                </div>
              </th>
            </tr>

            {/* Header Tier 2: Dates */}
            <tr className="bg-slate-50 text-slate-700 text-[10px] border-b border-slate-200 font-semibold">
              <th className="py-1 px-2.5 border-r border-slate-200 font-mono text-[10px] sticky left-0 bg-slate-50 z-10">
                {fgCode} • MB52 Base: {effectiveBaselineDate}
              </th>
              {daysHeader.map((day) => (
                <th
                  key={day.date}
                  className={`py-1 px-0.5 text-center border-r border-slate-200 ${
                    isBalanceMonthMode ? 'min-w-[44px]' : 'min-w-[68px]'
                  } ${day.isEffectiveStockDate ? 'bg-blue-100/80 text-blue-950' : ''}`}
                  title={day.isEffectiveStockDate ? `MB52 Stock Upload Baseline Date (${day.date})` : day.dayLabel}
                >
                  <div className="font-bold text-slate-800 text-[10px] leading-tight">
                    {day.date.split('-')[2] || day.dayLabel.split(' ')[0]}
                    {day.isEffectiveStockDate ? '★' : ''}
                  </div>
                  <div className="text-[9px] text-slate-500 font-medium uppercase leading-none">
                    {day.dayOfWeek.slice(0, 2)}
                  </div>
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {displayList.map(({ comp, sim, coveragePercent, isCriticalPath, slackDays, impact }) => {
              const isSelected = selectedCompId === comp.id;

              return (
                <React.Fragment key={comp.id}>
                  <tr
                    onClick={() => setSelectedCompId(isSelected ? null : comp.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-indigo-50/60'
                        : highlightCriticalPath && isCriticalPath
                        ? 'bg-rose-50/40 hover:bg-rose-50/70 border-l-3 border-l-rose-600'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    {/* Component Info */}
                    <td className="py-1 px-2 border-r border-slate-200 align-middle sticky left-0 bg-white z-10">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="truncate pr-1">
                          <div className="flex items-center gap-1">
                            {highlightCriticalPath && isCriticalPath && (
                              <span className="px-1 py-0.2 rounded bg-rose-600 text-white text-[9px] font-black uppercase tracking-tight shrink-0">
                                CRIT
                              </span>
                            )}
                            <span className="font-semibold text-slate-900 text-[11px] truncate" title={comp.componentDescription}>
                              {comp.componentDescription}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 truncate font-mono">
                            {comp.componentCode} • {comp.bomQty} {comp.uom} • Stk: {(comp.currentStock ?? 0).toLocaleString()}
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center gap-1">
                          <span
                            className={`px-1 py-0.2 rounded text-[10px] font-bold font-mono ${
                              slackDays < 0
                                ? 'bg-rose-600 text-white'
                                : slackDays <= 1
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                            title={impact}
                          >
                            {slackDays < 0 ? `${slackDays}d` : `+${slackDays}d`}
                          </span>

                          <span
                            className={`px-1 py-0.2 rounded text-[10px] font-bold font-mono ${
                              coveragePercent >= 100
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : coveragePercent >= 60
                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                : 'bg-rose-100 text-rose-800 border border-rose-300'
                            }`}
                          >
                            {coveragePercent}%
                          </span>
                          <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${isSelected ? 'rotate-180 text-indigo-600' : ''}`} />
                        </div>
                      </div>
                    </td>

                    {/* Date Grid Cells (Green / Red Horizontal Bars) */}
                    {sim.days.map((day) => {
                      const isCritical = day.status === 'CRITICAL_STOPPAGE';
                      const isWarning = day.status === 'WARNING';
                      const hasInward = day.totalInwardToday > 0;
                      const isCriticalDelivery = highlightCriticalPath && isCriticalPath && hasInward;

                      return (
                        <td
                          key={day.date}
                          className="py-0.5 px-0.5 border-r border-slate-200 text-center align-middle"
                        >
                          <div
                            className={`w-full ${
                              isBalanceMonthMode ? 'h-6 text-[9px]' : 'h-7 text-[10px]'
                            } rounded-xs flex items-center justify-center px-0.5 font-bold transition-all relative ${
                              day.isFrozen
                                ? 'bg-slate-700/80 text-slate-200'
                                : isCritical
                                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                : isWarning
                                ? 'bg-amber-500 hover:bg-amber-600 text-white'
                                : day.isWorkingDay
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                : 'bg-slate-200 text-slate-600'
                            } ${
                              highlightCriticalPath && isCriticalDelivery
                                ? 'ring-1 ring-amber-400'
                                : ''
                            }`}
                            title={`${comp.componentCode} on ${day.dayLabel}: ${
                              day.isFrozen
                                ? `Locked prior to MB52 upload (${effectiveBaselineDate})`
                                : isCritical
                                ? `Deficit: -${day.deficitToday.toLocaleString()} ${comp.uom} | End Stock: ${day.endingStock.toLocaleString()}`
                                : hasInward
                                ? `Inward Arrival: +${day.totalInwardToday.toLocaleString()} ${comp.uom} | End Stock: ${day.endingStock.toLocaleString()}`
                                : `Projected Stock: ${day.endingStock.toLocaleString()} ${comp.uom} (Burn: -${day.dailyReq.toLocaleString()})`
                            }`}
                          >
                            {day.isFrozen ? (
                              <span className="text-[9px] opacity-80">LOCK</span>
                            ) : hasInward ? (
                              <span className="flex items-center gap-0.5 truncate font-mono">
                                <Truck className="w-2.5 h-2.5 shrink-0" />
                                <span>+{isBalanceMonthMode && day.totalInwardToday >= 1000 ? `${(day.totalInwardToday / 1000).toFixed(1)}k` : day.totalInwardToday}</span>
                              </span>
                            ) : isCritical ? (
                              <span className="uppercase font-black tracking-tight">
                                {isBalanceMonthMode ? `-${day.deficitToday >= 1000 ? `${(day.deficitToday / 1000).toFixed(1)}k` : day.deficitToday}` : 'STOP'}
                              </span>
                            ) : day.isWorkingDay ? (
                              <span className="opacity-95 font-mono">
                                {isBalanceMonthMode
                                  ? day.endingStock >= 1000
                                    ? `${(day.endingStock / 1000).toFixed(1)}k`
                                    : day.endingStock
                                  : 'OK'}
                              </span>
                            ) : (
                              <span className="text-[9px] opacity-70">OFF</span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>

                  {/* Inline Timeline Track Drilldown if clicked */}
                  {isSelected && (
                    <tr className="bg-slate-900 text-white">
                      <td colSpan={daysHeader.length + 1} className="p-2">
                        <BOMGanttChart
                          component={comp}
                          fgCode={fgCode}
                          fgDescription={fgDescription}
                          fgTotalGrossTarget={fgTotalGrossTarget}
                          week={activeSimulationWeek}
                          deliverySchedules={deliverySchedules}
                          stockList={stockList}
                          openingStockDate={openingStockDate}
                          onUpdateSchedule={onUpdateSchedule}
                          defaultHighlightCriticalPath={highlightCriticalPath}
                        />
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
