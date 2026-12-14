import {
  BOMItem,
  VendorBuyerItem,
  WeekDefinition,
  MonthlyPlanItem,
  MB51TransactionItem,
  StockReportItem,
  VendorDeliverySchedule,
  FGWeeklyCoverageSummary,
  RMWeeklyRequirementSummary
} from '../types';
import { getEffectiveStockSnapshot, normalizeToISODate } from './mb52LockEngine';

/**
 * Helper to check if a date falls within a week definition range
 */
export function isDateInWeek(dateStr: string, week: WeekDefinition): boolean {
  if (!dateStr || !week.startDate || !week.endDate) return false;
  const norm = normalizeToISODate(dateStr);
  return norm >= week.startDate && norm <= week.endDate;
}

/**
 * Helper to count inclusive calendar days between two YYYY-MM-DD dates
 */
export function countInclusiveDays(startStr?: string, endStr?: string): number {
  if (!startStr || !endStr) return 0;
  const s = new Date(`${normalizeToISODate(startStr)}T00:00:00Z`);
  const e = new Date(`${normalizeToISODate(endStr)}T00:00:00Z`);
  if (isNaN(s.getTime()) || isNaN(e.getTime()) || e < s) return 0;
  const diffDays = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(0, diffDays);
}

/**
 * Formats an ISO YYYY-MM-DD date as DD-MMM-YYYY (e.g. "10-Aug-2026")
 */
export function formatShortMB52Date(isoDate?: string): string {
  const norm = normalizeToISODate(isoDate);
  if (!norm || !/^\d{4}-\d{2}-\d{2}$/.test(norm)) return isoDate || 'N/A';
  const [yr, mo, dy] = norm.split('-');
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];
  const mIdx = Math.max(0, Math.min(11, parseInt(mo, 10) - 1));
  return `${dy}-${months[mIdx]}-${yr}`;
}

export interface WeekGrossReqCalculation {
  fullWeekGrossReq: number;
  proratedGrossReq: number;
  totalWeekDays: number;
  activeDaysCount: number;
  effectiveStartDate: string;
  mb52UploadDate: string;
  prorationFactor: number;
  isElapsedBeforeMb52: boolean;
  isProrated: boolean;
}

/**
 * Core helper that derives a week's Gross Requirement strictly from the specific MB52 stock upload date:
 * 1. If the week ended before the MB52 upload date (week.endDate < mb52UploadDate), 0 days remain -> Gross Req = 0.
 * 2. If the MB52 upload date falls within the week (week.startDate < mb52UploadDate <= week.endDate),
 *    only the remaining days from mb52UploadDate to week.endDate (inclusive) are active ->
 *    Gross Req = Math.round(fullWeekGrossReq * (activeDaysCount / totalWeekDays)).
 * 3. If the week starts on or after the MB52 upload date (week.startDate >= mb52UploadDate),
 *    all days in the week are active -> Gross Req = Math.round(fullWeekGrossReq).
 */
export function calculateWeekGrossRequirementFromMB52Date(
  fullWeekGrossReq: number,
  week: WeekDefinition,
  mb52UploadDateStr?: string,
  selectedMonth?: string
): WeekGrossReqCalculation {
  const weekStart = normalizeToISODate(week.startDate);
  const weekEnd = normalizeToISODate(week.endDate);
  const totalWeekDays =
    countInclusiveDays(weekStart, weekEnd) || week.daysCount || 7;
  const normUploadDate = normalizeToISODate(mb52UploadDateStr);
  const monthPrefix = selectedMonth || week.month || weekStart.slice(0, 7);

  if (!normUploadDate) {
    return {
      fullWeekGrossReq: Math.round(fullWeekGrossReq),
      proratedGrossReq: Math.round(fullWeekGrossReq),
      totalWeekDays,
      activeDaysCount: totalWeekDays,
      effectiveStartDate: weekStart,
      mb52UploadDate: weekStart,
      prorationFactor: 1,
      isElapsedBeforeMb52: false,
      isProrated: false
    };
  }

  // If MB52 upload date is in a later month than this week's month, the entire week is already elapsed
  if (monthPrefix && normUploadDate.slice(0, 7) > monthPrefix) {
    return {
      fullWeekGrossReq: Math.round(fullWeekGrossReq),
      proratedGrossReq: 0,
      totalWeekDays,
      activeDaysCount: 0,
      effectiveStartDate: normUploadDate,
      mb52UploadDate: normUploadDate,
      prorationFactor: 0,
      isElapsedBeforeMb52: true,
      isProrated: true
    };
  }

  // If MB52 upload date is in an earlier month than this week's month, the entire week is in the future
  if (monthPrefix && normUploadDate.slice(0, 7) < monthPrefix) {
    return {
      fullWeekGrossReq: Math.round(fullWeekGrossReq),
      proratedGrossReq: Math.round(fullWeekGrossReq),
      totalWeekDays,
      activeDaysCount: totalWeekDays,
      effectiveStartDate: weekStart,
      mb52UploadDate: normUploadDate,
      prorationFactor: 1,
      isElapsedBeforeMb52: false,
      isProrated: false
    };
  }

  // Case 1: Week completely elapsed prior to the MB52 upload date
  if (normUploadDate > weekEnd) {
    return {
      fullWeekGrossReq: Math.round(fullWeekGrossReq),
      proratedGrossReq: 0,
      totalWeekDays,
      activeDaysCount: 0,
      effectiveStartDate: normUploadDate,
      mb52UploadDate: normUploadDate,
      prorationFactor: 0,
      isElapsedBeforeMb52: true,
      isProrated: true
    };
  }

  // Case 2: MB52 upload date falls inside this week (partial week from normUploadDate to weekEnd)
  if (normUploadDate > weekStart && normUploadDate <= weekEnd) {
    const activeDaysCount = countInclusiveDays(normUploadDate, weekEnd);
    const prorationFactor =
      totalWeekDays > 0
        ? Math.min(1, Math.max(0, activeDaysCount / totalWeekDays))
        : 0;
    const proratedGrossReq = Math.round(fullWeekGrossReq * prorationFactor);

    return {
      fullWeekGrossReq: Math.round(fullWeekGrossReq),
      proratedGrossReq,
      totalWeekDays,
      activeDaysCount,
      effectiveStartDate: normUploadDate,
      mb52UploadDate: normUploadDate,
      prorationFactor,
      isElapsedBeforeMb52: false,
      isProrated: activeDaysCount < totalWeekDays
    };
  }

  // Case 3: Week starts on or after the MB52 upload date (full week active)
  return {
    fullWeekGrossReq: Math.round(fullWeekGrossReq),
    proratedGrossReq: Math.round(fullWeekGrossReq),
    totalWeekDays,
    activeDaysCount: totalWeekDays,
    effectiveStartDate: weekStart,
    mb52UploadDate: normUploadDate,
    prorationFactor: 1,
    isElapsedBeforeMb52: false,
    isProrated: false
  };
}

/**
 * Resolves the effective MB52 upload date for a selected month.
 */
export function resolveMonthMB52UploadDate(
  stockList: StockReportItem[] = [],
  selectedMonth: string,
  openingStockDate?: string
): string {
  const normOpening = normalizeToISODate(openingStockDate);
  const activeItems = stockList.filter((s) => !s.isPreviousUpload);
  const pool = activeItems.length > 0 ? activeItems : stockList;

  const datesInMonth = pool
    .map((s) => normalizeToISODate(s.uploadDate || s.stockDate || s.lastUpdated))
    .filter((d) => d && d.startsWith(selectedMonth))
    .sort((a, b) => b.localeCompare(a));

  const uniqueDatesInMonth = Array.from(new Set(datesInMonth));

  // If openingStockDate is explicitly set in the selected month and stockList has a single uniform date,
  // respect openingStockDate so changing the MB52 date picker immediately updates calculations.
  if (
    normOpening &&
    normOpening.startsWith(selectedMonth) &&
    uniqueDatesInMonth.length <= 1
  ) {
    return normOpening;
  }

  if (datesInMonth.length > 0) {
    // Use the earliest active upload date in the month as the table's week visibility horizon
    // so any week needed by at least one component is visible.
    return datesInMonth[0];
  }

  if (normOpening && normOpening.startsWith(selectedMonth)) {
    return normOpening;
  }

  const allDates = pool
    .map((s) => normalizeToISODate(s.uploadDate || s.stockDate || s.lastUpdated))
    .filter(Boolean)
    .sort((a, b) => b.localeCompare(a));

  if (allDates.length > 0 && allDates[0].startsWith(selectedMonth)) {
    return allDates[0];
  }

  return `${selectedMonth}-10`;
}

/**
 * Resolves the specific MB52 upload date for an individual component or FG part.
 */
export function resolvePartSpecificMB52UploadDate(
  partNumber: string,
  stockList: StockReportItem[] = [],
  selectedMonth: string,
  openingStockDate?: string
): string {
  const fallbackMonthDate = resolveMonthMB52UploadDate(
    stockList,
    selectedMonth,
    openingStockDate
  );
  const normOpening = normalizeToISODate(openingStockDate);

  const activeItems = stockList.filter((s) => !s.isPreviousUpload);
  const pool = activeItems.length > 0 ? activeItems : stockList;

  // Check if all items in stockList share a single uniform upload date
  const allMonthDates = Array.from(
    new Set(
      pool
        .map((s) => normalizeToISODate(s.uploadDate || s.stockDate || s.lastUpdated))
        .filter((d) => d && d.startsWith(selectedMonth))
    )
  );

  // Find records specifically for this partNumber
  const partRecords = pool
    .filter((s) => s.partNumber === partNumber)
    .map((s) => normalizeToISODate(s.uploadDate || s.stockDate || s.lastUpdated))
    .filter(Boolean)
    .sort((a, b) => b.localeCompare(a));

  const partDatesInMonth = partRecords.filter((d) => d.startsWith(selectedMonth));

  // If this specific part has its own distinct upload date in the selected month, use it
  if (partDatesInMonth.length > 0) {
    if (
      allMonthDates.length === 1 &&
      normOpening &&
      normOpening.startsWith(selectedMonth)
    ) {
      return normOpening;
    }
    return partDatesInMonth[0];
  }

  return fallbackMonthDate;
}

/**
 * Returns only the non-elapsed weeks for the selected month based on the MB52 upload date.
 * Any week whose endDate is strictly before the MB52 upload date has already elapsed and is excluded.
 */
export function getActiveMonthWeeks(
  weeks: WeekDefinition[],
  selectedMonth: string,
  mb52UploadDate: string,
  stockList?: StockReportItem[]
): WeekDefinition[] {
  const monthWeeks = weeks
    .filter((w) => w.month === selectedMonth)
    .sort((a, b) => a.weekNo - b.weekNo);

  const normMb52 = normalizeToISODate(mb52UploadDate);

  // If stockList has multiple distinct upload dates in this month, use the earliest one to determine visible columns
  let earliestActiveDate = normMb52;
  if (stockList && stockList.length > 0) {
    const activeDatesInMonth = stockList
      .filter((s) => !s.isPreviousUpload)
      .map((s) => normalizeToISODate(s.uploadDate || s.stockDate))
      .filter((d) => d && d.startsWith(selectedMonth))
      .sort((a, b) => a.localeCompare(b));

    if (
      activeDatesInMonth.length > 0 &&
      new Set(activeDatesInMonth).size > 1 &&
      activeDatesInMonth[0] < earliestActiveDate
    ) {
      earliestActiveDate = activeDatesInMonth[0];
    }
  }

  if (!earliestActiveDate || !earliestActiveDate.startsWith(selectedMonth)) {
    return monthWeeks;
  }

  const nonElapsed = monthWeeks.filter(
    (w) => !w.endDate || w.endDate >= earliestActiveDate
  );
  return nonElapsed.length > 0 ? nonElapsed : monthWeeks;
}

/**
 * Helper to match an MB51 transaction to a week definition
 */
export function getWeekForTransaction(
  tx: MB51TransactionItem,
  weeks: WeekDefinition[]
): WeekDefinition | undefined {
  if (tx.weekId) {
    const found = weeks.find((w) => w.id === tx.weekId);
    if (found) return found;
  }
  return weeks.find((w) => isDateInWeek(tx.postingDate, w));
}

/**
 * Computes FG Weekly Plan vs Actual Receipts (MB51 101 prefix 7) vs Dispatches (MB51 601)
 * Excludes elapsed weeks prior to the MB52 upload date and prorates requirements from the MB52 upload date.
 */
export function computeFGWeeklyCoverage(
  selectedMonth: string,
  monthlyPlans: MonthlyPlanItem[],
  weeks: WeekDefinition[],
  mb51List: MB51TransactionItem[],
  stockList: StockReportItem[],
  openingStockDate?: string
): FGWeeklyCoverageSummary[] {
  const effectiveOpeningDate = resolveMonthMB52UploadDate(
    stockList,
    selectedMonth,
    openingStockDate
  );

  const activeMonthWeeks = getActiveMonthWeeks(
    weeks,
    selectedMonth,
    effectiveOpeningDate,
    stockList
  );

  const monthPlans = monthlyPlans.filter((p) => p.month === selectedMonth);

  return monthPlans.map((plan) => {
    const matchingStocks = stockList
      .filter((s) => s.partNumber === plan.fgCode && !s.isPreviousUpload)
      .sort((a, b) => {
        const dateA = a.uploadDate || a.stockDate || '';
        const dateB = b.uploadDate || b.stockDate || '';
        return dateB.localeCompare(dateA);
      });
    const stockItem = matchingStocks[0];
    const startingStock = stockItem ? stockItem.unrestrictedStock : 0;
    const itemBaselineDate = resolvePartSpecificMB52UploadDate(
      plan.fgCode,
      stockList,
      selectedMonth,
      effectiveOpeningDate
    );

    let rollingStock = startingStock;
    let totalActualProd = 0;
    let totalActualDisp = 0;
    let totalPlanTarget = 0;

    const weekSummaries = activeMonthWeeks.map((week) => {
      const rawPlanTarget = plan.weeklyBreakdown[week.id] || 0;
      const reqCalc = calculateWeekGrossRequirementFromMB52Date(
        rawPlanTarget,
        week,
        itemBaselineDate,
        selectedMonth
      );

      const planTarget = reqCalc.proratedGrossReq;
      totalPlanTarget += planTarget;

      const fgReceipts = mb51List.filter((tx) => {
        const isMvt101 = tx.movementType === '101';
        const isThisFG = tx.partNumber === plan.fgCode;
        const matchesWeek =
          tx.weekId === week.id || isDateInWeek(tx.postingDate, week);
        const afterBaseline =
          !itemBaselineDate ||
          !itemBaselineDate.startsWith(selectedMonth) ||
          tx.postingDate >= itemBaselineDate;
        return isMvt101 && isThisFG && matchesWeek && afterBaseline;
      });

      const actualProd = fgReceipts.reduce((sum, tx) => sum + tx.quantity, 0);
      totalActualProd += actualProd;

      const fgDispatches = mb51List.filter((tx) => {
        const isMvt601 = tx.movementType === '601';
        const isThisFG = tx.partNumber === plan.fgCode;
        const matchesWeek =
          tx.weekId === week.id || isDateInWeek(tx.postingDate, week);
        const afterBaseline =
          !itemBaselineDate ||
          !itemBaselineDate.startsWith(selectedMonth) ||
          tx.postingDate >= itemBaselineDate;
        return isMvt601 && isThisFG && matchesWeek && afterBaseline;
      });

      const actualDisp = fgDispatches.reduce((sum, tx) => sum + tx.quantity, 0);
      totalActualDisp += actualDisp;

      const variance = actualProd - planTarget;
      rollingStock = rollingStock + actualProd - actualDisp;

      return {
        weekId: week.id,
        weekNo: week.weekNo,
        weekLabel: week.weekLabel,
        daysCount: reqCalc.activeDaysCount,
        planTarget,
        actualProductionReceipt: actualProd,
        variance,
        actualDispatch: actualDisp,
        closingStock: Math.round(rollingStock)
      };
    });

    const achievementRate =
      totalPlanTarget > 0 ? (totalActualProd / totalPlanTarget) * 100 : 0;

    return {
      fgCode: plan.fgCode,
      fgDescription: plan.fgDescription,
      customerName: plan.customerName,
      startingStock,
      monthlyPlanTarget: totalPlanTarget || plan.monthlyTarget,
      weeks: weekSummaries,
      totalActualProduction: totalActualProd,
      totalActualDispatch: totalActualDisp,
      overallAchievementRate: Math.round(achievementRate * 10) / 10
    };
  });
}

/**
 * Computes Consolidated RM/PM Requirements from each component's specific MB52 Upload Date onwards:
 * - Excludes elapsed weeks prior to MB52 upload date
 * - Derives Gross Requirement strictly from the specific MB52 upload date (active remaining days / total week days)
 * - Uses Expected Delivery (VendorDeliverySchedule / POs) instead of 101 Inward entries
 * - Tracks Current Stock as of the specific MB52 upload date
 */
export function computeRMWeeklyRequirements(
  selectedMonth: string,
  monthlyPlans: MonthlyPlanItem[],
  weeks: WeekDefinition[],
  boms: BOMItem[],
  vendorBuyers: VendorBuyerItem[],
  _mb51List: MB51TransactionItem[],
  stockList: StockReportItem[],
  openingStockDate?: string,
  vendorDeliverySchedules: VendorDeliverySchedule[] = []
): RMWeeklyRequirementSummary[] {
  const effectiveOpeningDate = resolveMonthMB52UploadDate(
    stockList,
    selectedMonth,
    openingStockDate
  );

  // Only include non-elapsed weeks
  const activeMonthWeeks = getActiveMonthWeeks(
    weeks,
    selectedMonth,
    effectiveOpeningDate,
    stockList
  );

  const monthPlans = monthlyPlans.filter((p) => p.month === selectedMonth);

  // 1. Group BOM items by componentCode
  const componentMap = new Map<
    string,
    {
      componentCode: string;
      componentDescription: string;
      category: 'RM' | 'PM';
      uom: string;
      usedInFGs: { fgCode: string; fgDescription: string; usagePerFG: number }[];
    }
  >();

  boms.forEach((bom) => {
    const existing = componentMap.get(bom.componentCode);
    if (existing) {
      if (!existing.usedInFGs.some((f) => f.fgCode === bom.fgCode)) {
        existing.usedInFGs.push({
          fgCode: bom.fgCode,
          fgDescription: bom.fgDescription,
          usagePerFG: bom.qty
        });
      }
    } else {
      componentMap.set(bom.componentCode, {
        componentCode: bom.componentCode,
        componentDescription: bom.componentDescription,
        category: bom.category || (bom.componentCode.startsWith('8') ? 'PM' : 'RM'),
        uom: bom.uom,
        usedInFGs: [
          {
            fgCode: bom.fgCode,
            fgDescription: bom.fgDescription,
            usagePerFG: bom.qty
          }
        ]
      });
    }
  });

  const summaries: RMWeeklyRequirementSummary[] = [];

  componentMap.forEach((comp) => {
    const vbMapping = vendorBuyers.find((vb) =>
      vb.suppliedComponents.includes(comp.componentCode)
    );
    const buyerName = vbMapping ? vbMapping.buyerName : 'Unassigned Buyer';
    const vendorName = vbMapping ? vbMapping.vendorName : 'Direct / Spot Vendor';
    const vendorCode = vbMapping ? vbMapping.vendorCode : 'V-NONE';
    const leadTimeDays = vbMapping ? vbMapping.leadTimeDays : 7;

    // Resolve this component's specific MB52 upload date and physical stock snapshot
    const compStockUploadDate = resolvePartSpecificMB52UploadDate(
      comp.componentCode,
      stockList,
      selectedMonth,
      effectiveOpeningDate
    );

    const baselineSnapshot = getEffectiveStockSnapshot(
      comp.componentCode,
      stockList,
      undefined,
      compStockUploadDate
    );

    const initialCurrentStock = Math.round(baselineSnapshot.totalPhysicalStock);
    const initialSafetyStock = Math.round(baselineSnapshot.safetyStock);

    let rollingStock = initialCurrentStock;
    const allMatchedPOsForMonth: VendorDeliverySchedule[] = [];

    const weekSummaries = activeMonthWeeks.map((week) => {
      const openingForThisWeek = Math.round(rollingStock);

      // 1. Compute full-week unprorated Gross Requirement from all parent FG plans
      let fullWeekGrossReq = 0;
      comp.usedInFGs.forEach((fgUsage) => {
        const fgPlan = monthPlans.find((p) => p.fgCode === fgUsage.fgCode);
        if (fgPlan) {
          const fgWeekQty = fgPlan.weeklyBreakdown[week.id] || 0;
          fullWeekGrossReq += fgWeekQty * fgUsage.usagePerFG;
        }
      });

      // 2. Derive Gross Requirement strictly based on this component's MB52 upload date
      const reqCalc = calculateWeekGrossRequirementFromMB52Date(
        fullWeekGrossReq,
        week,
        compStockUploadDate,
        selectedMonth
      );

      const grossReqForWeek = reqCalc.proratedGrossReq;

      // 3. Expected Delivery (POs from vendorDeliverySchedules) on or after MB52 upload date
      const weekScheduledPOs = vendorDeliverySchedules.filter((sched) => {
        if (sched.componentCode !== comp.componentCode) return false;
        if (sched.deliveryStatus === 'CANCELLED') return false;
        const schedDate = normalizeToISODate(sched.expectedDeliveryDate);
        if (
          compStockUploadDate &&
          compStockUploadDate.startsWith(selectedMonth) &&
          schedDate &&
          schedDate < compStockUploadDate
        ) {
          return false;
        }
        const matchesWeek =
          sched.weekId === week.id ||
          (schedDate ? isDateInWeek(schedDate, week) : false);
        return matchesWeek;
      });

      weekScheduledPOs.forEach((po) => {
        if (!allMatchedPOsForMonth.some((existing) => existing.id === po.id)) {
          allMatchedPOsForMonth.push(po);
        }
      });

      const expectedDeliveryQty = reqCalc.isElapsedBeforeMb52
        ? 0
        : Math.round(
            weekScheduledPOs.reduce(
              (sum, s) => sum + (Number(s.promisedQty) || 0),
              0
            )
          );

      // 4. Rolling Projected Stock = Opening + Expected Delivery - Gross Req (from MB52 upload date)
      rollingStock = rollingStock + expectedDeliveryQty - grossReqForWeek;

      let status: 'OK' | 'WARNING' | 'SHORTAGE' = 'OK';
      let deficit = 0;

      if (rollingStock < 0) {
        status = 'SHORTAGE';
        deficit = Math.abs(rollingStock);
      } else if (rollingStock < initialSafetyStock) {
        status = 'WARNING';
        deficit = initialSafetyStock - rollingStock;
      }

      return {
        weekId: week.id,
        weekNo: week.weekNo,
        weekLabel: week.weekLabel,
        startDate: week.startDate,
        endDate: week.endDate,
        effectiveStartDate: reqCalc.effectiveStartDate,
        totalDaysCount: reqCalc.totalWeekDays,
        activeDaysCount: reqCalc.activeDaysCount,
        fullWeekGrossRequirement: reqCalc.fullWeekGrossReq,
        prorationFactor: reqCalc.prorationFactor,
        isElapsedBeforeMb52: reqCalc.isElapsedBeforeMb52,
        grossRequirement: grossReqForWeek,
        expectedDeliveryQty,
        actualInwardReceipt: expectedDeliveryQty,
        scheduledPOs: weekScheduledPOs,
        projectedStock: Math.round(rollingStock),
        deficit: Math.round(deficit),
        status,
        currentStock: openingForThisWeek,
        safetyStock: initialSafetyStock
      };
    });

    const totalGrossReq = weekSummaries.reduce(
      (sum, s) => sum + s.grossRequirement,
      0
    );
    const totalExpectedReceipt = weekSummaries.reduce(
      (sum, s) => sum + s.expectedDeliveryQty,
      0
    );
    const maxShortage =
      weekSummaries.length > 0
        ? Math.max(...weekSummaries.map((s) => s.deficit))
        : 0;
    const overallStatus = weekSummaries.some((s) => s.status === 'SHORTAGE')
      ? 'SHORTAGE'
      : weekSummaries.some((s) => s.status === 'WARNING')
      ? 'WARNING'
      : 'OK';

    const sortedPOs = [...allMatchedPOsForMonth].sort((a, b) =>
      normalizeToISODate(a.expectedDeliveryDate).localeCompare(
        normalizeToISODate(b.expectedDeliveryDate)
      )
    );
    const nextPO = sortedPOs[0];

    summaries.push({
      componentCode: comp.componentCode,
      componentDescription: comp.componentDescription,
      category: comp.category,
      uom: comp.uom,
      buyerName,
      vendorName,
      vendorCode,
      leadTimeDays,
      currentStock: initialCurrentStock,
      stockUploadDate: compStockUploadDate,
      safetyStock: initialSafetyStock,
      usedInFGs: comp.usedInFGs,
      weeks: weekSummaries,
      totalGrossRequirement: Math.round(totalGrossReq),
      totalExpectedReceipt: Math.round(totalExpectedReceipt),
      totalInwardReceived: Math.round(totalExpectedReceipt),
      nextExpectedDeliveryDate: nextPO?.expectedDeliveryDate,
      nextExpectedPoNumber: nextPO?.poNumber,
      overallStatus,
      maxShortageQty: Math.round(maxShortage)
    });
  });

  // Default sort by Criticality: SHORTAGE first, then WARNING, then OK, then maxShortageQty
  return summaries.sort((a, b) => {
    const score = (s: string) =>
      s === 'SHORTAGE' ? 3 : s === 'WARNING' ? 2 : 1;
    const diff = score(b.overallStatus) - score(a.overallStatus);
    if (diff !== 0) return diff;
    return b.maxShortageQty - a.maxShortageQty;
  });
}
