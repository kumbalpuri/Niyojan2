import {
  LineCapacityMasterItem,
  LineCapacityStudyConfig,
  ComputedPartCapacityRow,
  ComputedLineCapacitySummary,
  MonthlyPlanItem,
  WeekDefinition,
  MB51TransactionItem,
  BOMItem,
  StockReportItem,
  VendorDeliverySchedule
} from '../types';
import { isDateInWeek } from './weeklyMrpEngine';

export interface WorkingDaysCalculation {
  todayDate: string;
  periodEndDate: string;
  weekLabel: string;
  totalCalendarDays: number;
  sundaysCount: number;
  sundayDates: string[];
  standardWorkingDays: number; // Strictly Today -> End of Period excluding Sundays
  withSundayWorkingDays: number; // Including Sunday working simulation
  effectiveBalanceDays: number; // Active divisor based on includeSundaySimulation
}

export interface LineCapacityStudyResult {
  config: LineCapacityStudyConfig;
  workingDaysInfo: WorkingDaysCalculation;
  balanceWorkingDays: number;
  includeSundaySimulation: boolean;
  selectedMiniFactory: string;
  CalendarDetails: {
    sundayCount: number;
    totalCalendarDays: number;
    standardWorkingDays: number;
    withSundayWorkingDays: number;
  };
  availableMiniFactories: string[];
  partRows: ComputedPartCapacityRow[];
  lineSummaries: ComputedLineCapacitySummary[];
  allLineSummaries: ComputedLineCapacitySummary[];
  redAlertLines: ComputedLineCapacitySummary[];
  allRedAlertLines: ComputedLineCapacitySummary[];
  totalRequiredHours: number;
  totalRequiredHoursSigned: number;
  totalRequiredShifts: number;
  totalRequiredShiftsSigned: number;
  totalRequiredDays: number;
  totalRequiredDaysSigned: number;
}

/**
 * Normalizes line names or maps legacy BOM line codes to MF1 Line-1..Line-4
 */
export function normalizeMF1LineCode(lineOrCode: string): string {
  const clean = (lineOrCode || '').trim();
  if (clean === 'A-PMP1' || clean === 'Line1' || clean === 'Line-1') return 'Line-1';
  if (clean === 'A-PMP2' || clean === 'Line2' || clean === 'Line-2') return 'Line-2';
  if (clean === 'A-OIL2' || clean === 'Line3' || clean === 'Line-3') return 'Line-3';
  if (clean === 'Line4' || clean === 'Line-4') return 'Line-4';
  return clean || 'Line-1';
}

/**
 * Strictly calculates Balance Production Working Days from Today -> Rest of Working Days in the active week
 * Excludes Sundays by default; includes Sundays when includeSundaySimulation is enabled.
 */
export function calculateStrictBalanceWorkingDays(
  selectedMonth: string = '2026-08',
  weeks: WeekDefinition[] = [],
  selectedWeekId?: string,
  includeSundaySimulation: boolean = false
): WorkingDaysCalculation {
  const monthWeeks = weeks
    .filter((w) => w.month === selectedMonth)
    .sort((a, b) => a.weekNo - b.weekNo);

  const activeWeek =
    (selectedWeekId ? monthWeeks.find((w) => w.id === selectedWeekId) : undefined) ||
    monthWeeks.find((w) => w.weekNo === 2) ||
    monthWeeks[0] || {
      id: 'w-2026-08-02',
      month: selectedMonth,
      weekNo: 2,
      weekLabel: 'Week 2 (08-14 Aug)',
      startDate: `${selectedMonth}-08`,
      endDate: `${selectedMonth}-14`,
      daysCount: 7,
      workingDays: 6
    };

  // Determine "Today" within the active operational week (Monday review baseline = start of active week)
  const realTodayISO = new Date().toISOString().slice(0, 10);
  const todayDate =
    realTodayISO >= activeWeek.startDate && realTodayISO <= activeWeek.endDate
      ? realTodayISO
      : activeWeek.startDate;
  const periodEndDate = activeWeek.endDate;

  let totalCalendarDays = 0;
  let sundaysCount = 0;
  const sundayDates: string[] = [];

  const startObj = new Date(`${todayDate}T00:00:00`);
  const endObj = new Date(`${periodEndDate}T00:00:00`);

  if (!isNaN(startObj.getTime()) && !isNaN(endObj.getTime()) && startObj <= endObj) {
    const cursor = new Date(startObj);
    while (cursor <= endObj) {
      totalCalendarDays++;
      const yyyy = cursor.getFullYear();
      const mm = String(cursor.getMonth() + 1).padStart(2, '0');
      const dd = String(cursor.getDate()).padStart(2, '0');
      const iso = `${yyyy}-${mm}-${dd}`;
      if (cursor.getDay() === 0) {
        sundaysCount++;
        sundayDates.push(iso);
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  } else {
    totalCalendarDays = activeWeek.daysCount || 7;
    sundaysCount = Math.max(0, totalCalendarDays - (activeWeek.workingDays || 6));
  }

  const standardWorkingDays = Math.max(1, totalCalendarDays - sundaysCount);
  const withSundayWorkingDays = Math.max(1, totalCalendarDays);
  const effectiveBalanceDays = includeSundaySimulation
    ? withSundayWorkingDays
    : standardWorkingDays;

  return {
    todayDate,
    periodEndDate,
    weekLabel: activeWeek.weekLabel,
    totalCalendarDays,
    sundaysCount,
    sundayDates,
    standardWorkingDays,
    withSundayWorkingDays,
    effectiveBalanceDays
  };
}

export interface MondayCockpitSyncContext {
  selectedMonth?: string;
  selectedWeekId?: string;
  monthlyPlans?: MonthlyPlanItem[];
  weeks?: WeekDefinition[];
  mb51List?: MB51TransactionItem[];
  boms?: BOMItem[];
  stockList?: StockReportItem[];
  vendorDeliverySchedules?: VendorDeliverySchedule[];
}

/**
 * Computes Line-Level & Part-Level Capacity Study across Mini-Factories,
 * tightly integrated with Monday Review Cockpit plans, MB51 actuals, and late material schedules.
 */
export function computeLineCapacityStudy(
  items: LineCapacityMasterItem[],
  config: LineCapacityStudyConfig,
  cockpitContext?: MondayCockpitSyncContext
): LineCapacityStudyResult {
  const defaultEff = config.defaultEfficiency > 0 ? config.defaultEfficiency : 0.8;
  const hoursPerShift = config.hoursPerShift > 0 ? config.hoursPerShift : 7.5;
  const maxShiftsPerDay = config.maxShiftsPerDay > 0 ? config.maxShiftsPerDay : 3.0;
  const selectedMiniFactory = config.selectedMiniFactory || 'ALL';

  const workingDaysInfo = calculateStrictBalanceWorkingDays(
    cockpitContext?.selectedMonth || '2026-08',
    cockpitContext?.weeks || [],
    cockpitContext?.selectedWeekId,
    Boolean(config.includeSundaySimulation)
  );

  const balanceDays = workingDaysInfo.effectiveBalanceDays;

  // Extract distinct Mini-Factories dynamically (supports >3 Mini-Factories)
  const mfSet = new Set<string>(['MF1', 'MF2', 'MF3', 'MF4']);
  items.forEach((it) => {
    if (it.miniFactory && it.miniFactory.trim()) {
      mfSet.add(it.miniFactory.trim());
    }
  });
  const availableMiniFactories = Array.from(mfSet).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );

  // Precompute Monday Cockpit Plan & MB51 Actuals for dynamic synchronization
  const month = cockpitContext?.selectedMonth || '2026-08';
  const monthWeeks = (cockpitContext?.weeks || [])
    .filter((w) => w.month === month)
    .sort((a, b) => a.weekNo - b.weekNo);
  const activeWeek =
    (cockpitContext?.selectedWeekId
      ? monthWeeks.find((w) => w.id === cockpitContext.selectedWeekId)
      : undefined) ||
    monthWeeks.find((w) => w.weekNo === 2) ||
    monthWeeks[0];

  const priorWeeks = activeWeek
    ? monthWeeks.filter((w) => w.weekNo < activeWeek.weekNo)
    : [];

  // Map FG code -> live Monday Cockpit metrics & late material delay
  const fgCockpitMetricsMap = new Map<
    string,
    {
      grossTarget: number;
      actual101: number;
      lateMaterialDelayDays: number;
      bottleneckComponent?: string;
      bottleneckComponentCode?: string;
      hasShortage: boolean;
    }
  >();

  if (cockpitContext?.monthlyPlans && activeWeek) {
    const monthPlans = cockpitContext.monthlyPlans.filter((p) => p.month === month);
    monthPlans.forEach((plan) => {
      const priorBacklog = priorWeeks.reduce((sum, pw) => {
        const pTarget = plan.weeklyBreakdown[pw.id] || 0;
        const actual = (cockpitContext.mb51List || [])
          .filter(
            (tx) =>
              tx.movementType === '101' &&
              tx.partNumber === plan.fgCode &&
              (tx.weekId === pw.id || isDateInWeek(tx.postingDate, pw))
          )
          .reduce((s, tx) => s + tx.quantity, 0);
        return sum + Math.max(0, pTarget - actual);
      }, 0);

      const currentWeekPlan = plan.weeklyBreakdown[activeWeek.id] || 0;
      const grossTarget = currentWeekPlan + priorBacklog;

      const actual101 = (cockpitContext.mb51List || [])
        .filter(
          (tx) =>
            tx.movementType === '101' &&
            tx.partNumber === plan.fgCode &&
            (tx.weekId === activeWeek.id || isDateInWeek(tx.postingDate, activeWeek))
        )
        .reduce((s, tx) => s + tx.quantity, 0);

      // Check BOM components for late material arrival delay
      let maxDelayDays = 0;
      let bottleneckComp: string | undefined;
      let bottleneckCompCode: string | undefined;
      let hasShortage = false;
      const fgBoms = (cockpitContext.boms || []).filter((b) => b.fgCode === plan.fgCode);

      fgBoms.forEach((bom) => {
        const reqQty = grossTarget * bom.qty;
        const stItem = (cockpitContext.stockList || []).find(
          (s) => s.partNumber === bom.componentCode
        );
        const freeStock = stItem ? stItem.unrestrictedStock : 0;
        if (freeStock < reqQty && reqQty > 0) {
          hasShortage = true;
          const schedules = (cockpitContext.vendorDeliverySchedules || []).filter(
            (s) =>
              s.componentCode === bom.componentCode &&
              (s.weekId === activeWeek.id ||
                (s.expectedDeliveryDate >= activeWeek.startDate &&
                  s.expectedDeliveryDate <= activeWeek.endDate))
          );
          if (schedules.length > 0) {
            const earliestArrival = schedules
              .map((s) => s.expectedDeliveryDate)
              .sort()[0];
            const startD = new Date(`${activeWeek.startDate}T00:00:00`);
            const arrD = new Date(`${earliestArrival}T00:00:00`);
            const diffDays = Math.max(
              0,
              Math.round((arrD.getTime() - startD.getTime()) / (1000 * 60 * 60 * 24))
            );
            if (diffDays > maxDelayDays) {
              maxDelayDays = diffDays;
              bottleneckComp = `${bom.componentCode} (${bom.componentDescription})`;
              bottleneckCompCode = bom.componentCode;
            }
          } else if (!bottleneckCompCode) {
            bottleneckComp = `${bom.componentCode} (${bom.componentDescription})`;
            bottleneckCompCode = bom.componentCode;
          }
        }
      });

      fgCockpitMetricsMap.set(plan.fgCode, {
        grossTarget,
        actual101,
        lateMaterialDelayDays: maxDelayDays,
        bottleneckComponent: bottleneckComp,
        bottleneckComponentCode: bottleneckCompCode,
        hasShortage
      });
    });
  }

  // Compute all part rows using each part/line's own master efficiency
  const allPartRows: ComputedPartCapacityRow[] = items.map((item) => {
    const effectiveEfficiency =
      item.efficiency !== undefined && item.efficiency > 0
        ? item.efficiency
        : defaultEff;

    const exactEffectiveOutputPerHr = item.maxOutputPerHr * effectiveEfficiency;
    const effectiveOutputPerHr = Math.round(exactEffectiveOutputPerHr);

    const cockpitInfo = fgCockpitMetricsMap.get(item.partNo);
    const computedBalanceQty = item.balanceQty;

    const requiredHours =
      exactEffectiveOutputPerHr > 0
        ? computedBalanceQty / exactEffectiveOutputPerHr
        : 0;
    const requiredShifts = requiredHours / hoursPerShift;
    const requiredDays = requiredShifts / maxShiftsPerDay;

    const rHours = Math.round(requiredHours * 10) / 10;
    const rShifts = Math.round(requiredShifts * 10) / 10;
    const rDays = Math.round(requiredDays * 10) / 10;

    return {
      ...item,
      effectiveEfficiency,
      effectiveOutputPerHr,
      computedBalanceQty,
      planGrossTarget: cockpitInfo?.grossTarget,
      actualProduced101: cockpitInfo?.actual101,
      lateMaterialDelayDays: cockpitInfo?.lateMaterialDelayDays || 0,
      bottleneckComponent: cockpitInfo?.bottleneckComponent,
      bottleneckComponentCode: cockpitInfo?.bottleneckComponentCode,
      hasCockpitShortage: Boolean(cockpitInfo?.hasShortage || cockpitInfo?.bottleneckComponentCode),
      requiredHours: rHours,
      requiredHoursSigned: rHours,
      requiredShifts: rShifts,
      requiredShiftsSigned: rShifts,
      requiredDays: rDays,
      requiredDaysSigned: rDays
    };
  });

  // Helper to build line summaries for a given subset of part rows
  const buildLineSummaries = (rowsSubset: ComputedPartCapacityRow[]): ComputedLineCapacitySummary[] => {
    const lineOrder: string[] = [];
    const lineMap = new Map<string, ComputedPartCapacityRow[]>();

    rowsSubset.forEach((row) => {
      const key = `${row.miniFactory}::${row.line}`;
      if (!lineMap.has(key)) {
        lineMap.set(key, []);
        lineOrder.push(key);
      }
      lineMap.get(key)!.push(row);
    });

    return lineOrder.map((key) => {
      const rows = lineMap.get(key) || [];
      const first = rows[0];
      const line = first.line;
      const miniFactory = first.miniFactory || 'MF1';

      // Per-line efficiency from Master Data
      const avgEff =
        rows.length > 0
          ? rows.reduce((acc, r) => acc + r.effectiveEfficiency, 0) / rows.length
          : defaultEff;
      const lineEfficiency = Math.round(avgEff * 100) / 100;

      // Per-line Sunday working toggle set by Planner
      const lineSundayMap = config.lineSundayWorking || {};
      const includeSundayWorking =
        lineSundayMap[key] !== undefined
          ? Boolean(lineSundayMap[key])
          : lineSundayMap[line] !== undefined
          ? Boolean(lineSundayMap[line])
          : Boolean(config.includeSundaySimulation);

      const standardWorkingDays = workingDaysInfo.standardWorkingDays;
      const withSundayWorkingDays = workingDaysInfo.withSundayWorkingDays;
      const sundaysCount = workingDaysInfo.sundaysCount;
      const lineBalanceWorkingDays = includeSundayWorking
        ? withSundayWorkingDays
        : standardWorkingDays;

      const sumHours = rows.reduce((acc, r) => acc + r.requiredHours, 0);
      const sumShifts = rows.reduce((acc, r) => acc + r.requiredShifts, 0);
      const maxDelay = rows.reduce(
        (max, r) => Math.max(max, r.lateMaterialDelayDays || 0),
        0
      );

      const roundedShifts = Math.round(sumShifts * 10) / 10;

      const perDayShiftStandard =
        Math.round((Math.abs(roundedShifts) / standardWorkingDays) * 10) / 10;
      const perDayShiftWithSunday =
        Math.round((Math.abs(roundedShifts) / withSundayWorkingDays) * 10) / 10;

      const perDayShiftRaw = Math.abs(roundedShifts) / lineBalanceWorkingDays;
      const perDayShift = Math.round(perDayShiftRaw * 10) / 10;

      const effectiveAvailableDaysAfterMaterialDelay = Math.max(
        1,
        lineBalanceWorkingDays - maxDelay
      );

      const isRedAlert = perDayShift > maxShiftsPerDay;

      // Utilization classification: LOW (< 2.0 Sh/d), MEDIUM (2.0 .. 3.0 Sh/d), CRITICAL (> 3.0 Sh/d)
      const utilizationLevel: 'LOW' | 'MEDIUM' | 'CRITICAL' =
        perDayShift > maxShiftsPerDay
          ? 'CRITICAL'
          : perDayShift >= 2.0
          ? 'MEDIUM'
          : 'LOW';

      const utilizationPct = Math.round((perDayShift / maxShiftsPerDay) * 100);
      const roundedHours = Math.round(sumHours * 10) / 10;

      return {
        miniFactory,
        line,
        displayLine: line.replace('-', ''),
        lineEfficiency,
        requiredHours: roundedHours,
        totalRequiredHours: roundedHours,
        requiredShifts: roundedShifts,
        requiredShiftSigned: roundedShifts,
        requiredShiftsSigned: roundedShifts,
        includeSundayWorking,
        standardWorkingDays,
        withSundayWorkingDays,
        sundaysCount,
        balanceWorkingDays: lineBalanceWorkingDays,
        effectiveBalanceDays: lineBalanceWorkingDays,
        effectiveAvailableDaysAfterMaterialDelay,
        perDayShift,
        perDayShiftStandard,
        perDayShiftWithSunday,
        utilizationLevel,
        utilizationPct,
        isRedAlert,
        partsCount: rows.length,
        partCount: rows.length,
        rows
      };
    });
  };

  const allLineSummaries = buildLineSummaries(allPartRows);
  const allRedAlertLines = allLineSummaries.filter((l) => l.isRedAlert);

  const filteredPartRows =
    selectedMiniFactory === 'ALL'
      ? allPartRows
      : allPartRows.filter((r) => r.miniFactory === selectedMiniFactory);

  const lineSummaries = buildLineSummaries(filteredPartRows);
  const redAlertLines = lineSummaries.filter((l) => l.isRedAlert);

  const totalRequiredHours =
    Math.round(filteredPartRows.reduce((acc, r) => acc + r.requiredHours, 0) * 10) / 10;
  const totalRequiredShifts =
    Math.round(filteredPartRows.reduce((acc, r) => acc + r.requiredShifts, 0) * 10) / 10;
  const totalRequiredDays =
    Math.round((totalRequiredShifts / maxShiftsPerDay) * 10) / 10;

  return {
    config: {
      ...config,
      defaultEfficiency: defaultEff,
      hoursPerShift,
      maxShiftsPerDay,
      selectedMiniFactory,
      balanceDays
    },
    workingDaysInfo,
    balanceWorkingDays: balanceDays,
    includeSundaySimulation: Boolean(config.includeSundaySimulation),
    selectedMiniFactory,
    CalendarDetails: {
      sundayCount: workingDaysInfo.sundaysCount,
      totalCalendarDays: workingDaysInfo.totalCalendarDays,
      standardWorkingDays: workingDaysInfo.standardWorkingDays,
      withSundayWorkingDays: workingDaysInfo.withSundayWorkingDays
    },
    availableMiniFactories,
    partRows: filteredPartRows,
    lineSummaries,
    allLineSummaries,
    redAlertLines,
    allRedAlertLines,
    totalRequiredHours,
    totalRequiredHoursSigned: totalRequiredHours,
    totalRequiredShifts,
    totalRequiredShiftsSigned: totalRequiredShifts,
    totalRequiredDays,
    totalRequiredDaysSigned: totalRequiredDays
  };
}

/**
 * Finds the ComputedLineCapacitySummary for a given FG part number or Line code
 */
export function findLineCapacityForPartOrLine(
  study: LineCapacityStudyResult,
  partNo?: string,
  lineCode?: string
): ComputedLineCapacitySummary | undefined {
  const sourceList = study.allLineSummaries || study.lineSummaries;
  if (partNo) {
    for (const lineSum of sourceList) {
      if (lineSum.rows.some((r) => r.partNo === partNo)) {
        return lineSum;
      }
    }
  }
  if (lineCode) {
    const normalized = normalizeMF1LineCode(lineCode);
    return sourceList.find(
      (l) => l.line === normalized || l.displayLine === normalized
    );
  }
  return undefined;
}
