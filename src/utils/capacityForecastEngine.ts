import {
  MonthlyPlanItem,
  WeekDefinition,
  LineCapacityMasterItem,
  LineCapacityStudyConfig
} from '../types';

export type CapacityForecastLineStatus = 'CRUNCH' | 'WARNING' | 'SAFE';

export interface ForecastLineDetail {
  line: string;
  displayLine: string;
  miniFactory: string;
  plannedUnits: number;
  requiredHours: number;
  requiredShifts: number;
  perDayShift: number;
  saturationPercentage: number; // e.g. (perDayShift / 3.0) * 100
  status: CapacityForecastLineStatus;
  overload: number; // shifts/day above 3.0 (0 if <= 3.0)
  headroom: number; // shifts/day below 3.0 (0 if > 3.0)
  majorParts: string[];
}

export interface ForecastMiniFactorySummary {
  miniFactory: string; // 'MF1', 'MF2', 'MF3'
  averagePerDayShift: number;
  maxPerDayShift: number;
  peakLine: string;
  totalPlannedUnits: number;
  totalRequiredShifts: number;
  isWarning: boolean; // trends towards 3-shift limit (>= 2.5 Sh/d)
  isCritical: boolean; // exceeds 3.0 shifts/day
  saturationPercentage: number;
  status: CapacityForecastLineStatus;
  lines: ForecastLineDetail[];
}

export interface WeekCapacityForecast {
  weekId: string;
  weekNo: number;
  weekLabel: string;
  startDate: string;
  endDate: string;
  calendarDays: number;
  sundaysCount: number;
  workingDays: number;
  miniFactoriesForecast: ForecastMiniFactorySummary[];
  hasTrendingRisk: boolean; // true if any line >= 2.5 Sh/d or MF trends to 3
  hasCriticalCrunch: boolean; // true if any line > 3.0 Sh/d
  warningCount: number;
  criticalCount: number;
  highestShiftLine: string;
  highestShiftValue: number;
  highestShiftMiniFactory: string;
}

export interface CapacityForecastResult {
  activeWeekNo: number;
  activeWeekLabel: string;
  forecastWeeks: WeekCapacityForecast[];
  hasAnyUpcomingWarning: boolean;
  hasAnyUpcomingCritical: boolean;
  earliestRiskWeekLabel: string;
  earliestRiskWeekNo: number | null;
  totalRiskLinesCount: number;
  summaryWarningText: string;
  criticalMiniFactories: string[];
  trendingMiniFactories: string[];
}

/**
 * Computes ahead-of-time Capacity Forecast for upcoming weeks across all Mini-Factories.
 * Analyzes planned demand in monthlyPlans vs. line capacity (Output/Hr & Efficiency),
 * projecting shift requirements against the strict 3.0 shift/day operational ceiling.
 */
export function computeUpcomingCapacityForecast(
  monthlyPlans: MonthlyPlanItem[] = [],
  weeks: WeekDefinition[] = [],
  lineCapacityMaster: LineCapacityMasterItem[] = [],
  config?: LineCapacityStudyConfig,
  selectedMonth: string = '2026-08',
  currentWeekId?: string
): CapacityForecastResult {
  const defaultEfficiency = config?.defaultEfficiency || 0.8;
  const hoursPerShift = config?.hoursPerShift || 7.5;
  const maxShiftsPerDay = config?.maxShiftsPerDay || 3.0;

  // Filter weeks for the selected month and sort chronologically
  const monthWeeks = weeks
    .filter((w) => w.month === selectedMonth)
    .sort((a, b) => a.weekNo - b.weekNo);

  // Identify active current week (default Week 2: 08-14 Aug)
  const activeWeek =
    (currentWeekId ? monthWeeks.find((w) => w.id === currentWeekId) : undefined) ||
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

  // Upcoming weeks are those strictly after the active week
  const upcomingWeeks = monthWeeks.filter((w) => w.weekNo > activeWeek.weekNo);

  // Group line capacity master items by Line and MiniFactory
  const lineMasterMap = new Map<string, LineCapacityMasterItem[]>();
  lineCapacityMaster.forEach((item) => {
    const key = `${item.miniFactory || 'MF1'}::${item.line}`;
    if (!lineMasterMap.has(key)) {
      lineMasterMap.set(key, []);
    }
    lineMasterMap.get(key)!.push(item);
  });

  // Also build FG code to MonthlyPlan map for the month
  const plansForMonth = monthlyPlans.filter((p) => p.month === selectedMonth);
  const planByFgMap = new Map<string, MonthlyPlanItem>();
  plansForMonth.forEach((p) => {
    planByFgMap.set(p.fgCode, p);
  });

  const forecastWeeks: WeekCapacityForecast[] = upcomingWeeks.map((week) => {
    // Calculate working days in upcoming week (exclude Sundays)
    let calendarDays = week.daysCount || 7;
    let sundaysCount = 0;
    const startObj = new Date(`${week.startDate}T00:00:00`);
    const endObj = new Date(`${week.endDate}T00:00:00`);

    if (!isNaN(startObj.getTime()) && !isNaN(endObj.getTime()) && startObj <= endObj) {
      calendarDays = 0;
      const cursor = new Date(startObj);
      while (cursor <= endObj) {
        calendarDays++;
        if (cursor.getDay() === 0) {
          sundaysCount++;
        }
        cursor.setDate(cursor.getDate() + 1);
      }
    } else {
      sundaysCount = Math.max(0, calendarDays - (week.workingDays || 6));
    }
    const workingDays = Math.max(1, calendarDays - sundaysCount);

    // Mini-factories to evaluate dynamically (supports >3 Mini-Factories)
    const mfSet = new Set<string>(['MF1', 'MF2', 'MF3', 'MF4']);
    lineCapacityMaster.forEach((it) => {
      if (it.miniFactory && it.miniFactory.trim()) {
        mfSet.add(it.miniFactory.trim());
      }
    });
    const allMFs = Array.from(mfSet).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    );
    const miniFactoriesForecast: ForecastMiniFactorySummary[] = allMFs.map((mf) => {
      // Find all lines belonging to this MF
      const mfLineKeys = Array.from(lineMasterMap.keys()).filter((k) =>
        k.startsWith(`${mf}::`)
      );

      const lines: ForecastLineDetail[] = mfLineKeys.map((key) => {
        const lineItems = lineMasterMap.get(key) || [];
        const first = lineItems[0];
        const line = first.line;
        const displayLine = line.replace('-', '');

        let totalPlannedUnits = 0;
        let totalRequiredHours = 0;
        const majorParts: string[] = [];

        lineItems.forEach((part) => {
          const plan = planByFgMap.get(part.partNo);
          // If in monthly plan, take weeklyBreakdown for this upcoming week
          // If not explicitly in monthly plan, use baseline prorated target derived from balanceQty
          let partTarget = 0;
          if (plan && plan.weeklyBreakdown && plan.weeklyBreakdown[week.id] !== undefined) {
            partTarget = plan.weeklyBreakdown[week.id] || 0;
          } else {
            // Estimate based on part's operational balance baseline
            const baseAbs = Math.abs(part.balanceQty);
            partTarget = Math.round(baseAbs > 0 ? baseAbs * 0.95 : 1200);
          }

          const efficiency =
            part.efficiency !== undefined && part.efficiency > 0
              ? part.efficiency
              : defaultEfficiency;
          const effectiveOutputPerHour = Math.max(1, part.maxOutputPerHr * efficiency);
          const partHours = partTarget / effectiveOutputPerHour;

          totalPlannedUnits += partTarget;
          totalRequiredHours += partHours;
          if (part.description) {
            majorParts.push(part.description);
          }
        });

        const totalRequiredShifts = totalRequiredHours / hoursPerShift;
        const perDayShift = totalRequiredShifts / workingDays;
        const saturationPercentage = (perDayShift / maxShiftsPerDay) * 100;

        let status: CapacityForecastLineStatus = 'SAFE';
        if (perDayShift > maxShiftsPerDay) {
          status = 'CRUNCH';
        } else if (perDayShift >= 2.5) {
          status = 'WARNING'; // Trending towards the 3-shift limit (83%+ capacity)
        }

        const overload = Math.max(0, perDayShift - maxShiftsPerDay);
        const headroom = Math.max(0, maxShiftsPerDay - perDayShift);

        return {
          line,
          displayLine,
          miniFactory: mf,
          plannedUnits: totalPlannedUnits,
          requiredHours: Math.round(totalRequiredHours * 10) / 10,
          requiredShifts: Math.round(totalRequiredShifts * 10) / 10,
          perDayShift: Math.round(perDayShift * 10) / 10,
          saturationPercentage: Math.round(saturationPercentage),
          status,
          overload: Math.round(overload * 10) / 10,
          headroom: Math.round(headroom * 10) / 10,
          majorParts: majorParts.slice(0, 3)
        };
      });

      const avgPerDayShift =
        lines.length > 0
          ? lines.reduce((sum, l) => sum + l.perDayShift, 0) / lines.length
          : 0;

      let maxLine = lines[0];
      lines.forEach((l) => {
        if (!maxLine || l.perDayShift > maxLine.perDayShift) {
          maxLine = l;
        }
      });

      const maxPerDayShift = maxLine ? maxLine.perDayShift : 0;
      const peakLine = maxLine ? maxLine.displayLine : 'Line1';
      const isCritical = lines.some((l) => l.status === 'CRUNCH');
      const isWarning = isCritical || lines.some((l) => l.status === 'WARNING') || avgPerDayShift >= 2.4;

      let mfStatus: CapacityForecastLineStatus = 'SAFE';
      if (isCritical) mfStatus = 'CRUNCH';
      else if (isWarning) mfStatus = 'WARNING';

      return {
        miniFactory: mf,
        averagePerDayShift: Math.round(avgPerDayShift * 10) / 10,
        maxPerDayShift: Math.round(maxPerDayShift * 10) / 10,
        peakLine,
        totalPlannedUnits: lines.reduce((sum, l) => sum + l.plannedUnits, 0),
        totalRequiredShifts: Math.round(lines.reduce((sum, l) => sum + l.requiredShifts, 0) * 10) / 10,
        isWarning,
        isCritical,
        saturationPercentage: Math.round((maxPerDayShift / maxShiftsPerDay) * 100),
        status: mfStatus,
        lines
      };
    });

    const hasCriticalCrunch = miniFactoriesForecast.some((mf) => mf.isCritical);
    const hasTrendingRisk = hasCriticalCrunch || miniFactoriesForecast.some((mf) => mf.isWarning);

    let criticalCount = 0;
    let warningCount = 0;
    let highestLine = 'Line1';
    let highestValue = 0;
    let highestMF = 'MF1';

    miniFactoriesForecast.forEach((mf) => {
      mf.lines.forEach((l) => {
        if (l.status === 'CRUNCH') criticalCount++;
        else if (l.status === 'WARNING') warningCount++;

        if (l.perDayShift > highestValue) {
          highestValue = l.perDayShift;
          highestLine = l.displayLine;
          highestMF = mf.miniFactory;
        }
      });
    });

    return {
      weekId: week.id,
      weekNo: week.weekNo,
      weekLabel: week.weekLabel,
      startDate: week.startDate,
      endDate: week.endDate,
      calendarDays,
      sundaysCount,
      workingDays,
      miniFactoriesForecast,
      hasTrendingRisk,
      hasCriticalCrunch,
      warningCount,
      criticalCount,
      highestShiftLine: highestLine,
      highestShiftValue: highestValue,
      highestShiftMiniFactory: highestMF
    };
  });

  const hasAnyUpcomingCritical = forecastWeeks.some((w) => w.hasCriticalCrunch);
  const hasAnyUpcomingWarning =
    hasAnyUpcomingCritical || forecastWeeks.some((w) => w.hasTrendingRisk);

  const riskWeeks = forecastWeeks.filter((w) => w.hasTrendingRisk);
  const earliestRiskWeek = riskWeeks[0];

  const criticalMFsSet = new Set<string>();
  const trendingMFsSet = new Set<string>();
  let totalRiskLinesCount = 0;

  forecastWeeks.forEach((w) => {
    w.miniFactoriesForecast.forEach((mf) => {
      if (mf.isCritical) {
        criticalMFsSet.add(mf.miniFactory);
      } else if (mf.isWarning) {
        trendingMFsSet.add(mf.miniFactory);
      }
      totalRiskLinesCount += mf.lines.filter(
        (l) => l.status === 'CRUNCH' || l.status === 'WARNING'
      ).length;
    });
  });

  const criticalMiniFactories = Array.from(criticalMFsSet);
  const trendingMiniFactories = Array.from(trendingMFsSet);

  let summaryWarningText = '';
  if (earliestRiskWeek) {
    if (earliestRiskWeek.hasCriticalCrunch) {
      summaryWarningText = `W${earliestRiskWeek.weekNo} Forecast: ${earliestRiskWeek.criticalCount} Line(s) > 3.0 Sh/d in ${criticalMiniFactories.join(', ') || earliestRiskWeek.highestShiftMiniFactory} (${earliestRiskWeek.highestShiftLine}: ${earliestRiskWeek.highestShiftValue.toFixed(1)} Sh/d)`;
    } else {
      summaryWarningText = `W${earliestRiskWeek.weekNo} Forecast: Trending towards 3-shift limit (Peak: ${earliestRiskWeek.highestShiftValue.toFixed(1)} Sh/d on ${earliestRiskWeek.highestShiftLine})`;
    }
  }

  return {
    activeWeekNo: activeWeek.weekNo,
    activeWeekLabel: activeWeek.weekLabel,
    forecastWeeks,
    hasAnyUpcomingWarning,
    hasAnyUpcomingCritical,
    earliestRiskWeekLabel: earliestRiskWeek ? earliestRiskWeek.weekLabel : '',
    earliestRiskWeekNo: earliestRiskWeek ? earliestRiskWeek.weekNo : null,
    totalRiskLinesCount,
    summaryWarningText,
    criticalMiniFactories,
    trendingMiniFactories
  };
}
