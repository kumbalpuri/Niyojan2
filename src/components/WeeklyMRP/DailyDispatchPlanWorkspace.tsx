import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  DailyDispatchPlanRow,
  PalletSizeMasterItem,
  SalesPriceMasterItem,
  StockReportItem,
  DailyShiftProductionPlanRow,
  MonthlyPlanItem,
  MB51TransactionItem,
  UserRole,
  IncoTermCode,
  DispatchDeviationCode,
  DISPATCH_DEVIATION_CODE_MASTER
} from '../../types';
import {
  computeAutoDispatchForRow,
  syncDispatchPlanWithLiveMastersAndMRP,
  computeDispatchTrackerSummary,
  computeRowVelocityAndDeviation,
  computeDispatchMovementBreakdown,
  computeMonthlyDispatchTrajectorySeries
} from '../../utils/dispatchPlanEngine';
import { BrandLogo } from '../BrandLogo';
import { DeviationDrilldownModal } from './DeviationDrilldownModal';
import {
  downloadExcelWorkbook,
  parseSpreadsheetFile,
  pickSpreadsheetValue,
  parseNumericCell
} from '../../utils/excelTemplateEngine';
import {
  Truck,
  Sparkles,
  RefreshCw,
  Save,
  Lock,
  Unlock,
  History,
  Printer,
  Download,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  X,
  Eye,
  EyeOff,
  BarChart3,
  TrendingUp,
  TrendingDown,
  Upload,
  ClipboardCheck,
  Calendar,
  ArrowDownRight
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LabelList
} from 'recharts';

export interface DispatchRevisionDiffItem {
  rowId: string;
  miniFactory: string;
  partNumber: string;
  productName: string;
  customerName: string;
  fieldLabel: string;
  previousValue: string | number;
  newValue: string | number;
  deltaQty?: number;
}

export interface DailyDispatchRevisionLogEntry {
  revisionNumber: number;
  revisionCode: string;
  dispatchDate: string;
  releasedAt: string;
  releasedByRole: string;
  comment: string;
  changeDiffs: DispatchRevisionDiffItem[];
  totalDispatchPcs: number;
  totalDispatchMioINR: number;
  totalPallets: number;
}

interface StoredDispatchReleaseState {
  isPlanReleased: boolean;
  dispatchDate: string;
  releasedSnapshot: DailyDispatchPlanRow[] | null;
  revisionHistory: DailyDispatchRevisionLogEntry[];
}

const DISPATCH_RELEASE_STORAGE_KEY = 'niyojan_daily_dispatch_plan_release_v3';
export const SYSTEM_TODAY_ISO = '2026-11-09';

function cloneDispatchRows(rows: DailyDispatchPlanRow[]): DailyDispatchPlanRow[] {
  return JSON.parse(JSON.stringify(rows));
}

function computeDispatchDiffs(
  prevRows: DailyDispatchPlanRow[] | null,
  nextRows: DailyDispatchPlanRow[]
): DispatchRevisionDiffItem[] {
  if (!prevRows || prevRows.length === 0) return [];
  const diffs: DispatchRevisionDiffItem[] = [];
  const prevMap = new Map<string, DailyDispatchPlanRow>();
  prevRows.forEach((r) => prevMap.set(r.id, r));

  nextRows.forEach((curr) => {
    const old = prevMap.get(curr.id);
    if (!old) {
      if (curr.plannedDispatchQty > 0) {
        diffs.push({
          rowId: curr.id,
          miniFactory: curr.miniFactory,
          partNumber: curr.partNumber,
          productName: curr.productName,
          customerName: curr.customerName,
          fieldLabel: 'New Product Added to Dispatch Plan',
          previousValue: 0,
          newValue: curr.plannedDispatchQty,
          deltaQty: curr.plannedDispatchQty
        });
      }
      return;
    }

    if ((old.plannedDispatchQty || 0) !== (curr.plannedDispatchQty || 0)) {
      diffs.push({
        rowId: curr.id,
        miniFactory: curr.miniFactory,
        partNumber: curr.partNumber,
        productName: curr.productName,
        customerName: curr.customerName,
        fieldLabel: 'Planned Dispatch Qty',
        previousValue: old.plannedDispatchQty || 0,
        newValue: curr.plannedDispatchQty || 0,
        deltaQty: (curr.plannedDispatchQty || 0) - (old.plannedDispatchQty || 0)
      });
    }

    if ((old.actualDispatchQty || 0) !== (curr.actualDispatchQty || 0)) {
      diffs.push({
        rowId: curr.id,
        miniFactory: curr.miniFactory,
        partNumber: curr.partNumber,
        productName: curr.productName,
        customerName: curr.customerName,
        fieldLabel: 'Actual Dispatch Qty (Mvt 601/641/602)',
        previousValue: old.actualDispatchQty || 0,
        newValue: curr.actualDispatchQty || 0,
        deltaQty: (curr.actualDispatchQty || 0) - (old.actualDispatchQty || 0)
      });
    }

    if ((old.deviationCode || 'DSP-00') !== (curr.deviationCode || 'DSP-00')) {
      diffs.push({
        rowId: curr.id,
        miniFactory: curr.miniFactory,
        partNumber: curr.partNumber,
        productName: curr.productName,
        customerName: curr.customerName,
        fieldLabel: 'Deviation Code',
        previousValue: old.deviationCode || 'DSP-00',
        newValue: curr.deviationCode || 'DSP-00'
      });
    }

    if ((old.deviationReason || '').trim() !== (curr.deviationReason || '').trim()) {
      diffs.push({
        rowId: curr.id,
        miniFactory: curr.miniFactory,
        partNumber: curr.partNumber,
        productName: curr.productName,
        customerName: curr.customerName,
        fieldLabel: 'Deviation Reason',
        previousValue: old.deviationReason || '(empty)',
        newValue: curr.deviationReason || '(empty)'
      });
    }

    if ((old.remarks || '').trim() !== (curr.remarks || '').trim()) {
      diffs.push({
        rowId: curr.id,
        miniFactory: curr.miniFactory,
        partNumber: curr.partNumber,
        productName: curr.productName,
        customerName: curr.customerName,
        fieldLabel: 'Planner Remarks',
        previousValue: old.remarks || '(empty)',
        newValue: curr.remarks || '(empty)'
      });
    }
  });

  return diffs;
}

export type DispatchWorkspaceTab =
  | 'dispatch_planning'
  | 'actual_vs_plan'
  | 'deviation_analytics';

interface DailyDispatchPlanWorkspaceProps {
  dispatchRows: DailyDispatchPlanRow[];
  onUpdateDispatchRows: (rows: DailyDispatchPlanRow[]) => void;
  palletMaster: PalletSizeMasterItem[];
  onUpdatePalletMaster?: (items: PalletSizeMasterItem[]) => void;
  salesPriceMaster: SalesPriceMasterItem[];
  onUpdateSalesPriceMaster?: (items: SalesPriceMasterItem[]) => void;
  stockList: StockReportItem[];
  dailyProductionRows: DailyShiftProductionPlanRow[];
  monthlyPlans: MonthlyPlanItem[];
  mb51List: MB51TransactionItem[];
  onResetDispatchData?: () => void;
  initialActiveTab?:
    | 'dispatch_tracker'
    | 'dispatch_planning'
    | 'actual_vs_plan'
    | 'deviation_analytics';
  globalSearchTerm?: string;
  onOpenHelp?: () => void;
  currentRole: UserRole;
  onSelectRole?: (role: UserRole) => void;
  onOpenDailyStockUpload?: () => void;
  onOpenDailyMb51Upload?: () => void;
}

const DEVIATION_BADGE_STYLES: Record<DispatchDeviationCode, string> = {
  'DSP-00':
    'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  'DSP-01':
    'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  'DSP-02':
    'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  'DSP-03':
    'bg-purple-50 text-purple-800 border-purple-300 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800',
  'DSP-04':
    'bg-orange-50 text-orange-800 border-orange-300 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800',
  'DSP-05':
    'bg-cyan-50 text-cyan-800 border-cyan-300 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800',
  'DSP-06':
    'bg-indigo-50 text-indigo-800 border-indigo-300 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
  'DSP-07':
    'bg-pink-50 text-pink-800 border-pink-300 dark:bg-pink-950/60 dark:text-pink-300 dark:border-pink-800',
  'DSP-08':
    'bg-blue-50 text-blue-800 border-blue-300 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800'
};

export const DailyDispatchPlanWorkspace: React.FC<DailyDispatchPlanWorkspaceProps> = ({
  dispatchRows,
  onUpdateDispatchRows,
  palletMaster,
  salesPriceMaster,
  stockList,
  dailyProductionRows,
  monthlyPlans,
  mb51List,
  initialActiveTab = 'dispatch_planning',
  globalSearchTerm = '',
  onOpenHelp,
  currentRole,
  onOpenDailyStockUpload,
  onOpenDailyMb51Upload
}) => {
  const dispatchFileInputRef = useRef<HTMLInputElement | null>(null);
  const normalizeTab = (tab?: string): DispatchWorkspaceTab => {
    if (tab === 'actual_vs_plan') return 'actual_vs_plan';
    if (tab === 'deviation_analytics') return 'deviation_analytics';
    return 'dispatch_planning';
  };

  const [activeTab, setActiveTab] = useState<DispatchWorkspaceTab>(() =>
    normalizeTab(initialActiveTab)
  );

  useEffect(() => {
    setActiveTab(normalizeTab(initialActiveTab));
  }, [initialActiveTab]);

  // Option to Hide / Show Daily Dispatch Command Center (Default: Hidden to save space)
  const [isCommandCenterHidden, setIsCommandCenterHidden] = useState<boolean>(() => {
    const saved =
      sessionStorage.getItem('niyojan_hide_tcode_headers_default_v2') ??
      localStorage.getItem('niyojan_hide_tcode_headers_default_v2') ??
      localStorage.getItem('niyojan_hide_dispatch_command_center');
    if (saved === 'false') return false;
    return true;
  });

  useEffect(() => {
    const handleSyncHeaderVis = () => {
      const saved =
        sessionStorage.getItem('niyojan_hide_tcode_headers_default_v2') ??
        localStorage.getItem('niyojan_hide_tcode_headers_default_v2');
      setIsCommandCenterHidden(saved !== 'false');
    };
    window.addEventListener('niyojan-header-kpi-visibility-changed', handleSyncHeaderVis);
    return () =>
      window.removeEventListener('niyojan-header-kpi-visibility-changed', handleSyncHeaderVis);
  }, []);

  const handleToggleCommandCenter = () => {
    setIsCommandCenterHidden((prev) => {
      const next = !prev;
      const str = String(next);
      sessionStorage.setItem('niyojan_hide_tcode_headers_default_v2', str);
      localStorage.setItem('niyojan_hide_tcode_headers_default_v2', str);
      localStorage.setItem('niyojan_hide_dispatch_command_center', str);
      window.dispatchEvent(
        new CustomEvent('niyojan-header-kpi-visibility-changed', { detail: { hidden: next } })
      );
      return next;
    });
  };

  // Governance & Release State (Today's Plan starts as Nil / Unreleased Draft ready for Auto-Generate)
  const [releaseGovernance, setReleaseGovernance] = useState<StoredDispatchReleaseState>(() => {
    const saved = localStorage.getItem(DISPATCH_RELEASE_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.revisionHistory)) {
          return parsed;
        }
      } catch {
        // fallback below
      }
    }
    const initSnap = cloneDispatchRows(dispatchRows);
    return {
      isPlanReleased: false,
      dispatchDate: SYSTEM_TODAY_ISO,
      releasedSnapshot: initSnap,
      revisionHistory: []
    };
  });

  useEffect(() => {
    localStorage.setItem(DISPATCH_RELEASE_STORAGE_KEY, JSON.stringify(releaseGovernance));
  }, [releaseGovernance]);

  const [dispatchDate, setDispatchDate] = useState<string>(
    releaseGovernance.dispatchDate || SYSTEM_TODAY_ISO
  );
  const [selectedMF, setSelectedMF] = useState<string>('ALL');
  const [selectedCustomer, setSelectedCustomer] = useState<string>('ALL');
  const [selectedDeviationFilter, setSelectedDeviationFilter] = useState<string>('ALL');
  const [statusViewMode, setStatusViewMode] = useState<
    'ALL' | 'DEVIATED_ONLY' | 'BEHIND_ASKING_RATE'
  >('ALL');
  const [allowPartialPallet, setAllowPartialPallet] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Governance Modals & Drawers
  const [unreleaseComment, setUnreleaseComment] = useState<string>('');
  const [commentError, setCommentError] = useState<string | null>(null);
  const [isRevisionLogOpen, setIsRevisionLogOpen] = useState<boolean>(false);
  const [isNoticeBoardOpen, setIsNoticeBoardOpen] = useState<boolean>(false);
  const [isCreatePlanModalOpen, setIsCreatePlanModalOpen] = useState<boolean>(false);
  const [isAddRowModalOpen, setIsAddRowModalOpen] = useState<boolean>(false);
  const [drilldownDispatchRowId, setDrilldownDispatchRowId] = useState<string | null>(null);
  const [toastBanner, setToastBanner] = useState<string | null>(null);

  // Create Plan Modal state
  const [newPlanDateInput, setNewPlanDateInput] = useState<string>(SYSTEM_TODAY_ISO);
  const [newPlanPartialPallet, setNewPlanPartialPallet] = useState<boolean>(false);

  // New Row Modal state
  const [newRowForm, setNewRowForm] = useState({
    partNumber: '7.',
    productName: '',
    customerName: 'MAHINDRA',
    deliveryLocation: 'Chakan',
    miniFactory: 'MF2',
    salesPriceINR: 2745,
    incoTerm: 'EXW' as IncoTermCode,
    monthlyPlanQty: 2400,
    dispatchTillDateQty: 1400,
    sapStockQty: 120,
    todayProductionPlanQty: 240,
    palletQty: 40,
    actualDispatchQty: 0,
    deviationCode: 'DSP-00' as DispatchDeviationCode,
    deviationReason: '',
    correctiveAction: '',
    remarks: ''
  });

  // Past-Date Lock: "Once date is passed, then no one can edit the plan."
  const isPastDateLocked = dispatchDate < SYSTEM_TODAY_ISO;
  const isDemandPlanner = currentRole === 'demand_planner';
  const isPlanReleased = releaseGovernance.isPlanReleased;
  const canEditDispatchPlan = isDemandPlanner && !isPlanReleased && !isPastDateLocked;

  const visibleSourceRows = useMemo(() => {
    if (isDemandPlanner) return dispatchRows;
    return releaseGovernance.releasedSnapshot || dispatchRows;
  }, [isDemandPlanner, dispatchRows, releaseGovernance.releasedSnapshot]);

  const isTodayPlanNil = useMemo(
    () => visibleSourceRows.every((r) => (r.plannedDispatchQty || 0) === 0),
    [visibleSourceRows]
  );

  const currentRevisionNumber = releaseGovernance.revisionHistory.length;
  const currentRevisionCode =
    currentRevisionNumber > 0
      ? `REV-${String(currentRevisionNumber).padStart(2, '0')}`
      : 'DRAFT';
  const nextRevisionCode = `REV-${String(currentRevisionNumber + 1).padStart(2, '0')}`;
  const latestRevisionEntry =
    releaseGovernance.revisionHistory[releaseGovernance.revisionHistory.length - 1] || null;

  const pendingDiffs = useMemo(() => {
    if (isPlanReleased) return [];
    return computeDispatchDiffs(releaseGovernance.releasedSnapshot, dispatchRows);
  }, [isPlanReleased, releaseGovernance.releasedSnapshot, dispatchRows]);

  const showToast = (msg: string) => {
    setToastBanner(msg);
    setTimeout(() => setToastBanner(null), 4500);
  };

  // Plant-wide & Mini-Factory Velocity, Plan vs Actual, and Deviation Pareto
  const trackerMetrics = useMemo(
    () => computeDispatchTrackerSummary(visibleSourceRows, dispatchDate),
    [visibleSourceRows, dispatchDate]
  );

  const distinctCustomers = useMemo(
    () => Array.from(new Set(visibleSourceRows.map((r) => r.customerName))).sort(),
    [visibleSourceRows]
  );

  const filteredRows = useMemo(() => {
    const q = (searchTerm || globalSearchTerm).trim().toLowerCase();
    return visibleSourceRows.filter((r) => {
      const vel = computeRowVelocityAndDeviation(
        r,
        trackerMetrics.elapsedWorkingDays,
        trackerMetrics.balanceWorkingDays
      );

      const matchesSearch =
        !q ||
        r.partNumber.toLowerCase().includes(q) ||
        r.productName.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.deliveryLocation.toLowerCase().includes(q) ||
        (r.deviationReason || '').toLowerCase().includes(q) ||
        (r.remarks || '').toLowerCase().includes(q);
      const matchesMF = selectedMF === 'ALL' || r.miniFactory === selectedMF;
      const matchesCustomer =
        selectedCustomer === 'ALL' || r.customerName === selectedCustomer;
      const matchesDevCode =
        selectedDeviationFilter === 'ALL' ||
        vel.effectiveDeviationCode === selectedDeviationFilter;

      let matchesStatusMode = true;
      if (statusViewMode === 'DEVIATED_ONLY') {
        matchesStatusMode = vel.shortfallQty > 0;
      } else if (statusViewMode === 'BEHIND_ASKING_RATE') {
        matchesStatusMode = vel.currentRateQtyPerDay < vel.askingRateQtyPerDay;
      }

      return (
        matchesSearch &&
        matchesMF &&
        matchesCustomer &&
        matchesDevCode &&
        matchesStatusMode
      );
    });
  }, [
    visibleSourceRows,
    searchTerm,
    globalSearchTerm,
    selectedMF,
    selectedCustomer,
    selectedDeviationFilter,
    statusViewMode,
    trackerMetrics.elapsedWorkingDays,
    trackerMetrics.balanceWorkingDays
  ]);

  const filteredMetrics = useMemo(
    () => computeDispatchTrackerSummary(filteredRows, dispatchDate),
    [filteredRows, dispatchDate]
  );

  // Monthly Cumulative & Daily Dispatch Trajectory Dataset (Matches image_cc325560.png)
  const monthlyTrajectoryData = useMemo(
    () =>
      computeMonthlyDispatchTrajectorySeries({
        rows: filteredRows,
        dispatchDate,
        mode: 'FULL_MONTH_BENCHMARK'
      }),
    [filteredRows, dispatchDate]
  );
  const monthlyTrajectorySeries = monthlyTrajectoryData.points;

  const customerChartDataset = useMemo(() => {
    return filteredMetrics.customerSummaries.map((c) => ({
      name: c.customerName.length > 10 ? c.customerName.slice(0, 9) + '…' : c.customerName,
      fullName: c.customerName,
      'Current Rate (Qty/d)': c.currentRateQtyPerDay,
      'Asking Rate (Qty/d)': c.askingRateQtyPerDay,
      'Today Plan (Pcs)': c.planTodayQty,
      'Today Actual (Pcs)': c.actualTodayQty,
      'Shortfall (Lakh ₹)': c.shortfallTodayLakhINR,
      otifPct: c.otifPct
    }));
  }, [filteredMetrics.customerSummaries]);

  // Handlers for Demand Planner
  const handleUnreleaseToEdit = () => {
    if (!isDemandPlanner) return;
    if (isPastDateLocked) {
      showToast(
        `Date ${dispatchDate} has already passed (Today is ${SYSTEM_TODAY_ISO}). Past dispatch plans are permanently locked.`
      );
      return;
    }
    setReleaseGovernance((prev) => ({
      ...prev,
      isPlanReleased: false
    }));
    setCommentError(null);
    showToast(
      `Dispatch Plan unlocked for ${nextRevisionCode}. Update Plan/Actual quantities, Deviation Codes or Reasons, enter a revision comment, and click Save & Release.`
    );
  };

  const handleSaveAndReleasePlan = () => {
    if (!isDemandPlanner || isPastDateLocked) return;
    const isSubsequentRevision = releaseGovernance.revisionHistory.length > 0;
    const trimmedComment = unreleaseComment.trim();
    if (isSubsequentRevision && !trimmedComment) {
      setCommentError(
        `Please enter a mandatory revision comment for ${nextRevisionCode} before saving.`
      );
      return;
    }

    const diffs = computeDispatchDiffs(releaseGovernance.releasedSnapshot, dispatchRows);
    const nextRevNum = releaseGovernance.revisionHistory.length + 1;
    const revCode = `REV-${String(nextRevNum).padStart(2, '0')}`;
    const snap = cloneDispatchRows(dispatchRows);

    const totalPcs = snap.reduce((s, r) => s + (r.plannedDispatchQty || 0), 0);
    const totalINR = snap.reduce(
      (s, r) => s + (r.plannedDispatchQty || 0) * (r.salesPriceINR || 0),
      0
    );
    const totalPlts = snap.reduce(
      (s, r) => s + (r.palletQty > 0 ? (r.plannedDispatchQty || 0) / r.palletQty : 0),
      0
    );

    const newEntry: DailyDispatchRevisionLogEntry = {
      revisionNumber: nextRevNum,
      revisionCode: revCode,
      dispatchDate,
      releasedAt: new Date().toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }),
      releasedByRole: 'Demand Planner (D_PLANNER)',
      comment:
        trimmedComment ||
        `Daily Dispatch Plan (${revCode}) saved and released for ${dispatchDate} (${totalPcs.toLocaleString()} pcs · ${(totalINR / 1_000_000).toFixed(2)} Mio INR).`,
      changeDiffs: diffs,
      totalDispatchPcs: totalPcs,
      totalDispatchMioINR: Number((totalINR / 1_000_000).toFixed(2)),
      totalPallets: Math.round(totalPlts)
    };

    setReleaseGovernance({
      isPlanReleased: true,
      dispatchDate,
      releasedSnapshot: snap,
      revisionHistory: [...releaseGovernance.revisionHistory, newEntry]
    });
    setUnreleaseComment('');
    setCommentError(null);
    showToast(
      `Saved & Released Daily Dispatch Plan (${revCode}) — Visible in View-Only mode to Production & Supply Planners.`
    );
  };

  const handleSyncLiveMastersAndMRP = () => {
    if (!canEditDispatchPlan) return;
    const synced = syncDispatchPlanWithLiveMastersAndMRP({
      currentRows: dispatchRows,
      palletMaster,
      salesPriceMaster,
      stockList,
      dailyProductionRows,
      monthlyPlans,
      mb51List,
      dispatchDate,
      allowPartialPallet,
      overwriteManualEdits: false
    });
    onUpdateDispatchRows(synced);
    showToast(
      `Synced Daily MB52D Stock, MF50 Production Plan (${dispatchDate}), Monthly PIR Plan, Pallet Master & Sales Price Master.`
    );
  };

  // 1-Click Auto-Generate Today's Plan: Focus on Reducing Asking Rate & Maximum Dispatches
  const handleAutoGenerateDispatchPlan = () => {
    if (!isDemandPlanner) return;
    if (isPastDateLocked) {
      showToast(
        `Cannot auto-generate for past date ${dispatchDate}. Switch to Today (${SYSTEM_TODAY_ISO}) first.`
      );
      return;
    }

    if (isPlanReleased) {
      setReleaseGovernance((prev) => ({
        ...prev,
        isPlanReleased: false
      }));
    }

    const generated = syncDispatchPlanWithLiveMastersAndMRP({
      currentRows: dispatchRows,
      palletMaster,
      salesPriceMaster,
      stockList,
      dailyProductionRows,
      monthlyPlans,
      mb51List,
      dispatchDate,
      allowPartialPallet,
      overwriteManualEdits: true
    });
    onUpdateDispatchRows(generated);

    const summaryAfter = computeDispatchTrackerSummary(generated, dispatchDate);
    const totalPltsAfter = Math.round(
      generated.reduce(
        (s, r) => s + (r.palletQty > 0 ? (r.plannedDispatchQty || 0) / r.palletQty : 0),
        0
      )
    );
    showToast(
      `Auto-Generated Today's Plan (${dispatchDate}): ${summaryAfter.totalPlanTodayQty.toLocaleString()} pcs (${summaryAfter.totalPlanTodayMioINR.toFixed(2)} Mio INR · ${totalPltsAfter} Pallets) — Asking Rate reduced from ${summaryAfter.avgRequiredRateMioINR.toFixed(2)} to ${summaryAfter.avgRequiredRateAfterPlanMioINR.toFixed(2)} Mio/day!`
    );
  };

  // Reset Today's Plan back to Nil (0)
  const handleResetTodayPlanToNil = () => {
    if (!canEditDispatchPlan) return;
    const cleared = dispatchRows.map((r) => ({
      ...r,
      plannedDispatchQty: 0,
      isOverriddenByPlanner: false
    }));
    onUpdateDispatchRows(cleared);
    showToast(
      `Reset Today's Planned Dispatch (${dispatchDate}) to NIL (0 pcs). Click "Auto-Generate Today's Plan" to create a new plan.`
    );
  };

  const handleCreateNewDispatchPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDemandPlanner) return;
    if (newPlanDateInput < SYSTEM_TODAY_ISO) {
      showToast(
        `Cannot create or edit a plan for past date ${newPlanDateInput}. Please select Today (${SYSTEM_TODAY_ISO}) or a future date.`
      );
      return;
    }
    setDispatchDate(newPlanDateInput);
    setAllowPartialPallet(newPlanPartialPallet);

    const generated = syncDispatchPlanWithLiveMastersAndMRP({
      currentRows: dispatchRows,
      palletMaster,
      salesPriceMaster,
      stockList,
      dailyProductionRows,
      monthlyPlans,
      mb51List,
      dispatchDate: newPlanDateInput,
      allowPartialPallet: newPlanPartialPallet,
      overwriteManualEdits: true
    });
    onUpdateDispatchRows(generated);
    setReleaseGovernance((prev) => ({
      ...prev,
      isPlanReleased: false,
      dispatchDate: newPlanDateInput
    }));
    setIsCreatePlanModalOpen(false);
    showToast(
      `Auto-generated new Daily Dispatch Plan for ${newPlanDateInput} focused on maximum dispatches & reducing asking rate.`
    );
  };

  const handleOverrideDispatchQty = (rowId: string, nextQty: number) => {
    if (!canEditDispatchPlan) return;
    const safeQty = Math.max(0, nextQty || 0);
    onUpdateDispatchRows(
      dispatchRows.map((r) => {
        if (r.id !== rowId) return r;
        const isShortfall = (r.actualDispatchQty || 0) < safeQty;
        return {
          ...r,
          plannedDispatchQty: safeQty,
          isOverriddenByPlanner: safeQty !== r.autoSuggestedDispatchQty,
          deviationCode: isShortfall
            ? r.deviationCode === 'DSP-00' || !r.deviationCode
              ? 'DSP-01'
              : r.deviationCode
            : 'DSP-00'
        };
      })
    );
  };

  const handleUpdateActualDispatchQty = (rowId: string, nextActual: number) => {
    if (!canEditDispatchPlan) return;
    const safeActual = Math.max(0, nextActual || 0);
    onUpdateDispatchRows(
      dispatchRows.map((r) => {
        if (r.id !== rowId) return r;
        const isShortfall = safeActual < (r.plannedDispatchQty || 0);
        return {
          ...r,
          actualDispatchQty: safeActual,
          deviationCode: isShortfall
            ? r.deviationCode === 'DSP-00' || !r.deviationCode
              ? 'DSP-01'
              : r.deviationCode
            : 'DSP-00'
        };
      })
    );
  };

  const handleUpdateDeviationField = (
    rowId: string,
    field: 'deviationCode' | 'deviationReason' | 'correctiveAction' | 'remarks',
    value: string
  ) => {
    if (!canEditDispatchPlan) return;
    onUpdateDispatchRows(
      dispatchRows.map((r) =>
        r.id === rowId
          ? {
              ...r,
              [field]: value
            }
          : r
      )
    );
  };

  const handleUpdateStockOrProdInline = (
    rowId: string,
    field: 'sapStockQty' | 'todayProductionPlanQty' | 'monthlyPlanQty' | 'dispatchTillDateQty',
    val: number
  ) => {
    if (!canEditDispatchPlan) return;
    onUpdateDispatchRows(
      dispatchRows.map((r) => {
        if (r.id !== rowId) return r;
        const updated = { ...r, [field]: Math.max(0, val || 0) };
        const calc = computeAutoDispatchForRow({
          sapStockQty: updated.sapStockQty,
          todayProductionPlanQty: updated.todayProductionPlanQty,
          palletQty: updated.palletQty,
          monthlyPlanQty: updated.monthlyPlanQty,
          dispatchTillDateQty: updated.dispatchTillDateQty,
          allowPartialPallet
        });
        return {
          ...updated,
          balanceToDispatchQty: calc.balanceToDispatchQty,
          autoSuggestedDispatchQty: calc.autoSuggestedDispatchQty,
          plannedDispatchQty: updated.isOverriddenByPlanner
            ? updated.plannedDispatchQty
            : updated.plannedDispatchQty === 0
            ? 0
            : calc.autoSuggestedDispatchQty
        };
      })
    );
  };

  const handleAddRowSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditDispatchPlan) return;
    const calc = computeAutoDispatchForRow({
      sapStockQty: newRowForm.sapStockQty,
      todayProductionPlanQty: newRowForm.todayProductionPlanQty,
      palletQty: newRowForm.palletQty,
      monthlyPlanQty: newRowForm.monthlyPlanQty,
      dispatchTillDateQty: newRowForm.dispatchTillDateQty,
      allowPartialPallet
    });

    const newRow: DailyDispatchPlanRow = {
      id: `dsp-${Date.now()}`,
      miniFactory: newRowForm.miniFactory,
      productName: newRowForm.productName.trim() || newRowForm.partNumber.trim(),
      customerName: newRowForm.customerName.trim().toUpperCase(),
      deliveryLocation: newRowForm.deliveryLocation.trim(),
      partNumber: newRowForm.partNumber.trim(),
      salesPriceINR: Number(newRowForm.salesPriceINR) || 0,
      incoTerm: newRowForm.incoTerm,
      monthlyPlanQty: Number(newRowForm.monthlyPlanQty) || 0,
      dispatchTillDateQty: Number(newRowForm.dispatchTillDateQty) || 0,
      balanceToDispatchQty: calc.balanceToDispatchQty,
      sapStockQty: Number(newRowForm.sapStockQty) || 0,
      todayProductionPlanQty: Number(newRowForm.todayProductionPlanQty) || 0,
      palletQty: Math.max(1, Number(newRowForm.palletQty) || 40),
      autoSuggestedDispatchQty: calc.autoSuggestedDispatchQty,
      plannedDispatchQty: calc.autoSuggestedDispatchQty,
      actualDispatchQty: Number(newRowForm.actualDispatchQty) || 0,
      deviationCode: newRowForm.deviationCode,
      deviationReason: newRowForm.deviationReason || 'On track',
      correctiveAction: newRowForm.correctiveAction || 'None',
      remarks: newRowForm.remarks
    };

    onUpdateDispatchRows([newRow, ...dispatchRows]);
    setIsAddRowModalOpen(false);
    showToast(`Added ${newRow.partNumber} (${newRow.productName}) to Daily Dispatch Plan.`);
  };

  const buildDispatchExportData = () => {
    const headers = [
      'Mini Factory',
      'Product Name',
      'Customer',
      'Location',
      'Part Number',
      'Sales Price (INR)',
      'Inco Term',
      'Monthly Plan (Pcs)',
      'Dispatched till Date (Pcs)',
      'Balance Plan (Pcs)',
      'Current Rate (Pcs/Day)',
      'Asking Rate Before Plan (Pcs/Day)',
      'Asking Rate After Today Plan (Pcs/Day)',
      'Stock in Niyojan (MB52D)',
      'Today Prod Plan (MF50)',
      'Plt Qty',
      'Planned Dispatch Qty',
      'Plan Value (Lakh INR)',
      'Actual Dispatch Qty (601+641-602)',
      'Actual Value (Lakh INR)',
      'Deviation Qty',
      'Deviation Loss (Lakh INR)',
      'OTIF %',
      'Deviation Code',
      'Deviation Category',
      'Reason for Deviation',
      'Corrective Action',
      'Planner Remarks'
    ];
    const rows = filteredRows.map((r) => {
      const v = computeRowVelocityAndDeviation(
        r,
        trackerMetrics.elapsedWorkingDays,
        trackerMetrics.balanceWorkingDays
      );
      return [
        r.miniFactory,
        r.productName,
        r.customerName,
        r.deliveryLocation,
        r.partNumber,
        r.salesPriceINR,
        r.incoTerm,
        r.monthlyPlanQty,
        r.dispatchTillDateQty,
        r.balanceToDispatchQty,
        v.currentRateQtyPerDay,
        v.askingRateQtyPerDay,
        v.askingRateAfterPlanQtyPerDay,
        r.sapStockQty ?? 0,
        r.todayProductionPlanQty,
        r.palletQty,
        r.plannedDispatchQty,
        v.plannedValueLakh,
        r.actualDispatchQty,
        v.actualValueLakh,
        v.deviationQty,
        v.shortfallValueLakh,
        `${v.otifAchievementPct}%`,
        v.effectiveDeviationCode,
        v.deviationCodeDef.label,
        r.deviationReason || '',
        r.correctiveAction || '',
        r.remarks || ''
      ];
    });
    return { headers, rows };
  };

  const handleDownloadDispatchTemplate = () => {
    const templateRows = filteredRows.map((r) => [
      r.miniFactory,
      r.partNumber,
      r.productName,
      r.customerName,
      r.deliveryLocation,
      r.monthlyPlanQty,
      r.dispatchTillDateQty,
      r.palletQty,
      r.plannedDispatchQty,
      r.deviationCode || 'DSP-00',
      r.deviationReason || '',
      r.correctiveAction || '',
      r.remarks || ''
    ]);
    downloadExcelWorkbook({
      filename: `Niyojan_Daily_Dispatch_Plan_Template_${dispatchDate}.xlsx`,
      sheetName: 'Daily_Dispatch_Plan',
      headers: [
        'Mini Factory',
        'Part Number',
        'Product Name',
        'Customer',
        'Location',
        'Monthly Plan (Pcs)',
        'Dispatched till Date (Pcs)',
        'Plt Qty',
        'Planned Dispatch Qty',
        'Deviation Code',
        'Reason for Deviation',
        'Corrective Action',
        'Planner Remarks'
      ],
      rows: templateRows,
      guideRows: [
        ['Part Number', 'Finished Good part number matching active Dispatch rows.'],
        ['Planned Dispatch Qty', 'Planned outbound dispatch quantity for the active date.'],
        ['Deviation Code', 'DSP-00 through DSP-08 reason codes.']
      ]
    });
  };

  const handleUploadDispatchSpreadsheet = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isPlanReleased || isPastDateLocked || !isDemandPlanner) {
      if (dispatchFileInputRef.current) dispatchFileInputRef.current.value = '';
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.rows.length === 0) {
        showToast('No rows found in uploaded dispatch workbook.');
        return;
      }

      const nextRows = [...dispatchRows];
      let updatedCount = 0;

      parsed.rows.forEach((row) => {
        const partNo = pickSpreadsheetValue(row, ['Part Number', 'Part #', 'FG Code'], 1);
        if (!partNo) return;
        const mf = pickSpreadsheetValue(row, ['Mini Factory', 'MF'], 0);
        const customer = pickSpreadsheetValue(row, ['Customer', 'Customer Name'], 3);
        const plannedRaw = pickSpreadsheetValue(
          row,
          ['Planned Dispatch Qty', 'Plan Qty', `${trackerMetrics.dispatchDateLabel} Plan Qty`],
          8
        );
        const monthlyPlan = pickSpreadsheetValue(row, ['Monthly Plan (Pcs)', 'Monthly Plan'], 5);
        const dispatchedTillDate = pickSpreadsheetValue(
          row,
          ['Dispatched till Date (Pcs)', 'Dispatched till Date'],
          6
        );
        const devCode = pickSpreadsheetValue(row, ['Deviation Code'], 9);
        const devReason = pickSpreadsheetValue(row, ['Reason for Deviation', 'Deviation Reason'], 10);
        const corrAct = pickSpreadsheetValue(row, ['Corrective Action'], 11);
        const remarks = pickSpreadsheetValue(row, ['Planner Remarks', 'Remarks'], 12);

        let matchIdx = customer
          ? nextRows.findIndex(
              (r) =>
                r.partNumber === partNo &&
                r.customerName.toLowerCase() === customer.toLowerCase() &&
                (!mf || r.miniFactory === mf)
            )
          : -1;
        if (matchIdx < 0) {
          matchIdx = nextRows.findIndex(
            (r) => r.partNumber === partNo && (!mf || r.miniFactory === mf)
          );
        }
        if (matchIdx >= 0) {
          const target = nextRows[matchIdx];
          const updatedMonthly = monthlyPlan !== '' ? parseNumericCell(monthlyPlan, target.monthlyPlanQty) : target.monthlyPlanQty;
          const updatedDispatched =
            dispatchedTillDate !== ''
              ? parseNumericCell(dispatchedTillDate, target.dispatchTillDateQty)
              : target.dispatchTillDateQty;
          const updatedPlanned =
            plannedRaw !== ''
              ? Math.max(0, parseNumericCell(plannedRaw, target.plannedDispatchQty))
              : target.plannedDispatchQty;
          nextRows[matchIdx] = {
            ...target,
            monthlyPlanQty: updatedMonthly,
            dispatchTillDateQty: updatedDispatched,
            balanceToDispatchQty: Math.max(0, updatedMonthly - updatedDispatched),
            plannedDispatchQty: updatedPlanned,
            deviationCode: (devCode as DispatchDeviationCode) || target.deviationCode,
            deviationReason: devReason || target.deviationReason,
            correctiveAction: corrAct || target.correctiveAction,
            remarks: remarks || target.remarks
          };
          updatedCount++;
        }
      });

      if (updatedCount > 0) {
        onUpdateDispatchRows(nextRows);
        showToast(`Updated ${updatedCount} Dispatch Plan rows from ${file.name}.`);
      } else {
        showToast('No matching Part Numbers found in uploaded Dispatch sheet.');
      }
    } catch {
      showToast('Failed to read Dispatch Excel/CSV file.');
    } finally {
      if (dispatchFileInputRef.current) dispatchFileInputRef.current.value = '';
    }
  };

  const handleExportDispatchExcel = () => {
    const { headers, rows } = buildDispatchExportData();
    downloadExcelWorkbook({
      filename: `Niyojan_Dispatch_PlanVsActual_Deviation_${dispatchDate}_${currentRevisionCode}.xlsx`,
      sheetName: 'Dispatch_Plan_vs_Actual',
      headers,
      rows
    });
  };

  const deviatedCount = useMemo(
    () =>
      visibleSourceRows.filter((r) => (r.actualDispatchQty || 0) < (r.plannedDispatchQty || 0))
        .length,
    [visibleSourceRows]
  );

  const primaryParetoIssue = trackerMetrics.deviationPareto[0] || null;

  const liveMovementBreakdown = useMemo(
    () => computeDispatchMovementBreakdown(mb51List, dispatchDate),
    [mb51List, dispatchDate]
  );

  const activeDrilldownDispatchRow = useMemo(
    () => visibleSourceRows.find((r) => r.id === drilldownDispatchRowId) || null,
    [visibleSourceRows, drilldownDispatchRowId]
  );

  const handleSaveDispatchDeviationModal = (payload: {
    recordId: string;
    deviationCode: string;
    deviationReason: string;
    correctiveAction: string;
    actualQty?: number;
  }) => {
    if (isPastDateLocked) {
      showToast(`Past date (${dispatchDate}) is locked and cannot be modified.`);
      return;
    }
    const updatedList = dispatchRows.map((r) => {
      if (r.id !== payload.recordId) return r;
      return {
        ...r,
        deviationCode: payload.deviationCode as DispatchDeviationCode,
        deviationReason: payload.deviationReason,
        correctiveAction: payload.correctiveAction,
        remarks: payload.deviationReason,
        actualDispatchQty:
          payload.actualQty !== undefined ? payload.actualQty : r.actualDispatchQty
      };
    });
    onUpdateDispatchRows(updatedList);
    if (releaseGovernance.isPlanReleased && releaseGovernance.releasedSnapshot) {
      setReleaseGovernance((prev) => ({
        ...prev,
        releasedSnapshot: prev.releasedSnapshot
          ? prev.releasedSnapshot.map((r) =>
              r.id === payload.recordId
                ? {
                    ...r,
                    deviationCode: payload.deviationCode as DispatchDeviationCode,
                    deviationReason: payload.deviationReason,
                    correctiveAction: payload.correctiveAction,
                    remarks: payload.deviationReason,
                    actualDispatchQty:
                      payload.actualQty !== undefined ? payload.actualQty : r.actualDispatchQty
                  }
                : r
            )
          : null
      }));
    }
    showToast(
      `Saved Deviation Code [${payload.deviationCode}] & predefined reason to Niyojan 2.0 CDHDR/CDPOS Change Log.`
    );
  };

  // Reusable Dual-Axis Monthly Dispatch Trajectory Graph (Matches image_cc325560.png)
  const renderMonthlyDispatchTrajectoryGraph = (chartHeightClass = 'h-[360px]') => (
    <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg overflow-hidden shadow-xs">
      <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
            Monthly Cumulative Dispatch vs. Cumulative Plan &amp; Daily Actual Trajectory (Mio INR)
          </h3>
          <p className="text-[11px] text-slate-500">
            Left Axis: Cumulative Dispatch Bars (Navy) &amp; Cumm. Plan Line (Navy/Gold) · Right Axis:
            Daily Actual Bars (Outlined Green Labels) &amp; Average Dispatch Plan Line (36.67 Mio INR)
          </p>
        </div>

        {/* Exact Callout Box from Screenshot: "Average Dispatch Plan 36.67 Mio Inr" */}
        <div className="border-2 border-[#1d446e] bg-[#f1f5f9] dark:bg-slate-800 px-4 py-1.5 text-center shadow-2xs">
          <div className="text-xs sm:text-sm font-bold text-red-600 dark:text-red-400 leading-tight">
            Average Dispatch Plan
          </div>
          <div className="text-sm sm:text-base font-extrabold text-red-600 dark:text-red-400 font-mono leading-tight">
            {monthlyTrajectoryData.averagePlanMioINR.toFixed(2)} Mio Inr
          </div>
        </div>
      </div>

      <div className={`p-3 sm:p-4 w-full ${chartHeightClass}`}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={monthlyTrajectorySeries}
            margin={{ top: 24, right: 26, left: 8, bottom: 22 }}
            barGap={-18}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="dayLabel"
              angle={-90}
              textAnchor="end"
              interval={0}
              height={46}
              tick={{ fontSize: 10, fill: '#334155', fontWeight: 700 }}
            />
            <YAxis
              yAxisId="left"
              domain={[0, 1000]}
              ticks={[0, 200, 400, 600, 800, 1000]}
              tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
              tickFormatter={(val: number) => (val === 0 ? '-' : val.toLocaleString())}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              domain={[0, 66]}
              ticks={[0, 6, 12, 18, 24, 30, 36, 42, 48, 54, 60, 66]}
              tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
              tickFormatter={(val: number) => (val === 0 ? '-' : val.toFixed(2))}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0f172a',
                borderColor: '#334155',
                borderRadius: '6px',
                color: '#f8fafc',
                fontSize: '11px'
              }}
              formatter={(value: unknown, name: unknown) => [
                value !== null && value !== undefined ? `${Number(value).toFixed(2)} Mio INR` : '—',
                String(name)
              ]}
            />
            <Legend
              verticalAlign="bottom"
              wrapperStyle={{ fontSize: '12px', fontWeight: 800, paddingTop: '8px' }}
            />

            {/* 1. Cumm Dispatch (Dark Navy Solid Bars on Left Axis) */}
            <Bar
              yAxisId="left"
              dataKey="cummDispatch"
              name="Cumm Dispatch"
              fill="#1d446e"
              stroke="#0f2942"
              strokeWidth={1}
              barSize={18}
            >
              <LabelList
                dataKey="cummDispatch"
                position="inside"
                fill="#ffffff"
                fontSize={9}
                fontWeight={700}
                formatter={(val: unknown) =>
                  val !== null && val !== undefined && Number(val) > 0 ? String(val) : ''
                }
              />
            </Bar>

            {/* 2. Actual (White/Transparent Outlined Bars on Right Axis with Bright Green Labels) */}
            <Bar
              yAxisId="right"
              dataKey="actualDaily"
              name="Actual"
              fill="rgba(255, 255, 255, 0.55)"
              stroke="#1e293b"
              strokeWidth={1.25}
              barSize={18}
            >
              <LabelList
                dataKey="actualDaily"
                position="top"
                fill="#16a34a"
                fontSize={10}
                fontWeight={900}
                formatter={(val: unknown) =>
                  val !== null && val !== undefined ? String(val) : ''
                }
              />
            </Bar>

            {/* 3. Cumm. Plan (Navy Line on Left Axis with Black/Gold circular markers & bold labels) */}
            <Line
              yAxisId="left"
              type="monotone"
              dataKey="cummPlan"
              name="Cumm. Plan"
              stroke="#1d446e"
              strokeWidth={2.5}
              dot={{ r: 4, fill: '#0f172a', stroke: '#f59e0b', strokeWidth: 2 }}
              activeDot={{ r: 6 }}
            >
              <LabelList
                dataKey="cummPlan"
                position="top"
                offset={8}
                fill="#0f172a"
                fontSize={9.5}
                fontWeight={800}
              />
            </Line>

            {/* 4. Average Plan (Horizontal Orange Line on Right Axis at 36.67 Mio INR) */}
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="averagePlan"
              name="Average Plan"
              stroke="#ea580c"
              strokeWidth={2.5}
              dot={{ r: 3.5, fill: '#ea580c', stroke: '#ea580c', strokeWidth: 1 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      {/* Toast Notification */}
      {toastBanner && (
        <div className="px-3.5 py-2 rounded-lg bg-emerald-900 text-white text-xs font-medium flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>{toastBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastBanner(null)}
            className="text-emerald-200 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* =====================================================================
          PAST-DATE LOCK BANNER (Once date is passed, no one can edit the plan)
          ===================================================================== */}
      {isPastDateLocked && (
        <div className="px-3.5 py-2 rounded-lg bg-rose-950 text-white border border-rose-700 text-xs flex flex-wrap items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-rose-300 shrink-0" />
            <span>
              <strong>PAST DATE LOCKED ({dispatchDate}):</strong> Once the dispatch date has
              passed (System Today is <strong>{SYSTEM_TODAY_ISO}</strong>), no user (including
              Demand Planner) can edit or overwrite the plan.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDispatchDate(SYSTEM_TODAY_ISO)}
            className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px] cursor-pointer shrink-0"
          >
            Switch to Today&apos;s Plan ({SYSTEM_TODAY_ISO}) →
          </button>
        </div>
      )}

      {/* =====================================================================
          1. SINGLE-LINE GOVERNANCE & WORKSPACE NAVIGATION BAR
          (No Master Data tabs here — Pallet & Sales Price Masters live in 1. Master Data menu)
          ===================================================================== */}
      <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-3 py-2 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left: Separate Transaction Tabs for Planning vs. Actual with Deviation */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setActiveTab('dispatch_planning')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  activeTab === 'dispatch_planning'
                    ? 'bg-[#1d446e] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>
                  1. Daily Dispatch Planning (
                  {isTodayPlanNil
                    ? 'Today: NIL'
                    : `${filteredMetrics.totalPlanTodayMioINR.toFixed(2)} Mio ₹`}
                  )
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('actual_vs_plan')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  activeTab === 'actual_vs_plan'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>2. Actual vs. Plan &amp; Deviation ({deviatedCount} Deviations)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('deviation_analytics')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  activeTab === 'deviation_analytics'
                    ? 'bg-[#1d446e] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>3. Dispatch Trajectory Graph &amp; Analytics</span>
              </button>
            </div>

            {/* Clean Metadata Status */}
            <div className="flex items-center gap-1.5 text-xs font-mono text-slate-600 dark:text-slate-300">
              <span aria-hidden="true">·</span>
              {isPastDateLocked ? (
                <span className="inline-flex items-center gap-1 font-bold text-rose-700 dark:text-rose-400">
                  <Lock className="w-3 h-3" />
                  Past Date Locked ({dispatchDate})
                </span>
              ) : isPlanReleased ? (
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
                  <Lock className="w-3 h-3" />
                  Released ({currentRevisionCode})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-400">
                  <Unlock className="w-3 h-3" />
                  {isTodayPlanNil
                    ? `Today Plan: NIL (Click Auto-Generate)`
                    : `Editing (${nextRevisionCode} · ${pendingDiffs.length} Δ)`}
                </span>
              )}
            </div>
          </div>

          {/* Right: Command Center Hide/Show Toggle + Governance & Action Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Option to Hide / Show Daily Dispatch Command Center */}
            <button
              type="button"
              onClick={handleToggleCommandCenter}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                isCommandCenterHidden
                  ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-200'
              }`}
              title="Show or Hide the Daily Dispatch Command Center & KPI Ribbon"
            >
              {isCommandCenterHidden ? (
                <>
                  <Eye className="w-3.5 h-3.5 text-amber-700" />
                  <span>Show Command Center</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-slate-600" />
                  <span>Hide Command Center</span>
                </>
              )}
            </button>

            {isDemandPlanner && (
              <>
                {/* 1-Click Auto-Generate Plan (Active for today/future, greyed out and disabled for past dates) */}
                <button
                  type="button"
                  disabled={isPastDateLocked}
                  onClick={isPastDateLocked ? undefined : handleAutoGenerateDispatchPlan}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-extrabold whitespace-nowrap transition ${
                    isPastDateLocked
                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-300 dark:border-slate-700 cursor-not-allowed opacity-60 shadow-none'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs cursor-pointer'
                  }`}
                  title={
                    isPastDateLocked
                      ? `Auto-Generate is disabled for past dates (${dispatchDate} < ${SYSTEM_TODAY_ISO}). Historical records cannot be modified.`
                      : "Auto-Generate Today's Dispatch Plan to reduce Asking Rate and maximize full-pallet dispatches"
                  }
                >
                  <Sparkles className={`w-3.5 h-3.5 ${isPastDateLocked ? 'text-slate-400' : 'text-amber-300'}`} />
                  <span>
                    {isPastDateLocked
                      ? "Auto-Generate Plan (Past Date Locked)"
                      : "Auto-Generate Today's Plan"}
                  </span>
                  {isPastDateLocked && <Lock className="w-3 h-3 text-slate-400 ml-0.5" />}
                </button>

                {isPlanReleased ? (
                  <button
                    type="button"
                    onClick={handleUnreleaseToEdit}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white transition cursor-pointer whitespace-nowrap"
                    title="Unrelease Dispatch Plan to overwrite quantities, log deviation codes/reasons, or regenerate"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Unrelease ({nextRevisionCode})</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleSyncLiveMastersAndMRP}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-300 hover:bg-teal-100 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Sync Stock &amp; Prod</span>
                    </button>

                    {!isTodayPlanNil && (
                      <button
                        type="button"
                        onClick={handleResetTodayPlanToNil}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer whitespace-nowrap"
                        title="Reset Today's Planned Dispatch back to NIL (0)"
                      >
                        <X className="w-3 h-3" />
                        <span>Set Nil (0)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsAddRowModalOpen(true)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-300 hover:bg-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" />
                      <span>+ FG Row</span>
                    </button>
                  </>
                )}
              </>
            )}

            {onOpenDailyStockUpload && (
              <button
                type="button"
                onClick={onOpenDailyStockUpload}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100 cursor-pointer whitespace-nowrap"
                title="Open Separate Daily Production & Dispatch MB52 Stock Upload (MB52D) — Isolated from Monday MRP Cockpit"
              >
                <Upload className="w-3 h-3" />
                <span>Daily MB52 ({stockList.length})</span>
              </button>
            )}

            {onOpenDailyMb51Upload && (
              <button
                type="button"
                onClick={onOpenDailyMb51Upload}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-800 hover:bg-indigo-100 cursor-pointer whitespace-nowrap"
                title="Open Separate Daily Production & Dispatch MB51 Material Docs Upload (MB51D: Mvt 601, 641, 602 & 101)"
              >
                <Upload className="w-3 h-3" />
                <span>Daily MB51 (601/641/602)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsRevisionLogOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                isRevisionLogOpen
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-200'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Revisions ({releaseGovernance.revisionHistory.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setIsNoticeBoardOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold bg-[#1d446e] hover:bg-[#153456] text-white transition cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>1-Page PDF</span>
            </button>

            <input
              ref={dispatchFileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleUploadDispatchSpreadsheet}
              className="hidden"
            />

            <button
              type="button"
              onClick={handleDownloadDispatchTemplate}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              title="Download Dispatch Plan Excel Template (.xlsx)"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>Template</span>
            </button>

            {isDemandPlanner && !isPlanReleased && !isPastDateLocked && (
              <button
                type="button"
                onClick={() => dispatchFileInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                title="Upload Dispatch Plan Excel (.xlsx / .xls / .csv)"
              >
                <Upload className="w-3.5 h-3.5 text-blue-600" />
                <span>Upload Excel</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportDispatchExcel}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              title="Export Excel (.xlsx)"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>Excel</span>
            </button>

            {onOpenHelp && (
              <button
                type="button"
                onClick={onOpenHelp}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-200 cursor-pointer"
                title="Open F1 Help Guide"
              >
                <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
              </button>
            )}
          </div>
        </div>

        {/* Inline Unreleased Save & Mandatory Comment Row */}
        {isDemandPlanner && !isPlanReleased && !isPastDateLocked && (
          <div className="mt-2 pt-2 border-t border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 bg-amber-50/70 dark:bg-amber-950/30 px-2.5 py-1.5 rounded">
            <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="text-xs font-bold text-amber-900 dark:text-amber-200 shrink-0">
                Revision Comment ({nextRevisionCode}){' '}
                {releaseGovernance.revisionHistory.length > 0 ? '*' : '(Optional)'}:
              </span>
              <input
                type="text"
                value={unreleaseComment}
                onChange={(e) => {
                  setUnreleaseComment(e.target.value);
                  if (commentError) setCommentError(null);
                }}
                placeholder="Enter remark for Today's Dispatch Plan release or Plan vs Actual deviation update..."
                className="flex-1 px-2.5 py-1 text-xs bg-white dark:bg-slate-900 border border-amber-400 rounded text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-amber-600"
              />
              {commentError && (
                <span className="text-[11px] font-semibold text-rose-600">{commentError}</span>
              )}
            </div>
            <button
              type="button"
              onClick={handleSaveAndReleasePlan}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1 rounded text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save &amp; Release Plan ({nextRevisionCode})</span>
            </button>
          </div>
        )}
      </div>

      {/* =====================================================================
          COLLAPSIBLE REVISION LOG DRAWER
          ===================================================================== */}
      {isRevisionLogOpen && (
        <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg shadow-md overflow-hidden text-xs">
          <div className="px-3.5 py-2 bg-[#1d446e] text-white flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold">
              <History className="w-4 h-4 text-amber-300" />
              <span>
                Daily Dispatch Plan Revision Log ({releaseGovernance.revisionHistory.length}{' '}
                Revisions)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsRevisionLogOpen(false)}
              className="text-white/80 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-3 max-h-64 overflow-y-auto space-y-2.5 divide-y divide-slate-200 dark:divide-slate-800">
            {releaseGovernance.revisionHistory.length === 0 ? (
              <div className="text-xs text-slate-500 py-2">
                No revisions saved yet for Today ({dispatchDate}). Click{' '}
                <strong>Auto-Generate Today&apos;s Plan</strong> and then{' '}
                <strong>Save &amp; Release Plan (REV-01)</strong>.
              </div>
            ) : (
              [...releaseGovernance.revisionHistory].reverse().map((rev) => (
                <div key={rev.revisionCode} className="pt-2 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#1d446e] dark:text-blue-300">
                        {rev.revisionCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        Dispatch Date: {rev.dispatchDate}
                      </span>
                      <span className="text-slate-500 font-mono text-[11px]">
                        · Saved {rev.releasedAt} by {rev.releasedByRole}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                      Total Plan: <strong>{rev.totalDispatchPcs.toLocaleString()} pcs</strong> (
                      {rev.totalPallets} Pallets · {rev.totalDispatchMioINR.toFixed(2)} Mio INR)
                    </div>
                  </div>
                  <div className="mt-1 text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700">
                    <strong>Planner Comment:</strong> {rev.comment}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          COLLAPSIBLE DAILY DISPATCH COMMAND CENTER & KPI RIBBON
          (Can be hidden or shown anytime via "Hide Command Center" button)
          ===================================================================== */}
      {!isCommandCenterHidden && (
        <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg overflow-hidden">
          {/* Top Command Strip */}
          <div className="px-4 py-2 bg-[#142d4c] text-white flex flex-wrap items-center justify-between gap-3 border-b border-slate-700">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-sm font-bold tracking-tight">
                Daily Dispatch Command Center &amp; Asking Rate Velocity
              </span>
              <span className="text-slate-400" aria-hidden="true">
                ·
              </span>
              <span className="text-xs font-mono text-slate-300">
                VL10 · Doc FF/LOG/002 · Month Cutoff: {trackerMetrics.lastDayOfMonthLabel} (
                {trackerMetrics.elapsedWorkingDays}d Elapsed / {trackerMetrics.balanceWorkingDays}d
                Balance)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <div className="flex items-center gap-1.5 bg-slate-800/90 px-2.5 py-1 rounded border border-slate-600 font-mono">
                <Calendar className="w-3.5 h-3.5 text-amber-300" />
                <span className="text-slate-300">Plan Date:</span>
                <input
                  type="date"
                  value={dispatchDate}
                  onChange={(e) => setDispatchDate(e.target.value)}
                  className="bg-transparent text-amber-300 font-bold focus:outline-none cursor-pointer"
                  title="Select Dispatch Plan Date (Past dates < 2026-11-09 are automatically locked)"
                />
                {isPastDateLocked && (
                  <span className="px-1.5 py-0.2 bg-rose-600 text-white text-[10px] rounded font-bold">
                    LOCKED
                  </span>
                )}
              </div>

              {canEditDispatchPlan && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer bg-slate-800/90 px-2.5 py-1 rounded border border-slate-600 text-[11px] font-medium text-slate-200">
                  <input
                    type="checkbox"
                    checked={allowPartialPallet}
                    onChange={(e) => setAllowPartialPallet(e.target.checked)}
                  />
                  <span>Allow Partial Pallet</span>
                </label>
              )}

              <button
                type="button"
                onClick={handleToggleCommandCenter}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-slate-200 text-[11px] font-semibold cursor-pointer"
              >
                <EyeOff className="w-3 h-3" />
                <span>Hide</span>
              </button>
            </div>
          </div>

          {/* 4-Zone Velocity, Asking Rate Reduction & Deviation KPI Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
            {/* Zone 1: Monthly Sales Order vs Cumulative Dispatch */}
            <div className="p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  01. Monthly PIR Plan vs. MTD Dispatch
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                  {filteredMetrics.overallMtdAttainmentPct}% MTD
                </span>
              </div>
              <div className="my-2 flex items-baseline justify-between gap-2 font-mono tabular-nums">
                <div>
                  <div className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {filteredMetrics.totalDispatchAsOnMioINR.toFixed(2)}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      / {filteredMetrics.totalMonthlyPlanMioINR.toFixed(2)} Mio ₹
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    {filteredMetrics.totalDispatchAsOnQty.toLocaleString()} /{' '}
                    {filteredMetrics.totalMonthlyPlanQty.toLocaleString()} pcs dispatched
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-bold text-amber-700 dark:text-amber-400">
                    Bal: {filteredMetrics.totalBalancePlanMioINR.toFixed(2)} Mio ₹
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {filteredMetrics.totalBalancePlanQty.toLocaleString()} pcs remaining
                  </div>
                </div>
              </div>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#1d446e] dark:bg-blue-500"
                  style={{
                    width: `${Math.min(100, filteredMetrics.overallMtdAttainmentPct)}%`
                  }}
                />
              </div>
            </div>

            {/* Zone 2: Asking Rate Reduction Focus (Before vs After Today's Plan) */}
            <div className="p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  02. Asking Rate Reduction Focus
                </span>
                {filteredMetrics.totalPlanTodayQty > 0 ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    <ArrowDownRight className="w-3.5 h-3.5" /> Asking Rate Reduced
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-amber-700 dark:text-amber-400">
                    <TrendingDown className="w-3.5 h-3.5" /> Today Plan is Nil (0)
                  </span>
                )}
              </div>

              <div className="my-2 grid grid-cols-2 gap-2 font-mono tabular-nums">
                <div className="bg-amber-50/60 dark:bg-amber-950/30 px-2.5 py-1.5 rounded border border-amber-200 dark:border-amber-800/70">
                  <div className="text-[10px] font-sans text-amber-800 dark:text-amber-300">
                    Asking Rate (Before Today)
                  </div>
                  <div className="text-sm font-extrabold text-amber-900 dark:text-amber-300">
                    {filteredMetrics.avgRequiredRateMioINR.toFixed(2)} Mio/d
                  </div>
                  <div className="text-[11px] text-amber-800 dark:text-amber-400">
                    {filteredMetrics.totalAskingRateQtyPerDay.toLocaleString()} pcs/day
                  </div>
                </div>

                <div className="bg-emerald-50/70 dark:bg-emerald-950/30 px-2.5 py-1.5 rounded border border-emerald-200 dark:border-emerald-800/70">
                  <div className="text-[10px] font-sans text-emerald-800 dark:text-emerald-300">
                    Asking Rate (After Plan)
                  </div>
                  <div className="text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
                    {filteredMetrics.avgRequiredRateAfterPlanMioINR.toFixed(2)} Mio/d
                  </div>
                  <div className="text-[11px] text-emerald-800 dark:text-emerald-400">
                    {filteredMetrics.totalAskingRateAfterPlanQtyPerDay.toLocaleString()} pcs/day
                  </div>
                </div>
              </div>

              <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 flex items-center justify-between tabular-nums">
                <span>Current Avg Rate ({filteredMetrics.elapsedWorkingDays}d):</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {filteredMetrics.avgActualRateMioINR.toFixed(2)} Mio/d (
                  {filteredMetrics.totalCurrentRateQtyPerDay.toLocaleString()} pcs/d)
                </span>
              </div>
            </div>

            {/* Zone 3: Today's Plan vs. Actual (Qty & Value) */}
            <div className="p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  03. Today Plan vs. Actual ({filteredMetrics.dispatchDateLabel})
                </span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    isTodayPlanNil
                      ? 'text-amber-700 dark:text-amber-400'
                      : filteredMetrics.overallTodayOtifPct >= 90
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {isTodayPlanNil ? 'PLAN: NIL (0)' : `OTIF: ${filteredMetrics.overallTodayOtifPct}%`}
                </span>
              </div>

              <div className="my-2 grid grid-cols-2 gap-2 font-mono tabular-nums">
                <div className="bg-blue-50/60 dark:bg-blue-950/30 px-2.5 py-1.5 rounded border border-blue-200 dark:border-blue-800/70">
                  <div className="text-[10px] font-sans text-blue-800 dark:text-blue-300">
                    Today Planned
                  </div>
                  <div className="text-sm font-extrabold text-blue-900 dark:text-blue-200">
                    {isTodayPlanNil
                      ? 'NIL (0 pcs)'
                      : `${filteredMetrics.totalPlanTodayQty.toLocaleString()} pcs`}
                  </div>
                  <div className="text-[11px] text-blue-700 dark:text-blue-300">
                    ₹ {filteredMetrics.totalPlanTodayMioINR.toFixed(2)} Mio
                  </div>
                </div>

                <div className="bg-emerald-50/60 dark:bg-emerald-950/30 px-2.5 py-1.5 rounded border border-emerald-200 dark:border-emerald-800/70">
                  <div className="text-[10px] font-sans text-emerald-800 dark:text-emerald-300">
                    Today Actual (601+641-602)
                  </div>
                  <div className="text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
                    {filteredMetrics.totalActualTodayQty.toLocaleString()} pcs
                  </div>
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                    ₹ {filteredMetrics.totalActualTodayMioINR.toFixed(2)} Mio
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                  601 GI: +{liveMovementBreakdown.mvt601TodayQty.toLocaleString()}
                </span>
                <span className="text-teal-700 dark:text-teal-400 font-bold">
                  641 STO: +{liveMovementBreakdown.mvt641TodayQty.toLocaleString()}
                </span>
                <span className="text-rose-600 dark:text-rose-400 font-bold">
                  602 Rev: -{liveMovementBreakdown.mvt602TodayQty.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Zone 4: Auto-Generate / Deviation Action */}
            <div className="p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  04. Plan Generation &amp; Deviation Status
                </span>
                <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                  {deviatedCount} Deviation(s)
                </span>
              </div>

              {isTodayPlanNil && isDemandPlanner && !isPastDateLocked ? (
                <div className="my-2 bg-indigo-50/80 dark:bg-indigo-950/40 px-2.5 py-2 rounded border border-indigo-200 dark:border-indigo-800 text-xs">
                  <div className="font-bold text-indigo-950 dark:text-indigo-200">
                    Today&apos;s Dispatch Plan is currently NIL (0 pcs)
                  </div>
                  <div className="text-[11px] text-indigo-800 dark:text-indigo-300 mt-0.5">
                    Click below to auto-generate maximum full-pallet dispatches and reduce the
                    asking rate.
                  </div>
                </div>
              ) : primaryParetoIssue ? (
                <div className="my-2 bg-rose-50/60 dark:bg-rose-950/30 px-2.5 py-1.5 rounded border border-rose-200 dark:border-rose-800/70">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="font-bold text-rose-900 dark:text-rose-200">
                      Top Bottleneck: {primaryParetoIssue.code}
                    </span>
                    <span className="text-rose-700 dark:text-rose-300 font-bold tabular-nums">
                      ₹ {primaryParetoIssue.shortfallLakhINR.toFixed(2)} L (
                      {primaryParetoIssue.shareOfLossPct}%)
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate mt-0.5">
                    {primaryParetoIssue.label}
                  </div>
                </div>
              ) : (
                <div className="my-2 bg-emerald-50 dark:bg-emerald-950/30 px-2.5 py-2 rounded border border-emerald-200 text-xs text-emerald-800 font-semibold">
                  All planned dispatches on track — 0 deviations.
                </div>
              )}

              {isDemandPlanner ? (
                <button
                  type="button"
                  disabled={isPastDateLocked}
                  onClick={isPastDateLocked ? undefined : handleAutoGenerateDispatchPlan}
                  className={`w-full py-1.5 px-2.5 rounded text-xs font-extrabold transition text-center flex items-center justify-center gap-1.5 ${
                    isPastDateLocked
                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-300 dark:border-slate-700 cursor-not-allowed opacity-60 shadow-none'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs cursor-pointer'
                  }`}
                  title={
                    isPastDateLocked
                      ? `Auto-Generate is disabled for past dates (${dispatchDate} < ${SYSTEM_TODAY_ISO}). Historical records are read-only.`
                      : "Auto-Generate Today's Dispatch Plan (Max Dispatch)"
                  }
                >
                  <Sparkles className={`w-3.5 h-3.5 ${isPastDateLocked ? 'text-slate-400' : 'text-amber-300'}`} />
                  <span>
                    {isPastDateLocked
                      ? "Auto-Generate Plan (Past Date Locked)"
                      : "Auto-Generate Today's Plan (Max Dispatch)"}
                  </span>
                  {isPastDateLocked && <Lock className="w-3.5 h-3.5 text-slate-400 ml-0.5" />}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveTab('deviation_analytics')}
                  className="w-full py-1 px-2.5 rounded text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white transition cursor-pointer text-center"
                >
                  View Trajectory Graph &amp; Analytics →
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SHARED FILTER & QUICK SEGMENTATION BAR (Tabs 1 & 2)
          ===================================================================== */}
      {(activeTab === 'dispatch_planning' || activeTab === 'actual_vs_plan') && (
        <div className="bg-white dark:bg-slate-900 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {/* Mini-Factory Selector */}
            <div className="inline-flex rounded bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700">
              {['ALL', 'MF1', 'MF2', 'MF3', 'MF4'].map((mf) => (
                <button
                  key={mf}
                  type="button"
                  onClick={() => setSelectedMF(mf)}
                  className={`px-2.5 py-1 font-mono font-bold rounded transition cursor-pointer ${
                    selectedMF === mf
                      ? 'bg-[#1d446e] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  {mf}
                </button>
              ))}
            </div>

            {/* Status Mode Filter */}
            <div className="inline-flex rounded bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setStatusViewMode('ALL')}
                className={`px-2.5 py-1 font-semibold rounded transition cursor-pointer ${
                  statusViewMode === 'ALL'
                    ? 'bg-slate-900 text-white dark:bg-slate-700'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                All Programs ({visibleSourceRows.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusViewMode('BEHIND_ASKING_RATE')}
                className={`px-2.5 py-1 font-semibold rounded transition cursor-pointer ${
                  statusViewMode === 'BEHIND_ASKING_RATE'
                    ? 'bg-amber-700 text-white'
                    : 'text-amber-800 dark:text-amber-300 hover:bg-amber-50'
                }`}
              >
                High Asking Rate
              </button>
              {activeTab === 'actual_vs_plan' && (
                <button
                  type="button"
                  onClick={() => setStatusViewMode('DEVIATED_ONLY')}
                  className={`px-2.5 py-1 font-semibold rounded transition cursor-pointer ${
                    statusViewMode === 'DEVIATED_ONLY'
                      ? 'bg-rose-700 text-white'
                      : 'text-rose-700 dark:text-rose-300 hover:bg-rose-50'
                  }`}
                >
                  Deviated Only ({deviatedCount})
                </button>
              )}
            </div>

            {/* Customer Filter */}
            <select
              value={selectedCustomer}
              onChange={(e) => setSelectedCustomer(e.target.value)}
              className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-950 font-semibold"
            >
              <option value="ALL">All Customers ({distinctCustomers.length})</option>
              {distinctCustomers.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {activeTab === 'actual_vs_plan' && (
              <select
                value={selectedDeviationFilter}
                onChange={(e) => setSelectedDeviationFilter(e.target.value)}
                className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-950 font-mono font-semibold"
              >
                <option value="ALL">All Deviation Codes (DSP-00..08)</option>
                {DISPATCH_DEVIATION_CODE_MASTER.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.code}: {d.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Part #, Product, Customer, Remark..."
              className="w-full pl-8 pr-6 py-1 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950 focus:bg-white focus:outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 1: DAILY DISPATCH PLANNING (TODAY'S PLAN DEFAULT = NIL, AUTO-GENERATE TO REDUCE ASKING RATE & MAX DISPATCH)
          ===================================================================== */}
      {activeTab === 'dispatch_planning' && (
        <div className="space-y-3">
          {/* Prominent Nil Plan Callout Bar when Today's Plan is Nil (0) */}
          {isTodayPlanNil && (
            <div className="bg-indigo-50 dark:bg-indigo-950/50 border-2 border-indigo-400 dark:border-indigo-700 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
              <div className="space-y-0.5">
                <div className="text-xs sm:text-sm font-extrabold text-indigo-950 dark:text-indigo-200 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>
                    Today&apos;s Dispatch Plan ({dispatchDate}) is currently NIL (0 Pcs / 0.00 Mio
                    INR)
                  </span>
                </div>
                <p className="text-xs text-indigo-800 dark:text-indigo-300">
                  Click <strong>Auto-Generate Today&apos;s Plan</strong> to compute maximum
                  full-pallet dispatches from <strong>Daily MB52 Stock + Today MF50 Production</strong>{' '}
                  and reduce the remaining monthly Asking Rate.
                </p>
              </div>
              {isDemandPlanner && (
                <button
                  type="button"
                  disabled={isPastDateLocked}
                  onClick={isPastDateLocked ? undefined : handleAutoGenerateDispatchPlan}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold shadow-sm transition shrink-0 ${
                    isPastDateLocked
                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-300 dark:border-slate-700 cursor-not-allowed opacity-60 shadow-none'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer'
                  }`}
                  title={
                    isPastDateLocked
                      ? `Auto-Generate is disabled for past dates (${dispatchDate} < ${SYSTEM_TODAY_ISO}). Historical records cannot be regenerated.`
                      : "Auto-Generate Today's Dispatch Plan (Reduce Asking Rate & Max Dispatches)"
                  }
                >
                  <Sparkles className={`w-4 h-4 ${isPastDateLocked ? 'text-slate-400' : 'text-amber-300'}`} />
                  <span>
                    {isPastDateLocked
                      ? "Auto-Generate Plan (Past Date Locked)"
                      : "Auto-Generate Today's Plan (Reduce Asking Rate & Max Dispatches)"}
                  </span>
                  {isPastDateLocked && <Lock className="w-3.5 h-3.5 text-slate-400 ml-0.5" />}
                </button>
              )}
            </div>
          )}

          {/* Monthly Dispatch Trajectory Graph (Matches image_cc325560.png) */}
          {!isCommandCenterHidden && renderMonthlyDispatchTrajectoryGraph('h-[330px]')}

          {/* Dedicated Daily Dispatch Planning Table */}
          <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-300 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs tabular-nums">
                <thead>
                  {/* Tier 1 Grouped Super-Headers */}
                  <tr className="bg-[#142d4c] text-white font-bold text-[11px] border-b border-slate-700">
                    <th colSpan={3} className="py-1.5 px-2.5 border-r border-slate-600">
                      1. Product &amp; OEM Customer Master
                    </th>
                    <th
                      colSpan={3}
                      className="py-1.5 px-2.5 border-r border-slate-600 bg-[#1e3a5f] text-center"
                    >
                      2. Monthly PIR Plan &amp; Balance to Dispatch
                    </th>
                    <th
                      colSpan={2}
                      className="py-1.5 px-2.5 border-r border-slate-600 bg-[#0f3d3e] text-center"
                    >
                      3. Run-Rate &amp; Asking Rate (/Day)
                    </th>
                    <th
                      colSpan={3}
                      className="py-1.5 px-2.5 border-r border-slate-600 bg-[#3b2f1e] text-center"
                    >
                      4. Supply Availability &amp; Pallet Engine
                    </th>
                    <th
                      colSpan={2}
                      className="py-1.5 px-2.5 border-r border-slate-600 bg-[#1e293b] text-center"
                    >
                      5. {trackerMetrics.dispatchDateLabel} Dispatch Plan &amp; New Asking Rate
                    </th>
                    <th className="py-1.5 px-2.5 bg-[#142d4c] text-left">
                      6. Demand Planner Remarks
                    </th>
                  </tr>

                  {/* Tier 2 Column Headers */}
                  <tr className="bg-[#f1f5f9] dark:bg-slate-950 text-slate-700 dark:text-slate-200 font-bold text-[11px] border-b border-slate-300 dark:border-slate-800">
                    <th className="py-2 px-2 border-r border-slate-200 dark:border-slate-800">
                      MF
                    </th>
                    <th className="py-2 px-2.5 border-r border-slate-200 dark:border-slate-800">
                      Product / Part #
                    </th>
                    <th className="py-2 px-2 border-r border-slate-200 dark:border-slate-800">
                      Customer · Price · Inco
                    </th>

                    {/* Monthly & Balance */}
                    <th className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right">
                      Monthly Plan
                    </th>
                    <th className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right">
                      MTD Dispatch
                    </th>
                    <th className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right">
                      Bal. Plan
                    </th>

                    {/* Run-Rate Velocity */}
                    <th className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right bg-teal-50/40 dark:bg-teal-950/20">
                      Current Rate
                    </th>
                    <th className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right bg-amber-50/50 dark:bg-amber-950/20">
                      Asking Rate (Before)
                    </th>

                    {/* Supply Inputs */}
                    <th className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right">
                      Stock (MB52D)
                    </th>
                    <th className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right">
                      Today Prod (MF50)
                    </th>
                    <th className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right">
                      Plt Qty / Max
                    </th>

                    {/* Today Planned Dispatch + Asking Rate After Plan */}
                    <th className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right bg-blue-50/60 dark:bg-blue-950/25 text-blue-900 dark:text-blue-300">
                      Today Planned Dispatch
                    </th>
                    <th className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right bg-emerald-50/60 dark:bg-emerald-950/25 text-emerald-900 dark:text-emerald-300">
                      Asking Rate After Plan
                    </th>

                    {/* Planner Remarks */}
                    <th className="py-2 px-2.5 min-w-[210px]">
                      Planner Remarks &amp; Dispatch Note
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredRows.map((row) => {
                    const vel = computeRowVelocityAndDeviation(
                      row,
                      trackerMetrics.elapsedWorkingDays,
                      trackerMetrics.balanceWorkingDays
                    );
                    const isBehindAsking = vel.currentRateQtyPerDay < vel.askingRateQtyPerDay;
                    const isRowPlanNil = (row.plannedDispatchQty || 0) === 0;

                    return (
                      <tr
                        key={row.id}
                        className={`transition-colors ${
                          isPastDateLocked
                            ? 'bg-slate-100/70 dark:bg-slate-900/60 text-slate-500'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 font-mono font-bold">
                          <div className="flex flex-col items-start gap-1">
                            <span className="text-slate-700 dark:text-slate-300">
                              {row.miniFactory}
                            </span>
                            {isPastDateLocked ? (
                              <span
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700 whitespace-nowrap shadow-2xs"
                                title="Past Date Locked: Plan cannot be modified"
                              >
                                <Lock className="w-2.5 h-2.5 text-slate-500" /> LOCKED
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 whitespace-nowrap"
                                title="Active Plan: Editable by Demand Planner"
                              >
                                <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" /> ACTIVE
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-2 px-2.5 border-r border-slate-200 dark:border-slate-800">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {row.productName}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {row.partNumber}
                          </div>
                        </td>

                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800">
                          <div className="font-bold text-slate-800 dark:text-slate-200">
                            {row.customerName}{' '}
                            <span className="font-normal text-slate-500">
                              · {row.deliveryLocation}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                            ₹{row.salesPriceINR.toLocaleString()}/pc · {row.incoTerm}
                          </div>
                        </td>

                        {/* Monthly Plan */}
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-mono">
                          {canEditDispatchPlan ? (
                            <input
                              type="number"
                              min={0}
                              value={row.monthlyPlanQty}
                              onChange={(e) =>
                                handleUpdateStockOrProdInline(
                                  row.id,
                                  'monthlyPlanQty',
                                  Number(e.target.value)
                                )
                              }
                              className="w-20 px-1.5 py-0.5 text-right border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-900 font-bold"
                            />
                          ) : isPastDateLocked ? (
                            <input
                              type="number"
                              disabled
                              readOnly
                              value={row.monthlyPlanQty}
                              className="w-20 px-1.5 py-0.5 text-right border border-slate-300 dark:border-slate-700 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-400 dark:text-slate-500 font-bold cursor-not-allowed opacity-60 select-none shadow-none"
                              title="Locked: Dispatch plan date has passed"
                            />
                          ) : (
                            <div className="font-bold text-slate-900 dark:text-white">
                              {row.monthlyPlanQty.toLocaleString()}
                            </div>
                          )}
                          <div className="text-[10px] text-slate-500">
                            ₹{vel.monthlyPlanValueLakh.toFixed(1)}L
                          </div>
                        </td>

                        {/* MTD Dispatch */}
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-mono">
                          {canEditDispatchPlan ? (
                            <input
                              type="number"
                              min={0}
                              value={row.dispatchTillDateQty}
                              onChange={(e) =>
                                handleUpdateStockOrProdInline(
                                  row.id,
                                  'dispatchTillDateQty',
                                  Number(e.target.value)
                                )
                              }
                              className="w-20 px-1.5 py-0.5 text-right border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-900 font-bold"
                            />
                          ) : isPastDateLocked ? (
                            <input
                              type="number"
                              disabled
                              readOnly
                              value={row.dispatchTillDateQty}
                              className="w-20 px-1.5 py-0.5 text-right border border-slate-300 dark:border-slate-700 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-400 dark:text-slate-500 font-bold cursor-not-allowed opacity-60 select-none shadow-none"
                              title="Locked: Dispatch plan date has passed"
                            />
                          ) : (
                            <div className="font-bold text-slate-800 dark:text-slate-200">
                              {row.dispatchTillDateQty.toLocaleString()}
                            </div>
                          )}
                          <div className="text-[10px] text-slate-500">
                            ₹{vel.dispatchTillDateValueLakh.toFixed(1)}L
                          </div>
                        </td>

                        {/* Balance Plan */}
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-mono">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {row.balanceToDispatchQty.toLocaleString()}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            ₹{vel.balancePlanValueLakh.toFixed(1)}L
                          </div>
                        </td>

                        {/* Current Rate / Day */}
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-mono bg-teal-50/20 dark:bg-teal-950/10">
                          <div className="font-bold text-teal-900 dark:text-teal-300">
                            {vel.currentRateQtyPerDay.toLocaleString()}/d
                          </div>
                          <div className="text-[10px] text-slate-500">
                            ₹{vel.currentRateLakhPerDay.toFixed(2)}L/d
                          </div>
                        </td>

                        {/* Asking Rate Before Plan / Day */}
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-mono bg-amber-50/30 dark:bg-amber-950/15">
                          <div
                            className={`font-bold ${
                              isBehindAsking
                                ? 'text-amber-800 dark:text-amber-300'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {vel.askingRateQtyPerDay.toLocaleString()}/d
                          </div>
                          <div className="text-[10px] text-slate-500">
                            ₹{vel.askingRateLakhPerDay.toFixed(2)}L/d
                          </div>
                        </td>

                        {/* Stock in Niyojan (MB52D) */}
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-mono">
                          {canEditDispatchPlan ? (
                            <input
                              type="number"
                              min={0}
                              value={row.sapStockQty ?? 0}
                              onChange={(e) =>
                                handleUpdateStockOrProdInline(
                                  row.id,
                                  'sapStockQty',
                                  Number(e.target.value)
                                )
                              }
                              className="w-16 px-1.5 py-0.5 text-right border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-900 font-bold"
                            />
                          ) : isPastDateLocked ? (
                            <input
                              type="number"
                              disabled
                              readOnly
                              value={row.sapStockQty ?? 0}
                              className="w-16 px-1.5 py-0.5 text-right border border-slate-300 dark:border-slate-700 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-400 dark:text-slate-500 font-bold cursor-not-allowed opacity-60 select-none shadow-none"
                              title="Locked: Dispatch plan date has passed"
                            />
                          ) : (
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {(row.sapStockQty ?? 0).toLocaleString()}
                            </span>
                          )}
                        </td>

                        {/* Today Prod Plan (MF50) */}
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-mono">
                          {canEditDispatchPlan ? (
                            <input
                              type="number"
                              min={0}
                              value={row.todayProductionPlanQty}
                              onChange={(e) =>
                                handleUpdateStockOrProdInline(
                                  row.id,
                                  'todayProductionPlanQty',
                                  Number(e.target.value)
                                )
                              }
                              className="w-16 px-1.5 py-0.5 text-right border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-900 font-bold"
                            />
                          ) : isPastDateLocked ? (
                            <input
                              type="number"
                              disabled
                              readOnly
                              value={row.todayProductionPlanQty}
                              className="w-16 px-1.5 py-0.5 text-right border border-slate-300 dark:border-slate-700 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-400 dark:text-slate-500 font-bold cursor-not-allowed opacity-60 select-none shadow-none"
                              title="Locked: Dispatch plan date has passed"
                            />
                          ) : (
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {row.todayProductionPlanQty.toLocaleString()}
                            </span>
                          )}
                        </td>

                        {/* Plt Qty & Max Dispatchable */}
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-mono">
                          <div className="font-bold text-slate-700 dark:text-slate-300">
                            {row.palletQty} / Plt
                          </div>
                          <div className="text-[10px] text-indigo-600 dark:text-indigo-400">
                            Max: {row.autoSuggestedDispatchQty.toLocaleString()} (
                            {vel.maxDispatchablePallets} Plt)
                          </div>
                        </td>

                        {/* Today Planned Dispatch (Default Nil = 0 until Auto-Generate) */}
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-mono bg-blue-50/30 dark:bg-blue-950/15">
                          {canEditDispatchPlan ? (
                            <div className="flex flex-col items-end gap-0.5">
                              <input
                                type="number"
                                min={0}
                                step={row.palletQty || 1}
                                value={row.plannedDispatchQty}
                                onChange={(e) =>
                                  handleOverrideDispatchQty(row.id, Number(e.target.value))
                                }
                                className="w-20 px-1.5 py-0.5 text-right border border-blue-400 rounded bg-white dark:bg-slate-900 font-extrabold text-blue-900 dark:text-blue-200"
                              />
                              <span className="text-[10px] text-blue-700 dark:text-blue-300">
                                {isRowPlanNil
                                  ? `NIL (Auto: ${row.autoSuggestedDispatchQty})`
                                  : `${vel.plannedPallets} Plt · ₹${vel.plannedValueLakh.toFixed(2)}L`}
                              </span>
                            </div>
                          ) : isPastDateLocked ? (
                            <div className="flex flex-col items-end gap-0.5">
                              <input
                                type="number"
                                disabled
                                readOnly
                                value={row.plannedDispatchQty}
                                className="w-20 px-1.5 py-0.5 text-right border border-slate-300 dark:border-slate-700 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-400 dark:text-slate-500 font-extrabold cursor-not-allowed opacity-60 select-none shadow-none"
                                title="Locked: Dispatch plan date has passed"
                              />
                              <span className="text-[10px] text-slate-400">
                                {isRowPlanNil
                                  ? 'NIL (0)'
                                  : `${vel.plannedPallets} Plt · ₹${vel.plannedValueLakh.toFixed(2)}L`}
                              </span>
                            </div>
                          ) : (
                            <>
                              <div className="font-extrabold text-blue-900 dark:text-blue-300">
                                {isRowPlanNil ? (
                                  <span className="text-slate-400">NIL (0)</span>
                                ) : (
                                  row.plannedDispatchQty.toLocaleString()
                                )}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {vel.plannedPallets} Plt · ₹{vel.plannedValueLakh.toFixed(2)}L
                              </div>
                            </>
                          )}
                        </td>

                        {/* Asking Rate After Today's Plan */}
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-mono bg-emerald-50/30 dark:bg-emerald-950/15">
                          <div className="font-bold text-emerald-800 dark:text-emerald-300">
                            {vel.askingRateAfterPlanQtyPerDay.toLocaleString()}/d
                          </div>
                          {vel.askingRateReductionQtyPerDay > 0 ? (
                            <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                              ↓ -{vel.askingRateReductionQtyPerDay}/d (₹
                              {vel.askingRateAfterPlanLakhPerDay.toFixed(2)}L/d)
                            </div>
                          ) : (
                            <div className="text-[10px] text-slate-400">
                              ₹{vel.askingRateAfterPlanLakhPerDay.toFixed(2)}L/d
                            </div>
                          )}
                        </td>

                        {/* Demand Planner Remarks */}
                        <td className="py-2 px-2.5">
                          {canEditDispatchPlan ? (
                            <input
                              type="text"
                              value={row.remarks || ''}
                              onChange={(e) =>
                                handleUpdateDeviationField(row.id, 'remarks', e.target.value)
                              }
                              placeholder="Add dispatch priority / truck slot remark..."
                              className="w-full px-2 py-1 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-900"
                            />
                          ) : isPastDateLocked ? (
                            <input
                              type="text"
                              disabled
                              readOnly
                              value={row.remarks || ''}
                              placeholder="Past date locked (Read-only)"
                              className="w-full px-2 py-1 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-60 select-none shadow-none"
                              title="Locked: Dispatch plan date has passed"
                            />
                          ) : (
                            <span className="text-xs text-slate-700 dark:text-slate-300">
                              {row.remarks || '—'}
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
      )}

      {/* =====================================================================
          TAB 2: ACTUAL VS. PLAN & DEVIATION LOG (601 / 641 / 602)
          ===================================================================== */}
      {activeTab === 'actual_vs_plan' && (
        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-300 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="px-3.5 py-2 bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-emerald-600" />
              <span>
                Daily Dispatch Plan vs. Actual (MB51D Mvt 601 + 641 - 602) &amp; Deviation Root-Cause
                Log ({dispatchDate})
              </span>
            </div>
            <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
              Click any <strong>Deviation Code</strong> cell to open the Drill-Down Modal (History,
              CDHDR/CDPOS Change Logs &amp; Predefined Reason List)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs tabular-nums">
              <thead>
                <tr className="bg-[#142d4c] text-white font-bold text-[11px] border-b border-slate-700">
                  <th className="py-2 px-2 border-r border-slate-600">MF</th>
                  <th className="py-2 px-2.5 border-r border-slate-600">Product / Part #</th>
                  <th className="py-2 px-2 border-r border-slate-600">Customer · Location</th>
                  <th className="py-2 px-2 border-r border-slate-600 text-right">
                    Curr / Ask Rate
                  </th>
                  <th className="py-2 px-2 border-r border-slate-600 text-right bg-[#1e3a5f]">
                    Today Planned (Qty &amp; ₹)
                  </th>
                  <th
                    className="py-2 px-2 border-r border-slate-600 text-right bg-[#0f3d3e]"
                    title="Net Dispatched Qty = Movement 601 (Customer GI +) + Movement 641 (STO Transit GI +) - Movement 602 (Delivery Reversal -)"
                  >
                    Today Actual (601/641/602)
                  </th>
                  <th className="py-2 px-2 border-r border-slate-600 text-right bg-[#3f1d2e]">
                    Deviation (Shortfall &amp; OTIF)
                  </th>
                  <th className="py-2 px-2 border-r border-slate-600 min-w-[175px]">
                    Deviation Code (Click Drill-Down)
                  </th>
                  <th className="py-2 px-2.5 min-w-[260px]">
                    Reason for Deviation &amp; Corrective Action
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredRows.map((row) => {
                  const vel = computeRowVelocityAndDeviation(
                    row,
                    trackerMetrics.elapsedWorkingDays,
                    trackerMetrics.balanceWorkingDays
                  );
                  const hasShortfall = vel.shortfallQty > 0;

                  return (
                    <tr
                      key={row.id}
                      className={`transition-colors ${
                        isPastDateLocked
                          ? 'bg-slate-100/70 dark:bg-slate-900/60 text-slate-500'
                          : hasShortfall
                          ? 'bg-rose-50/20 dark:bg-rose-950/10 hover:bg-rose-50/40 dark:hover:bg-rose-950/20'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 font-mono font-bold">
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-slate-700 dark:text-slate-300">
                            {row.miniFactory}
                          </span>
                          {isPastDateLocked ? (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700 whitespace-nowrap shadow-2xs"
                              title="Past Date Locked: Plan vs Actual record is closed"
                            >
                              <Lock className="w-2.5 h-2.5 text-slate-500" /> LOCKED
                            </span>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 whitespace-nowrap"
                              title="Active Plan vs Actual record"
                            >
                              <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" /> ACTIVE
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-2 px-2.5 border-r border-slate-200 dark:border-slate-800">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {row.productName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {row.partNumber} · ₹{row.salesPriceINR}/pc
                        </div>
                      </td>

                      <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800">
                        <div className="font-bold text-slate-800 dark:text-slate-200">
                          {row.customerName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {row.deliveryLocation} ({row.incoTerm})
                        </div>
                      </td>

                      <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-mono">
                        <div>
                          <span className="font-bold text-teal-700">
                            {vel.currentRateQtyPerDay}
                          </span>{' '}
                          /{' '}
                          <span className="font-bold text-amber-700">
                            {vel.askingRateQtyPerDay}
                          </span>
                          /d
                        </div>
                        <div className="text-[10px] text-slate-500">
                          After Plan: {vel.askingRateAfterPlanQtyPerDay}/d
                        </div>
                      </td>

                      {/* Today Planned */}
                      <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-mono bg-blue-50/30 dark:bg-blue-950/15">
                        <div className="font-extrabold text-blue-900 dark:text-blue-300">
                          {row.plannedDispatchQty === 0
                            ? 'NIL (0)'
                            : row.plannedDispatchQty.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {vel.plannedPallets} Plt · ₹{vel.plannedValueLakh.toFixed(2)}L
                        </div>
                      </td>

                      {/* Today Actual */}
                      <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-mono bg-emerald-50/30 dark:bg-emerald-950/15">
                        {canEditDispatchPlan ? (
                          <div className="flex flex-col items-end gap-0.5">
                            <input
                              type="number"
                              min={0}
                              step={row.palletQty || 1}
                              value={row.actualDispatchQty}
                              onChange={(e) =>
                                handleUpdateActualDispatchQty(row.id, Number(e.target.value))
                              }
                              className="w-20 px-1.5 py-0.5 text-right border border-emerald-400 rounded bg-white dark:bg-slate-900 font-extrabold text-emerald-900 dark:text-emerald-200"
                            />
                            <span className="text-[10px] text-emerald-700 dark:text-emerald-300">
                              {vel.actualPallets} Plt · ₹{vel.actualValueLakh.toFixed(2)}L
                            </span>
                          </div>
                        ) : isPastDateLocked ? (
                          <div className="flex flex-col items-end gap-0.5">
                            <input
                              type="number"
                              disabled
                              readOnly
                              value={row.actualDispatchQty}
                              className="w-20 px-1.5 py-0.5 text-right border border-slate-300 dark:border-slate-700 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-400 dark:text-slate-500 font-extrabold cursor-not-allowed opacity-60 select-none shadow-none"
                              title="Locked: Dispatch plan date has passed"
                            />
                            <span className="text-[10px] text-slate-400">
                              {vel.actualPallets} Plt · ₹{vel.actualValueLakh.toFixed(2)}L
                            </span>
                          </div>
                        ) : (
                          <>
                            <div className="font-extrabold text-emerald-800 dark:text-emerald-300">
                              {row.actualDispatchQty.toLocaleString()}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {vel.actualPallets} Plt · ₹{vel.actualValueLakh.toFixed(2)}L
                            </div>
                          </>
                        )}
                      </td>

                      {/* Deviation */}
                      <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-mono">
                        {hasShortfall ? (
                          <>
                            <div className="font-extrabold text-rose-600 dark:text-rose-400">
                              -{vel.shortfallQty.toLocaleString()} pcs ({vel.otifAchievementPct}%)
                            </div>
                            <div className="text-[10px] font-bold text-rose-500">
                              -₹{vel.shortfallValueLakh.toFixed(2)} Lakh
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="font-bold text-emerald-700 dark:text-emerald-400">
                              0 Shortfall (100%)
                            </div>
                            <div className="text-[10px] text-slate-400">On Target</div>
                          </>
                        )}
                      </td>

                      {/* Clickable Deviation Code Cell */}
                      <td
                        onClick={() => setDrilldownDispatchRowId(row.id)}
                        title="Click to open Deviation Code Drill-Down Modal (Record History, Change Logs & Predefined Reason List)"
                        className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-blue-50/70 dark:hover:bg-blue-950/30 transition group"
                      >
                        <div className="flex flex-col items-start gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDrilldownDispatchRowId(row.id);
                            }}
                            className={`w-full text-left px-2 py-1 rounded border text-[11px] font-mono font-bold flex items-center justify-between gap-1 cursor-pointer shadow-2xs transition group-hover:ring-1 group-hover:ring-[#1d446e] ${
                              DEVIATION_BADGE_STYLES[vel.effectiveDeviationCode]
                            }`}
                          >
                            <span className="truncate">
                              {vel.effectiveDeviationCode} · {vel.deviationCodeDef.category}
                            </span>
                            <History className="w-3 h-3 shrink-0 opacity-75 group-hover:opacity-100" />
                          </button>
                          <div className="w-full flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 px-0.5">
                            <span className="truncate font-medium">
                              {vel.deviationCodeDef.label}
                            </span>
                            <span className="font-mono font-bold text-[#1d446e] dark:text-blue-400 underline shrink-0 ml-1">
                              Drill-Down
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Reason & Corrective Action */}
                      <td className="py-2 px-2.5">
                        {canEditDispatchPlan ? (
                          <div className="space-y-1">
                            <input
                              type="text"
                              value={row.deviationReason || ''}
                              onChange={(e) =>
                                handleUpdateDeviationField(
                                  row.id,
                                  'deviationReason',
                                  e.target.value
                                )
                              }
                              placeholder="Reason for Plan vs Actual deviation..."
                              className="w-full px-2 py-0.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-900"
                            />
                            <input
                              type="text"
                              value={row.correctiveAction || ''}
                              onChange={(e) =>
                                handleUpdateDeviationField(
                                  row.id,
                                  'correctiveAction',
                                  e.target.value
                                )
                              }
                              placeholder="Corrective / recovery action..."
                              className="w-full px-2 py-0.5 text-[11px] border border-slate-200 dark:border-slate-800 rounded bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300"
                            />
                          </div>
                        ) : isPastDateLocked ? (
                          <div className="space-y-1">
                            <input
                              type="text"
                              disabled
                              readOnly
                              value={row.deviationReason || ''}
                              placeholder="Past date locked (Read-only)"
                              className="w-full px-2 py-0.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-60 select-none shadow-none"
                              title="Locked: Dispatch plan date has passed"
                            />
                            <input
                              type="text"
                              disabled
                              readOnly
                              value={row.correctiveAction || ''}
                              placeholder="Past date locked (Read-only)"
                              className="w-full px-2 py-0.5 text-[11px] border border-slate-300 dark:border-slate-700 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-60 select-none shadow-none"
                              title="Locked: Dispatch plan date has passed"
                            />
                          </div>
                        ) : (
                          <div>
                            <div className="text-xs text-slate-800 dark:text-slate-200 font-medium">
                              {row.deviationReason || row.remarks || '—'}
                            </div>
                            {row.correctiveAction && row.correctiveAction !== 'None' && (
                              <div className="text-[11px] text-blue-700 dark:text-blue-400 mt-0.5">
                                <strong>Action:</strong> {row.correctiveAction}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: DISPATCH TRAJECTORY GRAPH & DEVIATION ANALYTICS SUITE
          ===================================================================== */}
      {activeTab === 'deviation_analytics' && (
        <div className="space-y-3">
          {/* 1. Full Dual-Axis Monthly Dispatch Trajectory Graph (Exact Match to image_cc325560.png) */}
          {renderMonthlyDispatchTrajectoryGraph('h-[400px]')}

          {/* 2. Side-by-Side Analytical Charts (Pareto of Deviation Codes + Customer Current vs Asking Rate) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
            {/* Left 6 Cols: Pareto Chart of Deviation Codes (Lost Value Lakh INR & Cumulative %) */}
            <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg overflow-hidden flex flex-col justify-between">
              <div className="px-3.5 py-2.5 bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    01. Dispatch Deviation Pareto by Root-Cause Code (DSP-01..DSP-08)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Revenue Loss in Lakh INR (Bars) vs. Cumulative Loss % (Pareto Curve)
                  </p>
                </div>
                <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                  Total Loss: ₹{trackerMetrics.totalShortfallTodayLakhINR.toFixed(2)} Lakh (
                  {trackerMetrics.totalShortfallTodayQty.toLocaleString()} pcs)
                </span>
              </div>

              <div className="p-3.5 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={trackerMetrics.deviationPareto}
                    margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="code"
                      tick={{ fontSize: 11, fill: '#334155', fontWeight: 700 }}
                    />
                    <YAxis
                      yAxisId="left"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      tickFormatter={(v: number) => `₹${v}L`}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: '#d97706' }}
                      tickFormatter={(v: number) => `${v}%`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '6px',
                        color: '#f8fafc',
                        fontSize: '11px'
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 700 }} />
                    <Bar
                      yAxisId="left"
                      dataKey="shortfallLakhINR"
                      name="Shortfall Value (Lakh ₹)"
                      fill="#e11d48"
                      radius={[3, 3, 0, 0]}
                      maxBarSize={42}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="cumulativePct"
                      name="Cumulative Impact %"
                      stroke="#f59e0b"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#f59e0b' }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Right 6 Cols: Customer-Wise Current Rate vs. Asking Rate */}
            <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg overflow-hidden flex flex-col justify-between">
              <div className="px-3.5 py-2.5 bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    02. OEM Customer Velocity: Current Rate vs. Asking Rate (Pcs/Day)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Identifies OEM accounts where current daily dispatch velocity trails required
                    asking rate
                  </p>
                </div>
                <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                  {customerChartDataset.length} Active OEMs
                </span>
              </div>

              <div className="p-3.5 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={customerChartDataset}
                    margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
                    barGap={4}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: '#334155', fontWeight: 700 }}
                    />
                    <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '6px',
                        color: '#f8fafc',
                        fontSize: '11px'
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 700 }} />
                    <Bar
                      dataKey="Current Rate (Qty/d)"
                      name="Current Rate (Pcs/Day)"
                      fill="#0d9488"
                      radius={[3, 3, 0, 0]}
                    />
                    <Bar
                      dataKey="Asking Rate (Qty/d)"
                      name="Asking Rate (Pcs/Day)"
                      fill="#d97706"
                      radius={[3, 3, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 1: CREATE NEW DAILY DISPATCH PLAN (Demand Planner Only)
          ===================================================================== */}
      {isCreatePlanModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border-2 border-[#1d446e] rounded-lg shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-4 py-2.5 bg-[#1d446e] text-white flex items-center justify-between">
              <h3 className="text-xs font-mono font-bold">
                [VL10] Create &amp; Auto-Generate Daily Dispatch Plan
              </h3>
              <button
                type="button"
                onClick={() => setIsCreatePlanModalOpen(false)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateNewDispatchPlan} className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Target Dispatch Date (Minimum Today: {SYSTEM_TODAY_ISO}) *
                </label>
                <input
                  type="date"
                  required
                  min={SYSTEM_TODAY_ISO}
                  value={newPlanDateInput}
                  onChange={(e) => setNewPlanDateInput(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-mono"
                />
              </div>

              <label className="flex items-center gap-2 p-2.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newPlanPartialPallet}
                  onChange={(e) => setNewPlanPartialPallet(e.target.checked)}
                />
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Allow Partial Pallet when available stock + production is less than 1 full pallet
                </span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreatePlanModalOpen(false)}
                  className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded bg-[#1d446e] hover:bg-[#153456] text-white font-bold cursor-pointer"
                >
                  Auto-Generate Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: ADD NEW FG DISPATCH ROW (Demand Planner Only)
          ===================================================================== */}
      {isAddRowModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border-2 border-[#1d446e] rounded-lg shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-[#1d446e] text-white flex items-center justify-between">
              <h3 className="text-xs font-mono font-bold">[VL10] Add Product to Dispatch Plan</h3>
              <button
                type="button"
                onClick={() => setIsAddRowModalOpen(false)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddRowSubmit} className="p-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">FG Part # *</label>
                  <input
                    type="text"
                    required
                    value={newRowForm.partNumber}
                    onChange={(e) => setNewRowForm({ ...newRowForm, partNumber: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={newRowForm.productName}
                    onChange={(e) => setNewRowForm({ ...newRowForm, productName: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Customer *</label>
                  <input
                    type="text"
                    required
                    value={newRowForm.customerName}
                    onChange={(e) =>
                      setNewRowForm({ ...newRowForm, customerName: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Delivery Location *</label>
                  <input
                    type="text"
                    required
                    value={newRowForm.deliveryLocation}
                    onChange={(e) =>
                      setNewRowForm({ ...newRowForm, deliveryLocation: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Sales Price (INR) *</label>
                  <input
                    type="number"
                    min={0}
                    value={newRowForm.salesPriceINR}
                    onChange={(e) =>
                      setNewRowForm({ ...newRowForm, salesPriceINR: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Pallet Qty (Plt Qty) *</label>
                  <input
                    type="number"
                    min={1}
                    value={newRowForm.palletQty}
                    onChange={(e) =>
                      setNewRowForm({ ...newRowForm, palletQty: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Monthly Plan Qty</label>
                  <input
                    type="number"
                    min={0}
                    value={newRowForm.monthlyPlanQty}
                    onChange={(e) =>
                      setNewRowForm({ ...newRowForm, monthlyPlanQty: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Dispatched till Date</label>
                  <input
                    type="number"
                    min={0}
                    value={newRowForm.dispatchTillDateQty}
                    onChange={(e) =>
                      setNewRowForm({
                        ...newRowForm,
                        dispatchTillDateQty: Number(e.target.value)
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Stock in Niyojan (MB52D)</label>
                  <input
                    type="number"
                    min={0}
                    value={newRowForm.sapStockQty}
                    onChange={(e) =>
                      setNewRowForm({ ...newRowForm, sapStockQty: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Today Prod Plan (MF50)</label>
                  <input
                    type="number"
                    min={0}
                    value={newRowForm.todayProductionPlanQty}
                    onChange={(e) =>
                      setNewRowForm({
                        ...newRowForm,
                        todayProductionPlanQty: Number(e.target.value)
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddRowModalOpen(false)}
                  className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded bg-[#1d446e] text-white font-bold cursor-pointer"
                >
                  Add Row
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 3: 1-PAGE PRINTABLE SHOPFLOOR & LOGISTICS NOTICE BOARD PDF
          ===================================================================== */}
      {isNoticeBoardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white text-slate-950 border-2 border-slate-900 shadow-2xl w-full max-w-6xl rounded-none overflow-hidden my-auto">
            <div className="px-4 py-2.5 bg-[#1d446e] text-white flex items-center justify-between print:hidden">
              <div className="flex items-center gap-2 text-xs font-mono font-bold">
                <Printer className="w-4 h-4 text-amber-300" />
                <span>
                  1-Page Shopfloor &amp; Logistics Notice Board Sheet (FF/LOG/002 ·{' '}
                  {currentRevisionCode})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save as 1-Page PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsNoticeBoardOpen(false)}
                  className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white text-xs cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="border-2 border-slate-900 p-3 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <BrandLogo className="w-10 h-10" />
                  <div>
                    <div className="text-base font-extrabold uppercase tracking-tight">
                      Niyojan 2.0 — Daily Customer Dispatch &amp; Plan vs. Actual Notice Board
                    </div>
                    <div className="text-[11px] font-mono text-slate-600">
                      Plant 1000 · Outbound Logistics &amp; Dispatch Dock · Dispatch Date:{' '}
                      {dispatchDate} ({trackerMetrics.dispatchDateLabel})
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono text-[11px] border border-slate-900 px-3 py-1.5 bg-slate-50">
                  <div>
                    <strong>Doc No:</strong> FF/LOG/002
                  </div>
                  <div>
                    <strong>Revision:</strong> {currentRevisionCode} (
                    {isPlanReleased ? 'RELEASED' : 'DRAFT'})
                  </div>
                  <div>
                    <strong>Today OTIF:</strong> {trackerMetrics.overallTodayOtifPct}% (Plan:{' '}
                    {trackerMetrics.totalPlanTodayMioINR.toFixed(2)}M / Act:{' '}
                    {trackerMetrics.totalActualTodayMioINR.toFixed(2)}M)
                  </div>
                </div>
              </div>

              {latestRevisionEntry && (
                <div className="px-3 py-1.5 bg-amber-50 border border-slate-900 text-[11px] font-mono flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>Latest Revision ({latestRevisionEntry.revisionCode}):</strong>{' '}
                    {latestRevisionEntry.comment}
                  </span>
                  <span>
                    <strong>Asking Rate Before:</strong>{' '}
                    {trackerMetrics.avgRequiredRateMioINR.toFixed(2)} Mio/d ·{' '}
                    <strong>After Plan:</strong>{' '}
                    {trackerMetrics.avgRequiredRateAfterPlanMioINR.toFixed(2)} Mio/d
                  </span>
                </div>
              )}

              <table className="w-full border-collapse border border-slate-900 text-[11px] font-mono tabular-nums">
                <thead>
                  <tr className="bg-slate-200 text-slate-950 font-bold border-b border-slate-900">
                    <th className="py-1 px-2 border-r border-slate-900 text-left">MF</th>
                    <th className="py-1 px-2 border-r border-slate-900 text-left">
                      Product / Part #
                    </th>
                    <th className="py-1 px-2 border-r border-slate-900 text-left">
                      Customer / Location
                    </th>
                    <th className="py-1 px-2 border-r border-slate-900 text-right">
                      Ask Rate (Before→After)
                    </th>
                    <th className="py-1 px-2 border-r border-slate-900 text-right">Plt Qty</th>
                    <th className="py-1 px-2 border-r border-slate-900 text-right">Plan Qty</th>
                    <th className="py-1 px-2 border-r border-slate-900 text-right">Actual Qty</th>
                    <th className="py-1 px-2 border-r border-slate-900 text-right">Deviation</th>
                    <th className="py-1 px-2 border-r border-slate-900 text-left">Dev Code</th>
                    <th className="py-1 px-2 text-left">Deviation Reason / Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-400">
                  {visibleSourceRows
                    .filter((r) => r.plannedDispatchQty > 0 || r.monthlyPlanQty > 0)
                    .map((r) => {
                      const v = computeRowVelocityAndDeviation(
                        r,
                        trackerMetrics.elapsedWorkingDays,
                        trackerMetrics.balanceWorkingDays
                      );
                      return (
                        <tr key={r.id}>
                          <td className="py-1 px-2 border-r border-slate-400 font-bold">
                            {r.miniFactory}
                          </td>
                          <td className="py-1 px-2 border-r border-slate-400 font-sans font-semibold">
                            {r.productName} ({r.partNumber})
                          </td>
                          <td className="py-1 px-2 border-r border-slate-400 font-sans">
                            {r.customerName} · {r.deliveryLocation} ({r.incoTerm})
                          </td>
                          <td className="py-1 px-2 border-r border-slate-400 text-right">
                            {v.askingRateQtyPerDay} → {v.askingRateAfterPlanQtyPerDay}/d
                          </td>
                          <td className="py-1 px-2 border-r border-slate-400 text-right">
                            {r.palletQty}
                          </td>
                          <td className="py-1 px-2 border-r border-slate-400 text-right font-bold">
                            {r.plannedDispatchQty.toLocaleString()} ({v.plannedPallets} Plt)
                          </td>
                          <td className="py-1 px-2 border-r border-slate-400 text-right font-bold">
                            {r.actualDispatchQty.toLocaleString()} ({v.actualPallets} Plt)
                          </td>
                          <td className="py-1 px-2 border-r border-slate-400 text-right font-bold">
                            {v.shortfallQty > 0
                              ? `-${v.shortfallQty} (-₹${v.shortfallValueLakh}L)`
                              : '0 (100%)'}
                          </td>
                          <td className="py-1 px-2 border-r border-slate-400 font-bold">
                            {v.effectiveDeviationCode}
                          </td>
                          <td className="py-1 px-2 font-sans">
                            {r.deviationReason || r.remarks || '—'}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 4: DEVIATION CODE DRILL-DOWN MODAL (HISTORY, CHANGE LOGS & PREDEFINED REASONS)
          ===================================================================== */}
      <DeviationDrilldownModal
        isOpen={Boolean(activeDrilldownDispatchRow)}
        onClose={() => setDrilldownDispatchRowId(null)}
        mode="DISPATCH"
        userRole={currentRole}
        canEdit={!isPastDateLocked && (isDemandPlanner || currentRole === 'supply_planner')}
        dispatchRow={activeDrilldownDispatchRow}
        dispatchDate={dispatchDate}
        elapsedWorkingDays={trackerMetrics.elapsedWorkingDays}
        balanceWorkingDays={trackerMetrics.balanceWorkingDays}
        mb51List={mb51List}
        dispatchRevisionLogs={releaseGovernance.revisionHistory}
        onSaveDeviation={handleSaveDispatchDeviationModal}
      />
    </div>
  );
};
