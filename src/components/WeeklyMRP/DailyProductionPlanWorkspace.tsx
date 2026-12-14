import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  DailyShiftProductionPlanRow,
  ChangeoverMatrixItem,
  ProductionPlanVsActualItem,
  PRODUCTION_DEVIATION_CODES,
  ProductionDeviationCode,
  SetupChangeoverCategory,
  ChildPartAvailabilityStatus,
  BOMItem,
  StockReportItem,
  MB51TransactionItem,
  MonthlyPlanItem,
  VendorDeliverySchedule,
  UserRole
} from '../../types';
import {
  DEFAULT_PLAN_DATES,
  MINI_FACTORY_META,
  PlanDateColumn,
  buildOneFirmTwoTentativeDates,
  computeLineScheduleDiagnostics,
  computeSmartSuggestedProductionPlan,
  syncProductionPlanWithLiveMRP,
  reconcilePlanVsActualWithMB51,
  getChangeoverTimeMins
} from '../../utils/productionPlanEngine';
import { BrandLogo } from '../BrandLogo';
import { DeviationDrilldownModal } from './DeviationDrilldownModal';
import {
  downloadExcelWorkbook,
  parseSpreadsheetFile,
  pickSpreadsheetValue,
  parseNumericCell
} from '../../utils/excelTemplateEngine';
import {
  Factory,
  Sparkles,
  Download,
  Upload,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Layers,
  FileSpreadsheet,
  Plus,
  Trash2,
  Search,
  Sliders,
  ClipboardCheck,
  ArrowRightLeft,
  Package,
  RefreshCw,
  HelpCircle,
  Calendar,
  Save,
  Lock,
  Unlock,
  History,
  Printer,
  Eye,
  MessageSquare,
  FileText,
  ShieldCheck,
  X
} from 'lucide-react';

export interface PlanRevisionChangeDiffItem {
  rowId: string;
  miniFactory: string;
  lineName: string;
  productNumber: string;
  productName: string;
  fieldLabel: string;
  dateISO?: string;
  displayDate?: string;
  shift?: 'A' | 'B' | 'C';
  previousValue: string | number;
  newValue: string | number;
  deltaQty?: number;
}

export interface DailyPlanRevisionLogEntry {
  revisionNumber: number;
  revisionCode: string;
  releasedAt: string;
  releasedByRole: string;
  comment: string;
  changeDiffs: PlanRevisionChangeDiffItem[];
  totalPlannedPcs: number;
  activeProductsCount: number;
}

interface StoredPlanReleaseGovernanceState {
  isPlanReleased: boolean;
  releasedPlanSnapshot: DailyShiftProductionPlanRow[] | null;
  revisionHistory: DailyPlanRevisionLogEntry[];
}

const PLAN_RELEASE_STORAGE_KEY = 'niyojan_daily_shift_plan_release_v2';

function clonePlanRows(rows: DailyShiftProductionPlanRow[]): DailyShiftProductionPlanRow[] {
  return JSON.parse(JSON.stringify(rows));
}

function computePlanDiffs(
  prevRows: DailyShiftProductionPlanRow[] | null,
  nextRows: DailyShiftProductionPlanRow[],
  planDates: PlanDateColumn[]
): PlanRevisionChangeDiffItem[] {
  if (!prevRows || prevRows.length === 0) return [];
  const diffs: PlanRevisionChangeDiffItem[] = [];
  const prevMap = new Map<string, DailyShiftProductionPlanRow>();
  prevRows.forEach((r) => prevMap.set(r.id, r));
  const nextMap = new Map<string, DailyShiftProductionPlanRow>();
  nextRows.forEach((r) => nextMap.set(r.id, r));

  // Check modified or added rows
  nextRows.forEach((curr) => {
    const old = prevMap.get(curr.id);
    if (!old) {
      const totalNew = planDates.reduce((s, d) => {
        const sh = curr.dayShifts[d.dateISO] || { A: 0, B: 0, C: 0 };
        return s + (sh.A || 0) + (sh.B || 0) + (sh.C || 0);
      }, 0);
      diffs.push({
        rowId: curr.id,
        miniFactory: curr.miniFactory,
        lineName: curr.lineName,
        productNumber: curr.productNumber,
        productName: curr.productName,
        fieldLabel: 'New Product Added to Plan',
        previousValue: 'Not in Plan (0 pcs)',
        newValue: `Added (${totalNew} pcs)`,
        deltaQty: totalNew
      });
      return;
    }

    // Check Shift A, B, C quantities across dates
    planDates.forEach((d) => {
      const oldShifts = old.dayShifts?.[d.dateISO] || { A: 0, B: 0, C: 0 };
      const curShifts = curr.dayShifts?.[d.dateISO] || { A: 0, B: 0, C: 0 };
      (['A', 'B', 'C'] as const).forEach((sh) => {
        const oldVal = Number(oldShifts[sh] || 0);
        const curVal = Number(curShifts[sh] || 0);
        if (oldVal !== curVal) {
          diffs.push({
            rowId: curr.id,
            miniFactory: curr.miniFactory,
            lineName: curr.lineName,
            productNumber: curr.productNumber,
            productName: curr.productName,
            fieldLabel: `${d.displayDate} (${d.dayShort}) · Shift ${sh}`,
            dateISO: d.dateISO,
            displayDate: d.displayDate,
            shift: sh,
            previousValue: oldVal,
            newValue: curVal,
            deltaQty: curVal - oldVal
          });
        }
      });
    });

    if (old.activeRoutingMode !== curr.activeRoutingMode) {
      diffs.push({
        rowId: curr.id,
        miniFactory: curr.miniFactory,
        lineName: curr.lineName,
        productNumber: curr.productNumber,
        productName: curr.productName,
        fieldLabel: 'Routing Mode (STD/ALT)',
        previousValue: old.activeRoutingMode,
        newValue: curr.activeRoutingMode
      });
    }
    if (old.stdOutputPerHr !== curr.stdOutputPerHr) {
      diffs.push({
        rowId: curr.id,
        miniFactory: curr.miniFactory,
        lineName: curr.lineName,
        productNumber: curr.productNumber,
        productName: curr.productName,
        fieldLabel: 'STD Output / Hr',
        previousValue: old.stdOutputPerHr,
        newValue: curr.stdOutputPerHr
      });
    }
    if (old.altOutputPerHr !== curr.altOutputPerHr) {
      diffs.push({
        rowId: curr.id,
        miniFactory: curr.miniFactory,
        lineName: curr.lineName,
        productNumber: curr.productNumber,
        productName: curr.productName,
        fieldLabel: 'Alt Output / Hr',
        previousValue: old.altOutputPerHr,
        newValue: curr.altOutputPerHr
      });
    }
    if (old.stdPackSize !== curr.stdPackSize) {
      diffs.push({
        rowId: curr.id,
        miniFactory: curr.miniFactory,
        lineName: curr.lineName,
        productNumber: curr.productNumber,
        productName: curr.productName,
        fieldLabel: 'Std Pack Size',
        previousValue: old.stdPackSize,
        newValue: curr.stdPackSize
      });
    }
    if ((old.materialStatusRemarks || '') !== (curr.materialStatusRemarks || '')) {
      diffs.push({
        rowId: curr.id,
        miniFactory: curr.miniFactory,
        lineName: curr.lineName,
        productNumber: curr.productNumber,
        productName: curr.productName,
        fieldLabel: 'Material Status & Remarks',
        previousValue: old.materialStatusRemarks || '—',
        newValue: curr.materialStatusRemarks || '—'
      });
    }
  });

  // Check removed rows
  prevRows.forEach((old) => {
    if (!nextMap.has(old.id)) {
      diffs.push({
        rowId: old.id,
        miniFactory: old.miniFactory,
        lineName: old.lineName,
        productNumber: old.productNumber,
        productName: old.productName,
        fieldLabel: 'Product Row Removed',
        previousValue: 'Present in Plan',
        newValue: 'Removed'
      });
    }
  });

  return diffs;
}

interface DailyProductionPlanWorkspaceProps {
  planRows: DailyShiftProductionPlanRow[];
  onUpdatePlanRows: (rows: DailyShiftProductionPlanRow[]) => void;
  changeoverMatrix: ChangeoverMatrixItem[];
  onUpdateChangeoverMatrix: (matrix: ChangeoverMatrixItem[]) => void;
  planVsActualList: ProductionPlanVsActualItem[];
  onUpdatePlanVsActualList: (list: ProductionPlanVsActualItem[]) => void;
  boms: BOMItem[];
  stockList: StockReportItem[];
  mb51List: MB51TransactionItem[];
  monthlyPlans: MonthlyPlanItem[];
  vendorDeliverySchedules: VendorDeliverySchedule[];
  onResetProductionPlanData: () => void;
  initialActiveTab?: 'production_plan' | 'plan_vs_actual' | 'changeover_master';
  globalSearchTerm?: string;
  onOpenHelp?: () => void;
  currentRole?: UserRole;
  onSelectRole?: (role: UserRole) => void;
  onOpenDailyStockUpload?: () => void;
  onOpenDailyMb51Upload?: () => void;
}

export const DailyProductionPlanWorkspace: React.FC<DailyProductionPlanWorkspaceProps> = ({
  planRows,
  onUpdatePlanRows,
  changeoverMatrix,
  onUpdateChangeoverMatrix,
  planVsActualList,
  onUpdatePlanVsActualList,
  boms,
  stockList,
  mb51List,
  monthlyPlans,
  vendorDeliverySchedules,
  onResetProductionPlanData,
  initialActiveTab = 'production_plan',
  globalSearchTerm = '',
  onOpenHelp,
  currentRole = 'demand_planner',
  onSelectRole,
  onOpenDailyStockUpload,
  onOpenDailyMb51Upload
}) => {
  const [activeTab, setActiveTab] = useState<
    'production_plan' | 'plan_vs_actual' | 'changeover_master'
  >(initialActiveTab);
  const [selectedMiniFactory, setSelectedMiniFactory] = useState<string>('MF2');
  const [selectedLineFilter, setSelectedLineFilter] = useState<string>('ALL');
  const [localSearch, setLocalSearch] = useState<string>('');
  const [planDates, setPlanDates] = useState<PlanDateColumn[]>(DEFAULT_PLAN_DATES);
  const [hoursPerShift, setHoursPerShift] = useState<number>(7.5);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // ==========================================================================
  // DEMAND PLANNER SAVE & RELEASE / UNRELEASE + COMMENT / REVISION LOG STATE
  // ==========================================================================
  const [releaseState, setReleaseState] = useState<StoredPlanReleaseGovernanceState>(() => {
    try {
      const raw = localStorage.getItem(PLAN_RELEASE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredPlanReleaseGovernanceState;
        if (parsed && typeof parsed.isPlanReleased === 'boolean') {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return {
      isPlanReleased: false,
      releasedPlanSnapshot: null,
      revisionHistory: []
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem(PLAN_RELEASE_STORAGE_KEY, JSON.stringify(releaseState));
    } catch {
      // ignore storage errors
    }
  }, [releaseState]);

  const [unreleaseComment, setUnreleaseComment] = useState<string>('');
  const [unreleaseError, setUnreleaseError] = useState<string | null>(null);
  const [isRevisionLogOpen, setIsRevisionLogOpen] = useState<boolean>(false);
  const [isNoticeBoardModalOpen, setIsNoticeBoardModalOpen] = useState<boolean>(false);
  const [drilldownPvaItemId, setDrilldownPvaItemId] = useState<string | null>(null);
  const commentInputRef = useRef<HTMLInputElement | null>(null);

  const isDemandPlanner = currentRole === 'demand_planner';
  const canEditMaster = currentRole === 'demand_planner';
  const canEditPva = currentRole === 'demand_planner' || currentRole === 'production';
  const isViewOnlyRole = !isDemandPlanner; // Production, Supply Planner, Management
  const isPlanReleased = releaseState.isPlanReleased;
  const releasedPlanSnapshot = releaseState.releasedPlanSnapshot;
  const revisionHistory = releaseState.revisionHistory;
  const hasBeenSavedAtLeastOnce = releasedPlanSnapshot !== null && revisionHistory.length > 0;
  const latestRevision =
    revisionHistory.length > 0 ? revisionHistory[revisionHistory.length - 1] : null;
  const nextRevisionNumber = revisionHistory.length + 1;
  const nextRevisionCode = `REV-${String(nextRevisionNumber).padStart(2, '0')}`;

  // Can the current user edit cells right now?
  // Only Demand Planner can edit, AND only when the plan is NOT currently released (either initial draft or after clicking Unrelease).
  const canEditPlan = isDemandPlanner && !isPlanReleased;

  // Which rows should be rendered in the table?
  // - Demand Planner sees the live working `planRows`
  // - Production & Supply Planners ONLY see the saved `releasedPlanSnapshot` (and only when `isPlanReleased` is true)
  const effectiveSourceRows = useMemo(() => {
    if (isDemandPlanner) {
      return planRows;
    }
    if (isPlanReleased && releasedPlanSnapshot) {
      return releasedPlanSnapshot;
    }
    return [];
  }, [isDemandPlanner, isPlanReleased, releasedPlanSnapshot, planRows]);

  // Live unsaved diffs while Demand Planner has unreleased a previously saved plan
  const pendingUnsavedDiffs = useMemo(() => {
    if (!hasBeenSavedAtLeastOnce || isPlanReleased) return [];
    return computePlanDiffs(releasedPlanSnapshot, planRows, planDates);
  }, [hasBeenSavedAtLeastOnce, isPlanReleased, releasedPlanSnapshot, planRows, planDates]);

  // Map of cell changes from the latest saved revision so Production & Supply Planners can see cell-level highlights
  const latestRevisionCellDiffMap = useMemo(() => {
    const map = new Map<string, PlanRevisionChangeDiffItem>();
    if (!latestRevision) return map;
    latestRevision.changeDiffs.forEach((d) => {
      if (d.dateISO && d.shift) {
        map.set(`${d.rowId}::${d.dateISO}::${d.shift}`, d);
      }
    });
    return map;
  }, [latestRevision]);

  const roleDisplayName = useMemo(() => {
    switch (currentRole) {
      case 'demand_planner':
        return 'Demand Planner (Plan Owner)';
      case 'production':
        return 'Production (View-Only)';
      case 'supply_planner':
        return 'Supply Planner (View-Only)';
      case 'management':
        return 'Management (View-Only)';
      default:
        return 'View-Only User';
    }
  }, [currentRole]);

  // Plan vs Actual filters
  const [pvaDateFilter, setPvaDateFilter] = useState<string>('ALL');
  const [pvaOnlyDeviations, setPvaOnlyDeviations] = useState<boolean>(false);

  // Changeover Matrix filters & Add form
  const [selectedMatrixLine, setSelectedMatrixLine] = useState<string>('Cooler');
  const [isAddRuleOpen, setIsAddRuleOpen] = useState<boolean>(false);
  const [newRule, setNewRule] = useState<{
    miniFactory: string;
    lineName: string;
    fromProductNumber: string;
    fromProductName: string;
    toProductNumber: string;
    toProductName: string;
    changeoverTimeMins: number;
    setupCategory: SetupChangeoverCategory;
    remarks: string;
  }>({
    miniFactory: 'MF2',
    lineName: 'Cooler',
    fromProductNumber: '',
    fromProductName: '',
    toProductNumber: '',
    toProductName: '',
    changeoverTimeMins: 20,
    setupCategory: 'SAME_FAMILY',
    remarks: ''
  });

  // Add Product Row modal/drawer
  const [isAddProductOpen, setIsAddProductOpen] = useState<boolean>(false);
  const [newProduct, setNewProduct] = useState({
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'Cooler',
    productNumber: '',
    productName: '',
    productFamily: 'GENERAL',
    stdOutputPerHr: 60,
    altOutputPerHr: 30,
    stdPackSize: 48,
    balanceProductionQty: 480,
    maxBuildableByChildPart: 480,
    childPartStatus: 'COMPLETE_AVAILABLE' as ChildPartAvailabilityStatus,
    materialStatusRemarks: 'Complete 480 pcs'
  });

  // Create New Production Plan (1-Day Firm + 2-Day Tentative) state
  const [isCreatePlanOpen, setIsCreatePlanOpen] = useState<boolean>(false);
  const [newPlanStartDate, setNewPlanStartDate] = useState<string>('2026-11-06');
  const [newPlanTargetMF, setNewPlanTargetMF] = useState<string>('MF2');
  const [newPlanIncludeSunday, setNewPlanIncludeSunday] = useState<boolean>(false);
  const [newPlanMode, setNewPlanMode] = useState<'SMART' | 'BLANK'>('SMART');

  const previewNewPlanDates = useMemo(
    () => buildOneFirmTwoTentativeDates(newPlanStartDate, newPlanIncludeSunday),
    [newPlanStartDate, newPlanIncludeSunday]
  );

  // File Upload Refs (Note: Niyojan 2.0 MB51 Actuals come directly from 2.4 Niyojan 2.0 MB51 Movements)
  const planFileInputRef = useRef<HTMLInputElement | null>(null);
  const matrixFileInputRef = useRef<HTMLInputElement | null>(null);
  const routingFileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(null), 5500);
  };

  // Save & Release Handler (Demand Planner)
  const handleSaveAndReleasePlan = () => {
    if (!isDemandPlanner) return;

    const isRevisionSave = hasBeenSavedAtLeastOnce;
    const trimmedComment = unreleaseComment.trim();

    if (isRevisionSave && !trimmedComment) {
      setUnreleaseError(
        `Mandatory Step: Please enter a Revision Comment explaining the changes made before saving & releasing ${nextRevisionCode}.`
      );
      setTimeout(() => commentInputRef.current?.focus(), 50);
      return;
    }

    const diffs = isRevisionSave
      ? computePlanDiffs(releasedPlanSnapshot, planRows, planDates)
      : [];

    const totalPlannedPcs = planRows.reduce((sum, r) => {
      return (
        sum +
        planDates.reduce((dSum, d) => {
          const sh = r.dayShifts[d.dateISO] || { A: 0, B: 0, C: 0 };
          return dSum + (sh.A || 0) + (sh.B || 0) + (sh.C || 0);
        }, 0)
      );
    }, 0);

    const activeProductsCount = planRows.filter((r) => {
      const rowTot = planDates.reduce((dSum, d) => {
        const sh = r.dayShifts[d.dateISO] || { A: 0, B: 0, C: 0 };
        return dSum + (sh.A || 0) + (sh.B || 0) + (sh.C || 0);
      }, 0);
      return rowTot > 0;
    }).length;

    const nowFormatted = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });

    const finalComment = isRevisionSave
      ? trimmedComment
      : trimmedComment ||
        'Initial Daily Shift Production Plan saved and released by Demand Planner for Production & Supply Planner execution.';

    const newRevEntry: DailyPlanRevisionLogEntry = {
      revisionNumber: nextRevisionNumber,
      revisionCode: nextRevisionCode,
      releasedAt: nowFormatted,
      releasedByRole: 'Demand Planner',
      comment: finalComment,
      changeDiffs: diffs,
      totalPlannedPcs,
      activeProductsCount
    };

    const snapshot = clonePlanRows(planRows);
    setReleaseState({
      isPlanReleased: true,
      releasedPlanSnapshot: snapshot,
      revisionHistory: [...revisionHistory, newRevEntry]
    });
    setUnreleaseComment('');
    setUnreleaseError(null);
    setIsRevisionLogOpen(true);

    showToast(
      `Daily Shift Production Plan Saved & Released as ${nextRevisionCode}! It is now visible (View-Only) to Production Manager and Supply Planners with complete revision log.`
    );
  };

  // Unrelease Plan Handler (Demand Planner must click this before making any changes to a released plan)
  const handleUnreleasePlanForEdit = () => {
    if (!isDemandPlanner) return;
    setReleaseState((prev) => ({
      ...prev,
      isPlanReleased: false
    }));
    setUnreleaseError(null);
    showToast(
      `Plan Unreleased for Editing (Next Revision: ${nextRevisionCode}). Make your shift changes, enter a mandatory Revision Comment, and click "Save & Release Plan".`
    );
    setTimeout(() => commentInputRef.current?.focus(), 100);
  };

  // Cancel Unrelease and restore last released snapshot
  const handleCancelUnreleaseAndRestore = () => {
    if (!isDemandPlanner || !releasedPlanSnapshot) return;
    onUpdatePlanRows(clonePlanRows(releasedPlanSnapshot));
    setReleaseState((prev) => ({
      ...prev,
      isPlanReleased: true
    }));
    setUnreleaseComment('');
    setUnreleaseError(null);
    showToast(
      `Cancelled unrelease and restored plan to last saved snapshot (${latestRevision?.revisionCode || 'REV-01'}).`
    );
  };

  const guardPlanEditAllowed = (): boolean => {
    if (!isDemandPlanner) {
      setUnreleaseError(
        'View-Only Access: Production Manager and Supply Planners have View-Only access to the released Daily Shift Production Plan.'
      );
      return false;
    }
    if (isPlanReleased) {
      setUnreleaseError(
        `Plan is currently Locked & Released (${latestRevision?.revisionCode || 'REV-01'}). Click "Unrelease Plan to Make Changes" first, enter your revision comment, and then Save again.`
      );
      return false;
    }
    setUnreleaseError(null);
    return true;
  };

  // Distinct Mini-Factories
  const miniFactories = useMemo(() => {
    const set = new Set<string>(['MF1', 'MF2', 'MF3', 'MF4']);
    planRows.forEach((r) => {
      if (r.miniFactory) set.add(r.miniFactory);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [planRows]);

  // Distinct Lines for selected Mini-Factory
  const availableLines = useMemo(() => {
    const set = new Set<string>();
    effectiveSourceRows
      .filter((r) => selectedMiniFactory === 'ALL' || r.miniFactory === selectedMiniFactory)
      .forEach((r) => set.add(r.lineName));
    return Array.from(set);
  }, [effectiveSourceRows, selectedMiniFactory]);

  const effectiveSearch = (localSearch || globalSearchTerm).trim().toLowerCase();

  // Filtered Production Plan rows
  const filteredPlanRows = useMemo(() => {
    return effectiveSourceRows.filter((r) => {
      if (selectedMiniFactory !== 'ALL' && r.miniFactory !== selectedMiniFactory) return false;
      if (selectedLineFilter !== 'ALL' && r.lineName !== selectedLineFilter) return false;
      if (effectiveSearch) {
        const matchNo = r.productNumber.toLowerCase().includes(effectiveSearch);
        const matchName = r.productName.toLowerCase().includes(effectiveSearch);
        const matchLine = r.lineName.toLowerCase().includes(effectiveSearch);
        const matchRem = (r.materialStatusRemarks || '').toLowerCase().includes(effectiveSearch);
        if (!matchNo && !matchName && !matchLine && !matchRem) return false;
      }
      return true;
    });
  }, [effectiveSourceRows, selectedMiniFactory, selectedLineFilter, effectiveSearch]);

  // Group filtered rows by Line Name for authentic FF/LOG/001 rowSpan rendering
  const groupedPlanLines = useMemo(() => {
    const order: string[] = [];
    const map = new Map<string, DailyShiftProductionPlanRow[]>();
    filteredPlanRows.forEach((row) => {
      const key = `${row.miniFactory}::${row.lineName}`;
      if (!map.has(key)) {
        map.set(key, []);
        order.push(key);
      }
      map.get(key)!.push(row);
    });
    return order.map((key) => {
      const rows = map.get(key) || [];
      return {
        key,
        miniFactory: rows[0].miniFactory,
        lineName: rows[0].lineName,
        rows
      };
    });
  }, [filteredPlanRows]);

  // Compute Shift Load & Changeover Diagnostics
  const lineDiagnostics = useMemo(() => {
    return computeLineScheduleDiagnostics(
      filteredPlanRows,
      changeoverMatrix,
      planDates,
      hoursPerShift
    );
  }, [filteredPlanRows, changeoverMatrix, planDates, hoursPerShift]);

  const activeMFMeta =
    MINI_FACTORY_META[selectedMiniFactory] || {
      code: selectedMiniFactory,
      name: `PRODUCTION PLAN - ${selectedMiniFactory}`,
      division: 'Multi-Line Manufacturing Division',
      docNo: `FF/LOG/001-${selectedMiniFactory}`,
      revNo: '01',
      revDate: '11.02.2020',
      planTime: '2.30 PM - Every working day'
    };

  // ==========================================================================
  // HANDLERS FOR TAB 1: PRODUCTION PLAN & SMART SUGGESTION
  // ==========================================================================

  const handleShiftQtyChange = (
    rowId: string,
    dateISO: string,
    shift: 'A' | 'B' | 'C',
    rawValue: string
  ) => {
    if (dateISO < '2026-11-09') {
      setUnreleaseError(
        `Past Date Locked (${dateISO}): Once a production date has passed, no user can edit the shift plan for that date.`
      );
      return;
    }
    if (!guardPlanEditAllowed()) return;
    const numVal = Math.max(0, Math.round(Number(rawValue) || 0));
    const updated = planRows.map((row) => {
      if (row.id !== rowId) return row;
      const existingShifts = row.dayShifts[dateISO] || { A: 0, B: 0, C: 0 };
      const suggestedShifts = row.suggestedDayShifts?.[dateISO] || { A: 0, B: 0, C: 0 };
      const nextDayShifts = {
        ...row.dayShifts,
        [dateISO]: {
          ...existingShifts,
          [shift]: numVal
        }
      };

      // Check if any shift differs from suggested
      const isOverridden = planDates.some((d) => {
        const cur = nextDayShifts[d.dateISO] || { A: 0, B: 0, C: 0 };
        const sug = row.suggestedDayShifts?.[d.dateISO] || { A: 0, B: 0, C: 0 };
        return cur.A !== sug.A || cur.B !== sug.B || cur.C !== sug.C;
      });

      return {
        ...row,
        dayShifts: nextDayShifts,
        isOverriddenByPlanner: isOverridden,
        overrideNotes: isOverridden
          ? `Planner edited ${dateISO} Shift ${shift} (${suggestedShifts[shift]} -> ${numVal})`
          : undefined
      };
    });
    onUpdatePlanRows(updated);
  };

  const handleUpdateRowField = <K extends keyof DailyShiftProductionPlanRow>(
    rowId: string,
    field: K,
    value: DailyShiftProductionPlanRow[K]
  ) => {
    if (!guardPlanEditAllowed()) return;
    const updated = planRows.map((r) => (r.id === rowId ? { ...r, [field]: value } : r));
    onUpdatePlanRows(updated);
  };

  const handleRevertRowToSuggested = (rowId: string) => {
    if (!guardPlanEditAllowed()) return;
    const updated = planRows.map((row) => {
      if (row.id !== rowId) return row;
      const revertedShifts: Record<string, { A: number; B: number; C: number }> = {};
      Object.keys(row.suggestedDayShifts || {}).forEach((d) => {
        revertedShifts[d] = { ...row.suggestedDayShifts[d] };
      });
      return {
        ...row,
        dayShifts: revertedShifts,
        isOverriddenByPlanner: false,
        overrideNotes: undefined
      };
    });
    onUpdatePlanRows(updated);
    showToast('Reverted row to Smart Engine suggested shift quantities.');
  };

  const handleRunSmartAutoSuggest = () => {
    if (!guardPlanEditAllowed()) return;
    const suggested = computeSmartSuggestedProductionPlan(
      planRows,
      changeoverMatrix,
      planDates,
      selectedMiniFactory,
      hoursPerShift
    );
    onUpdatePlanRows(suggested);
    showToast(
      `Smart Production Plan generated for ${
        selectedMiniFactory === 'ALL' ? 'all Mini-Factories' : selectedMiniFactory
      } using Balance Production, STD/Alt Routing Capacity, Changeover Matrix, Child Part Status & Std Pack Size.`
    );
  };

  const handleSyncWithMRP = () => {
    if (!guardPlanEditAllowed()) return;
    const synced = syncProductionPlanWithLiveMRP(
      planRows,
      boms,
      stockList,
      mb51List,
      monthlyPlans,
      vendorDeliverySchedules
    );
    onUpdatePlanRows(synced);
    const reconciledPva = reconcilePlanVsActualWithMB51(
      synced,
      planDates,
      mb51List,
      planVsActualList
    );
    onUpdatePlanVsActualList(reconciledPva);
    showToast(
      'Synchronized Balance Production, Child Part Buildable Status & Plan vs Actual directly with 2.4 Niyojan 2.0 MB51 Movements, MB52 Stock, and Monthly Plan.'
    );
  };

  const handleCreateNewProductionPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guardPlanEditAllowed()) return;
    const nextDates = buildOneFirmTwoTentativeDates(newPlanStartDate, newPlanIncludeSunday);
    setPlanDates(nextDates);
    if (newPlanTargetMF !== 'ALL') {
      setSelectedMiniFactory(newPlanTargetMF);
    }

    // 1. Sync Balance Production & Child Part status from Monthly Plan + 2.4 Niyojan 2.0 MB51 Movements + MB52 Stock
    const mrpSyncedRows = syncProductionPlanWithLiveMRP(
      planRows,
      boms,
      stockList,
      mb51List,
      monthlyPlans,
      vendorDeliverySchedules
    );

    let generatedRows: DailyShiftProductionPlanRow[];
    if (newPlanMode === 'SMART') {
      generatedRows = computeSmartSuggestedProductionPlan(
        mrpSyncedRows,
        changeoverMatrix,
        nextDates,
        newPlanTargetMF,
        hoursPerShift
      );
    } else {
      generatedRows = mrpSyncedRows.map((row) => {
        if (newPlanTargetMF !== 'ALL' && row.miniFactory !== newPlanTargetMF) return row;
        const nextDayShifts = { ...row.dayShifts };
        const nextSuggested = { ...row.suggestedDayShifts };
        nextDates.forEach((d) => {
          nextDayShifts[d.dateISO] = { A: 0, B: 0, C: 0 };
          nextSuggested[d.dateISO] = { A: 0, B: 0, C: 0 };
        });
        return {
          ...row,
          dayShifts: nextDayShifts,
          suggestedDayShifts: nextSuggested,
          isOverriddenByPlanner: false,
          overrideNotes: undefined
        };
      });
    }

    onUpdatePlanRows(generatedRows);
    const reconciledPva = reconcilePlanVsActualWithMB51(
      generatedRows,
      nextDates,
      mb51List,
      planVsActualList
    );
    onUpdatePlanVsActualList(reconciledPva);
    setIsCreatePlanOpen(false);
    showToast(
      `Created New Production Plan (${nextDates[0].displayDate} [1D Firm] + ${nextDates[1].displayDate} & ${nextDates[2].displayDate} [2D Tentative]) for ${
        newPlanTargetMF === 'ALL' ? 'all Mini-Factories' : newPlanTargetMF
      }.`
    );
  };

  const handleAddProductRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guardPlanEditAllowed()) return;
    if (!newProduct.productNumber.trim() || !newProduct.productName.trim()) return;
    const initShifts: Record<string, { A: number; B: number; C: number }> = {};
    planDates.forEach((d) => {
      initShifts[d.dateISO] = { A: 0, B: 0, C: 0 };
    });

    const created: DailyShiftProductionPlanRow = {
      id: `pp-custom-${Date.now()}`,
      miniFactory: newProduct.miniFactory,
      divisionName: newProduct.divisionName || 'Manufacturing Division',
      lineName: newProduct.lineName || 'Line-1',
      productNumber: newProduct.productNumber.trim(),
      productName: newProduct.productName.trim(),
      productFamily: newProduct.productFamily || 'GENERAL',
      stdRoutingOperators: 7,
      altRoutingOperators: 4,
      stdOutputPerHr: Number(newProduct.stdOutputPerHr) || 60,
      altOutputPerHr: Number(newProduct.altOutputPerHr) || 30,
      stdPackSize: Number(newProduct.stdPackSize) || 48,
      activeRoutingMode: 'STD',
      defaultChangeoverMins: 20,
      monthlyTargetQty: Number(newProduct.balanceProductionQty) || 480,
      cumulativeProducedQty: 0,
      balanceProductionQty: Number(newProduct.balanceProductionQty) || 480,
      childPartStatus: newProduct.childPartStatus,
      maxBuildableByChildPart: Number(newProduct.maxBuildableByChildPart) || 480,
      materialStatusRemarks: newProduct.materialStatusRemarks,
      dayShifts: initShifts,
      suggestedDayShifts: initShifts
    };

    onUpdatePlanRows([...planRows, created]);
    setIsAddProductOpen(false);
    setNewProduct({
      ...newProduct,
      productNumber: '',
      productName: ''
    });
    showToast(`Added ${created.productNumber} (${created.productName}) to ${created.miniFactory} - ${created.lineName}.`);
  };

  const handleDeleteProductRow = (id: string) => {
    if (!guardPlanEditAllowed()) return;
    onUpdatePlanRows(planRows.filter((r) => r.id !== id));
  };

  const buildProductionPlanWorkbookRows = () => {
    const dateHeaders: string[] = [];
    planDates.forEach((d, idx) => {
      const tag = d.planHorizonType === 'FIRM' ? 'Firm' : `Tentative+${idx}`;
      dateHeaders.push(
        `${d.displayDate} (${tag}) Shift A`,
        `${d.displayDate} (${tag}) Shift B`,
        `${d.displayDate} (${tag}) Shift C`
      );
    });

    const headers = [
      'Mini Factory',
      'Line Name',
      'Product Number',
      'Product Name',
      'STD rout. per hr',
      'Alt. rout. per hr',
      'Std Pack size',
      'Balance Production',
      'Child Part Max Buildable',
      'Child Part Status',
      ...dateHeaders,
      'Total Planned Qty',
      'Material Status & Remarks'
    ];

    const rowsData = filteredPlanRows.map((r) => {
      let total = 0;
      const shiftCols: (number | string)[] = [];
      planDates.forEach((d) => {
        const s = r.dayShifts[d.dateISO] || { A: 0, B: 0, C: 0 };
        total += (s.A || 0) + (s.B || 0) + (s.C || 0);
        shiftCols.push(s.A || 0, s.B || 0, s.C || 0);
      });
      return [
        r.miniFactory,
        r.lineName,
        r.productNumber,
        r.productName,
        r.stdOutputPerHr,
        r.altOutputPerHr,
        r.stdPackSize,
        r.balanceProductionQty,
        r.maxBuildableByChildPart,
        r.childPartStatus,
        ...shiftCols,
        total,
        r.materialStatusRemarks || ''
      ];
    });

    return { headers, rowsData };
  };

  // Download Production Plan Excel Template (.xlsx)
  const handleDownloadProductionPlanTemplate = () => {
    const { headers, rowsData } = buildProductionPlanWorkbookRows();
    downloadExcelWorkbook({
      filename: `Niyojan_Production_Plan_Template_${selectedMiniFactory}.xlsx`,
      sheetName: 'Production_Plan',
      headers,
      rows: rowsData,
      guideRows: [
        ['Mini Factory / Line Name', 'Mini factory code (MF1-MF4) and production line name.'],
        ['Product Number', 'Finished Good part number matching BOM / Plan Master.'],
        ['Shift A / Shift B / Shift C', 'Planned production quantity per day and shift.'],
        ['Round-Trip Edit', 'Edit Shift A/B/C quantities or Balance Production and re-upload this workbook directly.']
      ]
    });
  };

  // Export Production Plan Excel (.xlsx)
  const handleDownloadProductionPlanExcel = () => {
    const { headers, rowsData } = buildProductionPlanWorkbookRows();
    downloadExcelWorkbook({
      filename: `Niyojan_Production_Plan_${selectedMiniFactory}_${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetName: 'Production_Plan',
      headers,
      rows: rowsData
    });
  };

  // Generate & Download Standalone 1-Page A4 Landscape Shopfloor Notice Board Sheet (.html printable PDF)
  const handleDownloadOnePageNoticeBoardSheet = () => {
    const revTag = latestRevision?.revisionCode || 'REV-01';
    const revDate = latestRevision?.releasedAt || new Date().toLocaleString('en-IN');
    const revComment =
      latestRevision?.comment ||
      'Initial Daily Shift Production Plan saved and released for shopfloor execution.';
    const revDiffs = latestRevision?.changeDiffs || [];

    const dateColsHtml = planDates
      .map(
        (d, idx) =>
          `<th colspan="3" style="background:${
            d.planHorizonType === 'FIRM' ? '#dbeafe' : '#fef3c7'
          };text-align:center;padding:4px;border:1px solid #334155;">
            <div style="font-size:9px;text-transform:uppercase;font-weight:800;">${
              d.horizonLabel || (idx === 0 ? 'Day 1 · Firm' : `Day ${idx + 1} · Tentative`)
            }</div>
            <div style="font-size:11px;font-weight:900;">${d.displayDate} (${d.dayShort})</div>
          </th>`
      )
      .join('');

    const shiftSubHeadersHtml = planDates
      .map(
        () =>
          `<th style="padding:3px;border:1px solid #334155;text-align:center;width:36px;">A</th>
           <th style="padding:3px;border:1px solid #334155;text-align:center;width:36px;">B</th>
           <th style="padding:3px;border:1px solid #334155;text-align:center;width:36px;">C</th>`
      )
      .join('');

    const rowsHtml = groupedPlanLines
      .map((grp) =>
        grp.rows
          .map((row, idx) => {
            const rowTotal = planDates.reduce((acc, d) => {
              const s = row.dayShifts[d.dateISO] || { A: 0, B: 0, C: 0 };
              return acc + (s.A || 0) + (s.B || 0) + (s.C || 0);
            }, 0);
            const shiftCells = planDates
              .map((d) => {
                const s = row.dayShifts[d.dateISO] || { A: 0, B: 0, C: 0 };
                return (['A', 'B', 'C'] as const)
                  .map((sh) => {
                    const val = s[sh] || 0;
                    const diff = latestRevisionCellDiffMap.get(`${row.id}::${d.dateISO}::${sh}`);
                    return `<td style="padding:3px 4px;border:1px solid #475569;text-align:center;font-family:monospace;font-weight:800;background:${
                      diff ? '#fef08a' : val > 0 ? '#f0fdf4' : '#ffffff'
                    };">
                      <div>${val > 0 ? val : '—'}</div>
                      ${
                        diff
                          ? `<div style="font-size:8px;color:#9a3412;">Was:${diff.previousValue}</div>`
                          : ''
                      }
                    </td>`;
                  })
                  .join('');
              })
              .join('');

            return `<tr>
              ${
                idx === 0
                  ? `<td rowspan="${grp.rows.length}" style="padding:4px 6px;border:1px solid #334155;font-weight:900;text-align:center;background:#f1f5f9;">${grp.lineName}<div style="font-size:9px;color:#64748b;">${grp.miniFactory}</div></td>`
                  : ''
              }
              <td style="padding:3px 5px;border:1px solid #475569;font-family:monospace;font-weight:800;white-space:nowrap;">${row.productNumber}</td>
              <td style="padding:3px 6px;border:1px solid #475569;font-weight:700;">${row.productName} <span style="font-size:9px;padding:1px 4px;background:#e2e8f0;border-radius:3px;">${row.activeRoutingMode}</span></td>
              <td style="padding:3px 4px;border:1px solid #475569;text-align:center;font-family:monospace;">${row.balanceProductionQty} / ${row.maxBuildableByChildPart}</td>
              <td style="padding:3px 4px;border:1px solid #475569;text-align:center;font-family:monospace;">${row.stdOutputPerHr}</td>
              <td style="padding:3px 4px;border:1px solid #475569;text-align:center;font-family:monospace;">${row.altOutputPerHr}</td>
              <td style="padding:3px 4px;border:1px solid #475569;text-align:center;font-family:monospace;">${row.stdPackSize}</td>
              ${shiftCells}
              <td style="padding:3px 5px;border:1px solid #334155;text-align:center;font-family:monospace;font-weight:900;background:#f8fafc;">${rowTotal > 0 ? rowTotal : '—'}</td>
              <td style="padding:3px 5px;border:1px solid #475569;font-size:9px;">${row.materialStatusRemarks || '—'}</td>
            </tr>`;
          })
          .join('')
      )
      .join('');

    const diffSummaryHtml =
      revDiffs.length > 0
        ? `<div style="margin-top:4px;font-size:9.5px;color:#1e293b;">
            <strong>Changes in ${revTag} (${revDiffs.length} modifications):</strong>
            ${revDiffs
              .slice(0, 8)
              .map(
                (d) =>
                  `<span style="display:inline-block;background:#fef9c3;border:1px solid #facc15;padding:1px 5px;border-radius:3px;margin:1px 3px 1px 0;font-family:monospace;">[${d.lineName}] ${d.productNumber} (${d.fieldLabel}): <strong>${d.previousValue} → ${d.newValue}</strong></span>`
              )
              .join('')}
          </div>`
        : '';

    const htmlDoc = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Niyojan 2.0 Shopfloor Notice Board - ${activeMFMeta.docNo} (${revTag})</title>
  <style>
    @page { size: A4 landscape; margin: 6mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 8px; color: #0f172a; font-size: 10px; background: #fff; }
    table { width: 100%; border-collapse: collapse; }
    @media print {
      .no-print { display: none !important; }
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:8px;padding:8px 12px;background:#0f172a;color:#fff;display:flex;justify-content:space-between;align-items:center;border-radius:6px;">
    <div><strong>Niyojan 2.0 · 1-Page Shopfloor Notice Board PDF Sheet (${activeMFMeta.docNo} · ${revTag})</strong> — Press Print / Save as PDF (A4 Landscape)</div>
    <button onclick="window.print()" style="background:#10b981;color:#fff;border:none;padding:6px 14px;border-radius:4px;font-weight:800;cursor:pointer;">Print / Save as 1-Page PDF</button>
  </div>
  <div style="border:2px solid #0f172a;padding:6px;">
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0f172a;padding-bottom:6px;margin-bottom:6px;">
      <div>
        <div style="font-size:13px;font-weight:900;letter-spacing:0.5px;">PIERBURG INDIA PVT. LTD. · NIYOJAN 2.0</div>
        <div style="font-size:10px;color:#334155;font-weight:700;">${activeMFMeta.division} · Shopfloor Notice Board Copy</div>
      </div>
      <div style="text-align:center;">
        <div style="font-size:15px;font-weight:900;text-transform:uppercase;">${activeMFMeta.name} — SHOPFLOOR NOTICE BOARD</div>
        <div style="font-size:10px;font-weight:700;color:#047857;">STATUS: ${
          isPlanReleased ? `OFFICIAL RELEASED PLAN (${revTag})` : `DRAFT PREVIEW (${revTag})`
        } · ${activeMFMeta.planTime}</div>
      </div>
      <div style="text-align:right;font-size:10px;line-height:1.35;">
        <div><strong>Doc No.:</strong> <span style="font-family:monospace;">${activeMFMeta.docNo}</span></div>
        <div><strong>Active Revision:</strong> <span style="font-family:monospace;background:#dbeafe;padding:1px 5px;font-weight:900;">${revTag}</span></div>
        <div><strong>Released At:</strong> <span style="font-family:monospace;">${revDate}</span></div>
      </div>
    </div>

    <div style="background:#f8fafc;border:1px solid #64748b;padding:5px 8px;margin-bottom:6px;border-radius:4px;">
      <div style="font-size:10px;"><strong>Demand Planner Revision Comment (${revTag}):</strong> ${revComment}</div>
      ${diffSummaryHtml}
    </div>

    <table>
      <thead>
        <tr style="background:#e2e8f0;">
          <th rowspan="2" style="padding:4px;border:1px solid #334155;">Line</th>
          <th rowspan="2" style="padding:4px;border:1px solid #334155;">Part Number</th>
          <th rowspan="2" style="padding:4px;border:1px solid #334155;text-align:left;">Part Description &amp; Routing</th>
          <th rowspan="2" style="padding:4px;border:1px solid #334155;">Bal / Max</th>
          <th rowspan="2" style="padding:4px;border:1px solid #334155;">STD/h</th>
          <th rowspan="2" style="padding:4px;border:1px solid #334155;">Alt/h</th>
          <th rowspan="2" style="padding:4px;border:1px solid #334155;">Pack</th>
          ${dateColsHtml}
          <th rowspan="2" style="padding:4px;border:1px solid #334155;">Total Plan</th>
          <th rowspan="2" style="padding:4px;border:1px solid #334155;">Material Status &amp; Remarks</th>
        </tr>
        <tr style="background:#cbd5e1;">
          ${shiftSubHeadersHtml}
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:8px;padding-top:6px;border-top:2px solid #0f172a;font-size:9.5px;">
      <div style="border:1px solid #94a3b8;padding:5px;">
        <div style="font-weight:800;color:#334155;">1. Prepared &amp; Released By</div>
        <div style="margin-top:12px;font-weight:900;">Demand Planner (${revTag})</div>
      </div>
      <div style="border:1px solid #94a3b8;padding:5px;">
        <div style="font-weight:800;color:#334155;">2. RM/PM Kitting Verified By</div>
        <div style="margin-top:12px;font-weight:900;">Supply Planner / Warehouse</div>
      </div>
      <div style="border:1px solid #94a3b8;padding:5px;">
        <div style="font-weight:800;color:#334155;">3. Shopfloor Execution Accepted By</div>
        <div style="margin-top:12px;font-weight:900;">Production Manager / Shift In-Charge</div>
      </div>
      <div style="border:1px solid #94a3b8;padding:5px;">
        <div style="font-weight:800;color:#334155;">4. Shopfloor Notice Board Display</div>
        <div style="margin-top:12px;font-weight:900;">Controlled Copy · Do Not Alter Manually</div>
      </div>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `SHOPFLOOR_NOTICE_BOARD_${selectedMiniFactory}_${revTag}_FF_LOG_001.html`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(
      `Downloaded 1-Page Shopfloor Notice Board Sheet (${activeMFMeta.docNo} · ${revTag}) ready for A4 Landscape printing.`
    );
  };

  // Upload Production Plan Excel / CSV (.xlsx, .xls, .csv)
  const handleUploadProductionPlanSpreadsheet = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!guardPlanEditAllowed()) {
      if (planFileInputRef.current) planFileInputRef.current.value = '';
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.rows.length === 0) {
        showToast('No data rows found in uploaded spreadsheet.');
        return;
      }

      const d1ISO = planDates[0]?.dateISO || '2026-11-06';
      const d2ISO = planDates[1]?.dateISO || '2026-11-07';
      const d3ISO = planDates[2]?.dateISO || '2026-11-09';
      const uploaded: DailyShiftProductionPlanRow[] = [];
      let currentLine = 'Cooler';
      let currentMF = selectedMiniFactory === 'ALL' ? 'MF2' : selectedMiniFactory;

      parsed.rows.forEach((row, i) => {
        const mf = pickSpreadsheetValue(row, ['Mini Factory', 'MF'], 0) || currentMF;
        const lineName = pickSpreadsheetValue(row, ['Line Name', 'Line'], 1) || currentLine;
        const productNumber = pickSpreadsheetValue(row, ['Product Number', 'FG Code', 'Part Number'], 2);
        const productName = pickSpreadsheetValue(row, ['Product Name', 'Description', 'FG Description'], 3);
        if (!productNumber) return;

        currentMF = mf;
        currentLine = lineName;

        const stdOut = parseNumericCell(pickSpreadsheetValue(row, ['STD rout. per hr', 'STD Routing', 'Std Output'], 4), 60);
        const altOut = parseNumericCell(pickSpreadsheetValue(row, ['Alt. rout. per hr', 'Alt Routing', 'Alt Output'], 5), 30);
        const packSize = parseNumericCell(pickSpreadsheetValue(row, ['Std Pack size', 'Pack Size'], 6), 48);
        const balQty = parseNumericCell(pickSpreadsheetValue(row, ['Balance Production', 'Balance Qty'], 7), 0);
        const maxBuild = parseNumericCell(pickSpreadsheetValue(row, ['Child Part Max Buildable', 'Max Buildable'], 8), 500);
        const statusRaw = (pickSpreadsheetValue(row, ['Child Part Status', 'Status'], 9) || 'COMPLETE_AVAILABLE') as ChildPartAvailabilityStatus;

        const d1A = parseNumericCell(row['__col_10'], 0);
        const d1B = parseNumericCell(row['__col_11'], 0);
        const d1C = parseNumericCell(row['__col_12'], 0);
        const d2A = parseNumericCell(row['__col_13'], 0);
        const d2B = parseNumericCell(row['__col_14'], 0);
        const d2C = parseNumericCell(row['__col_15'], 0);
        const has3Days = Object.keys(row).some((k) => k === '__col_19');
        const d3A = has3Days ? parseNumericCell(row['__col_16'], 0) : 0;
        const d3B = has3Days ? parseNumericCell(row['__col_17'], 0) : 0;
        const d3C = has3Days ? parseNumericCell(row['__col_18'], 0) : 0;
        const remarks =
          pickSpreadsheetValue(row, ['Material Status & Remarks', 'Remarks', 'Notes']) ||
          (has3Days ? row['__col_20'] || row['__col_19'] || '' : row['__col_17'] || row['__col_16'] || '');

        const existing = planRows.find(
          (ex) => ex.productNumber === productNumber && ex.miniFactory === mf
        );

        const shifts: Record<string, { A: number; B: number; C: number }> = {
          [d1ISO]: { A: d1A, B: d1B, C: d1C },
          [d2ISO]: { A: d2A, B: d2B, C: d2C },
          [d3ISO]: { A: d3A, B: d3B, C: d3C }
        };

        uploaded.push({
          id: existing ? existing.id : `pp-up-${Date.now()}-${i}`,
          miniFactory: mf,
          divisionName: existing?.divisionName || MINI_FACTORY_META[mf]?.division || 'Assembly',
          lineName,
          productNumber,
          productName: productName || productNumber,
          productFamily: existing?.productFamily || lineName,
          stdRoutingOperators: 7,
          altRoutingOperators: 4,
          stdOutputPerHr: stdOut,
          altOutputPerHr: altOut,
          stdPackSize: packSize,
          activeRoutingMode: 'STD',
          defaultChangeoverMins: existing?.defaultChangeoverMins || 20,
          monthlyTargetQty: existing?.monthlyTargetQty || balQty,
          cumulativeProducedQty: existing?.cumulativeProducedQty || 0,
          balanceProductionQty: balQty,
          childPartStatus: statusRaw,
          maxBuildableByChildPart: maxBuild,
          materialStatusRemarks: remarks,
          dayShifts: shifts,
          suggestedDayShifts: existing?.suggestedDayShifts || shifts
        });
      });

      if (uploaded.length > 0) {
        const upKeys = new Set(uploaded.map((u) => `${u.miniFactory}::${u.productNumber}`));
        const kept = planRows.filter(
          (r) => !upKeys.has(`${r.miniFactory}::${r.productNumber}`)
        );
        onUpdatePlanRows([...kept, ...uploaded]);
        showToast(`Uploaded ${uploaded.length} Production Plan rows from ${file.name}.`);
      } else {
        showToast('No valid Production Plan rows found.');
      }
    } catch {
      showToast('Failed to read spreadsheet file. Please use the Excel template.');
    } finally {
      if (planFileInputRef.current) planFileInputRef.current.value = '';
    }
  };

  // ==========================================================================
  // HANDLERS FOR TAB 2: PLAN VS ACTUAL (SAP MB51) & DEVIATIONS
  // ==========================================================================

  const handleSyncPlanVsActualFromPlanAndSAP = () => {
    const nextList = reconcilePlanVsActualWithMB51(
      planRows,
      planDates,
      mb51List,
      planVsActualList
    );
    onUpdatePlanVsActualList(nextList);
    showToast(
      'Reconciled Plan vs Actual directly from 2.4 SAP MB51 Movements (Mvt 101 FG Production Receipts) and active Production Plan.'
    );
  };

  // Automatically combine stored Plan vs Actual rows with live 2.4 SAP MB51 (Mvt 101) receipts
  const liveReconciledPvaList = useMemo(() => {
    return reconcilePlanVsActualWithMB51(
      planRows,
      planDates,
      mb51List,
      planVsActualList
    );
  }, [planRows, planDates, mb51List, planVsActualList]);

  const mb51FgReceiptCount = useMemo(
    () =>
      mb51List.filter(
        (tx) =>
          tx.movementType === '101' &&
          (tx.partNumber.trim().startsWith('7') ||
            tx.classification === 'FG_PRODUCTION_RECEIPT')
      ).length,
    [mb51List]
  );

  const handleUpdatePvaItem = <K extends keyof ProductionPlanVsActualItem>(
    id: string,
    field: K,
    value: ProductionPlanVsActualItem[K]
  ) => {
    const baseList = liveReconciledPvaList;
    const updated = baseList.map((item) => {
      if (item.id !== id) return item;
      const next = {
        ...item,
        [field]: value,
        updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      if (
        field === 'sapActualShiftA' ||
        field === 'sapActualShiftB' ||
        field === 'sapActualShiftC'
      ) {
        next.sapActualTotalQty =
          (Number(next.sapActualShiftA) || 0) +
          (Number(next.sapActualShiftB) || 0) +
          (Number(next.sapActualShiftC) || 0);
      }
      return next;
    });
    onUpdatePlanVsActualList(updated);
  };

  const activeDrilldownPvaItem = useMemo(
    () => liveReconciledPvaList.find((item) => item.id === drilldownPvaItemId) || null,
    [liveReconciledPvaList, drilldownPvaItemId]
  );

  const handleSaveProductionDeviationModal = (payload: {
    recordId: string;
    deviationCode: string;
    deviationReason: string;
    correctiveAction: string;
    actualQty?: number;
  }) => {
    const baseList = liveReconciledPvaList;
    const updated = baseList.map((item) => {
      if (item.id !== payload.recordId) return item;
      return {
        ...item,
        deviationCode: (payload.deviationCode === 'ON_TARGET'
          ? ''
          : payload.deviationCode) as ProductionDeviationCode,
        deviationRemark: payload.deviationReason,
        correctiveAction: payload.correctiveAction,
        sapActualTotalQty:
          payload.actualQty !== undefined ? payload.actualQty : item.sapActualTotalQty,
        updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
    });
    onUpdatePlanVsActualList(updated);
    showToast(
      `Saved Production Deviation Code [${payload.deviationCode}] & predefined reason to Niyojan 2.0 Change Log.`
    );
  };

  const handleOpenDrilldownForProductNumber = (productNumber: string, miniFactory: string) => {
    const match =
      liveReconciledPvaList.find(
        (p) => p.productNumber === productNumber && p.miniFactory === miniFactory
      ) || liveReconciledPvaList.find((p) => p.productNumber === productNumber);
    if (match) {
      setDrilldownPvaItemId(match.id);
    }
  };

  const filteredPvaList = useMemo(() => {
    return liveReconciledPvaList.filter((item) => {
      if (selectedMiniFactory !== 'ALL' && item.miniFactory !== selectedMiniFactory)
        return false;
      if (selectedLineFilter !== 'ALL' && item.lineName !== selectedLineFilter)
        return false;
      if (pvaDateFilter !== 'ALL' && item.planDate !== pvaDateFilter) return false;
      if (pvaOnlyDeviations && item.sapActualTotalQty === item.totalPlannedQty) return false;
      if (effectiveSearch) {
        const mNo = item.productNumber.toLowerCase().includes(effectiveSearch);
        const mName = item.productName.toLowerCase().includes(effectiveSearch);
        const mCode = item.deviationCode.toLowerCase().includes(effectiveSearch);
        const mRem = item.deviationRemark.toLowerCase().includes(effectiveSearch);
        if (!mNo && !mName && !mCode && !mRem) return false;
      }
      return true;
    });
  }, [
    liveReconciledPvaList,
    selectedMiniFactory,
    selectedLineFilter,
    pvaDateFilter,
    pvaOnlyDeviations,
    effectiveSearch
  ]);

  const handleDownloadPvaCSV = () => {
    const headers = [
      'Mini Factory',
      'Line Name',
      'Plan Date',
      'Product Number',
      'Product Name',
      'Plan Shift A',
      'Plan Shift B',
      'Plan Shift C',
      'Total Planned Qty',
      'SAP Actual Shift A',
      'SAP Actual Shift B',
      'SAP Actual Shift C',
      'SAP Actual Total (Mvt 101)',
      'SAP Material Doc',
      'Deviation Qty',
      'Achievement %',
      'Deviation Code',
      'Deviation Remark',
      'Corrective Action'
    ];
    const rows = filteredPvaList.map((it) => {
      const dev = it.sapActualTotalQty - it.totalPlannedQty;
      const ach =
        it.totalPlannedQty > 0
          ? Math.round((it.sapActualTotalQty / it.totalPlannedQty) * 100)
          : 100;
      return [
        it.miniFactory,
        `"${it.lineName}"`,
        it.planDate,
        it.productNumber,
        `"${it.productName}"`,
        it.plannedShiftA,
        it.plannedShiftB,
        it.plannedShiftC,
        it.totalPlannedQty,
        it.sapActualShiftA,
        it.sapActualShiftB,
        it.sapActualShiftC,
        it.sapActualTotalQty,
        it.sapMaterialDocNo || '',
        dev,
        `${ach}%`,
        it.deviationCode || 'ON_TARGET',
        `"${(it.deviationRemark || '').replace(/"/g, '""')}"`,
        `"${(it.correctiveAction || '').replace(/"/g, '""')}"`
      ];
    });
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `SAP_Plan_vs_Actual_Deviations_${selectedMiniFactory}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // ==========================================================================
  // HANDLERS FOR TAB 3: CHANGEOVER MATRIX & ROUTING MASTER TEMPLATES
  // ==========================================================================

  const handleDownloadChangeoverTemplate = () => {
    const headers = [
      'Mini Factory',
      'Line Name',
      'From Product Number',
      'From Product Name',
      'To Product Number',
      'To Product Name',
      'Changeover Time (Mins)',
      'Setup Category',
      'Remarks'
    ];
    const rows = changeoverMatrix
      .filter((m) => selectedMiniFactory === 'ALL' || m.miniFactory === selectedMiniFactory)
      .map((m) => [
        m.miniFactory,
        m.lineName,
        m.fromProductNumber,
        m.fromProductName,
        m.toProductNumber,
        m.toProductName,
        m.changeoverTimeMins,
        m.setupCategory,
        m.remarks || ''
      ]);
    downloadExcelWorkbook({
      filename: `Niyojan_Changeover_Matrix_Template_${selectedMiniFactory}.xlsx`,
      sheetName: 'Changeover_Matrix',
      headers,
      rows,
      guideRows: [
        ['Setup Category', 'Use MINOR_VARIANT, SAME_FAMILY, or MAJOR_FIXTURE.'],
        ['Changeover Time (Mins)', 'Setup changeover duration in integer minutes (>= 0).']
      ]
    });
  };

  const handleUploadChangeoverSpreadsheet = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseSpreadsheetFile(file);
      const uploaded: ChangeoverMatrixItem[] = [];

      parsed.rows.forEach((row, i) => {
        const mf = pickSpreadsheetValue(row, ['Mini Factory', 'MF'], 0) || 'MF2';
        const lineName = pickSpreadsheetValue(row, ['Line Name', 'Line'], 1) || 'Cooler';
        const fromNo = pickSpreadsheetValue(row, ['From Product Number', 'From Part', 'From Code'], 2);
        const fromName = pickSpreadsheetValue(row, ['From Product Name', 'From Desc'], 3) || fromNo;
        const toNo = pickSpreadsheetValue(row, ['To Product Number', 'To Part', 'To Code'], 4);
        const toName = pickSpreadsheetValue(row, ['To Product Name', 'To Desc'], 5) || toNo;
        const mins = Math.max(0, parseNumericCell(pickSpreadsheetValue(row, ['Changeover Time (Mins)', 'Changeover Time', 'Mins'], 6), 20));
        const catRaw = pickSpreadsheetValue(row, ['Setup Category', 'Category'], 7).toUpperCase();
        const setupCategory: SetupChangeoverCategory =
          catRaw.includes('MINOR')
            ? 'MINOR_VARIANT'
            : catRaw.includes('MAJOR')
            ? 'MAJOR_FIXTURE'
            : 'SAME_FAMILY';
        const remarks = pickSpreadsheetValue(row, ['Remarks', 'Notes'], 8);

        if (!fromNo || !toNo) return;

        uploaded.push({
          id: `co-up-${Date.now()}-${i}`,
          miniFactory: mf,
          lineName,
          fromProductNumber: fromNo,
          fromProductName: fromName,
          toProductNumber: toNo,
          toProductName: toName,
          changeoverTimeMins: mins,
          setupCategory,
          remarks
        });
      });

      if (uploaded.length > 0) {
        const upKeys = new Set(
          uploaded.map(
            (u) => `${u.miniFactory}::${u.lineName}::${u.fromProductNumber}::${u.toProductNumber}`
          )
        );
        const kept = changeoverMatrix.filter(
          (m) =>
            !upKeys.has(
              `${m.miniFactory}::${m.lineName}::${m.fromProductNumber}::${m.toProductNumber}`
            )
        );
        onUpdateChangeoverMatrix([...kept, ...uploaded]);
        showToast(`Uploaded ${uploaded.length} Changeover Matrix rules from ${file.name}.`);
      } else {
        showToast('No valid changeover matrix rules found in file.');
      }
    } catch {
      showToast('Could not parse changeover Excel/CSV file.');
    } finally {
      if (matrixFileInputRef.current) matrixFileInputRef.current.value = '';
    }
  };

  const handleDownloadRoutingMasterTemplate = () => {
    const headers = [
      'Mini Factory',
      'Division Name',
      'Line Name',
      'Product Number',
      'Product Name',
      'Product Family',
      'STD rout. per hr',
      'Alt. rout. per hr',
      'Std Pack size',
      'Default Changeover (Mins)',
      'Balance Production Qty',
      'Child Part Max Buildable'
    ];
    const rows = planRows
      .filter((r) => selectedMiniFactory === 'ALL' || r.miniFactory === selectedMiniFactory)
      .map((r) => [
        r.miniFactory,
        r.divisionName,
        r.lineName,
        r.productNumber,
        r.productName,
        r.productFamily,
        r.stdOutputPerHr,
        r.altOutputPerHr,
        r.stdPackSize,
        r.defaultChangeoverMins || 20,
        r.balanceProductionQty,
        r.maxBuildableByChildPart
      ]);
    downloadExcelWorkbook({
      filename: `Niyojan_Routing_And_Pack_Master_Template_${selectedMiniFactory}.xlsx`,
      sheetName: 'Routing_Pack_Master',
      headers,
      rows
    });
  };

  const handleUploadRoutingMasterSpreadsheet = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseSpreadsheetFile(file);
      const updatedList = [...planRows];
      let count = 0;

      parsed.rows.forEach((row, i) => {
        const mf = pickSpreadsheetValue(row, ['Mini Factory', 'MF'], 0) || 'MF2';
        const div = pickSpreadsheetValue(row, ['Division Name', 'Division'], 1) || 'EGR Assembly';
        const lineName = pickSpreadsheetValue(row, ['Line Name', 'Line'], 2) || 'Cooler';
        const partNo = pickSpreadsheetValue(row, ['Product Number', 'FG Code', 'Part Number'], 3);
        const partName = pickSpreadsheetValue(row, ['Product Name', 'Description'], 4) || partNo;
        const family = pickSpreadsheetValue(row, ['Product Family', 'Family'], 5) || lineName;
        const stdHr = parseNumericCell(pickSpreadsheetValue(row, ['STD rout. per hr', 'STD Routing', 'Std Output'], 6), 60);
        const altHr = parseNumericCell(pickSpreadsheetValue(row, ['Alt. rout. per hr', 'Alt Routing', 'Alt Output'], 7), 30);
        const pack = parseNumericCell(pickSpreadsheetValue(row, ['Std Pack size', 'Pack Size'], 8), 48);
        const defCo = parseNumericCell(pickSpreadsheetValue(row, ['Default Changeover (Mins)', 'Default Changeover'], 9), 20);
        const bal = parseNumericCell(pickSpreadsheetValue(row, ['Balance Production Qty', 'Balance Production'], 10), 480);
        const maxBuild = parseNumericCell(pickSpreadsheetValue(row, ['Child Part Max Buildable', 'Max Buildable'], 11), 480);

        if (!partNo) return;
        count++;

        const idx = updatedList.findIndex(
          (r) => r.productNumber === partNo && r.miniFactory === mf
        );
        if (idx >= 0) {
          updatedList[idx] = {
            ...updatedList[idx],
            divisionName: div,
            lineName,
            productName: partName,
            productFamily: family,
            stdOutputPerHr: stdHr,
            altOutputPerHr: altHr,
            stdPackSize: pack,
            defaultChangeoverMins: defCo,
            balanceProductionQty: bal,
            maxBuildableByChildPart: maxBuild
          };
        } else {
          const emptyShifts: Record<string, { A: number; B: number; C: number }> = {};
          planDates.forEach((d) => {
            emptyShifts[d.dateISO] = { A: 0, B: 0, C: 0 };
          });
          updatedList.push({
            id: `pp-rt-${Date.now()}-${i}`,
            miniFactory: mf,
            divisionName: div,
            lineName,
            productNumber: partNo,
            productName: partName,
            productFamily: family,
            stdRoutingOperators: 7,
            altRoutingOperators: 4,
            stdOutputPerHr: stdHr,
            altOutputPerHr: altHr,
            stdPackSize: pack,
            activeRoutingMode: 'STD',
            defaultChangeoverMins: defCo,
            monthlyTargetQty: bal,
            cumulativeProducedQty: 0,
            balanceProductionQty: bal,
            childPartStatus: 'COMPLETE_AVAILABLE',
            maxBuildableByChildPart: maxBuild,
            materialStatusRemarks: '',
            dayShifts: emptyShifts,
            suggestedDayShifts: emptyShifts
          });
        }
      });

      if (count > 0) {
        onUpdatePlanRows(updatedList);
        showToast(`Uploaded ${count} Routing & Pack Master records from ${file.name}.`);
      } else {
        showToast('No valid Routing Master rows found.');
      }
    } catch {
      showToast('Could not parse Routing Master Excel/CSV file.');
    } finally {
      if (routingFileInputRef.current) routingFileInputRef.current.value = '';
    }
  };

  const handleAddChangeoverRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRule.fromProductNumber.trim() || !newRule.toProductNumber.trim()) return;
    const created: ChangeoverMatrixItem = {
      id: `co-custom-${Date.now()}`,
      miniFactory: newRule.miniFactory,
      lineName: newRule.lineName,
      fromProductNumber: newRule.fromProductNumber.trim(),
      fromProductName: newRule.fromProductName.trim() || newRule.fromProductNumber.trim(),
      toProductNumber: newRule.toProductNumber.trim(),
      toProductName: newRule.toProductName.trim() || newRule.toProductNumber.trim(),
      changeoverTimeMins: Number(newRule.changeoverTimeMins) || 20,
      setupCategory: newRule.setupCategory,
      remarks: newRule.remarks
    };
    onUpdateChangeoverMatrix([...changeoverMatrix, created]);
    setIsAddRuleOpen(false);
    showToast(
      `Added changeover rule: ${created.fromProductNumber} -> ${created.toProductNumber} (${created.changeoverTimeMins} mins).`
    );
  };

  const handleUpsertMatrixCell = (
    miniFactory: string,
    lineName: string,
    fromPart: DailyShiftProductionPlanRow,
    toPart: DailyShiftProductionPlanRow,
    mins: number
  ) => {
    if (fromPart.productNumber === toPart.productNumber) return;
    const cleanMins = Math.max(0, Math.round(mins));
    const cat: SetupChangeoverCategory =
      cleanMins <= 15
        ? 'MINOR_VARIANT'
        : cleanMins <= 30
        ? 'SAME_FAMILY'
        : 'MAJOR_FIXTURE';

    const existingIdx = changeoverMatrix.findIndex(
      (m) =>
        m.miniFactory === miniFactory &&
        m.lineName.toLowerCase() === lineName.toLowerCase() &&
        ((m.fromProductNumber === fromPart.productNumber &&
          m.toProductNumber === toPart.productNumber) ||
          (m.fromProductNumber === toPart.productNumber &&
            m.toProductNumber === fromPart.productNumber))
    );

    if (existingIdx >= 0) {
      const updated = [...changeoverMatrix];
      updated[existingIdx] = {
        ...updated[existingIdx],
        changeoverTimeMins: cleanMins,
        setupCategory: cat
      };
      onUpdateChangeoverMatrix(updated);
    } else {
      onUpdateChangeoverMatrix([
        ...changeoverMatrix,
        {
          id: `co-cell-${Date.now()}`,
          miniFactory,
          lineName,
          fromProductNumber: fromPart.productNumber,
          fromProductName: fromPart.productName,
          toProductNumber: toPart.productNumber,
          toProductName: toPart.productName,
          changeoverTimeMins: cleanMins,
          setupCategory: cat,
          remarks: 'Updated via Interactive Changeover Matrix Grid'
        }
      ]);
    }
  };

  return (
    <div className="space-y-2 text-slate-900 dark:text-slate-100">
      {/* Hidden File Inputs */}
      <input
        ref={planFileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleUploadProductionPlanSpreadsheet}
        className="hidden"
      />
      <input
        ref={matrixFileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleUploadChangeoverSpreadsheet}
        className="hidden"
      />
      <input
        ref={routingFileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleUploadRoutingMasterSpreadsheet}
        className="hidden"
      />

      {/* Compact Top Navigation & Mini-Factory Switcher Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2 shadow-2xs flex flex-wrap items-center justify-between gap-2">
        {/* Left: Workspace Mode Tabs */}
        <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-lg border border-slate-200 dark:border-slate-800">
          {initialActiveTab === 'changeover_master' ? (
            <button
              type="button"
              onClick={() => setActiveTab('changeover_master')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-extrabold bg-amber-600 text-white shadow-2xs cursor-pointer whitespace-nowrap"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
              <span>CA03 · Routing &amp; Changeover Matrix Master</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('production_plan')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                  activeTab === 'production_plan'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                <span>1. Daily Production Plan (FF/LOG/001)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('plan_vs_actual')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                  activeTab === 'plan_vs_actual'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                <span>2. Plan vs Actual (MB51) &amp; Deviations</span>
              </button>
            </>
          )}
        </div>

        {/* Right: Mini-Factory Selector, Line Filter, Search & Upload Shortcuts */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex flex-wrap items-center gap-0.5 bg-slate-100 dark:bg-slate-950 p-0.5 rounded border border-slate-200 dark:border-slate-800">
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 px-1.5 flex items-center gap-1">
              <Factory className="w-3 h-3 text-blue-500" />
              MF:
            </span>
            {miniFactories.map((mf) => {
              const count = planRows.filter((r) => r.miniFactory === mf).length;
              return (
                <button
                  key={mf}
                  type="button"
                  onClick={() => {
                    setSelectedMiniFactory(mf);
                    setSelectedLineFilter('ALL');
                    const firstLine = planRows.find((r) => r.miniFactory === mf)?.lineName;
                    if (firstLine) setSelectedMatrixLine(firstLine);
                  }}
                  className={`px-2 py-1 rounded text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                    selectedMiniFactory === mf
                      ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  {mf} ({count})
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setSelectedMiniFactory('ALL');
                setSelectedLineFilter('ALL');
              }}
              className={`px-2 py-1 rounded text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                selectedMiniFactory === 'ALL'
                  ? 'bg-slate-900 dark:bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              All
            </button>
          </div>

          <select
            value={selectedLineFilter}
            onChange={(e) => setSelectedLineFilter(e.target.value)}
            className="px-2 py-1 text-xs font-bold border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
          >
            <option value="ALL">All Lines ({availableLines.length})</option>
            {availableLines.map((line) => (
              <option key={line} value={line}>
                {line}
              </option>
            ))}
          </select>

          <div className="relative w-36 sm:w-44">
            <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Filter part, line..."
              className="w-full pl-6 pr-2 py-1 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-slate-500"
            />
          </div>

          {onOpenDailyStockUpload && (
            <button
              type="button"
              onClick={onOpenDailyStockUpload}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-300 text-xs font-bold transition cursor-pointer whitespace-nowrap"
              title="Open Separate Daily Prod & Dispatch Stock Upload (MB52D)"
            >
              <Upload className="w-3 h-3" />
              <span>MB52D ({stockList.length})</span>
            </button>
          )}

          {onOpenDailyMb51Upload && (
            <button
              type="button"
              onClick={onOpenDailyMb51Upload}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-indigo-300 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-indigo-800 dark:text-indigo-300 text-xs font-bold transition cursor-pointer whitespace-nowrap"
              title="Open Separate Daily Prod & Dispatch Material Docs Upload (MB51D)"
            >
              <Upload className="w-3 h-3" />
              <span>MB51D ({mb51List.length})</span>
            </button>
          )}

          {onOpenHelp && (
            <button
              type="button"
              onClick={onOpenHelp}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-900 dark:text-slate-100 text-xs font-bold transition cursor-pointer"
              title="View step-by-step tabular guide"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Status Toast Banner */}
      {statusBanner && (
        <div className="bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 px-3 py-1.5 rounded-lg flex items-center justify-between text-xs font-bold">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{statusBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-emerald-700 dark:text-emerald-300 hover:underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ====================================================================
          TAB 1: DAILY SHIFT PRODUCTION PLAN (EXACT FF/LOG/001 SHEET & AUTO-SUGGEST)
         ==================================================================== */}
      {activeTab === 'production_plan' && (
        <div className="space-y-2">
          {/* ==================================================================
              1. MINIMALIST SINGLE-LINE GOVERNANCE & ACTION TOOLBAR
             ================================================================== */}
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-2.5 py-1.5 shadow-2xs space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Left: Compact Status Pill + Summary (Role centralized in Left Sidebar) */}
              <div className="flex flex-wrap items-center gap-2">
                {isPlanReleased ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-extrabold bg-emerald-600 text-white">
                    <Lock className="w-3 h-3" />
                    <span>RELEASED ({latestRevision?.revisionCode || 'REV-01'})</span>
                  </span>
                ) : hasBeenSavedAtLeastOnce ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-extrabold bg-amber-600 text-white">
                    <Unlock className="w-3 h-3" />
                    <span>UNRELEASED · EDITING {nextRevisionCode}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-extrabold bg-blue-600 text-white">
                    <FileText className="w-3 h-3" />
                    <span>DRAFT ({nextRevisionCode}) · UNSAVED</span>
                  </span>
                )}

                {latestRevision && (
                  <span className="text-[11px] font-mono text-slate-500 hidden sm:inline">
                    Saved: {latestRevision.releasedAt}
                  </span>
                )}
              </div>

              {/* Right: Compact Action Buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                {isDemandPlanner && !isPlanReleased && (
                  <button
                    type="button"
                    onClick={handleSaveAndReleasePlan}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-2xs transition cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save &amp; Release ({nextRevisionCode})</span>
                  </button>
                )}

                {isDemandPlanner && isPlanReleased && (
                  <button
                    type="button"
                    onClick={handleUnreleasePlanForEdit}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold shadow-2xs transition cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Unrelease to Edit ({nextRevisionCode})</span>
                  </button>
                )}

                {isDemandPlanner && !isPlanReleased && hasBeenSavedAtLeastOnce && (
                  <button
                    type="button"
                    onClick={handleCancelUnreleaseAndRestore}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs font-bold transition cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Cancel</span>
                  </button>
                )}

                {canEditPlan && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setNewPlanTargetMF(selectedMiniFactory);
                        setIsCreatePlanOpen(!isCreatePlanOpen);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold transition cursor-pointer"
                      title="Create 1D Firm + 2D Tentative Plan"
                    >
                      <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                      <span>New Plan</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleRunSmartAutoSuggest}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800 text-xs font-bold transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Auto-Suggest</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSyncWithMRP}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold transition cursor-pointer"
                      title="Sync with MRP & MB51"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-blue-600" />
                      <span>Sync MRP</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadProductionPlanTemplate}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
                      title="Download Excel Template (.xlsx)"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Template</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => planFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
                      title="Upload Excel (.xlsx / .xls / .csv)"
                    >
                      <Upload className="w-3.5 h-3.5 text-blue-600" />
                      <span>Upload Excel</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsAddProductOpen(!isAddProductOpen)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Part</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setIsRevisionLogOpen(!isRevisionLogOpen)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded border text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                    isRevisionLogOpen
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Rev Log ({revisionHistory.length})</span>
                </button>

                {(isPlanReleased || isDemandPlanner) && (
                  <button
                    type="button"
                    onClick={() => setIsNoticeBoardModalOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0"
                    title="1-Page Shopfloor Notice Board PDF"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>1-Page PDF</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDownloadProductionPlanExcel}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
                  title="Export Excel (.xlsx)"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Excel</span>
                </button>

                {isDemandPlanner && (
                  <button
                    type="button"
                    onClick={() => {
                      onResetProductionPlanData();
                      setReleaseState({
                        isPlanReleased: false,
                        releasedPlanSnapshot: null,
                        revisionHistory: []
                      });
                      setUnreleaseComment('');
                      setUnreleaseError(null);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded bg-slate-50 hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200 text-xs font-semibold transition cursor-pointer"
                    title="Reset Plan"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Compact Single-Row Revision Comment Input when Demand Planner is editing */}
            {isDemandPlanner && !isPlanReleased && (
              <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-2">
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5 text-amber-600" />
                  {hasBeenSavedAtLeastOnce
                    ? `Revision Comment (${nextRevisionCode} Mandatory):`
                    : `Release Note (${nextRevisionCode} Optional):`}
                </span>
                <input
                  ref={commentInputRef}
                  type="text"
                  value={unreleaseComment}
                  onChange={(e) => {
                    setUnreleaseComment(e.target.value);
                    if (unreleaseError) setUnreleaseError(null);
                  }}
                  placeholder={
                    hasBeenSavedAtLeastOnce
                      ? 'Enter reason for plan change before saving...'
                      : 'Optional note for initial release...'
                  }
                  className="flex-1 px-2.5 py-1 text-xs bg-amber-50/40 dark:bg-slate-800 border border-amber-400 dark:border-amber-600 rounded text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
                />
                {hasBeenSavedAtLeastOnce && pendingUnsavedDiffs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const summary = pendingUnsavedDiffs
                        .slice(0, 4)
                        .map(
                          (d) =>
                            `${d.productNumber} (${d.fieldLabel}: ${d.previousValue}->${d.newValue})`
                        )
                        .join('; ');
                      setUnreleaseComment((prev) =>
                        prev.trim() ? `${prev.trim()} | ${summary}` : `Revised: ${summary}`
                      );
                      setUnreleaseError(null);
                    }}
                    className="px-2.5 py-1 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-[11px] font-bold whitespace-nowrap cursor-pointer"
                  >
                    Auto-Fill ({pendingUnsavedDiffs.length} diffs)
                  </button>
                )}
              </div>
            )}

            {unreleaseError && (
              <div className="bg-rose-50 border border-rose-300 text-rose-900 px-3 py-1.5 rounded flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  {unreleaseError}
                </span>
                <button
                  type="button"
                  onClick={() => setUnreleaseError(null)}
                  className="text-rose-700 hover:underline ml-2"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>

          {/* ==================================================================
              2. COMPACT REVISION HISTORY LOG (TOGGLED VIA "Rev Log" BUTTON)
             ================================================================== */}
          {isRevisionLogOpen && (
            <div className="bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-800 rounded-lg p-3 shadow-2xs space-y-2">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-1.5">
                <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white">
                  <History className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Revision History &amp; Change Log</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsRevisionLogOpen(false)}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Close
                </button>
              </div>

              {revisionHistory.length === 0 ? (
                <div className="text-xs text-slate-500 py-2">
                  No revisions released yet. Click <strong>Save &amp; Release (REV-01)</strong> to log the initial baseline.
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {[...revisionHistory].reverse().map((rev) => (
                    <div
                      key={rev.revisionCode}
                      className="rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 space-y-1.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded font-mono font-bold bg-indigo-600 text-white text-[11px]">
                            {rev.revisionCode}
                          </span>
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {rev.releasedByRole}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            · {rev.releasedAt}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] font-semibold text-slate-600">
                          {rev.totalPlannedPcs.toLocaleString()} pcs · {rev.changeDiffs.length} changes
                        </span>
                      </div>
                      <div className="text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 px-2.5 py-1 rounded border-l-2 border-indigo-500">
                        <span className="font-bold">Comment: </span>
                        {rev.comment}
                      </div>
                      {rev.changeDiffs.length > 0 && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-[11px] border-collapse bg-white dark:bg-slate-900">
                            <thead>
                              <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 font-bold border-b border-slate-200">
                                <th className="py-1 px-2 text-left">Line</th>
                                <th className="py-1 px-2 text-left">Product</th>
                                <th className="py-1 px-2 text-left">Field / Shift</th>
                                <th className="py-1 px-2 text-right">Old</th>
                                <th className="py-1 px-2 text-right">New</th>
                                <th className="py-1 px-2 text-right">Delta</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 font-mono">
                              {rev.changeDiffs.map((diff, dIdx) => (
                                <tr key={`${rev.revisionCode}-diff-${dIdx}`}>
                                  <td className="py-1 px-2 font-sans font-semibold">
                                    {diff.miniFactory}·{diff.lineName}
                                  </td>
                                  <td className="py-1 px-2">{diff.productNumber}</td>
                                  <td className="py-1 px-2 font-sans">{diff.fieldLabel}</td>
                                  <td className="py-1 px-2 text-right text-slate-500">
                                    {diff.previousValue}
                                  </td>
                                  <td className="py-1 px-2 text-right font-bold">
                                    {diff.newValue}
                                  </td>
                                  <td className="py-1 px-2 text-right">
                                    {typeof diff.deltaQty === 'number'
                                      ? `${diff.deltaQty > 0 ? `+${diff.deltaQty}` : diff.deltaQty}`
                                      : 'Mod'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ==================================================================
              3. VISIBILITY GATE FOR PRODUCTION & SUPPLY PLANNERS WHEN NOT SAVED
             ================================================================== */}
          {isViewOnlyRole && (!isPlanReleased || !releasedPlanSnapshot) ? (
            <div className="bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg p-6 text-center space-y-2 shadow-2xs">
              <div className="inline-flex items-center gap-2 text-amber-700 dark:text-amber-400 font-extrabold text-sm">
                <Lock className="w-4 h-4" />
                <span>
                  {hasBeenSavedAtLeastOnce
                    ? `Plan Unreleased by Demand Planner (${nextRevisionCode} in progress)`
                    : 'Daily Shift Production Plan Not Yet Released by Demand Planner'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
                Production and Supply Planners have View-Only access once the Demand Planner clicks <strong>Save &amp; Release</strong>.
              </p>
            </div>
          ) : (
            <>

              {/* Create New Production Plan (1-Day Firm + 2-Day Tentative) Drawer */}
              {isCreatePlanOpen && canEditPlan && (
                <form
                  onSubmit={handleCreateNewProductionPlan}
                  className="bg-white dark:bg-slate-900 border-2 border-emerald-500/70 dark:border-emerald-700 rounded-xl p-4 shadow-xs space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                        Create New Production Plan (1-Day Firm Plan + 2-Day Tentative Plan)
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsCreatePlanOpen(false)}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Day 1 Firm Plan Start Date
                      </label>
                      <input
                        type="date"
                        required
                        value={newPlanStartDate}
                        onChange={(e) => setNewPlanStartDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg font-mono font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Target Mini-Factory
                      </label>
                      <select
                        value={newPlanTargetMF}
                        onChange={(e) => setNewPlanTargetMF(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg font-bold"
                      >
                        <option value="ALL">All Mini-Factories (MF1 - MF4)</option>
                        {miniFactories.map((mf) => (
                          <option key={mf} value={mf}>
                            {mf} ({MINI_FACTORY_META[mf]?.division || 'Manufacturing'})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Plan Generation Mode
                      </label>
                      <select
                        value={newPlanMode}
                        onChange={(e) => setNewPlanMode(e.target.value as 'SMART' | 'BLANK')}
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg font-bold"
                      >
                        <option value="SMART">
                          Smart Auto-Suggest (Balance + Capacity + Changeover)
                        </option>
                        <option value="BLANK">Blank Schedule (Manual Shift Entry)</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-2 pt-4">
                      <input
                        id="include-sunday-toggle"
                        type="checkbox"
                        checked={newPlanIncludeSunday}
                        onChange={(e) => setNewPlanIncludeSunday(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <label
                        htmlFor="include-sunday-toggle"
                        className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        Include Sunday Working
                      </label>
                    </div>

                    <div>
                      <button
                        type="submit"
                        className="w-full px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-lg shadow-xs cursor-pointer transition"
                      >
                        Generate 1D Firm + 2D Tentative Plan
                      </button>
                    </div>
                  </div>

                  {/* Rolling 3-Day Horizon Preview Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    {previewNewPlanDates.map((d) => (
                      <div
                        key={d.dateISO}
                        className={`px-3 py-2 rounded-lg border flex items-center justify-between text-xs ${
                          d.planHorizonType === 'FIRM'
                            ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800 text-blue-950 dark:text-blue-200'
                            : 'bg-amber-50/60 dark:bg-slate-800/70 border-amber-300 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                              d.planHorizonType === 'FIRM'
                                ? 'bg-blue-600 text-white'
                                : 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-400/50'
                            }`}
                          >
                            {d.horizonLabel}
                          </span>
                          <span className="font-mono font-bold">
                            {d.displayDate} ({d.dayShort})
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-slate-500">Shifts A · B · C</span>
                      </div>
                    ))}
                  </div>
                </form>
              )}

              {/* Add Product Form */}
              {isAddProductOpen && canEditPlan && (
                <form
                  onSubmit={handleAddProductRow}
                  className="bg-white dark:bg-slate-900 border border-blue-300 dark:border-blue-800 rounded-xl p-4 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      Add Product Row to Production Plan
                    </h4>
                    <button
                      type="button"
                      onClick={() => setIsAddProductOpen(false)}
                      className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Mini-Factory
                      </label>
                      <input
                        type="text"
                        required
                        value={newProduct.miniFactory}
                        onChange={(e) =>
                          setNewProduct({ ...newProduct, miniFactory: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Line Name
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Cooler"
                        value={newProduct.lineName}
                        onChange={(e) =>
                          setNewProduct({ ...newProduct, lineName: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Product Number
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. 7.09160.08.0"
                        value={newProduct.productNumber}
                        onChange={(e) =>
                          setNewProduct({ ...newProduct, productNumber: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Product Name
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. VECV 494 Euro6"
                        value={newProduct.productName}
                        onChange={(e) =>
                          setNewProduct({ ...newProduct, productName: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        STD / Hr
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={newProduct.stdOutputPerHr}
                        onChange={(e) =>
                          setNewProduct({
                            ...newProduct,
                            stdOutputPerHr: Number(e.target.value)
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Alt / Hr
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={newProduct.altOutputPerHr}
                        onChange={(e) =>
                          setNewProduct({
                            ...newProduct,
                            altOutputPerHr: Number(e.target.value)
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Std Pack Size
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={newProduct.stdPackSize}
                        onChange={(e) =>
                          setNewProduct({ ...newProduct, stdPackSize: Number(e.target.value) })
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md font-mono"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="submit"
                        className="w-full px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-md cursor-pointer"
                      >
                        Save Row
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Line Shift Capacity & Changeover Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                {groupedPlanLines.map((grp) => {
                  const diag = lineDiagnostics[grp.key];
                  if (!diag) return null;
                  return (
                    <div
                      key={grp.key}
                      className={`rounded-xl border p-3.5 bg-white dark:bg-slate-900 shadow-2xs space-y-2 ${
                        diag.hasAnyShiftOverload
                          ? 'border-rose-400 dark:border-rose-700'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                            {grp.lineName}
                          </span>
                          <span className="text-xs text-slate-500 font-mono">
                            · {grp.miniFactory}
                          </span>
                        </div>
                        <span className="font-mono text-xs font-extrabold text-blue-600 dark:text-blue-400">
                          {diag.totalLinePlannedQty.toLocaleString()} pcs
                        </span>
                      </div>

                      {/* Changeover Summary for Line */}
                      <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-1.5">
                        <span className="flex items-center gap-1">
                          <ArrowRightLeft className="w-3 h-3 text-amber-500" />
                          Changeovers: <strong>{diag.totalChangeoverCount}</strong>
                        </span>
                        <span className="font-mono font-bold text-amber-700 dark:text-amber-400">
                          {diag.totalChangeoverMins} mins setup loss
                        </span>
                      </div>

                      {/* Shift Load Pills per Day */}
                      <div className="space-y-1">
                        {planDates.map((d) => (
                          <div
                            key={d.dateISO}
                            className="flex items-center justify-between text-[11px] font-mono"
                          >
                            <span className="text-slate-500 font-sans font-semibold w-16">
                              {d.displayDate}:
                            </span>
                            <div className="flex items-center gap-1.5">
                              {(['A', 'B', 'C'] as const).map((sh) => {
                                const sLoad = diag.shiftSummaries[`${d.dateISO}::${sh}`];
                                if (!sLoad) return null;
                                return (
                                  <span
                                    key={sh}
                                    title={`Shift ${sh}: ${sLoad.totalHoursUsed}h / ${hoursPerShift}h (${sLoad.runHours}h run + ${sLoad.changeoverMins}m changeover)${
                                      sLoad.changeoverTransitions.length > 0
                                        ? `\nTransitions: ${sLoad.changeoverTransitions.join(', ')}`
                                        : ''
                                    }`}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                      sLoad.isOverloaded
                                        ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-700'
                                        : sLoad.totalHoursUsed > 0
                                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                                        : 'bg-slate-50 dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-800'
                                    }`}
                                  >
                                    {sh}:{sLoad.totalHoursUsed.toFixed(1)}h
                                    {sLoad.changeoverMins > 0 ? `(+${sLoad.changeoverMins}m)` : ''}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* ==================================================================
                  AUTHENTIC FF/LOG/001 PRODUCTION PLAN SHEET (ROLE-AWARE)
                 ================================================================== */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border-2 border-slate-400 dark:border-slate-700 shadow-sm overflow-hidden">
                {/* Document Header Block (Matches Rheinmetall FF/LOG/001 Sheet) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 border-b-2 border-slate-400 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                  {/* Brand / Logo Block (Pierburg + Niyojan 2.0) */}
                  <div className="lg:col-span-3 p-3.5 border-b lg:border-b-0 lg:border-r-2 border-slate-400 dark:border-slate-700 flex items-center">
                    <BrandLogo
                      variant="full"
                      size="md"
                      showAppName={true}
                      subtitle={activeMFMeta.division}
                    />
                  </div>

                  {/* Center Title Block */}
                  <div className="lg:col-span-6 p-3.5 border-b lg:border-b-0 lg:border-r-2 border-slate-400 dark:border-slate-700 flex flex-col items-center justify-center text-center">
                    <h2 className="text-lg sm:text-xl font-black tracking-wide text-slate-900 dark:text-white uppercase">
                      {activeMFMeta.name}
                    </h2>
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-0.5 flex flex-wrap items-center justify-center gap-1.5">
                      <span>Interactive Shift Schedule · Changeover-Aware</span>
                      <span>·</span>
                      {canEditPlan ? (
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                          Demand Planner Editable Mode ({nextRevisionCode})
                        </span>
                      ) : (
                        <span className="text-amber-700 dark:text-amber-400 font-bold">
                          {isDemandPlanner
                            ? `Locked Released Plan (${latestRevision?.revisionCode || 'REV-01'})`
                            : `View-Only Released Plan (${latestRevision?.revisionCode || 'REV-01'})`}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right Document Control Metadata */}
                  <div className="lg:col-span-3 text-xs font-bold text-slate-800 dark:text-slate-200 divide-y divide-slate-300 dark:divide-slate-800">
                    <div className="px-3 py-1.5 flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Document No.:</span>
                      <span className="font-mono">{activeMFMeta.docNo}</span>
                    </div>
                    <div className="px-3 py-1.5 flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Plan Revision No.:</span>
                      <span className="font-mono px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-900 dark:text-blue-200 font-black">
                        {latestRevision
                          ? `${latestRevision.revisionCode} (${isPlanReleased ? 'RELEASED' : 'UNRELEASED'})`
                          : `DRAFT (${nextRevisionCode})`}
                      </span>
                    </div>
                    <div className="px-3 py-1.5 flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Revision Date:</span>
                      <span className="font-mono">
                        {latestRevision ? latestRevision.releasedAt : activeMFMeta.revDate}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Main Spreadsheet Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      {/* Sub-header Row 1: Plan Time | Date | STD rout | Alt. rout | Std Pack size | Date 1 | Date 2 | Material Status & Remarks */}
                      <tr className="bg-slate-100 dark:bg-slate-900 border-b border-slate-400 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-bold">
                        <th
                          colSpan={2}
                          className="py-2 px-3 border-r border-slate-400 dark:border-slate-700 text-center"
                        >
                          Plan Time
                        </th>
                        <th className="py-2 px-3 border-r border-slate-400 dark:border-slate-700 text-center">
                          Date
                        </th>
                        <th className="py-2 px-2 border-r border-slate-400 dark:border-slate-700 text-center bg-slate-200/70 dark:bg-slate-800">
                          Balance &amp; Child Part
                        </th>
                        <th className="py-2 px-2 border-r border-slate-400 dark:border-slate-700 text-center bg-sky-100/70 dark:bg-sky-950/50 w-16">
                          STD rout.
                        </th>
                        <th className="py-2 px-2 border-r border-slate-400 dark:border-slate-700 text-center bg-sky-100/70 dark:bg-sky-950/50 w-16">
                          Alt. rout.
                        </th>
                        <th
                          rowSpan={2}
                          className="py-2 px-2 border-r border-slate-400 dark:border-slate-700 text-center bg-sky-100/70 dark:bg-sky-950/50 w-16 align-middle"
                        >
                          Std Pack size
                        </th>
                        {planDates.map((d, idx) => {
                          const isDatePassed = d.dateISO < '2026-11-09';
                          return (
                            <th
                              key={d.dateISO}
                              colSpan={3}
                              className={`py-1.5 px-2 border-r border-slate-400 dark:border-slate-700 text-center ${
                                isDatePassed
                                  ? 'bg-slate-200/90 dark:bg-slate-900'
                                  : d.planHorizonType === 'FIRM'
                                  ? 'bg-blue-50/90 dark:bg-blue-950/50'
                                  : 'bg-amber-50/70 dark:bg-slate-800/90'
                              }`}
                            >
                              <div className="flex flex-col items-center gap-0.5">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wide ${
                                    isDatePassed
                                      ? 'bg-rose-700 text-white'
                                      : d.planHorizonType === 'FIRM'
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-amber-200/80 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200'
                                  }`}
                                >
                                  {isDatePassed
                                    ? 'PAST DATE LOCKED'
                                    : d.horizonLabel ||
                                      (idx === 0 ? 'Day 1 · Firm Plan' : `Day ${idx + 1} · Tentative`)}
                                </span>
                                <span className="font-mono text-xs font-extrabold">
                                  {d.displayDate}
                                </span>
                              </div>
                            </th>
                          );
                        })}
                        <th
                          rowSpan={3}
                          className="py-2 px-2 border-r border-slate-400 dark:border-slate-700 text-center bg-slate-100 dark:bg-slate-900 w-20 align-middle"
                        >
                          Total Plan
                        </th>
                        <th
                          rowSpan={3}
                          className="py-2 px-3 text-center min-w-[210px] align-middle"
                        >
                          Material Status &amp; Remarks
                        </th>
                      </tr>

                      {/* Sub-header Row 2: 2.30 PM - Every working day | Division | 7 | 4 | Day of week */}
                      <tr className="bg-slate-100 dark:bg-slate-900 border-b border-slate-400 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-bold">
                        <th
                          colSpan={2}
                          className="py-1.5 px-3 border-r border-slate-400 dark:border-slate-700 text-center text-[11px]"
                        >
                          {activeMFMeta.planTime}
                        </th>
                        <th className="py-1.5 px-3 border-r border-slate-400 dark:border-slate-700 text-left text-[11px]">
                          {activeMFMeta.division}
                        </th>
                        <th className="py-1.5 px-2 border-r border-slate-400 dark:border-slate-700 text-center text-[11px] bg-slate-200/70 dark:bg-slate-800">
                          Prod Bal / Max Build
                        </th>
                        <th className="py-1.5 px-2 border-r border-slate-400 dark:border-slate-700 text-center font-mono bg-sky-100/70 dark:bg-sky-950/50">
                          7
                        </th>
                        <th className="py-1.5 px-2 border-r border-slate-400 dark:border-slate-700 text-center font-mono bg-sky-100/70 dark:bg-sky-950/50">
                          4
                        </th>
                        {planDates.map((d) => (
                          <th
                            key={d.dateISO}
                            colSpan={3}
                            className={`py-1.5 px-2 border-r border-slate-400 dark:border-slate-700 text-center ${
                              d.planHorizonType === 'FIRM'
                                ? 'bg-blue-50/60 dark:bg-blue-950/30'
                                : 'bg-amber-50/50 dark:bg-slate-800/70'
                            }`}
                          >
                            {d.dayShort} ({d.planHorizonType === 'FIRM' ? 'Firm' : 'Tentative'})
                          </th>
                        ))}
                      </tr>

                      {/* Sub-header Row 3: Line Name | Product Number | Product Name / Shifts | Status | per hr | per hr | Pack | A | B | C | A | B | C */}
                      <tr className="bg-slate-200/80 dark:bg-slate-800 border-b-2 border-slate-500 dark:border-slate-600 text-slate-900 dark:text-slate-100 font-extrabold">
                        <th className="py-2 px-3 border-r border-slate-400 dark:border-slate-700 text-center w-28">
                          Line Name
                        </th>
                        <th className="py-2 px-3 border-r border-slate-400 dark:border-slate-700 text-center w-36">
                          Product Number
                        </th>
                        <th className="py-2 px-3 border-r border-slate-400 dark:border-slate-700 text-left min-w-[180px]">
                          Product Name / Shifts
                        </th>
                        <th className="py-2 px-2 border-r border-slate-400 dark:border-slate-700 text-center w-36">
                          Child Part Status
                        </th>
                        <th className="py-2 px-2 border-r border-slate-400 dark:border-slate-700 text-center bg-sky-200/60 dark:bg-sky-900/50">
                          per hr
                        </th>
                        <th className="py-2 px-2 border-r border-slate-400 dark:border-slate-700 text-center bg-sky-200/60 dark:bg-sky-900/50">
                          per hr
                        </th>
                        <th className="py-2 px-2 border-r border-slate-400 dark:border-slate-700 text-center bg-sky-200/60 dark:bg-sky-900/50">
                          pcs
                        </th>
                        {planDates.map((d) => (
                          <React.Fragment key={d.dateISO}>
                            <th className="py-2 px-2 border-r border-slate-300 dark:border-slate-700 text-center w-16">
                              A
                            </th>
                            <th className="py-2 px-2 border-r border-slate-300 dark:border-slate-700 text-center w-16">
                              B
                            </th>
                            <th className="py-2 px-2 border-r border-slate-400 dark:border-slate-700 text-center w-16">
                              C
                            </th>
                          </React.Fragment>
                        ))}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-300 dark:divide-slate-800">
                      {groupedPlanLines.map((group) =>
                        group.rows.map((row, rowIdx) => {
                          const isFirstInLine = rowIdx === 0;
                          const totalPlannedForRow = planDates.reduce((acc, d) => {
                            const s = row.dayShifts[d.dateISO] || { A: 0, B: 0, C: 0 };
                            return acc + (s.A || 0) + (s.B || 0) + (s.C || 0);
                          }, 0);

                          const exceedsChildPartLimit =
                            totalPlannedForRow > row.maxBuildableByChildPart &&
                            row.maxBuildableByChildPart > 0;

                          // Check changeover time from previous active product in this line
                          const prevRow = rowIdx > 0 ? group.rows[rowIdx - 1] : null;
                          const coFromPrev = prevRow
                            ? getChangeoverTimeMins(
                                changeoverMatrix,
                                row.miniFactory,
                                row.lineName,
                                prevRow.productNumber,
                                row.productNumber,
                                row.defaultChangeoverMins || 20
                              )
                            : null;

                          return (
                            <tr
                              key={row.id}
                              className={`hover:bg-blue-50/30 dark:hover:bg-slate-800/50 transition-colors ${
                                row.isOverriddenByPlanner
                                  ? 'bg-amber-50/30 dark:bg-amber-950/20'
                                  : ''
                              }`}
                            >
                              {/* Column A: Line Name (Merged rowSpan per Line) */}
                              {isFirstInLine && (
                                <td
                                  rowSpan={group.rows.length}
                                  className="py-3 px-3 border-r border-slate-400 dark:border-slate-700 text-center align-middle font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white bg-slate-100/90 dark:bg-slate-900"
                                >
                                  <div className="space-y-1">
                                    <div>{group.lineName}</div>
                                    {selectedMiniFactory === 'ALL' && (
                                      <div className="text-[10px] font-mono text-slate-500">
                                        {group.miniFactory}
                                      </div>
                                    )}
                                  </div>
                                </td>
                              )}

                              {/* Column B: Product Number */}
                              <td className="py-2 px-2.5 border-r border-slate-300 dark:border-slate-700 text-center font-mono font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                                {row.productNumber}
                              </td>

                              {/* Column C: Product Name + Routing Mode Toggle + Changeover indicator */}
                              <td className="py-2 px-3 border-r border-slate-300 dark:border-slate-700 text-left font-medium text-slate-900 dark:text-slate-100">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold">{row.productName}</span>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {coFromPrev && coFromPrev.mins > 0 && totalPlannedForRow > 0 && (
                                      <span
                                        title={`Changeover from ${prevRow?.productName}: ${coFromPrev.mins} mins`}
                                        className="text-[10px] font-mono text-amber-700 dark:text-amber-400"
                                      >
                                        +{coFromPrev.mins}m CO
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      disabled={!canEditPlan}
                                      onClick={() =>
                                        handleUpdateRowField(
                                          row.id,
                                          'activeRoutingMode',
                                          row.activeRoutingMode === 'STD' ? 'ALT' : 'STD'
                                        )
                                      }
                                      title={
                                        canEditPlan
                                          ? 'Click to switch between STD Routing (7 operators) and Alt. Routing (4 operators)'
                                          : `Routing Mode: ${row.activeRoutingMode} (View-Only / Locked)`
                                      }
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border ${
                                        !canEditPlan ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'
                                      } ${
                                        row.activeRoutingMode === 'ALT'
                                          ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                                      }`}
                                    >
                                      {row.activeRoutingMode}
                                    </button>
                                  </div>
                                </div>
                              </td>

                              {/* Balance Production & Child Part Status */}
                              <td className="py-2 px-2 border-r border-slate-300 dark:border-slate-700 text-center font-mono">
                                <div className="flex flex-col items-center gap-0.5">
                                  <div className="flex items-center gap-1 text-[11px]">
                                    <span
                                      className="font-bold text-slate-800 dark:text-slate-200"
                                      title="Balance Production Qty"
                                    >
                                      Bal:{row.balanceProductionQty}
                                    </span>
                                    <span className="text-slate-400">/</span>
                                    <span
                                      className={`font-bold ${
                                        row.childPartStatus === 'COMPLETE_AVAILABLE'
                                          ? 'text-emerald-700 dark:text-emerald-400'
                                          : row.childPartStatus === 'PACKAGING_LIMIT'
                                          ? 'text-amber-700 dark:text-amber-400'
                                          : 'text-rose-700 dark:text-rose-400'
                                      }`}
                                      title={
                                        row.bottleneckChildPart
                                          ? `Max buildable by child parts: ${row.maxBuildableByChildPart} pcs (Bottleneck: ${row.bottleneckChildPart})`
                                          : `Max buildable by child parts: ${row.maxBuildableByChildPart} pcs`
                                      }
                                    >
                                      Max:{row.maxBuildableByChildPart}
                                    </span>
                                  </div>
                                  <span
                                    className={`text-[10px] font-sans font-semibold ${
                                      row.childPartStatus === 'COMPLETE_AVAILABLE'
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : row.childPartStatus === 'PACKAGING_LIMIT'
                                        ? 'text-amber-600 dark:text-amber-400'
                                        : 'text-rose-600 dark:text-rose-400'
                                    }`}
                                  >
                                    {row.childPartStatus === 'COMPLETE_AVAILABLE'
                                      ? 'Child Parts OK'
                                      : row.childPartStatus === 'PACKAGING_LIMIT'
                                      ? 'Pkg Constrained'
                                      : 'RM Partial'}
                                  </span>
                                </div>
                              </td>

                              {/* Column D: STD rout. per hr */}
                              <td className="py-1.5 px-1.5 border-r border-slate-300 dark:border-slate-700 text-center bg-sky-100/50 dark:bg-sky-950/30 font-mono font-bold">
                                <input
                                  type="number"
                                  min="1"
                                  readOnly={!canEditPlan}
                                  disabled={!canEditPlan}
                                  value={row.stdOutputPerHr}
                                  onChange={(e) =>
                                    handleUpdateRowField(
                                      row.id,
                                      'stdOutputPerHr',
                                      Math.max(1, Number(e.target.value))
                                    )
                                  }
                                  className={`w-12 text-center bg-transparent rounded py-0.5 font-mono font-bold text-slate-900 dark:text-slate-100 focus:outline-none ${
                                    canEditPlan
                                      ? 'hover:bg-white dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 focus:ring-1 focus:ring-blue-500'
                                      : 'cursor-default'
                                  }`}
                                />
                              </td>

                              {/* Column E: Alt. rout. per hr */}
                              <td className="py-1.5 px-1.5 border-r border-slate-300 dark:border-slate-700 text-center bg-sky-100/50 dark:bg-sky-950/30 font-mono font-bold">
                                <input
                                  type="number"
                                  min="1"
                                  readOnly={!canEditPlan}
                                  disabled={!canEditPlan}
                                  value={row.altOutputPerHr}
                                  onChange={(e) =>
                                    handleUpdateRowField(
                                      row.id,
                                      'altOutputPerHr',
                                      Math.max(1, Number(e.target.value))
                                    )
                                  }
                                  className={`w-12 text-center bg-transparent rounded py-0.5 font-mono font-bold text-slate-900 dark:text-slate-100 focus:outline-none ${
                                    canEditPlan
                                      ? 'hover:bg-white dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 focus:ring-1 focus:ring-blue-500'
                                      : 'cursor-default'
                                  }`}
                                />
                              </td>

                              {/* Column F: Std Pack size */}
                              <td className="py-1.5 px-1.5 border-r border-slate-400 dark:border-slate-700 text-center bg-sky-100/50 dark:bg-sky-950/30 font-mono font-bold">
                                <input
                                  type="number"
                                  min="1"
                                  readOnly={!canEditPlan}
                                  disabled={!canEditPlan}
                                  value={row.stdPackSize}
                                  onChange={(e) =>
                                    handleUpdateRowField(
                                      row.id,
                                      'stdPackSize',
                                      Math.max(1, Number(e.target.value))
                                    )
                                  }
                                  className={`w-14 text-center bg-transparent rounded py-0.5 font-mono font-bold text-slate-900 dark:text-slate-100 focus:outline-none ${
                                    canEditPlan
                                      ? 'hover:bg-white dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 focus:ring-1 focus:ring-blue-500'
                                      : 'cursor-default'
                                  }`}
                                />
                              </td>

                              {/* Columns G..L: Shift A, B, C per Date */}
                              {planDates.map((d) => {
                                const shifts = row.dayShifts[d.dateISO] || { A: 0, B: 0, C: 0 };
                                const sug = row.suggestedDayShifts?.[d.dateISO] || {
                                  A: 0,
                                  B: 0,
                                  C: 0
                                };

                                return (
                                  <React.Fragment key={d.dateISO}>
                                    {(['A', 'B', 'C'] as const).map((sh) => {
                                      const val = shifts[sh] || 0;
                                      const sugVal = sug[sh] || 0;
                                      const isCellOverridden = val !== sugVal;
                                      const revCellDiff = latestRevisionCellDiffMap.get(
                                        `${row.id}::${d.dateISO}::${sh}`
                                      );

                                      const isDatePassed = d.dateISO < '2026-11-09';
                                      const canEditThisDateCell = canEditPlan && !isDatePassed;

                                      return (
                                        <td
                                          key={sh}
                                          className={`py-1.5 px-1 border-r ${
                                            sh === 'C'
                                              ? 'border-slate-400 dark:border-slate-700'
                                              : 'border-slate-300 dark:border-slate-800'
                                          } text-center font-mono ${
                                            revCellDiff
                                              ? 'bg-indigo-100/80 dark:bg-indigo-950/60'
                                              : isCellOverridden
                                              ? 'bg-amber-100/70 dark:bg-amber-950/50'
                                              : val > 0
                                              ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                                              : ''
                                          }`}
                                        >
                                          <div className="flex flex-col items-center">
                                            <input
                                              type="number"
                                              min="0"
                                              readOnly={!canEditThisDateCell}
                                              disabled={!canEditThisDateCell}
                                              step={row.stdPackSize || 1}
                                              value={val === 0 ? '' : val}
                                              placeholder={canEditThisDateCell ? '' : '—'}
                                              title={
                                                isDatePassed
                                                  ? `Past Date Locked (${d.displayDate}): Cannot edit once date has passed`
                                                  : revCellDiff
                                                  ? `Revised in ${latestRevision?.revisionCode}: Was ${revCellDiff.previousValue} pcs → Now ${revCellDiff.newValue} pcs`
                                                  : isCellOverridden
                                                  ? `Planner Override: ${val} pcs (Suggested was ${sugVal} pcs)`
                                                  : `Shift ${sh} (${d.displayDate})`
                                              }
                                              onChange={(e) =>
                                                handleShiftQtyChange(
                                                  row.id,
                                                  d.dateISO,
                                                  sh,
                                                  e.target.value
                                                )
                                              }
                                              className={`w-14 text-center font-mono font-bold text-xs rounded py-1 focus:outline-none ${
                                                canEditThisDateCell
                                                  ? 'focus:ring-1 focus:ring-blue-500'
                                                  : 'cursor-default opacity-85'
                                              } ${
                                                val > 0
                                                  ? 'text-slate-900 dark:text-white bg-white/80 dark:bg-slate-800 border border-slate-300 dark:border-slate-700'
                                                  : 'text-slate-400 bg-transparent'
                                              }`}
                                            />
                                            {revCellDiff && (
                                              <span
                                                className="text-[9px] font-mono font-extrabold text-indigo-800 dark:text-indigo-300 leading-tight mt-0.5"
                                                title={`Changed in ${latestRevision?.revisionCode} from ${revCellDiff.previousValue} to ${revCellDiff.newValue}`}
                                              >
                                                Was:{revCellDiff.previousValue}
                                              </span>
                                            )}
                                          </div>
                                        </td>
                                      );
                                    })}
                                  </React.Fragment>
                                );
                              })}

                              {/* Total Planned Qty across displayed days */}
                              <td
                                className={`py-2 px-2 border-r border-slate-400 dark:border-slate-700 text-center font-mono font-extrabold ${
                                  exceedsChildPartLimit
                                    ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-200'
                                    : totalPlannedForRow > 0
                                    ? 'text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800/40'
                                    : 'text-slate-400'
                                }`}
                              >
                                <div>{totalPlannedForRow > 0 ? totalPlannedForRow : '-'}</div>
                                {exceedsChildPartLimit && (
                                  <div
                                    className="text-[9px] font-sans text-rose-600 dark:text-rose-300 font-bold"
                                    title={`Planned ${totalPlannedForRow} exceeds child part buildable limit ${row.maxBuildableByChildPart}`}
                                  >
                                    &gt;Child Cap!
                                  </div>
                                )}
                                {row.isOverriddenByPlanner && canEditPlan && (
                                  <button
                                    type="button"
                                    onClick={() => handleRevertRowToSuggested(row.id)}
                                    className="text-[9px] font-sans text-amber-700 dark:text-amber-300 underline cursor-pointer block mx-auto"
                                    title="Click to revert planner override to smart suggestion"
                                  >
                                    Revert
                                  </button>
                                )}
                              </td>

                              {/* Column S: Material Status & Remarks + Row Delete */}
                              <td className="py-1.5 px-2.5 text-left">
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    readOnly={!canEditPlan}
                                    disabled={!canEditPlan}
                                    value={row.materialStatusRemarks || ''}
                                    onChange={(e) =>
                                      handleUpdateRowField(
                                        row.id,
                                        'materialStatusRemarks',
                                        e.target.value
                                      )
                                    }
                                    placeholder={
                                      canEditPlan ? 'Add material status / remark...' : '—'
                                    }
                                    className={`w-full text-xs font-medium text-slate-800 dark:text-slate-200 bg-transparent rounded px-2 py-1 focus:outline-none ${
                                      canEditPlan
                                        ? 'hover:bg-white dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-800 border border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-blue-500'
                                        : 'cursor-default border border-transparent'
                                    }`}
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleOpenDrilldownForProductNumber(
                                        row.productNumber,
                                        row.miniFactory
                                      )
                                    }
                                    className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 text-[#1d446e] dark:text-blue-300 border border-slate-300 dark:border-slate-700 rounded transition cursor-pointer shrink-0 flex items-center gap-1"
                                    title="Open Production Deviation Code Drill-Down Modal (History, Change Logs & Predefined Reason)"
                                  >
                                    <History className="w-3 h-3" />
                                    <span>Dev Log</span>
                                  </button>
                                  {canEditPlan && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteProductRow(row.id)}
                                      className="p-1 text-slate-400 hover:text-rose-600 rounded transition cursor-pointer shrink-0"
                                      title="Remove product row"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* ==================================================================
              4. 1-PAGE SHOPFLOOR NOTICE BOARD PDF MODAL (A4 LANDSCAPE FF/LOG/001)
             ================================================================== */}
          {isNoticeBoardModalOpen && (
            <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
              {/* Dedicated @media print CSS so clicking Print/Save as PDF prints ONLY the 1-Page Shopfloor Notice Board on 1 A4 Landscape page */}
              <style>{`
                @media print {
                  @page {
                    size: A4 landscape;
                    margin: 5mm;
                  }
                  body * {
                    visibility: hidden !important;
                  }
                  #shopfloor-notice-board-printable,
                  #shopfloor-notice-board-printable * {
                    visibility: visible !important;
                  }
                  #shopfloor-notice-board-printable {
                    position: fixed !important;
                    left: 0 !important;
                    top: 0 !important;
                    width: 100% !important;
                    max-height: 100% !important;
                    margin: 0 !important;
                    padding: 4mm !important;
                    background: #ffffff !important;
                    color: #0f172a !important;
                    box-shadow: none !important;
                    border: 2px solid #0f172a !important;
                    overflow: visible !important;
                  }
                  .no-print-control {
                    display: none !important;
                  }
                }
              `}</style>

              <div className="bg-white dark:bg-slate-900 border-2 border-slate-400 dark:border-slate-700 rounded-xl shadow-2xl w-full max-w-7xl max-h-[94vh] flex flex-col overflow-hidden">
                {/* Modal Action Bar (Hidden in Print) */}
                <div className="no-print-control bg-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-700">
                  <div className="flex items-center gap-2.5">
                    <Printer className="w-5 h-5 text-emerald-400" />
                    <div>
                      <h3 className="text-sm font-black uppercase tracking-wide">
                        1-Page Shopfloor Notice Board PDF Preview ({activeMFMeta.docNo} ·{' '}
                        {latestRevision?.revisionCode || 'REV-01'})
                      </h3>
                      <p className="text-[11px] text-slate-300">
                        Formatted for single-page A4 Landscape printout to attach directly on the Shopfloor Notice Board
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wide shadow-xs transition cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Print / Save 1-Page PDF (A4 Landscape)</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadOnePageNoticeBoardSheet}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold transition cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download 1-Page Sheet (.html)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsNoticeBoardModalOpen(false)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                      <span>Close</span>
                    </button>
                  </div>
                </div>

                {/* Printable 1-Page A4 Landscape Notice Board Sheet */}
                <div className="p-4 overflow-y-auto flex-1 bg-slate-100 dark:bg-slate-950">
                  <div
                    id="shopfloor-notice-board-printable"
                    className="bg-white text-slate-900 border-2 border-slate-900 p-4 rounded shadow-sm mx-auto space-y-2.5"
                  >
                    {/* Top Notice Board Header */}
                    <div className="grid grid-cols-12 border-2 border-slate-900 bg-slate-50">
                      <div className="col-span-3 p-2.5 border-r-2 border-slate-900 flex flex-col justify-center">
                        <div className="text-xs font-black tracking-tight text-slate-900 uppercase">
                          PIERBURG INDIA PVT. LTD.
                        </div>
                        <div className="text-[11px] font-extrabold text-blue-700">
                          Niyojan 2.0 · {activeMFMeta.division}
                        </div>
                        <div className="text-[10px] text-slate-600 font-semibold">
                          Shopfloor Notice Board Controlled Copy
                        </div>
                      </div>

                      <div className="col-span-6 p-2.5 border-r-2 border-slate-900 flex flex-col items-center justify-center text-center">
                        <div className="text-base font-black uppercase tracking-wide text-slate-900">
                          {activeMFMeta.name} — SHOPFLOOR NOTICE BOARD
                        </div>
                        <div className="text-[11px] font-extrabold text-emerald-700 mt-0.5">
                          {isPlanReleased
                            ? `OFFICIAL SAVED & RELEASED SCHEDULE (${latestRevision?.revisionCode || 'REV-01'})`
                            : `DRAFT PREVIEW SCHEDULE (${nextRevisionCode})`}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-600">
                          Plan Horizon: 1-Day Firm + 2-Day Tentative · Plan Time: {activeMFMeta.planTime}
                        </div>
                      </div>

                      <div className="col-span-3 text-[11px] font-bold divide-y divide-slate-400">
                        <div className="px-2.5 py-1 flex items-center justify-between">
                          <span className="text-slate-600">Document No.:</span>
                          <span className="font-mono font-black">{activeMFMeta.docNo}</span>
                        </div>
                        <div className="px-2.5 py-1 flex items-center justify-between">
                          <span className="text-slate-600">Revision No.:</span>
                          <span className="font-mono font-black px-1.5 py-0.2 bg-amber-200 text-slate-900 rounded">
                            {latestRevision?.revisionCode || 'REV-01'}
                          </span>
                        </div>
                        <div className="px-2.5 py-1 flex items-center justify-between">
                          <span className="text-slate-600">Released At:</span>
                          <span className="font-mono text-[10px]">
                            {latestRevision?.releasedAt || activeMFMeta.revDate}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Revision Comment & Change Highlights Box for Shopfloor & Material Feeders */}
                    <div className="border border-slate-800 bg-amber-50/70 px-3 py-2 rounded text-[11px] space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-black uppercase text-slate-900">
                            Latest Revision Comment ({latestRevision?.revisionCode || 'REV-01'}):{' '}
                          </span>
                          <span className="font-bold text-slate-800">
                            {latestRevision?.comment ||
                              'Initial Daily Shift Production Plan released for shopfloor execution.'}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] font-bold text-slate-600">
                          Printed by: {roleDisplayName}
                        </span>
                      </div>

                      {latestRevision && latestRevision.changeDiffs.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-amber-300">
                          <span className="font-extrabold text-amber-950 text-[10px] uppercase">
                            What Changed in {latestRevision.revisionCode}:
                          </span>
                          {latestRevision.changeDiffs.map((diff, idx) => (
                            <span
                              key={`nb-diff-${idx}`}
                              className="px-1.5 py-0.5 rounded bg-white border border-amber-400 font-mono text-[10px] font-bold text-slate-900"
                            >
                              [{diff.lineName}] {diff.productNumber} ({diff.fieldLabel}):{' '}
                              <span className="text-slate-500">{diff.previousValue}</span> →{' '}
                              <span className="text-indigo-700 font-black">{diff.newValue}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Compact Single-Page Shift Production Table */}
                    <table className="w-full text-[10.5px] border-collapse border-2 border-slate-900">
                      <thead>
                        <tr className="bg-slate-200 text-slate-900 font-black border-b border-slate-800">
                          <th rowSpan={2} className="py-1 px-2 border border-slate-700 text-center">
                            Line
                          </th>
                          <th rowSpan={2} className="py-1 px-2 border border-slate-700 text-center">
                            Product No.
                          </th>
                          <th rowSpan={2} className="py-1 px-2 border border-slate-700 text-left">
                            Product Description &amp; Routing
                          </th>
                          <th rowSpan={2} className="py-1 px-1.5 border border-slate-700 text-center">
                            Bal / Max
                          </th>
                          <th rowSpan={2} className="py-1 px-1 border border-slate-700 text-center">
                            STD/h
                          </th>
                          <th rowSpan={2} className="py-1 px-1 border border-slate-700 text-center">
                            Alt/h
                          </th>
                          <th rowSpan={2} className="py-1 px-1 border border-slate-700 text-center">
                            Pack
                          </th>
                          {planDates.map((d, idx) => (
                            <th
                              key={`nb-hd-${d.dateISO}`}
                              colSpan={3}
                              className={`py-1 px-1.5 border border-slate-700 text-center ${
                                d.planHorizonType === 'FIRM' ? 'bg-blue-100' : 'bg-amber-100'
                              }`}
                            >
                              <div className="text-[9px] uppercase font-black">
                                {d.horizonLabel ||
                                  (idx === 0 ? 'Day 1 · Firm' : `Day ${idx + 1} · Tentative`)}
                              </div>
                              <div className="font-mono text-[10.5px]">
                                {d.displayDate} ({d.dayShort})
                              </div>
                            </th>
                          ))}
                          <th rowSpan={2} className="py-1 px-1.5 border border-slate-700 text-center">
                            Total Plan
                          </th>
                          <th rowSpan={2} className="py-1 px-2 border border-slate-700 text-left">
                            Material Status &amp; Remarks
                          </th>
                        </tr>
                        <tr className="bg-slate-100 text-slate-900 font-extrabold border-b-2 border-slate-900">
                          {planDates.map((d) => (
                            <React.Fragment key={`nb-sub-${d.dateISO}`}>
                              <th className="py-0.5 px-1 border border-slate-700 text-center w-10">
                                A
                              </th>
                              <th className="py-0.5 px-1 border border-slate-700 text-center w-10">
                                B
                              </th>
                              <th className="py-0.5 px-1 border border-slate-700 text-center w-10">
                                C
                              </th>
                            </React.Fragment>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {groupedPlanLines.map((grp) =>
                          grp.rows.map((row, rIdx) => {
                            const rowTotal = planDates.reduce((acc, d) => {
                              const s = row.dayShifts[d.dateISO] || { A: 0, B: 0, C: 0 };
                              return acc + (s.A || 0) + (s.B || 0) + (s.C || 0);
                            }, 0);
                            return (
                              <tr key={`nb-row-${row.id}`} className="border-b border-slate-400">
                                {rIdx === 0 && (
                                  <td
                                    rowSpan={grp.rows.length}
                                    className="py-1 px-2 border border-slate-700 text-center font-black bg-slate-100 align-middle"
                                  >
                                    <div>{grp.lineName}</div>
                                    <div className="text-[9px] font-mono text-slate-600">
                                      {grp.miniFactory}
                                    </div>
                                  </td>
                                )}
                                <td className="py-1 px-1.5 border border-slate-600 font-mono font-bold text-center whitespace-nowrap">
                                  {row.productNumber}
                                </td>
                                <td className="py-1 px-2 border border-slate-600 font-semibold">
                                  <span>{row.productName}</span>{' '}
                                  <span className="text-[9px] font-mono px-1 py-0.2 bg-slate-200 rounded font-bold">
                                    {row.activeRoutingMode}
                                  </span>
                                </td>
                                <td className="py-1 px-1 border border-slate-600 font-mono text-center text-[10px]">
                                  {row.balanceProductionQty}/{row.maxBuildableByChildPart}
                                </td>
                                <td className="py-1 px-1 border border-slate-600 font-mono text-center">
                                  {row.stdOutputPerHr}
                                </td>
                                <td className="py-1 px-1 border border-slate-600 font-mono text-center">
                                  {row.altOutputPerHr}
                                </td>
                                <td className="py-1 px-1 border border-slate-600 font-mono text-center">
                                  {row.stdPackSize}
                                </td>
                                {planDates.map((d) => {
                                  const shifts = row.dayShifts[d.dateISO] || { A: 0, B: 0, C: 0 };
                                  return (
                                    <React.Fragment key={`nb-cell-${row.id}-${d.dateISO}`}>
                                      {(['A', 'B', 'C'] as const).map((sh) => {
                                        const val = shifts[sh] || 0;
                                        const diff = latestRevisionCellDiffMap.get(
                                          `${row.id}::${d.dateISO}::${sh}`
                                        );
                                        return (
                                          <td
                                            key={sh}
                                            className={`py-1 px-1 border border-slate-600 font-mono text-center font-bold ${
                                              diff
                                                ? 'bg-amber-200/80'
                                                : val > 0
                                                ? 'bg-emerald-50'
                                                : ''
                                            }`}
                                          >
                                            <div>{val > 0 ? val : '—'}</div>
                                            {diff && (
                                              <div className="text-[8px] text-amber-900">
                                                Was:{diff.previousValue}
                                              </div>
                                            )}
                                          </td>
                                        );
                                      })}
                                    </React.Fragment>
                                  );
                                })}
                                <td className="py-1 px-1.5 border border-slate-700 font-mono font-black text-center bg-slate-100">
                                  {rowTotal > 0 ? rowTotal : '—'}
                                </td>
                                <td className="py-1 px-2 border border-slate-600 text-[9.5px]">
                                  {row.materialStatusRemarks || '—'}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>

                    {/* Bottom Shopfloor Sign-Off Strip */}
                    <div className="grid grid-cols-4 gap-3 pt-2 border-t-2 border-slate-900 text-[10px]">
                      <div className="border border-slate-500 p-2 rounded">
                        <div className="font-bold text-slate-600 uppercase">
                          1. Prepared &amp; Released By
                        </div>
                        <div className="mt-3 font-black text-slate-900">
                          Demand Planner ({latestRevision?.revisionCode || 'REV-01'})
                        </div>
                      </div>
                      <div className="border border-slate-500 p-2 rounded">
                        <div className="font-bold text-slate-600 uppercase">
                          2. Material Feeding Verified By
                        </div>
                        <div className="mt-3 font-black text-slate-900">
                          Supply Planner &amp; Warehouse
                        </div>
                      </div>
                      <div className="border border-slate-500 p-2 rounded">
                        <div className="font-bold text-slate-600 uppercase">
                          3. Shopfloor Execution Approved By
                        </div>
                        <div className="mt-3 font-black text-slate-900">
                          Production Manager / Shift In-Charge
                        </div>
                      </div>
                      <div className="border border-slate-500 p-2 rounded">
                        <div className="font-bold text-slate-600 uppercase">
                          4. Shopfloor Notice Board Control
                        </div>
                        <div className="mt-3 font-black text-emerald-800">
                          Attach Printout to Line Notice Board
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          TAB 2: PLAN VS ACTUAL (SAP MB51 REPORT) & DEVIATION CODE LOGGING
         ==================================================================== */}
      {activeTab === 'plan_vs_actual' && (
        <div className="space-y-4">
          {/* Header & Controls */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Plan vs Actual (Niyojan 2.0 MB51 Movement 101) &amp; Deviation Log
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>
                  Auto-Linked to 2.4 Niyojan 2.0 MB51 Movements ({mb51FgReceiptCount} Mvt 101 Receipts)
                </span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                value={pvaDateFilter}
                onChange={(e) => setPvaDateFilter(e.target.value)}
                className="px-3 py-2 text-xs font-bold border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
              >
                <option value="ALL">All Dates</option>
                {planDates.map((d) => (
                  <option key={d.dateISO} value={d.dateISO}>
                    {d.displayDate} ({d.dayShort} ·{' '}
                    {d.planHorizonType === 'FIRM' ? 'Firm' : 'Tentative'})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setPvaOnlyDeviations(!pvaOnlyDeviations)}
                className={`px-3 py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  pvaOnlyDeviations
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                }`}
              >
                {pvaOnlyDeviations ? 'Showing Only Deviations' : 'Filter Deviations Only'}
              </button>

              <button
                type="button"
                onClick={handleSyncPlanVsActualFromPlanAndSAP}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs transition cursor-pointer"
                title="Re-sync Actual Production directly from already-uploaded 2.4 Niyojan 2.0 MB51 Movements (Movement 101)"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh from 2.4 Niyojan 2.0 MB51 (101)</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPvaCSV}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" />
                <span>Export Deviation Report CSV</span>
              </button>
            </div>
          </div>

          {/* KPI Summary Strip */}
          {(() => {
            const totalPlan = filteredPvaList.reduce((s, i) => s + i.totalPlannedQty, 0);
            const totalActual = filteredPvaList.reduce((s, i) => s + i.sapActualTotalQty, 0);
            const netVariance = totalActual - totalPlan;
            const achievement =
              totalPlan > 0 ? Math.round((totalActual / totalPlan) * 100) : 100;
            const deviationRows = filteredPvaList.filter(
              (i) => i.sapActualTotalQty !== i.totalPlannedQty
            );
            const uncodedDeviations = deviationRows.filter((i) => !i.deviationCode);

            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Planned Production ({selectedMiniFactory})
                  </div>
                  <div className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-1">
                    {totalPlan.toLocaleString()} <span className="text-xs font-normal">pcs</span>
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Niyojan 2.0 MB51 Actual Receipt (Mvt 101)
                  </div>
                  <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                    {totalActual.toLocaleString()} <span className="text-xs font-normal">pcs</span>
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Plan Achievement &amp; Net Deviation
                  </div>
                  <div className="flex items-baseline gap-2 mt-1 font-mono">
                    <span className="text-2xl font-black text-blue-600 dark:text-blue-400">
                      {achievement}%
                    </span>
                    <span
                      className={`text-sm font-bold ${
                        netVariance < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      ({netVariance > 0 ? `+${netVariance}` : netVariance} pcs)
                    </span>
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Deviations Logged
                  </div>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400">
                      {deviationRows.length} <span className="text-xs font-sans">batches</span>
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      {uncodedDeviations.length > 0
                        ? `${uncodedDeviations.length} need code`
                        : '100% coded'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Plan vs Actual & Deviation Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-950 border-b border-slate-300 dark:border-slate-800 text-slate-800 dark:text-slate-200 font-extrabold">
                    <th className="py-3 px-3 border-r border-slate-300 dark:border-slate-800 text-left">
                      MF / Line
                    </th>
                    <th className="py-3 px-2.5 border-r border-slate-300 dark:border-slate-800 text-center">
                      Date
                    </th>
                    <th className="py-3 px-3 border-r border-slate-300 dark:border-slate-800 text-left">
                      Product Number &amp; Name
                    </th>
                    <th className="py-3 px-2.5 border-r border-slate-300 dark:border-slate-800 text-center bg-slate-200/50 dark:bg-slate-900">
                      Planned (A/B/C)
                    </th>
                    <th className="py-3 px-2.5 border-r border-slate-300 dark:border-slate-800 text-center bg-slate-200/80 dark:bg-slate-900">
                      Total Plan
                    </th>
                    <th className="py-3 px-2.5 border-r border-slate-300 dark:border-slate-800 text-center bg-emerald-50/60 dark:bg-emerald-950/30">
                      Niyojan 2.0 101 Actual (A / B / C)
                    </th>
                    <th className="py-3 px-2.5 border-r border-slate-300 dark:border-slate-800 text-center bg-emerald-100/60 dark:bg-emerald-950/50">
                      Niyojan 2.0 Total (101)
                    </th>
                    <th className="py-3 px-2.5 border-r border-slate-300 dark:border-slate-800 text-center">
                      Deviation
                    </th>
                    <th className="py-3 px-3 border-r border-slate-300 dark:border-slate-800 text-left min-w-[210px]">
                      Deviation Code (Mandatory if Dev ≠ 0)
                    </th>
                    <th className="py-3 px-3 text-left min-w-[260px]">
                      Deviation Remark &amp; Corrective Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredPvaList.map((item) => {
                    const deviation = item.sapActualTotalQty - item.totalPlannedQty;
                    const hasDeviation = deviation !== 0;
                    const achPct =
                      item.totalPlannedQty > 0
                        ? Math.round((item.sapActualTotalQty / item.totalPlannedQty) * 100)
                        : 100;

                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          deviation < 0
                            ? 'bg-rose-50/30 dark:bg-rose-950/20 hover:bg-rose-50/50'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <td className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 font-bold">
                          <div className="text-slate-900 dark:text-white">{item.lineName}</div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {item.miniFactory} · Doc {item.sapMaterialDocNo || '5001928101'}
                          </div>
                        </td>

                        <td className="py-2.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-center font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.planDate}
                        </td>

                        <td className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800">
                          <div className="font-mono font-bold text-slate-900 dark:text-white">
                            {item.productNumber}
                          </div>
                          <div className="text-slate-600 dark:text-slate-400">
                            {item.productName}
                          </div>
                        </td>

                        <td className="py-2.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-center font-mono text-slate-600 dark:text-slate-400">
                          {item.plannedShiftA} / {item.plannedShiftB} / {item.plannedShiftC}
                        </td>

                        <td className="py-2.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-center font-mono font-extrabold text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-900/50">
                          {item.totalPlannedQty}
                        </td>

                        {/* Editable SAP Shift Actuals */}
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-center font-mono">
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min="0"
                              disabled={!canEditPva}
                              value={item.sapActualShiftA}
                              onChange={(e) =>
                                handleUpdatePvaItem(
                                  item.id,
                                  'sapActualShiftA',
                                  Math.max(0, Number(e.target.value))
                                )
                              }
                              className="w-12 text-center bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded py-0.5 text-xs font-bold disabled:opacity-60"
                              title="Actual Shift A"
                            />
                            <input
                              type="number"
                              min="0"
                              disabled={!canEditPva}
                              value={item.sapActualShiftB}
                              onChange={(e) =>
                                handleUpdatePvaItem(
                                  item.id,
                                  'sapActualShiftB',
                                  Math.max(0, Number(e.target.value))
                                )
                              }
                              className="w-12 text-center bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded py-0.5 text-xs font-bold disabled:opacity-60"
                              title="Actual Shift B"
                            />
                            <input
                              type="number"
                              min="0"
                              disabled={!canEditPva}
                              value={item.sapActualShiftC}
                              onChange={(e) =>
                                handleUpdatePvaItem(
                                  item.id,
                                  'sapActualShiftC',
                                  Math.max(0, Number(e.target.value))
                                )
                              }
                              className="w-12 text-center bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded py-0.5 text-xs font-bold disabled:opacity-60"
                              title="Actual Shift C"
                            />
                          </div>
                        </td>

                        {/* Editable Total SAP 101 Actual */}
                        <td className="py-2 px-2.5 border-r border-slate-200 dark:border-slate-800 text-center font-mono bg-emerald-50/40 dark:bg-emerald-950/20">
                          <input
                            type="number"
                            min="0"
                            disabled={!canEditPva}
                            value={item.sapActualTotalQty}
                            onChange={(e) =>
                              handleUpdatePvaItem(
                                item.id,
                                'sapActualTotalQty',
                                Math.max(0, Number(e.target.value))
                              )
                            }
                            className="w-16 text-center bg-white dark:bg-slate-800 border border-emerald-400 dark:border-emerald-700 rounded py-1 text-xs font-extrabold text-emerald-900 dark:text-emerald-300 disabled:opacity-60"
                          />
                        </td>

                        {/* Variance & Achievement % */}
                        <td className="py-2.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-center font-mono">
                          <div
                            className={`font-extrabold ${
                              deviation < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : deviation > 0
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {deviation > 0 ? `+${deviation}` : deviation} pcs
                          </div>
                          <div className="text-[10px] text-slate-500">{achPct}% Ach</div>
                        </td>

                        {/* Deviation Code Cell (Click to open Deviation Drill-Down Modal: History, Change Logs & Predefined Reason) */}
                        <td
                          onClick={() => setDrilldownPvaItemId(item.id)}
                          title="Click to open Production Deviation Code Drill-Down Modal (Record History, Change Logs & Predefined Reason List)"
                          className="py-2 px-2.5 border-r border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-blue-50/70 dark:hover:bg-blue-950/30 transition group"
                        >
                          <div className="flex flex-col items-start gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDrilldownPvaItemId(item.id);
                              }}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold border flex items-center justify-between gap-1.5 cursor-pointer transition group-hover:ring-1 group-hover:ring-[#1d446e] ${
                                hasDeviation && !item.deviationCode
                                  ? 'bg-rose-50 dark:bg-rose-950/80 border-rose-400 text-rose-800 dark:text-rose-200'
                                  : item.deviationCode
                                  ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-400 text-amber-900 dark:text-amber-200'
                                  : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
                              }`}
                            >
                              <span className="truncate">
                                {item.deviationCode
                                  ? PRODUCTION_DEVIATION_CODES.find(
                                      (c) => c.code === item.deviationCode
                                    )?.label || item.deviationCode
                                  : hasDeviation
                                  ? 'Select Deviation Code...'
                                  : 'ON_TARGET · On Target'}
                              </span>
                              <History className="w-3.5 h-3.5 shrink-0 opacity-75 group-hover:opacity-100" />
                            </button>
                            <div className="w-full flex items-center justify-between text-[10px] text-slate-500 px-0.5">
                              <span>
                                {item.deviationCode
                                  ? PRODUCTION_DEVIATION_CODES.find(
                                      (c) => c.code === item.deviationCode
                                    )?.category || 'Deviation'
                                  : 'Shift Execution'}
                              </span>
                              <span className="font-mono font-bold text-[#1d446e] dark:text-blue-400 underline">
                                History &amp; Logs
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Deviation Remark & Corrective Action */}
                        <td className="py-2 px-3 space-y-1">
                          <input
                            type="text"
                            disabled={!canEditPva}
                            value={item.deviationRemark}
                            onChange={(e) =>
                              handleUpdatePvaItem(item.id, 'deviationRemark', e.target.value)
                            }
                            placeholder={
                              hasDeviation
                                ? 'Enter mandatory deviation root-cause remark...'
                                : 'Add remark...'
                            }
                            className={`w-full px-2.5 py-1 rounded text-xs border focus:outline-none disabled:opacity-60 ${
                              hasDeviation && !item.deviationRemark
                                ? 'border-rose-400 bg-rose-50/40 dark:bg-rose-950/40'
                                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800'
                            }`}
                          />
                          <input
                            type="text"
                            disabled={!canEditPva}
                            value={item.correctiveAction || ''}
                            onChange={(e) =>
                              handleUpdatePvaItem(item.id, 'correctiveAction', e.target.value)
                            }
                            placeholder="Corrective / recovery action..."
                            className="w-full px-2.5 py-1 rounded text-[11px] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 focus:outline-none disabled:opacity-60"
                          />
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

      {/* ====================================================================
          TAB 3: CHANGEOVER MATRIX & MASTER DATA UPLOAD TEMPLATES
         ==================================================================== */}
      {activeTab === 'changeover_master' && (
        <div className="space-y-4">
          {/* Master Data Upload & Download Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Card 1: Changeover Matrix Master Template */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ArrowRightLeft className="w-4 h-4 text-slate-600" />
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    1. Changeover Matrix Master (CA03)
                  </h3>
                </div>
                {!canEditMaster && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-300">
                    <Lock className="w-3 h-3" /> Display Only
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadChangeoverTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Download Template (.xlsx)</span>
                </button>
                {canEditMaster && (
                  <>
                    <button
                      type="button"
                      onClick={() => matrixFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Excel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddRuleOpen(!isAddRuleOpen)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Rule</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Card 2: Production Routing, Std Pack Size & Balance Master Template */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-slate-600" />
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    2. Production Routing &amp; Std Pack Size Master
                  </h3>
                </div>
                {!canEditMaster && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-300">
                    <Lock className="w-3 h-3" /> Display Only
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadRoutingMasterTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Download Template (.xlsx)</span>
                </button>
                {canEditMaster && (
                  <button
                    type="button"
                    onClick={() => routingFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Excel</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Add Changeover Rule Form */}
          {isAddRuleOpen && (
            <form
              onSubmit={handleAddChangeoverRule}
              className="bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 rounded-xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                  Add New Changeover Matrix Rule
                </h4>
                <button
                  type="button"
                  onClick={() => setIsAddRuleOpen(false)}
                  className="text-xs text-slate-500"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-7 gap-3">
                <div>
                  <label className="block text-[11px] font-bold mb-1">Mini-Factory</label>
                  <input
                    type="text"
                    required
                    value={newRule.miniFactory}
                    onChange={(e) => setNewRule({ ...newRule, miniFactory: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">Line Name</label>
                  <input
                    type="text"
                    required
                    value={newRule.lineName}
                    onChange={(e) => setNewRule({ ...newRule, lineName: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">From Product No.</label>
                  <input
                    type="text"
                    required
                    placeholder="7.09160.05.0"
                    value={newRule.fromProductNumber}
                    onChange={(e) =>
                      setNewRule({ ...newRule, fromProductNumber: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">To Product No.</label>
                  <input
                    type="text"
                    required
                    placeholder="7.09160.06.0"
                    value={newRule.toProductNumber}
                    onChange={(e) =>
                      setNewRule({ ...newRule, toProductNumber: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">Changeover (Mins)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={newRule.changeoverTimeMins}
                    onChange={(e) =>
                      setNewRule({
                        ...newRule,
                        changeoverTimeMins: Number(e.target.value)
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">Setup Category</label>
                  <select
                    value={newRule.setupCategory}
                    onChange={(e) =>
                      setNewRule({
                        ...newRule,
                        setupCategory: e.target.value as SetupChangeoverCategory
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-bold"
                  >
                    <option value="MINOR_VARIANT">MINOR_VARIANT (≤15m)</option>
                    <option value="SAME_FAMILY">SAME_FAMILY (16-30m)</option>
                    <option value="MAJOR_FIXTURE">MAJOR_FIXTURE (&gt;30m)</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded cursor-pointer"
                  >
                    Add Rule
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Interactive 2D Changeover Matrix Grid per Line */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Line Changeover Matrix Grid (From Part × To Part in Minutes)
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                {availableLines.map((ln) => (
                  <button
                    key={ln}
                    type="button"
                    onClick={() => setSelectedMatrixLine(ln)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      selectedMatrixLine === ln
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {ln}
                  </button>
                ))}
              </div>
            </div>

            {(() => {
              const activeLineName = availableLines.includes(selectedMatrixLine)
                ? selectedMatrixLine
                : availableLines[0] || 'Cooler';
              const lineProducts = planRows.filter(
                (r) =>
                  (selectedMiniFactory === 'ALL' || r.miniFactory === selectedMiniFactory) &&
                  r.lineName === activeLineName
              );

              if (lineProducts.length === 0) return null;

              return (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-950 border-b border-slate-300 dark:border-slate-800">
                        <th className="py-2.5 px-3 border-r border-slate-300 dark:border-slate-800 text-left font-extrabold">
                          From \ To ({activeLineName})
                        </th>
                        {lineProducts.map((toProd) => (
                          <th
                            key={toProd.id}
                            className="py-2 px-2 border-r border-slate-300 dark:border-slate-800 text-center font-mono min-w-[96px]"
                          >
                            <div className="font-bold text-slate-900 dark:text-white">
                              {toProd.productName}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {toProd.productNumber}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {lineProducts.map((fromProd) => (
                        <tr key={fromProd.id}>
                          <td className="py-2 px-3 border-r border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-semibold whitespace-nowrap">
                            <div className="text-slate-900 dark:text-white">
                              {fromProd.productName}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500">
                              {fromProd.productNumber}
                            </div>
                          </td>
                          {lineProducts.map((toProd) => {
                            if (fromProd.productNumber === toProd.productNumber) {
                              return (
                                <td
                                  key={toProd.id}
                                  className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-center bg-slate-100 dark:bg-slate-900 text-slate-400 font-mono"
                                >
                                  —
                                </td>
                              );
                            }
                            const co = getChangeoverTimeMins(
                              changeoverMatrix,
                              fromProd.miniFactory,
                              fromProd.lineName,
                              fromProd.productNumber,
                              toProd.productNumber,
                              fromProd.defaultChangeoverMins || 20
                            );
                            return (
                              <td
                                key={toProd.id}
                                className={`py-1.5 px-1.5 border-r border-slate-200 dark:border-slate-800 text-center font-mono ${
                                  co.mins <= 15
                                    ? 'bg-emerald-50/60 dark:bg-emerald-950/30'
                                    : co.mins <= 25
                                    ? 'bg-amber-50/60 dark:bg-amber-950/30'
                                    : 'bg-rose-50/60 dark:bg-rose-950/30'
                                }`}
                              >
                                <div className="inline-flex items-center gap-0.5">
                                  <input
                                    type="number"
                                    min="0"
                                    disabled={!canEditMaster}
                                    value={co.mins}
                                    onChange={(e) =>
                                      handleUpsertMatrixCell(
                                        fromProd.miniFactory,
                                        fromProd.lineName,
                                        fromProd,
                                        toProd,
                                        Number(e.target.value)
                                      )
                                    }
                                    className="w-12 text-center bg-white/90 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded py-0.5 font-mono font-bold text-xs disabled:opacity-60"
                                  />
                                  <span className="text-[10px] text-slate-500">m</span>
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ====================================================================
          DEVIATION CODE DRILL-DOWN MODAL (PRODUCTION HISTORY, CHANGE LOGS & PREDEFINED REASONS)
         ==================================================================== */}
      <DeviationDrilldownModal
        isOpen={Boolean(activeDrilldownPvaItem)}
        onClose={() => setDrilldownPvaItemId(null)}
        mode="PRODUCTION"
        userRole={currentRole}
        canEdit={canEditPva}
        productionPvaItem={activeDrilldownPvaItem}
        allProductionPvaList={liveReconciledPvaList}
        mb51List={mb51List}
        productionRevisionLogs={revisionHistory}
        onSaveDeviation={handleSaveProductionDeviationModal}
      />
    </div>
  );
};
