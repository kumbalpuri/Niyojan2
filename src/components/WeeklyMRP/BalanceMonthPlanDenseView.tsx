import React, { useState, useMemo } from 'react';
import {
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Truck,
  Zap,
  Filter,
  Layers,
  Factory,
  ChevronDown,
  ChevronRight,
  Lock
} from 'lucide-react';
import {
  FGWeekProductionCockpitItem,
  WeekDefinition,
  VendorDeliverySchedule,
  StockReportItem,
  ExplodedBOMComponentSummary
} from '../../types';
import { simulateBOMComponentDailyTimeline, getDatesInRange, formatGanttDate } from '../../utils/bomGanttEngine';
import { getLineItemMB52UploadDate, normalizeToISODate } from '../../utils/mb52LockEngine';
import {
  resolveMonthMB52UploadDate,
  getActiveMonthWeeks,
  formatShortMB52Date
} from '../../utils/weeklyMrpEngine';
import { BOMGanttChart } from './BOMGanttChart';

interface BalanceMonthPlanDenseViewProps {
  cockpitItems: FGWeekProductionCockpitItem[];
  monthWeeks: WeekDefinition[];
  selectedMonth: string;
  openingStockDate?: string;
  stockList: StockReportItem[];
  vendorDeliverySchedules: VendorDeliverySchedule[];
  onUpdateSchedule?: (updatedSchedule: VendorDeliverySchedule) => void;
  defaultCriticalOnly?: boolean;
}

export const BalanceMonthPlanDenseView: React.FC<BalanceMonthPlanDenseViewProps> = ({
  cockpitItems,
  monthWeeks,
  selectedMonth,
  openingStockDate,
  stockList,
  vendorDeliverySchedules,
  onUpdateSchedule,
  defaultCriticalOnly = true
}) => {
  const [subMode, setSubMode] = useState<'DENSE_DAILY_GANTT' | 'COMPLETE_MONTH_SUMMARY'>('DENSE_DAILY_GANTT');
  const [criticalOnly, setCriticalOnly] = useState<boolean>(defaultCriticalOnly);
  const [expandedCompId, setExpandedCompId] = useState<string | null>(null);

  // Determine effective MB52 upload baseline date and month boundaries
  const sortedWeeks = useMemo(() => {
    return [...monthWeeks].sort((a, b) => a.weekNo - b.weekNo);
  }, [monthWeeks]);

  const monthStartDate = sortedWeeks[0]?.startDate || `${selectedMonth}-01`;
  const monthEndDate = sortedWeeks[sortedWeeks.length - 1]?.endDate || `${selectedMonth}-31`;

  const effectiveMb52Date = useMemo(() => {
    const resolved = resolveMonthMB52UploadDate(stockList, selectedMonth, openingStockDate);
    if (resolved >= monthStartDate && resolved <= monthEndDate) {
      return resolved;
    }
    return `${selectedMonth}-08`;
  }, [stockList, openingStockDate, selectedMonth, monthStartDate, monthEndDate]);

  const formattedMb52Date = useMemo(
    () => formatShortMB52Date(effectiveMb52Date),
    [effectiveMb52Date]
  );

  const activeSortedWeeks = useMemo(
    () => getActiveMonthWeeks(sortedWeeks, selectedMonth, effectiveMb52Date),
    [sortedWeeks, selectedMonth, effectiveMb52Date]
  );

  // All balance dates from MB52 Upload Date through Month End
  const balanceDates = useMemo(() => {
    return getDatesInRange(effectiveMb52Date, monthEndDate);
  }, [effectiveMb52Date, monthEndDate]);

  const balanceWorkingDaysCount = useMemo(() => {
    return balanceDates.filter((d) => formatGanttDate(d).weekday !== 'Sun').length || 1;
  }, [balanceDates]);

  // Synthetic week definition spanning from MB52 Upload Date to Month End
  const balanceMonthSpanWeek: WeekDefinition = useMemo(() => {
    return {
      id: `bal-month-${selectedMonth}`,
      month: selectedMonth,
      weekNo: 0,
      weekLabel: `Balance Month (${effectiveMb52Date} to ${monthEndDate})`,
      startDate: effectiveMb52Date,
      endDate: monthEndDate,
      daysCount: balanceDates.length,
      workingDays: balanceWorkingDaysCount
    };
  }, [selectedMonth, effectiveMb52Date, monthEndDate, balanceDates.length, balanceWorkingDaysCount]);

  // Group balanceDates by week bucket for top column group headers
  const weekColumnSpans = useMemo(() => {
    const groups: { weekNo: number; label: string; count: number }[] = [];
    balanceDates.forEach((d) => {
      const matchedWeek = sortedWeeks.find((w) => d >= w.startDate && d <= w.endDate);
      const wkNo = matchedWeek ? matchedWeek.weekNo : 4;
      const wkLabel = matchedWeek
        ? `W${matchedWeek.weekNo} (${matchedWeek.startDate.slice(8)}-${matchedWeek.endDate.slice(8)})`
        : `W${wkNo}`;
      const last = groups[groups.length - 1];
      if (last && last.weekNo === wkNo) {
        last.count += 1;
      } else {
        groups.push({ weekNo: wkNo, label: wkLabel, count: 1 });
      }
    });
    return groups;
  }, [balanceDates, sortedWeeks]);

  // Precompute FG + Component Balance Month Trajectories from MB52 Upload Date to Month End
  const evaluatedFGs = useMemo(() => {
    return cockpitItems.map((fg) => {
      const totalMonthTarget =
        fg.monthlyTarget || fg.allWeeksDetail.reduce((sum, w) => sum + w.planTarget, 0) || 0;
      const actualProducedToDate =
        fg.priorWeeksBreakdown.reduce((sum, w) => sum + w.actualProd, 0) + (fg.currentWeekActualProd || 0);
      const fgStockItem = stockList.find((s) => s.partNumber === fg.fgCode);
      const fgMb52OpeningStock = fgStockItem
        ? (fgStockItem.unrestrictedStock || 0) + (fgStockItem.inQualityInsp || 0)
        : 0;

      const balanceMonthFgTarget = Math.max(0, totalMonthTarget - actualProducedToDate);
      const balanceDailyFgAskingRate = Math.ceil(balanceMonthFgTarget / balanceWorkingDaysCount);

      // Build map of weekId -> FG gross target for accurate daily burn across W1..W4
      const weekGrossTargets: Record<string, number> = {};
      fg.allWeeksDetail.forEach((wd) => {
        weekGrossTargets[wd.weekId] = wd.planTarget;
      });

      const compEvaluations = fg.explodedBOM.map((comp) => {
        const compEffectiveDate =
          comp.stockDate ||
          comp.uploadDate ||
          (stockList && stockList.length > 0
            ? getLineItemMB52UploadDate(comp.componentCode, stockList, effectiveMb52Date)
            : effectiveMb52Date);

        const sim = simulateBOMComponentDailyTimeline(
          comp,
          fg.fgCode,
          fg.fgDescription,
          fg.totalWeekGrossTarget,
          balanceMonthSpanWeek,
          vendorDeliverySchedules,
          {
            horizonDays: balanceDates.length,
            effectiveStockDate: normalizeToISODate(compEffectiveDate) || effectiveMb52Date,
            stockList,
            monthWeeks: sortedWeeks,
            weekGrossTargets
          }
        );

        const totalBalanceReq = sim.days.reduce((sum, d) => sum + (d.isFrozen ? 0 : d.dailyReq), 0);
        const totalBalanceInward = sim.days.reduce((sum, d) => sum + (d.isFrozen ? 0 : d.totalInwardToday), 0);
        const eomProjectedStock = sim.days.length > 0 ? sim.days[sim.days.length - 1].endingStock : comp.currentStock;
        const stockoutDaysCount = sim.days.filter((d) => !d.isFrozen && d.isStockout).length;
        const isCritical =
          stockoutDaysCount > 0 ||
          eomProjectedStock < 0 ||
          comp.stockDeficit < 0 ||
          comp.scheduleHealth === 'INADEQUATE' ||
          comp.scheduleHealth === 'CRITICAL_NO_DELIVERY';

        return {
          comp,
          sim,
          totalBalanceReq,
          totalBalanceInward,
          eomProjectedStock,
          stockoutDaysCount,
          isCritical
        };
      });

      const criticalCompsCount = compEvaluations.filter((c) => c.isCritical).length;
      const rawVisibleComps =
        criticalOnly && criticalCompsCount > 0
          ? compEvaluations.filter((c) => c.isCritical)
          : compEvaluations;

      const visibleComps = [...rawVisibleComps].sort((a, b) => {
        if (a.isCritical !== b.isCritical) return a.isCritical ? -1 : 1;
        if (b.stockoutDaysCount !== a.stockoutDaysCount) {
          return b.stockoutDaysCount - a.stockoutDaysCount;
        }
        if (a.eomProjectedStock !== b.eomProjectedStock) {
          return a.eomProjectedStock - b.eomProjectedStock;
        }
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

      const isFgCritical =
        criticalCompsCount > 0 ||
        fg.criticalComponentsCount > 0 ||
        fg.fgHealthStatus === 'INADEQUATE_SCHEDULE';

      return {
        fg,
        totalMonthTarget,
        actualProducedToDate,
        fgMb52OpeningStock,
        balanceMonthFgTarget,
        balanceDailyFgAskingRate,
        compEvaluations,
        visibleComps,
        criticalCompsCount,
        isFgCritical
      };
    });
  }, [
    cockpitItems,
    stockList,
    balanceWorkingDaysCount,
    balanceMonthSpanWeek,
    vendorDeliverySchedules,
    balanceDates.length,
    effectiveMb52Date,
    sortedWeeks,
    criticalOnly
  ]);

  const displayFGs = useMemo(() => {
    const critFGs = evaluatedFGs.filter((f) => f.isFgCritical);
    const list = criticalOnly && critFGs.length > 0 ? critFGs : evaluatedFGs;
    return [...list].sort((a, b) => {
      if (a.isFgCritical !== b.isFgCritical) return a.isFgCritical ? -1 : 1;
      if (b.criticalCompsCount !== a.criticalCompsCount) {
        return b.criticalCompsCount - a.criticalCompsCount;
      }
      return b.balanceMonthFgTarget - a.balanceMonthFgTarget;
    });
  }, [evaluatedFGs, criticalOnly]);

  // Aggregate KPI Totals
  const totalMonthPlanSum = evaluatedFGs.reduce((s, f) => s + f.totalMonthTarget, 0);
  const totalProducedSum = evaluatedFGs.reduce((s, f) => s + f.actualProducedToDate, 0);
  const totalBalanceTargetSum = evaluatedFGs.reduce((s, f) => s + f.balanceMonthFgTarget, 0);
  const totalBalanceAskingRateSum = Math.ceil(totalBalanceTargetSum / balanceWorkingDaysCount);
  const totalCriticalCompsSum = evaluatedFGs.reduce((s, f) => s + f.criticalCompsCount, 0);

  return (
    <div className="bg-white border border-slate-300 rounded shadow-xs overflow-hidden text-xs">
      {/* 1. Compact Top Command Strip for Complete Balance Month Plan */}
      <div className="bg-slate-900 text-white px-3 py-2 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-amber-500 text-slate-950 px-2 py-0.5 rounded font-mono font-extrabold text-[11px]">
            <Calendar className="w-3.5 h-3.5" />
            <span>MB52 STOCK BASELINE: {effectiveMb52Date}</span>
          </div>
          <span className="font-bold text-xs text-white">
            Complete Balance Month Plan ({effectiveMb52Date} → {monthEndDate})
          </span>
          <span className="text-[11px] font-mono text-slate-300 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
            {balanceDates.length} Cal Days • {balanceWorkingDaysCount} Working Days
          </span>
        </div>

        {/* Right Controls: Critical Filter & Sub-View Switcher */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCriticalOnly(!criticalOnly)}
            className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 border transition ${
              criticalOnly
                ? 'bg-rose-600 text-white border-rose-500'
                : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
            }`}
          >
            <Filter className="w-3 h-3" />
            <span>
              {criticalOnly
                ? `Showing Critical Rows (${totalCriticalCompsSum} Bottlenecks) — Click for All`
                : `Show Critical Rows Only (${totalCriticalCompsSum})`}
            </span>
          </button>

          <div className="inline-flex rounded bg-slate-800 p-0.5 border border-slate-700 text-[11px]">
            <button
              type="button"
              onClick={() => setSubMode('DENSE_DAILY_GANTT')}
              className={`px-2 py-0.5 rounded font-bold cursor-pointer transition ${
                subMode === 'DENSE_DAILY_GANTT'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              📊 Dense Daily Matrix (MB52 → Month End)
            </button>
            <button
              type="button"
              onClick={() => setSubMode('COMPLETE_MONTH_SUMMARY')}
              className={`px-2 py-0.5 rounded font-bold cursor-pointer transition ${
                subMode === 'COMPLETE_MONTH_SUMMARY'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              📋 Complete Month Weekwise &amp; Balance Table
            </button>
          </div>
        </div>
      </div>

      {/* 2. Ultra-Slim KPI Strip */}
      <div className="bg-slate-50 border-b border-slate-200 px-3 py-1.5 grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px]">
        <div className="bg-white border border-slate-200 rounded px-2 py-1 flex items-center justify-between">
          <span className="text-slate-500 font-medium">Full Month Plan</span>
          <span className="font-mono font-bold text-slate-900">{totalMonthPlanSum.toLocaleString()}</span>
        </div>
        <div className="bg-blue-50/70 border border-blue-200 rounded px-2 py-1 flex items-center justify-between">
          <span className="text-blue-900 font-semibold">MB52 Upload Date</span>
          <span className="font-mono font-bold text-blue-950">{formattedMb52Date}</span>
        </div>
        <div className="bg-amber-50/70 border border-amber-200 rounded px-2 py-1 flex items-center justify-between">
          <span className="text-amber-900 font-semibold">Balance Month Target</span>
          <span className="font-mono font-extrabold text-amber-950">{totalBalanceTargetSum.toLocaleString()}</span>
        </div>
        <div className="bg-blue-50/70 border border-blue-200 rounded px-2 py-1 flex items-center justify-between">
          <span className="text-blue-900 font-semibold">Bal Asking Rate</span>
          <span className="font-mono font-extrabold text-blue-950">{totalBalanceAskingRateSum.toLocaleString()}/d</span>
        </div>
        <div className="bg-emerald-50/70 border border-emerald-200 rounded px-2 py-1 flex items-center justify-between">
          <span className="text-emerald-900 font-semibold">Active Weeks</span>
          <span className="font-mono font-bold text-emerald-950">
            {activeSortedWeeks.map((w) => `W${w.weekNo}`).join(', ')}
          </span>
        </div>
        <div className="bg-rose-50/70 border border-rose-200 rounded px-2 py-1 flex items-center justify-between">
          <span className="text-rose-900 font-semibold">Critical BOM Rows</span>
          <span className="font-mono font-extrabold text-rose-700">{totalCriticalCompsSum} items</span>
        </div>
      </div>

      {/* 3. Main View Body */}
      {subMode === 'DENSE_DAILY_GANTT' ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              {/* Tier 1: Sticky Columns + Week Group Headers */}
              <tr className="bg-slate-200 text-slate-800 text-[10px] font-bold uppercase border-b border-slate-300">
                <th className="py-1.5 px-2 min-w-[210px] sticky left-0 bg-slate-200 z-20 border-r border-slate-300">
                  FG / BOM Component ({ criticalOnly ? 'Critical Rows' : 'All Rows' })
                </th>
                <th className="py-1.5 px-1.5 text-right min-w-[88px] border-r border-slate-300 bg-blue-100/80 text-blue-950" title={`Current Stock as of MB52 Upload Date (${formattedMb52Date})`}>
                  Current Stock (MB52: {formattedMb52Date})
                </th>
                <th className="py-1.5 px-1.5 text-right min-w-[78px] border-r border-slate-300 bg-amber-100/70 text-amber-950" title={`Gross Requirement calculated from MB52 Upload Date (${formattedMb52Date}) to Month End`}>
                  Gross Req (≥ {formattedMb52Date.slice(0, 6)})
                </th>
                <th className="py-1.5 px-1.5 text-right min-w-[78px] border-r border-slate-300 bg-emerald-100/70 text-emerald-950" title="Expected Delivery / Receipt from Scheduled POs in Balance Month">
                  Expected Receipt (PO)
                </th>
                <th className="py-1.5 px-1.5 text-right min-w-[70px] border-r border-slate-300" title="Projected Closing Stock on Last Day of Month">
                  EOM Stock
                </th>
                {weekColumnSpans.map((wg, idx) => (
                  <th
                    key={`${wg.weekNo}-${idx}`}
                    colSpan={wg.count}
                    className="py-1 px-1 text-center border-r border-slate-300 bg-slate-100 text-slate-800 font-mono text-[10px]"
                  >
                    {wg.label} ({wg.count}d)
                  </th>
                ))}
              </tr>

              {/* Tier 2: Individual Date Columns from MB52 Upload Date to Month End */}
              <tr className="bg-slate-100 text-slate-700 text-[10px] font-semibold border-b border-slate-300">
                <th className="py-1 px-2 sticky left-0 bg-slate-100 z-20 border-r border-slate-300 font-mono text-[10px]">
                  Part Code • Description • Usage
                </th>
                <th className="py-1 px-1.5 text-right border-r border-slate-300 font-mono text-[9px] text-blue-900 bg-blue-50/60">
                  Base Qty
                </th>
                <th className="py-1 px-1.5 text-right border-r border-slate-300 font-mono text-[9px] text-amber-900 bg-amber-50/60">
                  Burn Qty
                </th>
                <th className="py-1 px-1.5 text-right border-r border-slate-300 font-mono text-[9px] text-slate-600">
                  PO Qty
                </th>
                <th className="py-1 px-1.5 text-right border-r border-slate-300 font-mono text-[9px] text-slate-600">
                  {monthEndDate.slice(5)} Bal
                </th>
                {balanceDates.map((dStr) => {
                  const { weekday } = formatGanttDate(dStr);
                  const isSunday = weekday === 'Sun';
                  const isUploadDay = dStr === effectiveMb52Date;
                  return (
                    <th
                      key={dStr}
                      className={`py-0.5 px-0.5 text-center border-r border-slate-200 min-w-[40px] ${
                        isUploadDay
                          ? 'bg-amber-200/80 text-slate-950 font-extrabold'
                          : isSunday
                          ? 'bg-slate-200/70 text-slate-400'
                          : ''
                      }`}
                      title={
                        isUploadDay
                          ? `MB52 Stock Upload Baseline Date (${dStr})`
                          : `${weekday}, ${dStr}`
                      }
                    >
                      <div className="font-mono text-[10px] leading-tight">
                        {dStr.slice(8)}
                        {isUploadDay ? '★' : ''}
                      </div>
                      <div className="text-[8.5px] uppercase leading-none opacity-75">
                        {weekday.slice(0, 2)}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {displayFGs.map((fgGroup) => {
                const {
                  fg,
                  totalMonthTarget,
                  actualProducedToDate,
                  fgMb52OpeningStock,
                  balanceMonthFgTarget,
                  balanceDailyFgAskingRate,
                  visibleComps
                } = fgGroup;

                return (
                  <React.Fragment key={fg.fgCode}>
                    {/* FG Section Banner Row */}
                    <tr className="bg-slate-800 text-white font-semibold text-[11px]">
                      <td className="py-1 px-2 sticky left-0 bg-slate-800 z-10 border-r border-slate-700">
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1.5 truncate">
                            <Factory className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span className="font-mono font-bold text-amber-300">{fg.fgCode}</span>
                            <span className="truncate text-white font-semibold" title={fg.fgDescription}>
                              {fg.fgDescription}
                            </span>
                          </div>
                          <span className="px-1.5 py-0.2 rounded bg-slate-700 text-slate-200 font-mono text-[9.5px] shrink-0">
                            {fg.line}
                          </span>
                        </div>
                      </td>
                      <td className="py-1 px-1.5 text-right font-mono text-blue-200 border-r border-slate-700" title="FG MB52 Opening Stock">
                        {fgMb52OpeningStock.toLocaleString()}
                      </td>
                      <td className="py-1 px-1.5 text-right font-mono text-amber-300 font-bold border-r border-slate-700" title={`Balance Month Target from ${formattedMb52Date}: ${balanceMonthFgTarget.toLocaleString()}`}>
                        {balanceMonthFgTarget.toLocaleString()}
                      </td>
                      <td className="py-1 px-1.5 text-right font-mono text-emerald-300 border-r border-slate-700" title="Expected PO Deliveries across BOM">
                        Exp. POs
                      </td>
                      <td className="py-1 px-1.5 text-right font-mono text-white font-bold border-r border-slate-700" title="Balance Month Daily Asking Rate">
                        {balanceDailyFgAskingRate}/d
                      </td>
                      {balanceDates.map((dStr) => {
                        const { weekday } = formatGanttDate(dStr);
                        const isSunday = weekday === 'Sun';
                        const matchedWk = sortedWeeks.find((w) => dStr >= w.startDate && dStr <= w.endDate);
                        const wkPlan = fg.allWeeksDetail.find((w) => w.weekId === matchedWk?.id)?.planTarget || fg.currentWeekPlanTarget;
                        const wkDays = matchedWk?.workingDays || 6;
                        const dayFgAsk = isSunday ? 0 : Math.ceil(wkPlan / wkDays);

                        return (
                          <td
                            key={dStr}
                            className="py-0.5 px-0.5 text-center border-r border-slate-700 font-mono text-[9.5px] text-slate-300 bg-slate-800/95"
                            title={`${fg.fgCode} Daily FG Target on ${dStr}: ${dayFgAsk} units`}
                          >
                            {isSunday ? (
                              <span className="text-slate-500">OFF</span>
                            ) : (
                              <span className="text-amber-300 font-bold">{dayFgAsk}</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>

                    {/* Component Balance Month Daily Rows */}
                    {visibleComps.map(({ comp, sim, totalBalanceReq, totalBalanceInward, eomProjectedStock, isCritical }) => {
                      const isExpanded = expandedCompId === `${fg.fgCode}-${comp.id}`;

                      return (
                        <React.Fragment key={`${fg.fgCode}-${comp.id}`}>
                          <tr
                            onClick={() => setExpandedCompId(isExpanded ? null : `${fg.fgCode}-${comp.id}`)}
                            className={`cursor-pointer transition-colors ${
                              isExpanded
                                ? 'bg-blue-50/70'
                                : isCritical
                                ? 'bg-rose-50/35 hover:bg-rose-50/70'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            {/* Sticky Part Column */}
                            <td className="py-1 px-2 sticky left-0 bg-white z-10 border-r border-slate-200">
                              <div className="flex items-center justify-between gap-1">
                                <div className="truncate">
                                  <div className="flex items-center gap-1">
                                    {isCritical && (
                                      <span className="px-1 py-0.1 rounded bg-rose-600 text-white text-[8.5px] font-black uppercase shrink-0">
                                        CRIT
                                      </span>
                                    )}
                                    <span className="font-mono font-bold text-slate-900 text-[10.5px]">
                                      {comp.componentCode}
                                    </span>
                                    <span className="text-slate-700 text-[10.5px] truncate" title={comp.componentDescription}>
                                      {comp.componentDescription}
                                    </span>
                                  </div>
                                  <div className="text-[9.5px] text-slate-500 font-mono truncate">
                                    {comp.vendorName} • {comp.bomQty} {comp.uom}/FG
                                  </div>
                                </div>
                                <ChevronRight
                                  className={`w-3 h-3 text-slate-400 shrink-0 transition-transform ${
                                    isExpanded ? 'rotate-90 text-blue-600' : ''
                                  }`}
                                />
                              </div>
                            </td>

                            {/* MB52 Stock on Upload Date */}
                            <td className="py-1 px-1.5 text-right font-mono font-bold text-blue-950 bg-blue-50/30 border-r border-slate-200 text-[10.5px]">
                              {(comp.currentStock ?? 0).toLocaleString()}
                            </td>

                            {/* Balance Month Total Requirement */}
                            <td className="py-1 px-1.5 text-right font-mono font-bold text-amber-950 bg-amber-50/30 border-r border-slate-200 text-[10.5px]">
                              {totalBalanceReq.toLocaleString()}
                            </td>

                            {/* Balance Month Inward POs */}
                            <td className="py-1 px-1.5 text-right font-mono font-semibold text-emerald-700 border-r border-slate-200 text-[10.5px]">
                              {totalBalanceInward > 0 ? `+${totalBalanceInward.toLocaleString()}` : '0'}
                            </td>

                            {/* Projected End of Month Stock */}
                            <td
                              className={`py-1 px-1.5 text-right font-mono font-extrabold border-r border-slate-200 text-[10.5px] ${
                                eomProjectedStock < 0
                                  ? 'text-rose-700 bg-rose-50'
                                  : 'text-emerald-800 bg-emerald-50/40'
                              }`}
                            >
                              {eomProjectedStock.toLocaleString()}
                            </td>

                            {/* Dense Day-by-Day Cells from MB52 Upload Date to Month End */}
                            {sim.days.map((day) => {
                              const isStop = day.status === 'CRITICAL_STOPPAGE';
                              const isWarn = day.status === 'WARNING';
                              const hasInward = day.totalInwardToday > 0;

                              return (
                                <td
                                  key={day.date}
                                  className="py-0.5 px-0.5 border-r border-slate-200 text-center align-middle"
                                >
                                  <div
                                    className={`w-full h-5 rounded-xs flex items-center justify-center px-0.5 font-mono text-[9px] font-bold ${
                                      day.isFrozen
                                        ? 'bg-slate-600 text-slate-200'
                                        : isStop
                                        ? 'bg-rose-600 text-white'
                                        : isWarn
                                        ? 'bg-amber-500 text-white'
                                        : day.isWorkingDay
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-slate-200 text-slate-600'
                                    } ${hasInward ? 'ring-1 ring-amber-400' : ''}`}
                                    title={`${comp.componentCode} on ${day.dayLabel} (${day.date}):\n• Opening Stock: ${day.openingStock.toLocaleString()} ${comp.uom}\n• Inward PO Arrival: +${day.totalInwardToday.toLocaleString()} ${comp.uom}\n• Daily Burn Req: -${day.dailyReq.toLocaleString()} ${comp.uom}\n• Closing Stock: ${day.endingStock.toLocaleString()} ${comp.uom}`}
                                  >
                                    {hasInward ? (
                                      <span className="truncate">
                                        +{day.totalInwardToday >= 1000 ? `${(day.totalInwardToday / 1000).toFixed(1)}k` : day.totalInwardToday}
                                      </span>
                                    ) : isStop ? (
                                      <span className="truncate">
                                        -{day.deficitToday >= 1000 ? `${(day.deficitToday / 1000).toFixed(1)}k` : day.deficitToday}
                                      </span>
                                    ) : day.isWorkingDay ? (
                                      <span className="truncate">
                                        {day.endingStock >= 1000
                                          ? `${(day.endingStock / 1000).toFixed(1)}k`
                                          : day.endingStock}
                                      </span>
                                    ) : (
                                      <span className="text-[8px] opacity-75">OFF</span>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>

                          {/* Inline Interactive Gantt Drilldown when row is clicked */}
                          {isExpanded && (
                            <tr className="bg-slate-900">
                              <td colSpan={balanceDates.length + 5} className="p-2">
                                <BOMGanttChart
                                  component={comp}
                                  fgCode={fg.fgCode}
                                  fgDescription={fg.fgDescription}
                                  fgTotalGrossTarget={fg.totalWeekGrossTarget}
                                  week={balanceMonthSpanWeek}
                                  deliverySchedules={vendorDeliverySchedules}
                                  stockList={stockList}
                                  openingStockDate={effectiveMb52Date}
                                  onUpdateSchedule={onUpdateSchedule}
                                />
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* Complete Month Weekwise + Balance Summary Table (Elapsed Weeks Excluded) */
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead>
              <tr className="bg-slate-100 text-slate-800 font-bold uppercase border-b border-slate-300">
                <th className="py-2 px-2.5">FG / Component</th>
                <th className="py-2 px-2">Type / Line</th>
                <th className="py-2 px-2 text-right bg-blue-50 text-blue-950">
                  Current Stock (MB52: {formattedMb52Date})
                </th>
                <th className="py-2 px-2 text-right bg-emerald-50 text-emerald-950">
                  Expected Receipt (PO)
                </th>
                {activeSortedWeeks.map((w) => (
                  <th key={w.id} className="py-2 px-2 text-right">
                    W{w.weekNo} Gross Req / Exp. Del
                  </th>
                ))}
                <th className="py-2 px-2 text-right bg-amber-50 text-amber-950">
                  Balance Gross Req (≥ {formattedMb52Date.slice(0, 6)})
                </th>
                <th className="py-2 px-2 text-right">Projected EOM Stock</th>
                <th className="py-2 px-2 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {displayFGs.map((fgGroup) => {
                const {
                  fg,
                  fgMb52OpeningStock,
                  balanceMonthFgTarget,
                  balanceDailyFgAskingRate,
                  visibleComps
                } = fgGroup;

                return (
                  <React.Fragment key={fg.fgCode}>
                    {/* FG Summary Row */}
                    <tr className="bg-slate-100/90 font-bold text-slate-900">
                      <td className="py-1.5 px-2.5 font-mono">
                        {fg.fgCode} — <span className="font-sans">{fg.fgDescription}</span>
                      </td>
                      <td className="py-1.5 px-2 font-mono text-[10px] text-slate-600">
                        FERT • {fg.line}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono bg-blue-50/60 text-blue-950">
                        {fgMb52OpeningStock.toLocaleString()} (MB52: {formattedMb52Date})
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono text-slate-500">—</td>
                      {activeSortedWeeks.map((w) => {
                        const wkTarget = fg.allWeeksDetail.find((aw) => aw.weekId === w.id)?.planTarget || 0;
                        return (
                          <td key={w.id} className="py-1.5 px-2 text-right font-mono">
                            {wkTarget.toLocaleString()}
                          </td>
                        );
                      })}
                      <td className="py-1.5 px-2 text-right font-mono bg-amber-50/60 text-amber-950">
                        {balanceMonthFgTarget.toLocaleString()} ({balanceDailyFgAskingRate}/d)
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono text-slate-700">—</td>
                      <td className="py-1.5 px-2 text-center">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            fgGroup.criticalCompsCount > 0
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {fgGroup.criticalCompsCount > 0
                            ? `${fgGroup.criticalCompsCount} Bottlenecks`
                            : 'Seamless'}
                        </span>
                      </td>
                    </tr>

                    {/* Component Rows */}
                    {visibleComps.map(({ comp, totalBalanceReq, totalBalanceInward, eomProjectedStock, isCritical }) => (
                      <tr
                        key={`${fg.fgCode}-sum-${comp.id}`}
                        className={isCritical ? 'bg-rose-50/30 hover:bg-rose-50/60' : 'hover:bg-slate-50'}
                      >
                        <td className="py-1 px-2.5 pl-6 font-mono text-slate-800">
                          <span className="font-bold">{comp.componentCode}</span> —{' '}
                          <span className="font-sans text-slate-600">{comp.componentDescription}</span>
                        </td>
                        <td className="py-1 px-2 font-mono text-[10px] text-slate-500">
                          {comp.category} ({comp.bomQty} {comp.uom}/FG)
                        </td>
                        <td className="py-1 px-2 text-right font-mono font-bold bg-blue-50/30 text-blue-950">
                          {(comp.currentStock ?? 0).toLocaleString()}{' '}
                          <span className="text-[9px] text-blue-700 font-normal">({formattedMb52Date.slice(0, 6)})</span>
                        </td>
                        <td className="py-1 px-2 text-right font-mono text-emerald-700 font-bold bg-emerald-50/30">
                          {totalBalanceInward > 0 ? `+${totalBalanceInward.toLocaleString()}` : '0'}
                        </td>
                        {activeSortedWeeks.map((w) => {
                          const wkFg = fg.allWeeksDetail.find((aw) => aw.weekId === w.id)?.planTarget || 0;
                          const wkReq = Math.round(wkFg * comp.bomQty);
                          const wkInward = vendorDeliverySchedules
                            .filter(
                              (s) =>
                                s.componentCode === comp.componentCode &&
                                s.deliveryStatus !== 'CANCELLED' &&
                                s.expectedDeliveryDate >= effectiveMb52Date &&
                                (s.weekId === w.id ||
                                  (s.expectedDeliveryDate >= w.startDate &&
                                    s.expectedDeliveryDate <= w.endDate))
                            )
                            .reduce((sum, s) => sum + s.promisedQty, 0);
                          return (
                            <td key={w.id} className="py-1 px-2 text-right font-mono text-slate-600">
                              <span>{wkReq.toLocaleString()}</span>
                              {wkInward > 0 && (
                                <span className="ml-1 text-emerald-700 font-bold">
                                  (+{wkInward.toLocaleString()})
                                </span>
                              )}
                            </td>
                          );
                        })}
                        <td className="py-1 px-2 text-right font-mono font-bold bg-amber-50/30 text-amber-950">
                          {totalBalanceReq.toLocaleString()}
                        </td>
                        <td
                          className={`py-1 px-2 text-right font-mono font-bold ${
                            eomProjectedStock < 0 ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {eomProjectedStock.toLocaleString()}
                        </td>
                        <td className="py-1 px-2 text-center">
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                              eomProjectedStock < 0
                                ? 'bg-rose-600 text-white'
                                : isCritical
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {eomProjectedStock < 0 ? 'SHORTAGE' : isCritical ? 'AT RISK' : 'OK'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
