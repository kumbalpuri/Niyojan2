import React, { useState, useMemo, useEffect } from 'react';
import {
  BOMItem,
  VendorBuyerItem,
  WeekDefinition,
  MonthlyPlanItem,
  MB51TransactionItem,
  StockReportItem,
  VendorDeliverySchedule,
  VendorDeliveryScheduleChangeLog,
  MondayReviewActionItem,
  PartCommunicationLogEntry,
  LineCapacityMasterItem
} from '../../types';
import {
  AlertTriangle,
  Search,
  Boxes,
  Truck,
  FileCheck2,
  History,
  MessageSquare,
  Plus,
  Factory,
  UserCheck,
  Building2,
  ArrowRight,
  CheckCircle2,
  Clock,
  X,
  FileSpreadsheet,
  Sparkles,
  Wrench,
  Edit3,
  Table2,
  BookOpen,
  LayoutList
} from 'lucide-react';

interface PartShortageRootCauseAnalysisViewProps {
  boms: BOMItem[];
  vendorBuyers: VendorBuyerItem[];
  weeks: WeekDefinition[];
  monthlyPlans: MonthlyPlanItem[];
  mb51List: MB51TransactionItem[];
  stockList: StockReportItem[];
  vendorDeliverySchedules: VendorDeliverySchedule[];
  onUpdateVendorDeliverySchedules?: (schedules: VendorDeliverySchedule[]) => void;
  deliveryScheduleChangeLogs: VendorDeliveryScheduleChangeLog[];
  onUpdateDeliveryScheduleChangeLogs?: (logs: VendorDeliveryScheduleChangeLog[]) => void;
  mondayReviewActions?: MondayReviewActionItem[];
  partCommunicationLogs: PartCommunicationLogEntry[];
  onUpdatePartCommunicationLogs: (logs: PartCommunicationLogEntry[]) => void;
  lineCapacityMaster?: LineCapacityMasterItem[];
  selectedMonth: string;
  openingStockDate?: string;
  initialPartNumber?: string | null;
  isModal?: boolean;
  onCloseModal?: () => void;
  globalSearchTerm?: string;
}

export interface ComputedPartShortageDossier {
  componentCode: string;
  componentDescription: string;
  category: 'RM' | 'PM';
  uom: string;
  miniFactories: string[];
  lines: string[];
  parentFGs: {
    fgCode: string;
    fgDescription: string;
    bomQty: number;
    miniFactory: string;
    line: string;
    weekGrossTarget: number;
  }[];
  vendorCode: string;
  vendorName: string;
  buyerName: string;
  leadTimeDays: number;

  // 1. Opening Stock (MB52)
  openingUnrestrictedStock: number;
  openingQualityStock: number;
  totalOpeningStock: number;
  safetyStock: number;
  storageLocation: string;
  openingStockDate: string;

  // 2. Gross Requirement
  weeklyGrossRequirement: number;
  monthlyGrossRequirement: number;

  // 3. Schedule Given by Buyer (POs)
  buyerSchedules: VendorDeliverySchedule[];
  totalBuyerScheduledQty: number;

  // 4. Actual Receipt (SAP MB51 Mvt 101)
  actualReceipts: MB51TransactionItem[];
  totalActualReceiptQty: number;

  // Variances
  receiptVsScheduleVariance: number; // Actual Receipt - Buyer Scheduled Qty
  netSupplyBalance: number; // Opening Stock + Actual Receipt - Weekly Gross Req
  projectedBalanceWithSchedule: number; // Opening Stock + Max(Buyer Schedule, Actual Receipt) - Weekly Gross Req

  // 5. Schedule Revisions & Communication Logs
  scheduleRevisions: VendorDeliveryScheduleChangeLog[];
  revisionCount: number;
  communicationLogs: PartCommunicationLogEntry[];
  mondayActions: MondayReviewActionItem[];
  totalCommunicationsCount: number;

  // Health & Root Cause
  isProblemPart: boolean;
  severity: 'CRITICAL_SHORTAGE' | 'SCHEDULE_REVISED_AT_RISK' | 'STABLE';
  primaryRootCause: string;
  recommendedCorrectiveAction: string;
}

export const PartShortageRootCauseAnalysisView: React.FC<
  PartShortageRootCauseAnalysisViewProps
> = ({
  boms = [],
  vendorBuyers = [],
  weeks = [],
  monthlyPlans = [],
  mb51List = [],
  stockList = [],
  vendorDeliverySchedules = [],
  onUpdateVendorDeliverySchedules,
  deliveryScheduleChangeLogs = [],
  onUpdateDeliveryScheduleChangeLogs,
  mondayReviewActions = [],
  partCommunicationLogs = [],
  onUpdatePartCommunicationLogs,
  lineCapacityMaster = [],
  selectedMonth,
  openingStockDate = '2026-08-08',
  initialPartNumber = null,
  isModal = false,
  onCloseModal,
  globalSearchTerm = ''
}) => {
  const [selectedMiniFactory, setSelectedMiniFactory] = useState<string>('ALL');
  const [filterMode, setFilterMode] = useState<'PROBLEM_ONLY' | 'ALL_PARTS'>('ALL_PARTS');
  const [localSearch, setLocalSearch] = useState<string>('');
  const [selectedComponentCode, setSelectedComponentCode] = useState<string>('');
  // Presentation format: Default to TABULAR format as requested by user, with toggle for Theory and Both
  const [presentationMode, setPresentationMode] = useState<'TABULAR' | 'THEORY' | 'BOTH'>('TABULAR');

  // State for adding a new Communication Log / Corrective Action
  const [isAddCommOpen, setIsAddCommOpen] = useState<boolean>(false);
  const [newComm, setNewComm] = useState<{
    channel: PartCommunicationLogEntry['channel'];
    author: string;
    subject: string;
    message: string;
    rootCauseCategory: string;
    correctiveAction: string;
    status: PartCommunicationLogEntry['status'];
  }>({
    channel: 'SUPPLIER_CALL',
    author: 'Amit Patel (Buyer)',
    subject: '',
    message: '',
    rootCauseCategory: 'VENDOR_MACHINE_BREAKDOWN',
    correctiveAction: '',
    status: 'IN_PROGRESS'
  });

  // State for recording a new Buyer Schedule Revision
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [revisionForm, setRevisionForm] = useState<{
    expectedDeliveryDate: string;
    promisedQty: number;
    deliveryStatus: VendorDeliverySchedule['deliveryStatus'];
    reasonForChange: string;
    changedBy: string;
  }>({
    expectedDeliveryDate: '',
    promisedQty: 0,
    deliveryStatus: 'CONFIRMED_ON_TRACK',
    reasonForChange: '',
    changedBy: 'Amit Patel (Buyer)'
  });

  // Map FG -> MiniFactory & Line from LineCapacityMaster + BOM
  const fgLineMap = useMemo(() => {
    const map = new Map<string, { miniFactory: string; line: string }>();
    lineCapacityMaster.forEach((it) => {
      map.set(it.partNo, { miniFactory: it.miniFactory || 'MF1', line: it.line || 'Line-1' });
    });
    boms.forEach((b) => {
      if (!map.has(b.fgCode)) {
        const mf = b.miniFactory?.startsWith('MF')
          ? b.miniFactory
          : b.miniFactory?.includes('Pump')
          ? 'MF1'
          : b.miniFactory?.includes('Valve')
          ? 'MF3'
          : 'MF1';
        map.set(b.fgCode, { miniFactory: mf, line: b.line || 'Line-1' });
      }
    });
    return map;
  }, [lineCapacityMaster, boms]);

  // Extract all distinct Mini-Factories dynamically
  const availableMiniFactories = useMemo(() => {
    const set = new Set<string>(['MF1', 'MF2', 'MF3', 'MF4']);
    lineCapacityMaster.forEach((it) => {
      if (it.miniFactory && it.miniFactory.trim()) set.add(it.miniFactory.trim());
    });
    return Array.from(set).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    );
  }, [lineCapacityMaster]);

  // Active Week for the selected month
  const activeWeek = useMemo(() => {
    const monthWeeks = weeks
      .filter((w) => w.month === selectedMonth)
      .sort((a, b) => a.weekNo - b.weekNo);
    return monthWeeks.find((w) => w.weekNo === 2) || monthWeeks[0];
  }, [weeks, selectedMonth]);

  // Build comprehensive dossier for every RM/PM component
  const partDossiers: ComputedPartShortageDossier[] = useMemo(() => {
    const compMap = new Map<
      string,
      {
        componentCode: string;
        componentDescription: string;
        category: 'RM' | 'PM';
        uom: string;
        parentFGs: ComputedPartShortageDossier['parentFGs'];
      }
    >();

    const monthPlans = monthlyPlans.filter((p) => p.month === selectedMonth);

    boms.forEach((bom) => {
      const fgMeta = fgLineMap.get(bom.fgCode) || { miniFactory: 'MF1', line: 'Line-1' };
      const plan = monthPlans.find((p) => p.fgCode === bom.fgCode);
      const weekTarget =
        plan && activeWeek
          ? plan.weeklyBreakdown[activeWeek.id] || Math.round(plan.monthlyTarget / 4)
          : 450;

      const existing = compMap.get(bom.componentCode);
      if (existing) {
        if (!existing.parentFGs.some((f) => f.fgCode === bom.fgCode)) {
          existing.parentFGs.push({
            fgCode: bom.fgCode,
            fgDescription: bom.fgDescription,
            bomQty: bom.qty,
            miniFactory: fgMeta.miniFactory,
            line: fgMeta.line,
            weekGrossTarget: weekTarget
          });
        }
      } else {
        compMap.set(bom.componentCode, {
          componentCode: bom.componentCode,
          componentDescription: bom.componentDescription,
          category: bom.category || 'RM',
          uom: bom.uom || 'PC',
          parentFGs: [
            {
              fgCode: bom.fgCode,
              fgDescription: bom.fgDescription,
              bomQty: bom.qty,
              miniFactory: fgMeta.miniFactory,
              line: fgMeta.line,
              weekGrossTarget: weekTarget
            }
          ]
        });
      }
    });

    const list: ComputedPartShortageDossier[] = [];

    compMap.forEach((comp) => {
      const mfs = Array.from(new Set(comp.parentFGs.map((f) => f.miniFactory)));
      const lines = Array.from(new Set(comp.parentFGs.map((f) => f.line)));

      // Vendor & Buyer lookup
      const vb = vendorBuyers.find((v) =>
        v.suppliedComponents.includes(comp.componentCode)
      );
      const vendorCode = vb?.vendorCode || 'V-1001';
      const vendorName = vb?.vendorName || 'Assigned Tier-1 Supplier';
      const buyerName = vb?.buyerName || 'Supply Planner';
      const leadTimeDays = vb?.leadTimeDays || 7;

      // 1. Opening Stock from MB52
      const stockRecords = stockList.filter(
        (s) => s.partNumber === comp.componentCode && !s.isPreviousUpload
      );
      const primaryStock = stockRecords[0];
      const openingUnrestrictedStock = stockRecords.reduce(
        (sum, s) => sum + (s.unrestrictedStock || 0),
        0
      );
      const openingQualityStock = stockRecords.reduce(
        (sum, s) => sum + (s.inQualityInsp || 0),
        0
      );
      const totalOpeningStock = openingUnrestrictedStock + openingQualityStock;
      const safetyStock = primaryStock?.safetyStock || 250;
      const storageLocation = primaryStock?.storageLocation || 'RM01';
      const stockDate =
        primaryStock?.stockDate || primaryStock?.uploadDate || openingStockDate;

      // 2. Gross Requirement
      const weeklyGrossRequirement = Math.round(
        comp.parentFGs.reduce((sum, f) => sum + f.weekGrossTarget * f.bomQty, 0)
      );
      const monthlyGrossRequirement = weeklyGrossRequirement * 4;

      // 3. Buyer Schedules (POs)
      const buyerSchedules = vendorDeliverySchedules.filter(
        (s) => s.componentCode === comp.componentCode
      );
      const totalBuyerScheduledQty = buyerSchedules.reduce(
        (sum, s) => sum + (s.promisedQty || 0),
        0
      );

      // 4. Actual Receipts (MB51 Movement 101)
      const actualReceipts = mb51List.filter(
        (tx) => tx.partNumber === comp.componentCode && tx.movementType === '101'
      );
      const totalActualReceiptQty = actualReceipts.reduce(
        (sum, tx) => sum + (tx.quantity || 0),
        0
      );

      // Variances
      const receiptVsScheduleVariance = totalActualReceiptQty - totalBuyerScheduledQty;
      const netSupplyBalance =
        totalOpeningStock + totalActualReceiptQty - weeklyGrossRequirement;
      const projectedBalanceWithSchedule =
        totalOpeningStock +
        Math.max(totalBuyerScheduledQty, totalActualReceiptQty) -
        weeklyGrossRequirement;

      // 5. Schedule Revisions & Communication Logs
      const scheduleRevisions = deliveryScheduleChangeLogs.filter(
        (log) => log.componentCode === comp.componentCode
      );
      const revisionCount = scheduleRevisions.length;

      const communicationLogs = partCommunicationLogs.filter(
        (c) =>
          c.partNumber === comp.componentCode ||
          comp.parentFGs.some((f) => f.fgCode === c.partNumber)
      );
      const mondayActions = mondayReviewActions.filter(
        (a) =>
          a.componentCode === comp.componentCode ||
          comp.parentFGs.some((f) => f.fgCode === a.fgCode)
      );
      const totalCommunicationsCount =
        communicationLogs.length + mondayActions.length;

      const hasDelayedSchedule = buyerSchedules.some(
        (s) =>
          s.deliveryStatus === 'DELAYED_AT_RISK' ||
          s.deliveryStatus === 'PARTIAL_PROMISE' ||
          s.deliveryStatus === 'CRITICAL_NO_PO'
      );

      const isShortage = netSupplyBalance < 0 || totalOpeningStock < weeklyGrossRequirement;
      const isProblemPart =
        netSupplyBalance < 0 ||
        revisionCount > 0 ||
        hasDelayedSchedule ||
        receiptVsScheduleVariance < 0;

      const severity: ComputedPartShortageDossier['severity'] =
        netSupplyBalance < 0 && (hasDelayedSchedule || receiptVsScheduleVariance < 0)
          ? 'CRITICAL_SHORTAGE'
          : isProblemPart || isShortage
          ? 'SCHEDULE_REVISED_AT_RISK'
          : 'STABLE';

      // Root cause synthesis
      let primaryRootCause =
        'Material supply is stable; opening stock and buyer schedules cover active production requirements.';
      let recommendedCorrectiveAction =
        'Continue standard GRN monitoring against weekly buyer schedule.';

      if (communicationLogs.length > 0 && communicationLogs[0].rootCauseCategory) {
        const latestComm = communicationLogs[communicationLogs.length - 1];
        primaryRootCause = `${latestComm.rootCauseCategory.replace(/_/g, ' ')}: ${latestComm.message}`;
        recommendedCorrectiveAction =
          latestComm.correctiveAction ||
          'Expedite vendor lot and align line shift schedule in Monday Review Cockpit.';
      } else if (scheduleRevisions.length > 0) {
        const latestRev = scheduleRevisions[scheduleRevisions.length - 1];
        primaryRootCause = `Schedule revised ${revisionCount} time(s) (${latestRev.fieldChanged}): ${latestRev.reasonForChange}`;
        recommendedCorrectiveAction =
          'Lock supplier recovery commitment and evaluate Sunday working shift on impacted line.';
      } else if (netSupplyBalance < 0) {
        primaryRootCause = `Opening stock (${totalOpeningStock.toLocaleString()} ${comp.uom}) + actual receipt (${totalActualReceiptQty.toLocaleString()} ${comp.uom}) is short by ${Math.abs(netSupplyBalance).toLocaleString()} ${comp.uom} against requirement (${weeklyGrossRequirement.toLocaleString()} ${comp.uom}).`;
        recommendedCorrectiveAction =
          'Issue expedite PO call-off with buyer and track gate entry in SAP MB51.';
      }

      list.push({
        componentCode: comp.componentCode,
        componentDescription: comp.componentDescription,
        category: comp.category,
        uom: comp.uom,
        miniFactories: mfs,
        lines,
        parentFGs: comp.parentFGs,
        vendorCode,
        vendorName,
        buyerName,
        leadTimeDays,
        openingUnrestrictedStock,
        openingQualityStock,
        totalOpeningStock,
        safetyStock,
        storageLocation,
        openingStockDate: stockDate,
        weeklyGrossRequirement,
        monthlyGrossRequirement,
        buyerSchedules,
        totalBuyerScheduledQty,
        actualReceipts,
        totalActualReceiptQty,
        receiptVsScheduleVariance,
        netSupplyBalance,
        projectedBalanceWithSchedule,
        scheduleRevisions,
        revisionCount,
        communicationLogs,
        mondayActions,
        totalCommunicationsCount,
        isProblemPart,
        severity,
        primaryRootCause,
        recommendedCorrectiveAction
      });
    });

    // Sort: CRITICAL_SHORTAGE first, then by revisionCount desc, then netSupplyBalance asc
    return list.sort((a, b) => {
      const score = (s: ComputedPartShortageDossier['severity']) =>
        s === 'CRITICAL_SHORTAGE' ? 3 : s === 'SCHEDULE_REVISED_AT_RISK' ? 2 : 1;
      if (score(b.severity) !== score(a.severity)) {
        return score(b.severity) - score(a.severity);
      }
      if (b.revisionCount !== a.revisionCount) {
        return b.revisionCount - a.revisionCount;
      }
      return a.netSupplyBalance - b.netSupplyBalance;
    });
  }, [
    boms,
    vendorBuyers,
    monthlyPlans,
    selectedMonth,
    activeWeek,
    fgLineMap,
    stockList,
    openingStockDate,
    vendorDeliverySchedules,
    mb51List,
    deliveryScheduleChangeLogs,
    partCommunicationLogs,
    mondayReviewActions
  ]);

  // Resolve initialPartNumber (can be either a componentCode OR a parent fgCode!)
  useEffect(() => {
    if (initialPartNumber) {
      const directMatch = partDossiers.find(
        (d) => d.componentCode === initialPartNumber
      );
      if (directMatch) {
        setSelectedComponentCode(directMatch.componentCode);
        return;
      }
      // Check if initialPartNumber is a Parent FG code
      const fgMatch = partDossiers.find((d) =>
        d.parentFGs.some((f) => f.fgCode === initialPartNumber)
      );
      if (fgMatch) {
        setSelectedComponentCode(fgMatch.componentCode);
        return;
      }
    }
    if (!selectedComponentCode && partDossiers.length > 0) {
      setSelectedComponentCode(partDossiers[0].componentCode);
    }
  }, [initialPartNumber, partDossiers, selectedComponentCode]);

  const effectiveSearch = (localSearch || globalSearchTerm).trim().toLowerCase();

  const filteredDossiers = useMemo(() => {
    return partDossiers.filter((d) => {
      if (
        selectedMiniFactory !== 'ALL' &&
        !d.miniFactories.includes(selectedMiniFactory)
      ) {
        return false;
      }
      if (filterMode === 'PROBLEM_ONLY' && !d.isProblemPart) {
        return false;
      }
      if (effectiveSearch) {
        const matchComp = d.componentCode.toLowerCase().includes(effectiveSearch);
        const matchDesc = d.componentDescription.toLowerCase().includes(effectiveSearch);
        const matchBuyer = d.buyerName.toLowerCase().includes(effectiveSearch);
        const matchVendor = d.vendorName.toLowerCase().includes(effectiveSearch);
        const matchFG = d.parentFGs.some(
          (f) =>
            f.fgCode.toLowerCase().includes(effectiveSearch) ||
            f.fgDescription.toLowerCase().includes(effectiveSearch)
        );
        if (!matchComp && !matchDesc && !matchBuyer && !matchVendor && !matchFG) {
          return false;
        }
      }
      return true;
    });
  }, [partDossiers, selectedMiniFactory, filterMode, effectiveSearch]);

  const activeDossier = useMemo(() => {
    return (
      partDossiers.find((d) => d.componentCode === selectedComponentCode) ||
      filteredDossiers[0] ||
      partDossiers[0]
    );
  }, [partDossiers, filteredDossiers, selectedComponentCode]);

  // Handler to add a new Communication Log & Corrective Action
  const handleAddCommunicationLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDossier || !newComm.subject.trim() || !newComm.message.trim()) return;

    const now = new Date();
    const formattedTime = now.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const created: PartCommunicationLogEntry = {
      id: `comm-${Date.now()}`,
      partNumber: activeDossier.componentCode,
      partDescription: activeDossier.componentDescription,
      relatedFgCode: activeDossier.parentFGs[0]?.fgCode,
      vendorName: activeDossier.vendorName,
      buyerName: activeDossier.buyerName,
      timestamp: formattedTime,
      channel: newComm.channel,
      author: newComm.author.trim() || activeDossier.buyerName,
      subject: newComm.subject.trim(),
      message: newComm.message.trim(),
      rootCauseCategory: newComm.rootCauseCategory,
      correctiveAction: newComm.correctiveAction.trim(),
      status: newComm.status
    };

    onUpdatePartCommunicationLogs([...partCommunicationLogs, created]);
    setNewComm({
      ...newComm,
      subject: '',
      message: '',
      correctiveAction: ''
    });
    setIsAddCommOpen(false);
  };

  // Handler to save a schedule revision on a Buyer PO Schedule
  const handleSaveScheduleRevision = (sched: VendorDeliverySchedule) => {
    if (!revisionForm.reasonForChange.trim()) return;
    if (onUpdateVendorDeliverySchedules) {
      const updatedSchedules = vendorDeliverySchedules.map((s) =>
        s.id === sched.id
          ? {
              ...s,
              expectedDeliveryDate:
                revisionForm.expectedDeliveryDate || s.expectedDeliveryDate,
              promisedQty: Number(revisionForm.promisedQty) || s.promisedQty,
              deliveryStatus: revisionForm.deliveryStatus
            }
          : s
      );
      onUpdateVendorDeliverySchedules(updatedSchedules);
    }

    if (onUpdateDeliveryScheduleChangeLogs && activeDossier) {
      const revNum = activeDossier.revisionCount + 1;
      const nowStr = new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

      const newLog: VendorDeliveryScheduleChangeLog = {
        id: `log-rev-${Date.now()}`,
        scheduleId: sched.id,
        poNumber: sched.poNumber,
        componentCode: sched.componentCode,
        componentDescription: activeDossier.componentDescription,
        vendorName: sched.vendorName,
        changedBy: revisionForm.changedBy || activeDossier.buyerName,
        changedAt: nowStr,
        fieldChanged: `Schedule Revision #${revNum} (Date / Qty / Status)`,
        oldValue: `${sched.promisedQty.toLocaleString()} pcs on ${sched.expectedDeliveryDate} [${sched.deliveryStatus}]`,
        newValue: `${Number(revisionForm.promisedQty).toLocaleString()} pcs on ${revisionForm.expectedDeliveryDate} [${revisionForm.deliveryStatus}]`,
        reasonForChange: revisionForm.reasonForChange.trim()
      };
      onUpdateDeliveryScheduleChangeLogs([...deliveryScheduleChangeLogs, newLog]);
    }

    setEditingScheduleId(null);
  };

  const body = (
    <div className="space-y-5 text-slate-900">
      {/* 1. Top Header Banner */}
      <div className="bg-slate-900 text-white rounded-xl p-5 border border-slate-800 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
            Part Material Shortage Root-Cause &amp; Schedule Revisions
          </h1>
        </div>

        {isModal && onCloseModal && (
          <button
            type="button"
            onClick={onCloseModal}
            className="p-2 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white border border-slate-700 transition cursor-pointer self-start"
            title="Close Analysis Modal"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* 2. Filter Bar: Mini-Factory Filter (>3 MFs), Problem Filter & Search */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Dynamic Mini-Factory Filter */}
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
            <span className="text-xs font-bold text-slate-600 px-2 flex items-center gap-1">
              <Factory className="w-3.5 h-3.5 text-slate-500" />
              Mini-Factory:
            </span>
            <button
              type="button"
              onClick={() => setSelectedMiniFactory('ALL')}
              className={`px-2.5 py-1 rounded-md text-xs font-extrabold transition cursor-pointer ${
                selectedMiniFactory === 'ALL'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              All ({availableMiniFactories.length} MFs)
            </button>
            {availableMiniFactories.map((mf) => (
              <button
                key={mf}
                type="button"
                onClick={() => setSelectedMiniFactory(mf)}
                className={`px-2.5 py-1 rounded-md text-xs font-extrabold transition cursor-pointer ${
                  selectedMiniFactory === mf
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                {mf}
              </button>
            ))}
          </div>

          {/* Filter Mode: All vs Problem Parts */}
          <div className="inline-flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setFilterMode('ALL_PARTS')}
              className={`px-2.5 py-1 rounded-md font-bold transition cursor-pointer ${
                filterMode === 'ALL_PARTS'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Parts ({partDossiers.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('PROBLEM_ONLY')}
              className={`px-2.5 py-1 rounded-md font-bold transition cursor-pointer ${
                filterMode === 'PROBLEM_ONLY'
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Problem / Revised Only ({partDossiers.filter((d) => d.isProblemPart).length})
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search Part No., FG Code, Buyer, Vendor..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* 3. Master Overview Table: Select Any Part to Inspect Full Root-Cause Dossier */}
      <div className="bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
        <div className="px-4 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-extrabold uppercase tracking-wider">
              Part Shortage, Schedule vs. Actual Receipt &amp; Revision Summary Matrix (Click Any Row for Deep-Dive)
            </span>
          </div>
          <span className="text-[11px] text-slate-300 font-mono">
            Showing {filteredDossiers.length} Part(s)
          </span>
        </div>

        <div className="overflow-x-auto max-h-72">
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-100 border-b-2 border-slate-300 text-slate-800 font-extrabold text-[11px] uppercase tracking-wider">
                <th className="py-2.5 px-3 text-left">Part No. &amp; Description</th>
                <th className="py-2.5 px-3 text-left">Impacted MF / Line &amp; FG</th>
                <th className="py-2.5 px-3 text-left">Buyer &amp; Vendor</th>
                <th className="py-2.5 px-3 text-right bg-teal-50/70">1. Opening Stock</th>
                <th className="py-2.5 px-3 text-right">Weekly Req</th>
                <th className="py-2.5 px-3 text-right bg-blue-50/70">2. Buyer Schedule</th>
                <th className="py-2.5 px-3 text-right bg-emerald-50/70">3. Actual Receipt</th>
                <th className="py-2.5 px-3 text-center bg-amber-50/80">4. Revisions</th>
                <th className="py-2.5 px-3 text-center bg-purple-50/70">5. Comm. Logs</th>
                <th className="py-2.5 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredDossiers.map((d) => {
                const isSelected = activeDossier?.componentCode === d.componentCode;
                return (
                  <tr
                    key={d.componentCode}
                    onClick={() => setSelectedComponentCode(d.componentCode)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-blue-50/90 ring-2 ring-inset ring-blue-600 font-semibold'
                        : d.severity === 'CRITICAL_SHORTAGE'
                        ? 'bg-rose-50/40 hover:bg-rose-50/80'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 px-3">
                      <div className="font-mono font-extrabold text-slate-900 flex items-center gap-1.5">
                        <span>{d.componentCode}</span>
                        <span className="px-1.5 py-0.2 rounded text-[10px] bg-slate-200 text-slate-700">
                          {d.uom}
                        </span>
                      </div>
                      <div className="text-slate-600 text-[11px] truncate max-w-[200px]">
                        {d.componentDescription}
                      </div>
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap items-center gap-1">
                        {d.miniFactories.map((mf) => (
                          <span
                            key={mf}
                            className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-slate-800 text-white"
                          >
                            {mf}
                          </span>
                        ))}
                        {d.lines.map((ln) => (
                          <span
                            key={ln}
                            className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-slate-200 text-slate-800"
                          >
                            {ln}
                          </span>
                        ))}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5 truncate max-w-[180px]">
                        FG: {d.parentFGs.map((f) => f.fgCode).join(', ')}
                      </div>
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-800 text-[11px]">{d.buyerName}</div>
                      <div className="text-[10px] text-slate-500 truncate max-w-[160px]">
                        {d.vendorName}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 text-right font-mono font-bold text-teal-900 bg-teal-50/30">
                      {d.totalOpeningStock.toLocaleString()}
                      <div className="text-[10px] text-slate-400 font-normal">
                        as of {d.openingStockDate}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800">
                      {d.weeklyGrossRequirement.toLocaleString()}
                    </td>

                    <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-900 bg-blue-50/30">
                      {d.totalBuyerScheduledQty.toLocaleString()}
                      <div className="text-[10px] text-slate-500 font-normal">
                        {d.buyerSchedules.length} PO(s)
                      </div>
                    </td>

                    <td className="py-2.5 px-3 text-right font-mono font-bold bg-emerald-50/30">
                      <span
                        className={
                          d.receiptVsScheduleVariance < 0
                            ? 'text-rose-700'
                            : 'text-emerald-800'
                        }
                      >
                        {d.totalActualReceiptQty.toLocaleString()}
                      </span>
                      <div className="text-[10px] font-mono">
                        {d.receiptVsScheduleVariance < 0 ? (
                          <span className="text-rose-600 font-bold">
                            {d.receiptVsScheduleVariance.toLocaleString()} vs Sched
                          </span>
                        ) : (
                          <span className="text-emerald-600">On Target</span>
                        )}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 text-center font-mono bg-amber-50/40">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-extrabold ${
                          d.revisionCount >= 2
                            ? 'bg-rose-600 text-white'
                            : d.revisionCount === 1
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        <History className="w-3 h-3" />
                        {d.revisionCount} Rev
                      </span>
                    </td>

                    <td className="py-2.5 px-3 text-center font-mono bg-purple-50/30">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-900 border border-purple-300">
                        <MessageSquare className="w-3 h-3" />
                        {d.totalCommunicationsCount}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 text-center">
                      {d.severity === 'CRITICAL_SHORTAGE' ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-rose-600 text-white">
                          Critical Problem
                        </span>
                      ) : d.severity === 'SCHEDULE_REVISED_AT_RISK' ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-amber-500 text-slate-950">
                          Revised / Watch
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-100 text-emerald-800">
                          Stable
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

      {/* 4. Deep-Dive Dossier for Selected Part */}
      {activeDossier && (
        <div className="space-y-5">
          {/* Selected Part Title Banner */}
          <div className="bg-white rounded-xl border-2 border-blue-600 p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded bg-blue-600 text-white font-mono text-xs font-black">
                  ACTIVE ROOT-CAUSE DOSSIER
                </span>
                <span className="font-mono text-base sm:text-lg font-black text-slate-900">
                  {activeDossier.componentCode}
                </span>
                <span className="text-base sm:text-lg font-extrabold text-slate-800">
                  — {activeDossier.componentDescription}
                </span>
                <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-slate-100 text-slate-700 border border-slate-300">
                  {activeDossier.category} • {activeDossier.uom}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1">
                <span className="flex items-center gap-1">
                  <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                  <strong>Buyer:</strong> {activeDossier.buyerName}
                </span>
                <span className="flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-amber-600" />
                  <strong>Vendor:</strong> {activeDossier.vendorName} ({activeDossier.vendorCode} • {activeDossier.leadTimeDays}d LT)
                </span>
                <span className="flex items-center gap-1">
                  <Factory className="w-3.5 h-3.5 text-rose-600" />
                  <strong>Impacted Parent FG(s):</strong>{' '}
                  {activeDossier.parentFGs
                    .map((f) => `${f.fgCode} (${f.fgDescription} on ${f.miniFactory} ${f.line})`)
                    .join(' | ')}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {/* Presentation Format Switcher: Tabular (Default), Theory, Both */}
              <div className="inline-flex items-center bg-slate-100 p-1 rounded-lg border border-slate-300 text-xs shadow-2xs">
                <button
                  type="button"
                  onClick={() => setPresentationMode('TABULAR')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-bold transition cursor-pointer ${
                    presentationMode === 'TABULAR'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'
                  }`}
                  title="Show root-cause analysis in structured Tabular format (Default)"
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span>Tabular Format (Default)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPresentationMode('THEORY')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-bold transition cursor-pointer ${
                    presentationMode === 'THEORY'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'
                  }`}
                  title="Show narrative theory and diagnostic explanations"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Theory &amp; Narrative</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPresentationMode('BOTH')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-bold transition cursor-pointer ${
                    presentationMode === 'BOTH'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'
                  }`}
                  title="Show both Tabular data tables and Theory narrative side-by-side"
                >
                  <LayoutList className="w-3.5 h-3.5" />
                  <span>Both Formats</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsAddCommOpen(!isAddCommOpen)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Communication / Action</span>
              </button>
            </div>
          </div>

          {/* 5 Core KPI Cards: Opening Stock | Buyer Schedule | Actual Receipt | Schedule Revisions | Communication Logs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {/* Card 1: Opening Stock */}
            <div className="bg-white rounded-xl border border-teal-300 p-4 shadow-2xs space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-teal-800 uppercase">
                <span>1. Opening Stock (MB52)</span>
                <Boxes className="w-4 h-4 text-teal-600" />
              </div>
              <div className="text-2xl font-mono font-black text-slate-900">
                {activeDossier.totalOpeningStock.toLocaleString()}{' '}
                <span className="text-xs font-normal text-slate-500">{activeDossier.uom}</span>
              </div>
              <div className="text-[11px] text-slate-600 space-y-0.5 font-mono">
                <div>Unrestricted: {activeDossier.openingUnrestrictedStock.toLocaleString()}</div>
                <div>Quality Insp: {activeDossier.openingQualityStock.toLocaleString()}</div>
                <div className="text-teal-700 font-bold">
                  Baseline Date: {activeDossier.openingStockDate} ({activeDossier.storageLocation})
                </div>
              </div>
            </div>

            {/* Card 2: Buyer Schedule */}
            <div className="bg-white rounded-xl border border-blue-300 p-4 shadow-2xs space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-blue-800 uppercase">
                <span>2. Buyer Schedule Qty</span>
                <Truck className="w-4 h-4 text-blue-600" />
              </div>
              <div className="text-2xl font-mono font-black text-blue-900">
                {activeDossier.totalBuyerScheduledQty.toLocaleString()}{' '}
                <span className="text-xs font-normal text-slate-500">{activeDossier.uom}</span>
              </div>
              <div className="text-[11px] text-slate-600 space-y-0.5">
                <div>
                  Across <strong>{activeDossier.buyerSchedules.length}</strong> active PO schedule(s)
                </div>
                <div>
                  Weekly Gross Req:{' '}
                  <strong className="font-mono text-slate-900">
                    {activeDossier.weeklyGrossRequirement.toLocaleString()} {activeDossier.uom}
                  </strong>
                </div>
              </div>
            </div>

            {/* Card 3: Actual Receipt (SAP MB51) */}
            <div className="bg-white rounded-xl border border-emerald-300 p-4 shadow-2xs space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-800 uppercase">
                <span>3. Actual Receipt (MB51)</span>
                <FileCheck2 className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-mono font-black text-emerald-900">
                {activeDossier.totalActualReceiptQty.toLocaleString()}{' '}
                <span className="text-xs font-normal text-slate-500">{activeDossier.uom}</span>
              </div>
              <div className="text-[11px] space-y-0.5 font-mono">
                <div>{activeDossier.actualReceipts.length} Mvt 101 GRN batch(es)</div>
                <div
                  className={
                    activeDossier.receiptVsScheduleVariance < 0
                      ? 'text-rose-600 font-extrabold'
                      : 'text-emerald-700 font-bold'
                  }
                >
                  Variance vs Buyer Sched:{' '}
                  {activeDossier.receiptVsScheduleVariance > 0 ? '+' : ''}
                  {activeDossier.receiptVsScheduleVariance.toLocaleString()} {activeDossier.uom}
                </div>
              </div>
            </div>

            {/* Card 4: Schedule Revisions Count */}
            <div className="bg-white rounded-xl border border-amber-300 p-4 shadow-2xs space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-amber-900 uppercase">
                <span>4. Schedule Revisions</span>
                <History className="w-4 h-4 text-amber-600" />
              </div>
              <div className="flex items-baseline gap-2">
                <span
                  className={`text-2xl font-mono font-black ${
                    activeDossier.revisionCount >= 2 ? 'text-rose-600' : 'text-amber-700'
                  }`}
                >
                  {activeDossier.revisionCount}
                </span>
                <span className="text-xs font-bold text-slate-600">Time(s) Revised</span>
              </div>
              <div className="text-[11px] text-slate-600">
                {activeDossier.revisionCount > 0
                  ? `Latest: ${activeDossier.scheduleRevisions[activeDossier.scheduleRevisions.length - 1]?.changedAt}`
                  : 'No schedule revisions logged yet'}
              </div>
            </div>

            {/* Card 5: Communication Logs Count */}
            <div className="bg-white rounded-xl border border-purple-300 p-4 shadow-2xs space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-purple-900 uppercase">
                <span>5. Communication Log</span>
                <MessageSquare className="w-4 h-4 text-purple-600" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-mono font-black text-purple-900">
                  {activeDossier.totalCommunicationsCount}
                </span>
                <span className="text-xs font-bold text-slate-600">Logged Entries</span>
              </div>
              <div className="text-[11px] text-slate-600">
                {activeDossier.communicationLogs.length} Buyer/Vendor logs •{' '}
                {activeDossier.mondayActions.length} Cockpit actions
              </div>
            </div>
          </div>

          {/* 5-Parameter Root-Cause & Corrective Action: Tabular (Default) or Theory Narrative */}
          {(presentationMode === 'TABULAR' || presentationMode === 'BOTH') && (
            <div className="bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Table2 className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-extrabold uppercase tracking-wider">
                    Tabular Root-Cause Analysis Matrix for {activeDossier.componentCode} (Default View)
                  </span>
                </div>
                <span className="text-[11px] font-mono text-slate-300 bg-slate-800 px-2 py-0.5 rounded">
                  Status: {activeDossier.severity.replace(/_/g, ' ')}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b-2 border-slate-300 text-slate-800 font-extrabold text-[11px] uppercase tracking-wider">
                      <th className="py-2.5 px-3 text-left w-48">Root-Cause Parameter</th>
                      <th className="py-2.5 px-3 text-left w-36">SAP Source</th>
                      <th className="py-2.5 px-3 text-right w-36">Recorded Value</th>
                      <th className="py-2.5 px-3 text-center w-28">Status / Gap</th>
                      <th className="py-2.5 px-3 text-left">Root-Cause Diagnostic &amp; Impact Analysis</th>
                      <th className="py-2.5 px-3 text-left w-72">Corrective Action Taken / Required</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {/* Row 1: Opening Stock */}
                    <tr className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-bold text-slate-900 flex items-center gap-1.5">
                        <Boxes className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        <span>1. Opening Stock</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                        SAP MB52 ({activeDossier.storageLocation})
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-teal-900">
                        {activeDossier.totalOpeningStock.toLocaleString()} {activeDossier.uom}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {activeDossier.totalOpeningStock >= activeDossier.weeklyGrossRequirement ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            Adequate
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                            Short by {(activeDossier.weeklyGrossRequirement - activeDossier.totalOpeningStock).toLocaleString()}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        Unrestricted: <strong>{activeDossier.openingUnrestrictedStock.toLocaleString()}</strong>, Quality Insp: <strong>{activeDossier.openingQualityStock.toLocaleString()}</strong>. Weekly demand is <strong>{activeDossier.weeklyGrossRequirement.toLocaleString()} {activeDossier.uom}</strong>. Opening buffer was insufficient to cover week alone.
                      </td>
                      <td className="py-2.5 px-3 text-slate-800 font-medium">
                        Immediate inspection release for {activeDossier.openingQualityStock.toLocaleString()} quality stock; align line daily feeding schedule.
                      </td>
                    </tr>

                    {/* Row 2: Schedule Given by Buyer */}
                    <tr className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-bold text-slate-900 flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>2. Schedule Given by Buyer</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                        PO Delivery Schedules ({activeDossier.buyerSchedules.length} POs)
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-900">
                        {activeDossier.totalBuyerScheduledQty.toLocaleString()} {activeDossier.uom}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {activeDossier.totalBuyerScheduledQty >= activeDossier.weeklyGrossRequirement ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            PO Full Coverage
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                            PO Under-Promised
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        Buyer <strong>{activeDossier.buyerName}</strong> scheduled {activeDossier.totalBuyerScheduledQty.toLocaleString()} {activeDossier.uom} with <strong>{activeDossier.vendorName}</strong>. Required: {activeDossier.weeklyGrossRequirement.toLocaleString()} {activeDossier.uom}.
                      </td>
                      <td className="py-2.5 px-3 text-slate-800 font-medium">
                        Buyer expedited dispatch dates; issuance of additional PO balance where required.
                      </td>
                    </tr>

                    {/* Row 3: Actual Quantity Received */}
                    <tr className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-bold text-slate-900 flex items-center gap-1.5">
                        <FileCheck2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>3. Actual Quantity Received</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                        SAP MB51 Mvt 101 GRN
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-900">
                        {activeDossier.totalActualReceiptQty.toLocaleString()} {activeDossier.uom}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {activeDossier.receiptVsScheduleVariance < 0 ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-black bg-rose-600 text-white">
                            Shortfall ({activeDossier.receiptVsScheduleVariance.toLocaleString()})
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            Receipt On Track
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {activeDossier.actualReceipts.length} physical GRN batches posted. Actual receipt is{' '}
                        <strong>{Math.abs(activeDossier.receiptVsScheduleVariance).toLocaleString()} {activeDossier.uom} behind</strong> buyer schedule commitment.
                      </td>
                      <td className="py-2.5 px-3 text-slate-800 font-medium">
                        Security gate-in expedited tracking; direct vendor lot dispatch via dedicated vehicle.
                      </td>
                    </tr>

                    {/* Row 4: Schedule Revisions */}
                    <tr className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-bold text-slate-900 flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>4. Schedule Revisions</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                        Buyer Change Log Audit
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-900">
                        {activeDossier.revisionCount} Revision(s)
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-black ${
                            activeDossier.revisionCount >= 2
                              ? 'bg-rose-600 text-white'
                              : activeDossier.revisionCount === 1
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {activeDossier.revisionCount >= 2
                            ? 'High Churn'
                            : activeDossier.revisionCount === 1
                            ? 'Single Revision'
                            : 'No Revision'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {activeDossier.revisionCount > 0 ? (
                          <span>
                            Delivery commitments revised {activeDossier.revisionCount} time(s). Latest revision on{' '}
                            <strong>{activeDossier.scheduleRevisions[activeDossier.scheduleRevisions.length - 1]?.changedAt}</strong>{' '}
                            by {activeDossier.scheduleRevisions[activeDossier.scheduleRevisions.length - 1]?.changedBy}:{' '}
                            <em>{activeDossier.scheduleRevisions[activeDossier.scheduleRevisions.length - 1]?.reasonForChange}</em>
                          </span>
                        ) : (
                          <span>Original delivery schedule maintained without date pushback.</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800 font-medium">
                        Freeze schedule baseline; enforce supplier OTIF penalties and re-evaluate safety stock setting.
                      </td>
                    </tr>

                    {/* Row 5: Communication Log & Action */}
                    <tr className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-bold text-slate-900 flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                        <span>5. Communication Log</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                        Buyer-Vendor &amp; Cockpit Log
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-purple-900">
                        {activeDossier.totalCommunicationsCount} Logged Entries
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-900 border border-purple-300">
                          {activeDossier.communicationLogs.filter((c) => c.status === 'RESOLVED').length} Resolved / {activeDossier.totalCommunicationsCount} Total
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {activeDossier.communicationLogs.length > 0 ? (
                          <span>
                            Latest discussion:{' '}
                            <strong>{activeDossier.communicationLogs[activeDossier.communicationLogs.length - 1].subject}</strong>{' '}
                            ({activeDossier.communicationLogs[activeDossier.communicationLogs.length - 1].timestamp}).{' '}
                            {activeDossier.communicationLogs[activeDossier.communicationLogs.length - 1].message}
                          </span>
                        ) : (
                          <span>No critical communication escalation logged.</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-emerald-800 font-semibold bg-emerald-50/30">
                        {activeDossier.recommendedCorrectiveAction}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Theory & Narrative Root-Cause Diagnostic Banner (Shown in Theory and Both modes) */}
          {(presentationMode === 'THEORY' || presentationMode === 'BOTH') && (
            <div className="bg-amber-50/95 border-2 border-amber-300 rounded-xl p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-amber-200/80 pb-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-amber-700" />
                  <h4 className="text-xs font-black uppercase tracking-wider text-amber-950">
                    Theoretical Diagnostic &amp; Qualitative Root-Cause Analysis for {activeDossier.componentCode}
                  </h4>
                </div>
                <span className="text-[11px] font-mono text-amber-800 font-bold">
                  Narrative Format
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="flex items-start gap-3 bg-white/80 p-3.5 rounded-lg border border-amber-200">
                  <div className="p-2 rounded-lg bg-rose-100 text-rose-700 border border-rose-200 shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-rose-900">
                      Identified Root Cause (Theory &amp; Narrative)
                    </div>
                    <p className="text-xs sm:text-sm text-slate-800 mt-1 leading-relaxed font-medium">
                      {activeDossier.primaryRootCause}
                    </p>
                    <div className="mt-2 text-[11px] text-slate-600 space-y-1 border-t border-slate-100 pt-1.5 font-mono">
                      <div>• Material Lead Time: <strong>{activeDossier.leadTimeDays} Days</strong> with supplier {activeDossier.vendorName}.</div>
                      <div>• Schedule Revisions: <strong>{activeDossier.revisionCount} date/quantity adjustment(s)</strong> logged in buyer change journal.</div>
                      <div>• Net Supply Balance: <strong>{activeDossier.netSupplyBalance.toLocaleString()} {activeDossier.uom}</strong> against active weekly production commitments.</div>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3 bg-white/80 p-3.5 rounded-lg border border-emerald-200">
                  <div className="p-2 rounded-lg bg-emerald-100 text-emerald-700 border border-emerald-200 shrink-0">
                    <Wrench className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
                      Recommended Corrective &amp; Preventative Action (CAPA)
                    </div>
                    <p className="text-xs sm:text-sm text-slate-800 mt-1 leading-relaxed font-medium">
                      {activeDossier.recommendedCorrectiveAction}
                    </p>
                    <div className="mt-2 text-[11px] text-slate-600 space-y-1 border-t border-slate-100 pt-1.5 font-mono">
                      <div>• Supplier Call-Off: Immediate dispatch of available finished stock batch.</div>
                      <div>• Production Balancing: Planner evaluation of Sunday working shift to absorb delayed volume.</div>
                      <div>• Upstream Vendor Action: Dedicated tooling repair / heat treatment expediting with buyer escalation.</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Add New Communication Log Form */}
          {isAddCommOpen && (
            <form
              onSubmit={handleAddCommunicationLog}
              className="bg-purple-50 border border-purple-300 rounded-xl p-4 shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-purple-950 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-purple-700" />
                  Log New Buyer / Vendor Communication &amp; Corrective Action for {activeDossier.componentCode}
                </h4>
                <button
                  type="button"
                  onClick={() => setIsAddCommOpen(false)}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Communication Channel
                  </label>
                  <select
                    value={newComm.channel}
                    onChange={(e) =>
                      setNewComm({
                        ...newComm,
                        channel: e.target.value as PartCommunicationLogEntry['channel']
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md font-bold"
                  >
                    <option value="SUPPLIER_CALL">Supplier Call</option>
                    <option value="EMAIL">Buyer Email</option>
                    <option value="MONDAY_COCKPIT">Monday Cockpit Review</option>
                    <option value="ESCALATION">Executive Escalation</option>
                    <option value="SHOP_FLOOR_ALERT">Shop Floor Alert</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Logged By (Author)
                  </label>
                  <input
                    type="text"
                    required
                    value={newComm.author}
                    onChange={(e) => setNewComm({ ...newComm, author: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Root Cause Category
                  </label>
                  <select
                    value={newComm.rootCauseCategory}
                    onChange={(e) =>
                      setNewComm({ ...newComm, rootCauseCategory: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md font-semibold"
                  >
                    <option value="VENDOR_MACHINE_BREAKDOWN">Vendor Machine Breakdown</option>
                    <option value="RAW_MATERIAL_HEAT_TREATMENT_DELAY">Raw Material / Heat Treatment Delay</option>
                    <option value="CUSTOMS_IMPORT_HOLD">Customs / Import Hold</option>
                    <option value="VENDOR_TOOLING_BREAKDOWN">Vendor Tooling / Core-Box Issue</option>
                    <option value="TRANSIT_LOGISTICS_DELAY">Transit / Logistics Delay</option>
                    <option value="QUALITY_BATCH_HOLD">Quality Rejection / Hold</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Action Status
                  </label>
                  <select
                    value={newComm.status}
                    onChange={(e) =>
                      setNewComm({
                        ...newComm,
                        status: e.target.value as PartCommunicationLogEntry['status']
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md font-bold"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="IN_PROGRESS">IN PROGRESS</option>
                    <option value="ESCALATED">ESCALATED</option>
                    <option value="RESOLVED">RESOLVED</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Subject / Discussion Headline
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Vendor promised partial air dispatch..."
                    value={newComm.subject}
                    onChange={(e) => setNewComm({ ...newComm, subject: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Communication Details
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Detailed summary of call/email with supplier..."
                    value={newComm.message}
                    onChange={(e) => setNewComm({ ...newComm, message: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Corrective Action Taken
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="e.g. Air freight 500 pcs + Sunday line shift"
                      value={newComm.correctiveAction}
                      onChange={(e) =>
                        setNewComm({ ...newComm, correctiveAction: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-md shrink-0 cursor-pointer"
                    >
                      Save Log
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* Side-by-Side Comparison: 2. Schedule Given by Buyer vs 3. Actual SAP MB51 Receipts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left: Buyer Schedule Table */}
            <div className="bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
              <div className="px-4 py-2.5 bg-blue-950 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-blue-400" />
                  <span className="text-xs font-extrabold uppercase tracking-wider">
                    Schedule Given by Buyer (PO Commitments)
                  </span>
                </div>
                <span className="text-xs font-mono text-blue-200 font-bold">
                  Total Promised: {activeDossier.totalBuyerScheduledQty.toLocaleString()} {activeDossier.uom}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold">
                      <th className="py-2 px-3 text-left">PO Number</th>
                      <th className="py-2 px-3 text-left">Expected Date</th>
                      <th className="py-2 px-3 text-right">Promised Qty</th>
                      <th className="py-2 px-3 text-center">Status</th>
                      <th className="py-2 px-3 text-left">Carrier / Notes</th>
                      <th className="py-2 px-3 text-center">Revise</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {activeDossier.buyerSchedules.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-400">
                          No buyer delivery schedule found for this part.
                        </td>
                      </tr>
                    ) : (
                      activeDossier.buyerSchedules.map((sched) => (
                        <React.Fragment key={sched.id}>
                          <tr className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-mono font-bold text-blue-900">
                              {sched.poNumber}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">
                              {sched.expectedDeliveryDate}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-extrabold text-slate-900">
                              {sched.promisedQty.toLocaleString()} {activeDossier.uom}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                                  sched.deliveryStatus === 'DELAYED_AT_RISK' ||
                                  sched.deliveryStatus === 'CRITICAL_NO_PO'
                                    ? 'bg-rose-600 text-white'
                                    : sched.deliveryStatus === 'PARTIAL_PROMISE'
                                    ? 'bg-amber-500 text-slate-950'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {sched.deliveryStatus.replace(/_/g, ' ')}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-[11px] text-slate-600">
                              <div>{sched.carrierOrTracking || 'Standard Road'}</div>
                              {sched.notes && (
                                <div className="text-[10px] text-slate-500 italic">
                                  {sched.notes}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  if (editingScheduleId === sched.id) {
                                    setEditingScheduleId(null);
                                  } else {
                                    setEditingScheduleId(sched.id);
                                    setRevisionForm({
                                      expectedDeliveryDate: sched.expectedDeliveryDate,
                                      promisedQty: sched.promisedQty,
                                      deliveryStatus: sched.deliveryStatus,
                                      reasonForChange: '',
                                      changedBy: activeDossier.buyerName
                                    });
                                  }
                                }}
                                className="p-1 rounded hover:bg-blue-100 text-blue-600 cursor-pointer"
                                title="Log Schedule Revision"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                          {editingScheduleId === sched.id && (
                            <tr className="bg-amber-50/90 border-b border-amber-300">
                              <td colSpan={6} className="p-3 space-y-2">
                                <div className="text-[11px] font-extrabold text-amber-950 uppercase">
                                  Record Buyer Schedule Revision for {sched.poNumber}
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                                  <input
                                    type="date"
                                    value={revisionForm.expectedDeliveryDate}
                                    onChange={(e) =>
                                      setRevisionForm({
                                        ...revisionForm,
                                        expectedDeliveryDate: e.target.value
                                      })
                                    }
                                    className="px-2 py-1 text-xs bg-white border border-slate-300 rounded font-mono"
                                  />
                                  <input
                                    type="number"
                                    value={revisionForm.promisedQty}
                                    onChange={(e) =>
                                      setRevisionForm({
                                        ...revisionForm,
                                        promisedQty: Number(e.target.value)
                                      })
                                    }
                                    className="px-2 py-1 text-xs bg-white border border-slate-300 rounded font-mono font-bold"
                                  />
                                  <select
                                    value={revisionForm.deliveryStatus}
                                    onChange={(e) =>
                                      setRevisionForm({
                                        ...revisionForm,
                                        deliveryStatus: e.target
                                          .value as VendorDeliverySchedule['deliveryStatus']
                                      })
                                    }
                                    className="px-2 py-1 text-xs bg-white border border-slate-300 rounded font-bold"
                                  >
                                    <option value="CONFIRMED_ON_TRACK">CONFIRMED ON TRACK</option>
                                    <option value="IN_TRANSIT">IN TRANSIT</option>
                                    <option value="PARTIAL_PROMISE">PARTIAL PROMISE</option>
                                    <option value="DELAYED_AT_RISK">DELAYED AT RISK</option>
                                  </select>
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="text"
                                      placeholder="Mandatory reason for revision..."
                                      value={revisionForm.reasonForChange}
                                      onChange={(e) =>
                                        setRevisionForm({
                                          ...revisionForm,
                                          reasonForChange: e.target.value
                                        })
                                      }
                                      className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleSaveScheduleRevision(sched)}
                                      className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded shrink-0 cursor-pointer"
                                    >
                                      Save
                                    </button>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right: Actual Receipt in SAP MB51 (Mvt 101) */}
            <div className="bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
              <div className="px-4 py-2.5 bg-emerald-950 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-extrabold uppercase tracking-wider">
                    Actual Quantity Received (SAP MB51 Mvt 101 GRN)
                  </span>
                </div>
                <span className="text-xs font-mono text-emerald-200 font-bold">
                  Total Received: {activeDossier.totalActualReceiptQty.toLocaleString()} {activeDossier.uom}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold">
                      <th className="py-2 px-3 text-left">Material Doc (MB51)</th>
                      <th className="py-2 px-3 text-left">Posting Date</th>
                      <th className="py-2 px-3 text-right">Received Qty (101)</th>
                      <th className="py-2 px-3 text-left">SLOC</th>
                      <th className="py-2 px-3 text-left">PO / Vendor Ref</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {activeDossier.actualReceipts.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-rose-600 font-semibold">
                          Zero (0) actual MB51 101 receipts posted for this part so far.
                        </td>
                      </tr>
                    ) : (
                      activeDossier.actualReceipts.map((tx) => (
                        <tr key={tx.id} className="hover:bg-slate-50 font-mono">
                          <td className="py-2.5 px-3 font-bold text-slate-900">
                            {tx.materialDocument}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">{tx.postingDate}</td>
                          <td className="py-2.5 px-3 text-right font-extrabold text-emerald-700">
                            +{tx.quantity.toLocaleString()} {tx.uom}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{tx.storageLocation}</td>
                          <td className="py-2.5 px-3 font-sans text-[11px] text-slate-600">
                            {tx.poOrOrderNumber || tx.vendorOrCustomer || activeDossier.vendorName}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* 4. Schedule Revision History Table (How Many Times Revised & Audit Trail) */}
          <div className="bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
            <div className="px-4 py-3 bg-amber-950 text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-extrabold uppercase tracking-wider">
                  Schedule Revision History ({activeDossier.revisionCount} Revision(s) Recorded for {activeDossier.componentCode})
                </span>
              </div>
              <span className="text-[11px] text-amber-200 font-mono">
                Tracks every date slip, quantity reduction, or carrier change
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-bold">
                    <th className="py-2.5 px-3 text-center w-20">Rev #</th>
                    <th className="py-2.5 px-3 text-left">Revision Timestamp</th>
                    <th className="py-2.5 px-3 text-left">PO No.</th>
                    <th className="py-2.5 px-3 text-left">Changed By</th>
                    <th className="py-2.5 px-3 text-left">Parameter Revised</th>
                    <th className="py-2.5 px-3 text-left">Previous Commitment</th>
                    <th className="py-2.5 px-3 text-left">Revised Commitment</th>
                    <th className="py-2.5 px-3 text-left">Root-Cause Reason for Revision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {activeDossier.scheduleRevisions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-slate-400">
                        No schedule revisions recorded for this part.
                      </td>
                    </tr>
                  ) : (
                    activeDossier.scheduleRevisions.map((rev, idx) => (
                      <tr key={rev.id} className="hover:bg-amber-50/40">
                        <td className="py-2.5 px-3 text-center font-mono font-black text-amber-900">
                          <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-300">
                            Rev #{idx + 1}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                          {rev.changedAt}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-900">
                          {rev.poNumber}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">
                          {rev.changedBy}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">
                          {rev.fieldChanged}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-rose-700 bg-rose-50/40">
                          {rev.oldValue}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-emerald-800 bg-emerald-50/40">
                          {rev.newValue}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 font-medium">
                          {rev.reasonForChange}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 5. Complete Communication Log & Monday Cockpit Escalation History */}
          <div className="bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
            <div className="px-4 py-3 bg-purple-950 text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-purple-300" />
                <span className="text-xs font-extrabold uppercase tracking-wider">
                  Complete Buyer-Vendor Communication Log &amp; Corrective Action Trail ({activeDossier.totalCommunicationsCount} Entries)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsAddCommOpen(true)}
                className="px-2.5 py-1 rounded bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-bold cursor-pointer"
              >
                + Log Communication
              </button>
            </div>

            <div className="p-4 space-y-3">
              {activeDossier.communicationLogs.length === 0 &&
              activeDossier.mondayActions.length === 0 ? (
                <div className="text-center py-6 text-slate-400 text-xs">
                  No communication logs recorded yet for this part. Click "+ Log Communication" above to add an entry.
                </div>
              ) : (
                <>
                  {activeDossier.communicationLogs.map((comm) => (
                    <div
                      key={comm.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-purple-100 text-purple-900 border border-purple-300">
                            {comm.channel.replace(/_/g, ' ')}
                          </span>
                          <span className="font-extrabold text-xs sm:text-sm text-slate-900">
                            {comm.subject}
                          </span>
                          {comm.rootCauseCategory && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                              Root Cause: {comm.rootCauseCategory.replace(/_/g, ' ')}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className="font-mono text-slate-500">{comm.timestamp}</span>
                          <span className="font-bold text-slate-700">by {comm.author}</span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              comm.status === 'RESOLVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : comm.status === 'ESCALATED'
                                ? 'bg-rose-600 text-white'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {comm.status}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-700 leading-relaxed">{comm.message}</p>

                      {comm.correctiveAction && (
                        <div className="text-xs bg-emerald-50 border border-emerald-200 text-emerald-900 px-3 py-1.5 rounded-lg flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>
                            <strong>Corrective Action:</strong> {comm.correctiveAction}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}

                  {activeDossier.mondayActions.map((act) => (
                    <div
                      key={act.id}
                      className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/50 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-indigo-600 text-white">
                            MONDAY COCKPIT ESCALATION
                          </span>
                          <span className="font-extrabold text-xs text-indigo-950">
                            {act.issueType}: {act.description}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-indigo-700">
                          Owner: {act.assignedOwner} • Target: {act.targetResolutionDate}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700">
                        <strong>Resolution / Agreed Action:</strong> {act.agreedAction} ({act.resolutionNotes})
                      </p>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto">
        <div className="bg-slate-100 rounded-2xl border border-slate-300 shadow-2xl w-full max-w-7xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 animate-in fade-in zoom-in-95 duration-150">
          {body}
        </div>
      </div>
    );
  }

  return body;
};
