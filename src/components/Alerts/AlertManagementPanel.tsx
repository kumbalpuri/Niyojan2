import React, { useState, useMemo } from 'react';
import {
  Bell,
  BellRing,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Sliders,
  Package,
  Factory,
  Clock,
  Plus,
  Trash2,
  RotateCcw,
  Volume2,
  VolumeX,
  ArrowRight,
  X,
  Search,
  Check,
  ShieldAlert
} from 'lucide-react';
import {
  BOMItem,
  VendorBuyerItem,
  StockReportItem,
  MonthlyPlanItem,
  WeekDefinition,
  MB51TransactionItem,
  VendorDeliverySchedule,
  ProductionPlanVsActualItem,
  DailyShiftProductionPlanRow
} from '../../types';
import { LineCapacityStudyResult } from '../../utils/lineCapacityEngine';
import { computeRMWeeklyRequirements } from '../../utils/weeklyMrpEngine';
import { SubViewTab } from '../Sidebar';

export type AlertCategory = 'STOCK_LEVEL' | 'PRODUCTION_DELAY';
export type AlertSeverity = 'CRITICAL' | 'WARNING';

export type CustomRuleMetric =
  | 'FREE_STOCK_MIN'
  | 'SAFETY_COVERAGE_PCT_MIN'
  | 'WEEKLY_DEFICIT_MAX'
  | 'PLAN_ATTAINMENT_PCT_MIN'
  | 'PRODUCTION_DELAY_UNITS_MAX'
  | 'SHIFT_LOAD_MAX';

export interface CustomAlertRule {
  id: string;
  name: string;
  category: AlertCategory;
  targetScope: string; // 'ALL' or specific componentCode / fgCode / lineName
  metric: CustomRuleMetric;
  thresholdValue: number;
  severity: AlertSeverity;
  enabled: boolean;
}

export interface AlertThresholdConfig {
  // Master Switches
  enableStockAlerts: boolean;
  enableProductionDelayAlerts: boolean;
  autoToastOnBreach: boolean;
  showCriticalOnlyToasts?: boolean;

  // Stock Level Thresholds
  minFreeStockUnits: number; // Alert when unrestricted stock < X units
  minSafetyStockCoveragePct: number; // Alert when stock / safetyStock < X%
  maxWeeklyDeficitUnits: number; // Alert when projected weekly deficit > X units

  // Production Delay & Line Execution Thresholds
  minPlanAchievementPct: number; // Alert when Plan vs Actual achievement < X%
  maxProductionDelayUnits: number; // Alert when production shortfall/backlog > X units
  maxLineShiftLoadPerDay: number; // Alert when required shifts/day > X (e.g. 3.0)
  maxVendorDelayCount: number; // Alert when delayed/at-risk vendor schedules >= X

  // Custom Granular Rules
  customRules: CustomAlertRule[];
}

export interface AlertBreachEvent {
  id: string;
  ruleId: string;
  category: AlertCategory;
  severity: AlertSeverity;
  title: string;
  targetCode: string;
  targetDescription: string;
  metricLabel: string;
  actualValue: number;
  thresholdValue: number;
  unit: string;
  operator: '<' | '>' | '>=';
  formattedComparison: string;
  recommendedAction: string;
  targetSubView: SubViewTab;
  detectedAt: string;
}

export const DEFAULT_ALERT_THRESHOLD_CONFIG: AlertThresholdConfig = {
  enableStockAlerts: true,
  enableProductionDelayAlerts: true,
  autoToastOnBreach: true,
  showCriticalOnlyToasts: false,
  minFreeStockUnits: 400,
  minSafetyStockCoveragePct: 100,
  maxWeeklyDeficitUnits: 1500,
  minPlanAchievementPct: 92,
  maxProductionDelayUnits: 60,
  maxLineShiftLoadPerDay: 3.0,
  maxVendorDelayCount: 1,
  customRules: [
    {
      id: 'rule-rotor-stock',
      name: 'Precision Rotor Critical Floor Stock',
      category: 'STOCK_LEVEL',
      targetScope: '100202',
      metric: 'FREE_STOCK_MIN',
      thresholdValue: 500,
      severity: 'CRITICAL',
      enabled: true
    },
    {
      id: 'rule-line1-delay',
      name: 'Line-1 Max Production Delay Tolerance',
      category: 'PRODUCTION_DELAY',
      targetScope: 'Line-1',
      metric: 'PRODUCTION_DELAY_UNITS_MAX',
      thresholdValue: 40,
      severity: 'CRITICAL',
      enabled: true
    }
  ]
};

/**
 * Evaluates all configured Stock Level and Production Delay thresholds against live plant data.
 */
export function evaluateAlertThresholds(
  config: AlertThresholdConfig,
  params: {
    selectedMonth: string;
    boms: BOMItem[];
    vendorBuyers?: VendorBuyerItem[];
    stockList: StockReportItem[];
    monthlyPlans: MonthlyPlanItem[];
    weeks: WeekDefinition[];
    mb51List: MB51TransactionItem[];
    vendorDeliverySchedules: VendorDeliverySchedule[];
    planVsActualList: ProductionPlanVsActualItem[];
    dailyProductionPlanRows: DailyShiftProductionPlanRow[];
    lineCapacityStudy?: LineCapacityStudyResult;
    openingStockDate?: string;
  }
): AlertBreachEvent[] {
  const breaches: AlertBreachEvent[] = [];
  const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const {
    selectedMonth,
    boms,
    vendorBuyers = [],
    stockList,
    monthlyPlans,
    weeks,
    mb51List,
    vendorDeliverySchedules,
    planVsActualList,
    lineCapacityStudy,
    openingStockDate
  } = params;

  // 1. Evaluate Stock Level Thresholds
  if (config.enableStockAlerts) {
    const rmSummaries = computeRMWeeklyRequirements(
      selectedMonth,
      monthlyPlans,
      weeks,
      boms,
      vendorBuyers,
      mb51List,
      stockList,
      openingStockDate,
      vendorDeliverySchedules
    );

    rmSummaries.forEach((rm) => {
      // 1a. Minimum Unrestricted Free Stock Threshold
      if (rm.currentStock < config.minFreeStockUnits) {
        breaches.push({
          id: `stock-min-${rm.componentCode}`,
          ruleId: 'global-min-free-stock',
          category: 'STOCK_LEVEL',
          severity: rm.currentStock <= config.minFreeStockUnits * 0.6 ? 'CRITICAL' : 'WARNING',
          title: 'Low Unrestricted Stock Level',
          targetCode: rm.componentCode,
          targetDescription: rm.componentDescription,
          metricLabel: 'Unrestricted Stock (MB52)',
          actualValue: rm.currentStock,
          thresholdValue: config.minFreeStockUnits,
          unit: 'PC',
          operator: '<',
          formattedComparison: `${rm.currentStock.toLocaleString()} PC < Min ${config.minFreeStockUnits.toLocaleString()} PC`,
          recommendedAction: `Expedite open POs with ${rm.vendorName} or release quality stock.`,
          targetSubView: 'weekly_rm_matrix',
          detectedAt: nowTime
        });
      }

      // 1b. Safety Stock Coverage % Threshold
      if (rm.safetyStock > 0) {
        const coveragePct = Math.round((rm.currentStock / rm.safetyStock) * 100);
        if (coveragePct < config.minSafetyStockCoveragePct) {
          breaches.push({
            id: `stock-safety-${rm.componentCode}`,
            ruleId: 'global-min-safety-pct',
            category: 'STOCK_LEVEL',
            severity: coveragePct < 75 ? 'CRITICAL' : 'WARNING',
            title: 'Safety Stock Coverage Breached',
            targetCode: rm.componentCode,
            targetDescription: rm.componentDescription,
            metricLabel: 'Safety Stock Ratio',
            actualValue: coveragePct,
            thresholdValue: config.minSafetyStockCoveragePct,
            unit: '%',
            operator: '<',
            formattedComparison: `${coveragePct}% (${rm.currentStock.toLocaleString()}/${rm.safetyStock.toLocaleString()}) < ${config.minSafetyStockCoveragePct}%`,
            recommendedAction: `Replenish safety buffer for ${rm.componentCode}.`,
            targetSubView: 'supply_chain_one_pager',
            detectedAt: nowTime
          });
        }
      }

      // 1c. Maximum Weekly Projected Deficit Threshold
      if (rm.maxShortageQty > config.maxWeeklyDeficitUnits) {
        breaches.push({
          id: `stock-deficit-${rm.componentCode}`,
          ruleId: 'global-max-weekly-deficit',
          category: 'STOCK_LEVEL',
          severity: 'CRITICAL',
          title: 'Projected MRP Shortage Exceeds Limit',
          targetCode: rm.componentCode,
          targetDescription: rm.componentDescription,
          metricLabel: 'Projected Weekly Deficit',
          actualValue: rm.maxShortageQty,
          thresholdValue: config.maxWeeklyDeficitUnits,
          unit: 'PC',
          operator: '>',
          formattedComparison: `Deficit -${rm.maxShortageQty.toLocaleString()} PC > Max -${config.maxWeeklyDeficitUnits.toLocaleString()} PC`,
          recommendedAction: `Schedule urgent ASN delivery line in ME38 for ${rm.componentCode}.`,
          targetSubView: 'supply_chain_one_pager',
          detectedAt: nowTime
        });
      }
    });
  }

  // 2. Evaluate Production Delay & Line Execution Thresholds
  if (config.enableProductionDelayAlerts) {
    // 2a. Production Plan vs Actual Achievement & Delay Units
    planVsActualList.forEach((pva) => {
      const delayUnits = Math.max(0, pva.totalPlannedQty - pva.sapActualTotalQty);
      const achievementPct =
        pva.totalPlannedQty > 0
          ? Math.round((pva.sapActualTotalQty / pva.totalPlannedQty) * 1000) / 10
          : 100;

      if (achievementPct < config.minPlanAchievementPct) {
        breaches.push({
          id: `prod-ach-${pva.id}`,
          ruleId: 'global-min-plan-achievement',
          category: 'PRODUCTION_DELAY',
          severity: achievementPct < config.minPlanAchievementPct - 5 ? 'CRITICAL' : 'WARNING',
          title: 'Production Plan Attainment Below Threshold',
          targetCode: `${pva.productNumber} (${pva.lineName})`,
          targetDescription: `${pva.productName} · ${pva.planDate}`,
          metricLabel: 'Plan Attainment %',
          actualValue: achievementPct,
          thresholdValue: config.minPlanAchievementPct,
          unit: '%',
          operator: '<',
          formattedComparison: `${achievementPct}% (${pva.sapActualTotalQty}/${pva.totalPlannedQty}) < Min ${config.minPlanAchievementPct}%`,
          recommendedAction: pva.deviationRemark || `Review shift loss on ${pva.lineName}.`,
          targetSubView: 'daily_production_plan',
          detectedAt: nowTime
        });
      }

      if (delayUnits > config.maxProductionDelayUnits) {
        breaches.push({
          id: `prod-delay-${pva.id}`,
          ruleId: 'global-max-prod-delay-units',
          category: 'PRODUCTION_DELAY',
          severity: delayUnits > config.maxProductionDelayUnits * 1.5 ? 'CRITICAL' : 'WARNING',
          title: 'Production Output Delay Exceeds Threshold',
          targetCode: `${pva.lineName} · ${pva.productNumber}`,
          targetDescription: `${pva.productName} (${pva.miniFactory})`,
          metricLabel: 'Production Delay Qty',
          actualValue: delayUnits,
          thresholdValue: config.maxProductionDelayUnits,
          unit: 'PC',
          operator: '>',
          formattedComparison: `${delayUnits.toLocaleString()} PC delayed > Max ${config.maxProductionDelayUnits.toLocaleString()} PC`,
          recommendedAction: `Allocate recovery shift capacity on ${pva.lineName}.`,
          targetSubView: 'daily_production_plan',
          detectedAt: nowTime
        });
      }
    });

    // 2b. Line Shift Overload (> maxLineShiftLoadPerDay)
    if (lineCapacityStudy) {
      lineCapacityStudy.lineSummaries.forEach((lineSum) => {
        if (lineSum.perDayShift > config.maxLineShiftLoadPerDay) {
          const roundedShift = Math.round(lineSum.perDayShift * 10) / 10;
          breaches.push({
            id: `line-shift-${lineSum.line}`,
            ruleId: 'global-max-line-shift-load',
            category: 'PRODUCTION_DELAY',
            severity: roundedShift > 3.5 ? 'CRITICAL' : 'WARNING',
            title: 'Work Center Shift Load Bottleneck',
            targetCode: `${lineSum.line} (${lineSum.miniFactory})`,
            targetDescription: `${lineSum.partCount} FG Parts Assigned · ${Math.round(lineSum.utilizationPct)}% Load`,
            metricLabel: 'Required Shifts / Day',
            actualValue: roundedShift,
            thresholdValue: config.maxLineShiftLoadPerDay,
            unit: 'Sh/d',
            operator: '>',
            formattedComparison: `${roundedShift.toFixed(1)} Sh/d > Max ${config.maxLineShiftLoadPerDay.toFixed(1)} Sh/d`,
            recommendedAction: `Enable Sunday working or rebalance load on ${lineSum.line}.`,
            targetSubView: 'operational_line_capacity',
            detectedAt: nowTime
          });
        }
      });
    }

    // 2c. Delayed / At-Risk Supplier Delivery Schedules Impacting Production
    const delayedSchedules = vendorDeliverySchedules.filter(
      (s) =>
        s.deliveryStatus === 'DELAYED_AT_RISK' ||
        s.deliveryStatus === 'PARTIAL_PROMISE' ||
        s.deliveryStatus === 'CRITICAL_NO_PO'
    );
    if (delayedSchedules.length >= config.maxVendorDelayCount) {
      delayedSchedules.forEach((sched) => {
        const compDesc =
          boms.find((b) => b.componentCode === sched.componentCode)?.componentDescription ||
          sched.componentCode;
        breaches.push({
          id: `vendor-delay-${sched.id}`,
          ruleId: 'global-max-vendor-delay',
          category: 'PRODUCTION_DELAY',
          severity:
            sched.deliveryStatus === 'DELAYED_AT_RISK' || sched.deliveryStatus === 'CRITICAL_NO_PO'
              ? 'CRITICAL'
              : 'WARNING',
          title: `Supplier Schedule ${
            sched.deliveryStatus === 'DELAYED_AT_RISK' ? 'Delayed / At Risk' : 'Partial Promise'
          }`,
          targetCode: `${sched.componentCode} (${sched.poNumber})`,
          targetDescription: `${compDesc} · ${sched.vendorName}`,
          metricLabel: 'ASN Delivery Status',
          actualValue: sched.promisedQty,
          thresholdValue: config.maxVendorDelayCount,
          unit: 'PC',
          operator: '>=',
          formattedComparison: `${sched.deliveryStatus} (${sched.promisedQty.toLocaleString()} PC due ${sched.expectedDeliveryDate})`,
          recommendedAction: sched.notes || `Follow up with buyer ${sched.buyerName}.`,
          targetSubView: 'update_delivery_schedule',
          detectedAt: nowTime
        });
      });
    }
  }

  // 3. Evaluate Custom Granular Rules
  config.customRules
    .filter((r) => r.enabled)
    .forEach((rule) => {
      if (rule.metric === 'FREE_STOCK_MIN') {
        const matches = stockList.filter(
          (s) =>
            rule.targetScope === 'ALL' ||
            s.partNumber.toLowerCase() === rule.targetScope.toLowerCase()
        );
        matches.forEach((st) => {
          if (st.unrestrictedStock < rule.thresholdValue) {
            breaches.push({
              id: `custom-${rule.id}-${st.partNumber}`,
              ruleId: rule.id,
              category: 'STOCK_LEVEL',
              severity: rule.severity,
              title: rule.name,
              targetCode: st.partNumber,
              targetDescription: st.materialDescription,
              metricLabel: 'Custom Min Free Stock',
              actualValue: st.unrestrictedStock,
              thresholdValue: rule.thresholdValue,
              unit: st.uom || 'PC',
              operator: '<',
              formattedComparison: `${st.unrestrictedStock.toLocaleString()} < Rule Min ${rule.thresholdValue.toLocaleString()}`,
              recommendedAction: `Custom stock threshold breached for ${st.partNumber}.`,
              targetSubView: 'weekly_rm_matrix',
              detectedAt: nowTime
            });
          }
        });
      } else if (rule.metric === 'PRODUCTION_DELAY_UNITS_MAX') {
        const matches = planVsActualList.filter(
          (p) =>
            rule.targetScope === 'ALL' ||
            p.lineName.toLowerCase() === rule.targetScope.toLowerCase() ||
            p.productNumber.toLowerCase() === rule.targetScope.toLowerCase()
        );
        matches.forEach((pva) => {
          const delay = Math.max(0, pva.totalPlannedQty - pva.sapActualTotalQty);
          if (delay > rule.thresholdValue) {
            breaches.push({
              id: `custom-${rule.id}-${pva.id}`,
              ruleId: rule.id,
              category: 'PRODUCTION_DELAY',
              severity: rule.severity,
              title: rule.name,
              targetCode: `${pva.lineName} · ${pva.productNumber}`,
              targetDescription: pva.productName,
              metricLabel: 'Custom Max Delay Units',
              actualValue: delay,
              thresholdValue: rule.thresholdValue,
              unit: 'PC',
              operator: '>',
              formattedComparison: `${delay.toLocaleString()} PC delayed > Rule Max ${rule.thresholdValue.toLocaleString()} PC`,
              recommendedAction: `Custom production delay rule triggered on ${pva.lineName}.`,
              targetSubView: 'daily_production_plan',
              detectedAt: nowTime
            });
          }
        });
      }
    });

  // Sort CRITICAL first, then by category
  return breaches.sort((a, b) => {
    if (a.severity !== b.severity) {
      return a.severity === 'CRITICAL' ? -1 : 1;
    }
    return a.category.localeCompare(b.category);
  });
}

// ============================================================================
// FLOATING TOAST NOTIFICATION STACK COMPONENT
// ============================================================================
interface AlertToastContainerProps {
  toasts: AlertBreachEvent[];
  onDismissToast: (id: string) => void;
  onDismissAll: () => void;
  onNavigateToView: (subView: SubViewTab) => void;
  onOpenAlertPanel: () => void;
}

export const AlertToastContainer: React.FC<AlertToastContainerProps> = ({
  toasts,
  onDismissToast,
  onDismissAll,
  onNavigateToView,
  onOpenAlertPanel
}) => {
  if (toasts.length === 0) return null;

  const visibleToasts = toasts.slice(0, 4);

  return (
    <div
      className="fixed bottom-9 right-4 z-50 w-96 max-w-[calc(100vw-2rem)] space-y-2 pointer-events-none no-print"
      role="region"
      aria-label="Threshold Breach Notifications"
    >
      {/* Header Bar when multiple toasts exist */}
      {toasts.length > 1 && (
        <div className="pointer-events-auto flex items-center justify-between px-3 py-1.5 rounded-md bg-slate-900/95 text-white text-[11px] border border-slate-700 shadow-lg">
          <div className="flex items-center gap-1.5 font-semibold">
            <BellRing className="w-3.5 h-3.5 text-amber-400" />
            <span>{toasts.length} Active Threshold Breaches</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenAlertPanel}
              className="text-blue-300 hover:text-white font-mono underline cursor-pointer"
            >
              Configure
            </button>
            <button
              type="button"
              onClick={onDismissAll}
              className="text-slate-300 hover:text-white font-mono cursor-pointer"
            >
              Dismiss All
            </button>
          </div>
        </div>
      )}

      {visibleToasts.map((toast) => {
        const isCritical = toast.severity === 'CRITICAL';
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-lg border p-3 shadow-lg transition-all duration-150 ${
              isCritical
                ? 'bg-white dark:bg-slate-900 border-rose-300 dark:border-rose-800 text-slate-900 dark:text-slate-100'
                : 'bg-white dark:bg-slate-900 border-amber-300 dark:border-amber-800 text-slate-900 dark:text-slate-100'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                {isCritical ? (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono">
                    <span
                      className={`font-bold ${
                        isCritical ? 'text-rose-700 dark:text-rose-400' : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {toast.severity}
                    </span>
                    <span>·</span>
                    <span className="text-slate-500">
                      {toast.category === 'STOCK_LEVEL' ? 'STOCK THRESHOLD' : 'PRODUCTION DELAY'}
                    </span>
                    <span>·</span>
                    <span className="text-slate-400">{toast.detectedAt}</span>
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                    {toast.title}: {toast.targetCode}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                    {toast.targetDescription}
                  </div>
                  <div className="mt-1 text-[11px] font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                    {toast.formattedComparison}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDismissToast(toast.id)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5 cursor-pointer"
                title="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-800 text-[11px]">
              <span className="text-slate-500 dark:text-slate-400 truncate">
                {toast.recommendedAction}
              </span>
              <button
                type="button"
                onClick={() => {
                  onNavigateToView(toast.targetSubView);
                  onDismissToast(toast.id);
                }}
                className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
              >
                <span>Inspect</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ============================================================================
// ALERT MANAGEMENT WORKSPACE & MODAL PANEL COMPONENT
// ============================================================================
interface AlertManagementPanelProps {
  config: AlertThresholdConfig;
  onUpdateConfig: (nextConfig: AlertThresholdConfig) => void;
  onResetDefaultConfig: () => void;
  breaches: AlertBreachEvent[];
  onTriggerTestToast: (breach?: AlertBreachEvent) => void;
  onNavigateToView: (subView: SubViewTab) => void;
  isModal?: boolean;
  onCloseModal?: () => void;
}

export const AlertManagementPanel: React.FC<AlertManagementPanelProps> = ({
  config,
  onUpdateConfig,
  onResetDefaultConfig,
  breaches,
  onTriggerTestToast,
  onNavigateToView,
  isModal = false,
  onCloseModal
}) => {
  const [activeTab, setActiveTab] = useState<'THRESHOLDS' | 'ACTIVE_BREACHES' | 'CUSTOM_RULES'>(
    'THRESHOLDS'
  );
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | AlertCategory>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Draft state for new custom rule
  const [newRuleName, setNewRuleName] = useState('');
  const [newRuleCategory, setNewRuleCategory] = useState<AlertCategory>('STOCK_LEVEL');
  const [newRuleTarget, setNewRuleTarget] = useState('100301');
  const [newRuleMetric, setNewRuleMetric] = useState<CustomRuleMetric>('FREE_STOCK_MIN');
  const [newRuleValue, setNewRuleValue] = useState<number>(600);
  const [newRuleSeverity, setNewRuleSeverity] = useState<AlertSeverity>('CRITICAL');

  const stockBreachesCount = useMemo(
    () => breaches.filter((b) => b.category === 'STOCK_LEVEL').length,
    [breaches]
  );
  const prodDelayBreachesCount = useMemo(
    () => breaches.filter((b) => b.category === 'PRODUCTION_DELAY').length,
    [breaches]
  );
  const criticalBreachesCount = useMemo(
    () => breaches.filter((b) => b.severity === 'CRITICAL').length,
    [breaches]
  );

  const filteredBreaches = useMemo(() => {
    return breaches.filter((b) => {
      const matchCat = categoryFilter === 'ALL' || b.category === categoryFilter;
      const term = searchTerm.trim().toLowerCase();
      const matchSearch =
        !term ||
        b.targetCode.toLowerCase().includes(term) ||
        b.targetDescription.toLowerCase().includes(term) ||
        b.title.toLowerCase().includes(term) ||
        b.metricLabel.toLowerCase().includes(term);
      return matchCat && matchSearch;
    });
  }, [breaches, categoryFilter, searchTerm]);

  const handleUpdateField = <K extends keyof AlertThresholdConfig>(
    key: K,
    value: AlertThresholdConfig[K]
  ) => {
    onUpdateConfig({
      ...config,
      [key]: value
    });
  };

  const handleAddCustomRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleName.trim()) return;
    const rule: CustomAlertRule = {
      id: `custom-${Date.now()}`,
      name: newRuleName.trim(),
      category: newRuleCategory,
      targetScope: newRuleTarget.trim() || 'ALL',
      metric: newRuleMetric,
      thresholdValue: Number(newRuleValue) || 0,
      severity: newRuleSeverity,
      enabled: true
    };
    onUpdateConfig({
      ...config,
      customRules: [rule, ...config.customRules]
    });
    setNewRuleName('');
  };

  const handleToggleCustomRule = (id: string) => {
    onUpdateConfig({
      ...config,
      customRules: config.customRules.map((r) =>
        r.id === id ? { ...r, enabled: !r.enabled } : r
      )
    });
  };

  const handleDeleteCustomRule = (id: string) => {
    onUpdateConfig({
      ...config,
      customRules: config.customRules.filter((r) => r.id !== id)
    });
  };

  const content = (
    <div className="space-y-3 text-xs text-slate-800 dark:text-slate-200">
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-center justify-center text-rose-600 dark:text-rose-400">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-slate-900 dark:text-white">
                Alert Management &amp; Threshold Control Center
              </h1>
              <span className="text-[11px] font-mono text-slate-500">
                · T-Code: ZALRT · Live Monitoring
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Configure stock level and production delay thresholds to trigger real-time toast notifications when breached.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Auto-Toast Switch */}
          <button
            type="button"
            onClick={() => handleUpdateField('autoToastOnBreach', !config.autoToastOnBreach)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 ${
              config.autoToastOnBreach
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700'
            }`}
            title="Enable or mute automatic toast notifications when thresholds are breached"
          >
            {config.autoToastOnBreach ? (
              <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-slate-500" />
            )}
            <span>Auto-Toasts: {config.autoToastOnBreach ? 'ON' : 'MUTED'}</span>
          </button>

          {/* Test / Scan Breaches Now Button */}
          <button
            type="button"
            onClick={() => onTriggerTestToast()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
            title="Scan all stock and production thresholds and trigger toast notifications for active breaches"
          >
            <BellRing className="w-3.5 h-3.5" />
            <span>Trigger Breach Toasts ({breaches.length})</span>
          </button>

          {/* Reset Defaults */}
          <button
            type="button"
            onClick={onResetDefaultConfig}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-semibold border border-slate-300 dark:border-slate-700 transition cursor-pointer whitespace-nowrap shrink-0"
            title="Restore default threshold settings"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>

          {isModal && onCloseModal && (
            <button
              type="button"
              onClick={onCloseModal}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-semibold transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 font-mono tabular-nums">
        <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-sans font-semibold text-slate-500">
              Total Active Breaches
            </div>
            <div className="text-[10px] font-sans text-slate-400">
              Across Plant 1000
            </div>
          </div>
          <div className="text-lg font-extrabold text-slate-900 dark:text-white">
            {breaches.length}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-rose-200 dark:border-rose-900/60 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-sans font-semibold text-rose-700 dark:text-rose-400">
              Critical Severity Alerts
            </div>
            <div className="text-[10px] font-sans text-rose-500">
              Immediate action required
            </div>
          </div>
          <div className="text-lg font-extrabold text-rose-600 dark:text-rose-400">
            {criticalBreachesCount}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-blue-200 dark:border-blue-900/60 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-sans font-semibold text-blue-700 dark:text-blue-400">
              Stock Level Breaches
            </div>
            <div className="text-[10px] font-sans text-slate-400">
              Min stock: {config.minFreeStockUnits} PC · Safety: {config.minSafetyStockCoveragePct}%
            </div>
          </div>
          <div className="text-lg font-extrabold text-blue-700 dark:text-blue-400">
            {stockBreachesCount}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-amber-200 dark:border-amber-900/60 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-sans font-semibold text-amber-700 dark:text-amber-400">
              Production Delay Breaches
            </div>
            <div className="text-[10px] font-sans text-slate-400">
              Min achv: {config.minPlanAchievementPct}% · Max delay: {config.maxProductionDelayUnits} PC
            </div>
          </div>
          <div className="text-lg font-extrabold text-amber-700 dark:text-amber-400">
            {prodDelayBreachesCount}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
          <button
            type="button"
            onClick={() => setActiveTab('THRESHOLDS')}
            className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'THRESHOLDS'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-blue-600" />
            <span>1. Threshold Configuration</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ACTIVE_BREACHES')}
            className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'ACTIVE_BREACHES'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Bell className="w-3.5 h-3.5 text-rose-600" />
            <span>2. Active Breach Feed ({breaches.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('CUSTOM_RULES')}
            className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'CUSTOM_RULES'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Plus className="w-3.5 h-3.5 text-emerald-600" />
            <span>3. Part &amp; Line Rules ({config.customRules.length})</span>
          </button>
        </div>

        <div className="text-[11px] text-slate-500 font-mono">
          Adjusting any threshold immediately re-evaluates plant data and triggers toast notifications.
        </div>
      </div>

      {/* TAB 1: THRESHOLD CONFIGURATION */}
      {activeTab === 'THRESHOLDS' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {/* Left Card: Stock Level Thresholds */}
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-blue-600" />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Stock Level Thresholds (MB52 &amp; MRP)
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Triggers alerts when component inventory or safety coverage drops below target.
                    </p>
                  </div>
                </div>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={config.enableStockAlerts}
                    onChange={(e) => handleUpdateField('enableStockAlerts', e.target.checked)}
                    className="accent-blue-600 w-4 h-4"
                  />
                  <span>Enabled ({stockBreachesCount} active)</span>
                </label>
              </div>

              {/* Control 1: Minimum Unrestricted Free Stock */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-800 dark:text-slate-200">
                    Minimum Unrestricted Stock Level (Units)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      step={50}
                      value={config.minFreeStockUnits}
                      onChange={(e) =>
                        handleUpdateField('minFreeStockUnits', Math.max(0, Number(e.target.value)))
                      }
                      className="w-24 px-2 py-1 text-right font-mono font-bold border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
                    />
                    <span className="text-slate-500 font-mono">PC</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2000}
                  step={50}
                  value={config.minFreeStockUnits}
                  onChange={(e) => handleUpdateField('minFreeStockUnits', Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>0 PC</span>
                  <span>Default: 400 PC</span>
                  <span>2,000 PC</span>
                </div>
              </div>

              {/* Control 2: Minimum Safety Stock Coverage % */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-800 dark:text-slate-200">
                    Minimum Safety Stock Coverage Ratio (%)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={10}
                      max={250}
                      step={5}
                      value={config.minSafetyStockCoveragePct}
                      onChange={(e) =>
                        handleUpdateField(
                          'minSafetyStockCoveragePct',
                          Math.max(0, Number(e.target.value))
                        )
                      }
                      className="w-24 px-2 py-1 text-right font-mono font-bold border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
                    />
                    <span className="text-slate-500 font-mono">%</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={25}
                  max={200}
                  step={5}
                  value={config.minSafetyStockCoveragePct}
                  onChange={(e) =>
                    handleUpdateField('minSafetyStockCoveragePct', Number(e.target.value))
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>25% (Severe)</span>
                  <span>100% (At Safety Stock)</span>
                  <span>200% (2x Buffer)</span>
                </div>
              </div>

              {/* Control 3: Maximum Projected Weekly Shortage / Deficit */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-800 dark:text-slate-200">
                    Maximum Weekly Projected MRP Deficit (Units)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={20000}
                      step={250}
                      value={config.maxWeeklyDeficitUnits}
                      onChange={(e) =>
                        handleUpdateField(
                          'maxWeeklyDeficitUnits',
                          Math.max(0, Number(e.target.value))
                        )
                      }
                      className="w-24 px-2 py-1 text-right font-mono font-bold border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
                    />
                    <span className="text-slate-500 font-mono">PC</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={10000}
                  step={250}
                  value={config.maxWeeklyDeficitUnits}
                  onChange={(e) =>
                    handleUpdateField('maxWeeklyDeficitUnits', Number(e.target.value))
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>0 PC (Zero Tolerance)</span>
                  <span>1,500 PC</span>
                  <span>10,000 PC</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px]">
              <span className="text-slate-500">
                Currently triggering <strong>{stockBreachesCount}</strong> stock alert(s)
              </span>
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('STOCK_LEVEL');
                  setActiveTab('ACTIVE_BREACHES');
                }}
                className="font-semibold text-blue-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>View Stock Breaches</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Right Card: Production Delay & Capacity Thresholds */}
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Factory className="w-4 h-4 text-amber-600" />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Production Delay &amp; Line Load Thresholds (MF50 / CM01)
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Triggers alerts when line output lags plan, shift load exceeds capacity, or ASNs are delayed.
                    </p>
                  </div>
                </div>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={config.enableProductionDelayAlerts}
                    onChange={(e) =>
                      handleUpdateField('enableProductionDelayAlerts', e.target.checked)
                    }
                    className="accent-amber-600 w-4 h-4"
                  />
                  <span>Enabled ({prodDelayBreachesCount} active)</span>
                </label>
              </div>

              {/* Control 1: Minimum Plan vs Actual Achievement % */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-800 dark:text-slate-200">
                    Minimum Plan-vs-Actual Achievement Rate (%)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={50}
                      max={100}
                      step={1}
                      value={config.minPlanAchievementPct}
                      onChange={(e) =>
                        handleUpdateField(
                          'minPlanAchievementPct',
                          Math.min(100, Math.max(0, Number(e.target.value)))
                        )
                      }
                      className="w-24 px-2 py-1 text-right font-mono font-bold border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
                    />
                    <span className="text-slate-500 font-mono">%</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={70}
                  max={100}
                  step={1}
                  value={config.minPlanAchievementPct}
                  onChange={(e) =>
                    handleUpdateField('minPlanAchievementPct', Number(e.target.value))
                  }
                  className="w-full accent-amber-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>70%</span>
                  <span>Default: 92%</span>
                  <span>100% (Strict Plan)</span>
                </div>
              </div>

              {/* Control 2: Maximum Production Delay / Shortfall Units */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-800 dark:text-slate-200">
                    Maximum Shift / Daily Production Delay (Units)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      step={10}
                      value={config.maxProductionDelayUnits}
                      onChange={(e) =>
                        handleUpdateField(
                          'maxProductionDelayUnits',
                          Math.max(0, Number(e.target.value))
                        )
                      }
                      className="w-24 px-2 py-1 text-right font-mono font-bold border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
                    />
                    <span className="text-slate-500 font-mono">PC</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={300}
                  step={10}
                  value={config.maxProductionDelayUnits}
                  onChange={(e) =>
                    handleUpdateField('maxProductionDelayUnits', Number(e.target.value))
                  }
                  className="w-full accent-amber-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>0 PC</span>
                  <span>Default: 60 PC</span>
                  <span>300 PC</span>
                </div>
              </div>

              {/* Control 3: Maximum Daily Shift Load per Work Center */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-800 dark:text-slate-200">
                    Maximum Work Center Shift Load (Shifts / Day)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={6}
                      step={0.1}
                      value={config.maxLineShiftLoadPerDay}
                      onChange={(e) =>
                        handleUpdateField(
                          'maxLineShiftLoadPerDay',
                          Math.max(1, Number(e.target.value))
                        )
                      }
                      className="w-24 px-2 py-1 text-right font-mono font-bold border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
                    />
                    <span className="text-slate-500 font-mono">Sh/d</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={1.5}
                  max={4.5}
                  step={0.1}
                  value={config.maxLineShiftLoadPerDay}
                  onChange={(e) =>
                    handleUpdateField('maxLineShiftLoadPerDay', Number(e.target.value))
                  }
                  className="w-full accent-amber-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>1.5 Sh/d</span>
                  <span>3.0 Sh/d (24h Cap)</span>
                  <span>4.5 Sh/d</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px]">
              <span className="text-slate-500">
                Currently triggering <strong>{prodDelayBreachesCount}</strong> production delay alert(s)
              </span>
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('PRODUCTION_DELAY');
                  setActiveTab('ACTIVE_BREACHES');
                }}
                className="font-semibold text-amber-700 dark:text-amber-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>View Production Delays</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ACTIVE BREACH FEED */}
      {activeTab === 'ACTIVE_BREACHES' && (
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter('ALL')}
                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                  categoryFilter === 'ALL'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-600 border border-slate-300 dark:border-slate-700'
                }`}
              >
                All ({breaches.length})
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('STOCK_LEVEL')}
                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                  categoryFilter === 'STOCK_LEVEL'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-600 border border-slate-300 dark:border-slate-700'
                }`}
              >
                Stock Level ({stockBreachesCount})
              </button>
              <button
                type="button"
                onClick={() => setCategoryFilter('PRODUCTION_DELAY')}
                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                  categoryFilter === 'PRODUCTION_DELAY'
                    ? 'bg-amber-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-600 border border-slate-300 dark:border-slate-700'
                }`}
              >
                Production Delays ({prodDelayBreachesCount})
              </button>
            </div>

            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter part, line, metric..."
                className="w-full pl-8 pr-2.5 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          {filteredBreaches.length === 0 ? (
            <div className="p-10 text-center text-slate-500">
              <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto mb-2" />
              <div className="font-bold text-slate-700 dark:text-slate-200">
                No Active Threshold Breaches
              </div>
              <div className="text-[11px] mt-0.5">
                All monitored stock levels and production lines are operating within your configured thresholds.
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase">
                    <th className="py-2 px-3">Severity</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3">Part / Production Line</th>
                    <th className="py-2 px-3">Breached Metric</th>
                    <th className="py-2 px-3 text-right">Actual vs Threshold</th>
                    <th className="py-2 px-3">Recommended Action</th>
                    <th className="py-2 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredBreaches.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-2.5 px-3 font-mono font-bold">
                        <span
                          className={
                            b.severity === 'CRITICAL'
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          {b.severity}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 font-mono text-[11px]">
                        {b.category === 'STOCK_LEVEL' ? 'STOCK_LEVEL' : 'PROD_DELAY'}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-bold text-slate-900 dark:text-white">
                          {b.targetCode}
                        </div>
                        <div className="text-[11px] text-slate-500">{b.targetDescription}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {b.title}
                        </div>
                        <div className="text-[10px] text-slate-400">{b.metricLabel}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400">
                        {b.formattedComparison}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                        {b.recommendedAction}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onTriggerTestToast(b)}
                            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold cursor-pointer"
                            title="Send toast notification for this breach"
                          >
                            Toast
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onNavigateToView(b.targetSubView);
                              if (isModal && onCloseModal) onCloseModal();
                            }}
                            className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>Open</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CUSTOM PART & LINE RULES */}
      {activeTab === 'CUSTOM_RULES' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Add New Rule Form */}
          <form
            onSubmit={handleAddCustomRule}
            className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Add Custom Part / Production Line Rule
            </h3>
            <p className="text-[11px] text-slate-500">
              Create dedicated alert rules for specific bottleneck components (e.g. 100201, 100301) or work centers (e.g. Line-1, Line-3).
            </p>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Rule Description
              </label>
              <input
                type="text"
                required
                value={newRuleName}
                onChange={(e) => setNewRuleName(e.target.value)}
                placeholder="e.g., Stator Housing Minimum Buffer"
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Category
                </label>
                <select
                  value={newRuleCategory}
                  onChange={(e) => {
                    const cat = e.target.value as AlertCategory;
                    setNewRuleCategory(cat);
                    setNewRuleMetric(
                      cat === 'STOCK_LEVEL' ? 'FREE_STOCK_MIN' : 'PRODUCTION_DELAY_UNITS_MAX'
                    );
                  }}
                  className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="STOCK_LEVEL">Stock Level</option>
                  <option value="PRODUCTION_DELAY">Production Delay</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Target Part / Line Code
                </label>
                <input
                  type="text"
                  value={newRuleTarget}
                  onChange={(e) => setNewRuleTarget(e.target.value)}
                  placeholder="ALL, 100201, or Line-1"
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Threshold Value
                </label>
                <input
                  type="number"
                  required
                  value={newRuleValue}
                  onChange={(e) => setNewRuleValue(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Alert Severity
                </label>
                <select
                  value={newRuleSeverity}
                  onChange={(e) => setNewRuleSeverity(e.target.value as AlertSeverity)}
                  className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
                >
                  <option value="CRITICAL">CRITICAL</option>
                  <option value="WARNING">WARNING</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2 px-4 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Save &amp; Activate Rule</span>
            </button>
          </form>

          {/* Existing Custom Rules Table */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 font-bold text-slate-800 dark:text-slate-200">
              Configured Granular Alert Rules ({config.customRules.length})
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase">
                  <th className="py-2 px-3">Active</th>
                  <th className="py-2 px-3">Rule Name</th>
                  <th className="py-2 px-3">Target</th>
                  <th className="py-2 px-3 text-right">Threshold</th>
                  <th className="py-2 px-3">Severity</th>
                  <th className="py-2 px-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {config.customRules.map((rule) => (
                  <tr key={rule.id}>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => handleToggleCustomRule(rule.id)}
                        className={`w-5 h-5 rounded flex items-center justify-center border cursor-pointer ${
                          rule.enabled
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-slate-300 text-transparent'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                      </button>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                      {rule.name}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                      {rule.targetScope}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">
                      {rule.metric === 'FREE_STOCK_MIN'
                        ? `< ${rule.thresholdValue.toLocaleString()} PC`
                        : `> ${rule.thresholdValue.toLocaleString()} PC`}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold">
                      <span
                        className={
                          rule.severity === 'CRITICAL' ? 'text-rose-700' : 'text-amber-700'
                        }
                      >
                        {rule.severity}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomRule(rule.id)}
                        className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                        title="Delete rule"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto no-print">
        <div className="bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-300 dark:border-slate-800 shadow-2xl max-w-5xl w-full p-4 max-h-[90vh] overflow-y-auto">
          {content}
        </div>
      </div>
    );
  }

  return content;
};
