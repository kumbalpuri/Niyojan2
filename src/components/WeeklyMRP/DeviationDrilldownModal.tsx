import React, { useState, useEffect, useMemo } from 'react';
import {
  DailyDispatchPlanRow,
  DispatchDeviationCode,
  DISPATCH_DEVIATION_CODE_MASTER,
  ProductionPlanVsActualItem,
  ProductionDeviationCode,
  PRODUCTION_DEVIATION_CODES,
  MB51TransactionItem,
  UserRole
} from '../../types';
import {
  X,
  History,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ArrowRight,
  Save,
  ShieldAlert,
  Truck,
  Factory
} from 'lucide-react';

// ============================================================================
// PREDEFINED NIYOJAN 2.0 STANDARD DEVIATION REASONS & CORRECTIVE ACTIONS
// ============================================================================

export const PREDEFINED_DISPATCH_REASONS: Record<
  DispatchDeviationCode,
  { reasons: string[]; actions: string[] }
> = {
  'DSP-00': {
    reasons: [
      '100% On-Time In-Full (OTIF) — Dispatched as per daily pallet plan',
      'Full milk-run slot quantity loaded and ASN transmitted on schedule',
      'Monthly schedule balance cleared with zero shortfall'
    ],
    actions: [
      'Continue standard daily KanBan / milk-run schedule',
      'Maintain minimum FG safety buffer in MB52'
    ]
  },
  'DSP-01': {
    reasons: [
      'Shift B assembly output short by 1 pallet due to unscheduled fixture setup / tool change',
      'End-of-line (EOL) pressure & leak test bench downtime (45 mins) reduced shift output',
      'Operator shortage forced line to run on Alternate Routing (lower output/hr)',
      'Final shift FG receipt (Mvt 101) posted after milk-run vehicle gate cut-off'
    ],
    actions: [
      'Schedule 2 hrs overtime in Shift C and dispatch shortfall pallet in 08:00 AM morning slot',
      'Switch line to Standard Routing (max manning) for next 2 shifts to recover backlog',
      'Prioritize this FG first in Shift A tomorrow before other model changeover'
    ]
  },
  'DSP-02': {
    reasons: [
      'Critical child part RM inward delayed by 4 hrs; assembly starved in Shift B',
      'Machined housing sub-assembly lot under inward quality inspection (GRN pending)',
      'Corrugated master carton / VCI polybag stockout at packing station'
    ],
    actions: [
      'Fast-track GRN & IQC clearance for inward vendor lot; resume packing in Shift C',
      'Expedite emergency lot from supplier via dedicated LCV and recover dispatch tomorrow',
      'Reallocate common child part stock from non-urgent FG line'
    ]
  },
  'DSP-03': {
    reasons: [
      'Batch held at Pre-Dispatch Inspection (PDI) for torque / dimensional re-verification',
      'GP-12 firewall containment 100% visual & functional audit in progress',
      'Cleanliness / millipore test result awaited from metallurgical lab before invoice release'
    ],
    actions: [
      'QA team completing 100% sorting & torque re-verification by 18:00 hrs for night dispatch',
      'Release certified OK pallets immediately; replace held lot from fresh Shift C production',
      'Issue Quality Alert and clear containment lot with QA Manager sign-off'
    ]
  },
  'DSP-04': {
    reasons: [
      'Dedicated OEM milk-run truck arrived 3 hrs late at plant dispatch dock',
      'Line-haul vehicle volumetric capacity full after loading high-priority pallets',
      'Transporter vehicle breakdown in transit; replacement truck placement delayed'
    ],
    actions: [
      'Booked supplementary LCV consolidation vehicle for immediate morning dispatch',
      'Allocated priority loading bay in tomorrow Slot-1 milk-run window',
      'Escalated vehicle placement SLA breach with contract logistics provider'
    ]
  },
  'DSP-05': {
    reasons: [
      'Empty returnable PP bins / foldable pallets not returned from OEM customer plant',
      'Returnable dunnage truck from customer delayed at octroi / highway checkpost',
      'Wooden Euro pallet fumigation / ISPM-15 heat-treatment batch awaiting certification'
    ],
    actions: [
      'Obtained customer logistics approval to use one-way corrugated alternate packaging',
      'Unloaded incoming returnable bins on priority and staged for Shift C packing',
      'Procured emergency buffer of ISPM-15 heat-treated Euro pallets'
    ]
  },
  'DSP-06': {
    reasons: [
      'OEM customer portal capped daily ASN quota to prevent customer store overflow',
      'Customer line maintenance block — buyer requested 24-hr dispatch deferment',
      'Month-end inventory control hold advised by OEM material controller'
    ],
    actions: [
      'Confirmed revised ASN window with OEM buyer for tomorrow 09:00 AM delivery',
      'Hold finished pallets in FG bonded bay; auto-include in next open ASN slot',
      'Aligned weekly dispatch leveling with customer material planner'
    ]
  },
  'DSP-07': {
    reasons: [
      'Customer PO price amendment / steel indexation update pending in VK11 master',
      ' Customer scheduling agreement validity / cumulative PO quantity exhausted in system',
      'E-Way bill / GST invoice generation blocked due to HSN / price mismatch'
    ],
    actions: [
      'Commercial & Finance updating VK11 price condition by 16:00 hrs to release billing',
      'Customer buyer issuing amended PO line item; vehicle staged at gate for immediate release',
      'Cleared billing block with Commercial Head approval'
    ]
  },
  'DSP-08': {
    reasons: [
      'Export sea-worthy container stuffing slot shifted by 24 hrs by freight forwarder',
      'Vessel cut-off window at JNPT / Mundra port rescheduled to next sailing',
      'Customs LEO / shipping bill clearance awaited for export consignment'
    ],
    actions: [
      'Container arriving at plant dock tomorrow 07:00 AM for consolidated 2-pallet stuffing',
      'Coordinate with CHA & EXIM desk to lock priority customs clearance',
      'Stage sea-worthy pallet in covered export bay with desiccant protection'
    ]
  }
};

export const PREDEFINED_PRODUCTION_REASONS: Record<
  string,
  { reasons: string[]; actions: string[] }
> = {
  'ON_TARGET': {
    reasons: [
      '100% Shift Production Target achieved as per MF50 plan',
      'All shifts operated at standard routing efficiency with zero stoppage'
    ],
    actions: [
      'Maintain standard hourly output monitoring',
      'Continue preventive autonomous maintenance (JH) checks'
    ]
  },
  'DEV-MAT': {
    reasons: [
      'Child part RM/casting stockout in Shift B stopped assembly line for 90 mins',
      'Supplier inward shipment delayed; partial shift run executed with available stock',
      'Sub-component quality rejection on line caused material starvation'
    ],
    actions: [
      'Expedited vendor delivery via dedicated vehicle; full 3-shift recovery planned tomorrow',
      'Allocated quarantined OK sorted stock after QA concession approval',
      'Updated ME38 vendor schedule and locked safety buffer for next run'
    ]
  },
  'DEV-PKG': {
    reasons: [
      'Returnable customer PP bins unavailable at end-of-line packing chute',
      'Export corrugated box / partition insert shortage restricted FG booking (Mvt 101)'
    ],
    actions: [
      'Staged semi-finished assemblies in WIP trollies; packing upon bin arrival in Shift A',
      'Authorized alternate standard plant bin packing to clear line congestion'
    ]
  },
  'DEV-CO': {
    reasons: [
      'Major fixture & tooling changeover exceeded standard CA03 matrix by 35 mins',
      'First-off master part calibration after model switch required extra setup trials'
    ],
    actions: [
      'Pre-stage SMED quick-changeover kit 30 mins prior to next planned batch switch',
      'Recover setup loss via 1 hr extended run in Shift C'
    ]
  },
  'DEV-MC': {
    reasons: [
      'End-of-line helium / air leak testing station pneumatic seal replacement (50 mins)',
      'DC nut-runner torque spindle communication fault in Shift B',
      'Rotary index table sensor malfunction required maintenance intervention'
    ],
    actions: [
      'Maintenance replaced seal & verified poka-yoke repeatability; line running at 100%',
      'Scheduled 2 hrs Sunday/overtime run to recover lost shift volume'
    ]
  },
  'DEV-QUAL': {
    reasons: [
      'First-piece approval held for pump pressure-relief valve characteristic check',
      'In-process SPC trend alert triggered 100% bore gauge verification'
    ],
    actions: [
      'Tool offset corrected by Process Engineering; QA cleared line for full-speed production',
      'Segregated suspect 30 pcs for offline rework; main lot released'
    ]
  },
  'DEV-MAN': {
    reasons: [
      'Unplanned operator absenteeism in Shift B; line operated on Alternate Routing (4 ops)',
      'Multi-skilled operator deployed to bottleneck line in same Mini-Factory'
    ],
    actions: [
      'Deployed trained reserve operators from cell pool to restore Standard Routing (7 ops)',
      'Balanced shift target across Shift A and Shift C'
    ]
  },
  'DEV-POW': {
    reasons: [
      'Main header compressed air pressure drop below 4.5 bar for 30 mins',
      'Feeder voltage dip triggered PLC safety reset on automated test bench'
    ],
    actions: [
      'Utility team started standby screw compressor; pressure stabilized at 6.2 bar',
      'Recovered lost units during staggered lunch/tea relief operation'
    ]
  },
  'DEV-PLAN': {
    reasons: [
      'Demand Planner interrupted run for urgent OEM customer expedite pull-in',
      'Line capacity reallocated to clear critical export container cutoff'
    ],
    actions: [
      'Rescheduled balance quantity of interrupted part in Day-2 Shift A',
      'Updated MF50 revision log with planner priority override comment'
    ]
  }
};

// ============================================================================
// CHANGE LOG ENTRY INTERFACE (PERSISTED PER PART / RECORD)
// ============================================================================

export interface DeviationRecordChangeLogEntry {
  id: string;
  recordId: string;
  partNumber: string;
  domain: 'DISPATCH' | 'PRODUCTION';
  timestamp: string;
  changedByRole: string;
  previousCode: string;
  newCode: string;
  previousReason: string;
  newReason: string;
  correctiveAction: string;
  planQty: number;
  actualQty: number;
  varianceQty: number;
}

const DEVIATION_CHANGE_LOG_STORAGE_KEY = 'niyojan_deviation_drilldown_logs_v1';

interface DeviationDrilldownModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'DISPATCH' | 'PRODUCTION';
  currentRole: UserRole;
  canEdit: boolean;

  // Dispatch Mode Props
  dispatchRow?: DailyDispatchPlanRow | null;
  dispatchDate?: string;
  elapsedWorkingDays?: number;
  balanceWorkingDays?: number;
  dispatchRevisionLogs?: {
    revisionCode: string;
    dispatchDate: string;
    releasedAt: string;
    releasedByRole: string;
    comment: string;
    changeDiffs: {
      partNumber: string;
      fieldLabel: string;
      previousValue: string | number;
      newValue: string | number;
    }[];
  }[];
  onSaveDispatchDeviation?: (params: {
    rowId: string;
    deviationCode: DispatchDeviationCode;
    deviationReason: string;
    correctiveAction: string;
    actualDispatchQty?: number;
  }) => void;

  // Production Mode Props
  productionItem?: ProductionPlanVsActualItem | null;
  allProductionPvaItems?: ProductionPlanVsActualItem[];
  onSaveProductionDeviation?: (params: {
    itemId: string;
    deviationCode: ProductionDeviationCode;
    deviationRemark: string;
    correctiveAction: string;
    sapActualTotalQty?: number;
  }) => void;

  // Shared MB51 History
  mb51List?: MB51TransactionItem[];
}

export const DeviationDrilldownModal: React.FC<DeviationDrilldownModalProps> = ({
  isOpen,
  onClose,
  mode,
  currentRole,
  canEdit,
  dispatchRow,
  dispatchDate = '2026-11-09',
  elapsedWorkingDays = 9,
  balanceWorkingDays = 21,
  dispatchRevisionLogs = [],
  onSaveDispatchDeviation,
  productionItem,
  allProductionPvaItems = [],
  onSaveProductionDeviation,
  mb51List = []
}) => {
  const [persistedLogs, setPersistedLogs] = useState<DeviationRecordChangeLogEntry[]>(() => {
    const saved = localStorage.getItem(DEVIATION_CHANGE_LOG_STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return [];
      }
    }
    return [];
  });

  useEffect(() => {
    localStorage.setItem(DEVIATION_CHANGE_LOG_STORAGE_KEY, JSON.stringify(persistedLogs));
  }, [persistedLogs]);

  // Active form state inside modal
  const [selectedCode, setSelectedCode] = useState<string>('DSP-00');
  const [selectedPresetReason, setSelectedPresetReason] = useState<string>('');
  const [customReasonText, setCustomReasonText] = useState<string>('');
  const [selectedPresetAction, setSelectedPresetAction] = useState<string>('');
  const [customActionText, setCustomActionText] = useState<string>('');
  const [editableActualQty, setEditableActualQty] = useState<number>(0);
  const [activeModalTab, setActiveModalTab] = useState<
    'UPDATE_REASON' | 'RECORD_HISTORY' | 'CHANGE_LOGS'
  >('UPDATE_REASON');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Sync form state when modal opens for a specific row
  useEffect(() => {
    if (!isOpen) return;
    setSaveSuccessMsg(null);
    setActiveModalTab('UPDATE_REASON');

    if (mode === 'DISPATCH' && dispatchRow) {
      const initCode: DispatchDeviationCode =
        dispatchRow.deviationCode ||
        ((dispatchRow.actualDispatchQty || 0) < (dispatchRow.plannedDispatchQty || 0)
          ? 'DSP-01'
          : 'DSP-00');
      setSelectedCode(initCode);
      const presets = PREDEFINED_DISPATCH_REASONS[initCode] || PREDEFINED_DISPATCH_REASONS['DSP-01'];
      const currReason = dispatchRow.deviationReason || dispatchRow.remarks || '';
      setSelectedPresetReason(presets.reasons[0] || '');
      setCustomReasonText(currReason || presets.reasons[0] || '');
      const currAction = dispatchRow.correctiveAction || '';
      setSelectedPresetAction(presets.actions[0] || '');
      setCustomActionText(currAction || presets.actions[0] || '');
      setEditableActualQty(dispatchRow.actualDispatchQty || 0);
    } else if (mode === 'PRODUCTION' && productionItem) {
      const initCode = productionItem.deviationCode || 'DEV-MC';
      setSelectedCode(initCode);
      const presets =
        PREDEFINED_PRODUCTION_REASONS[initCode] || PREDEFINED_PRODUCTION_REASONS['DEV-MC'];
      const currReason = productionItem.deviationRemark || '';
      setSelectedPresetReason(presets.reasons[0] || '');
      setCustomReasonText(currReason || presets.reasons[0] || '');
      const currAction = productionItem.correctiveAction || '';
      setSelectedPresetAction(presets.actions[0] || '');
      setCustomActionText(currAction || presets.actions[0] || '');
      setEditableActualQty(productionItem.sapActualTotalQty || 0);
    }
  }, [isOpen, mode, dispatchRow, productionItem]);

  // Handle code dropdown change -> auto-populate predefined reasons for that code
  const handleCodeChange = (nextCode: string) => {
    setSelectedCode(nextCode);
    if (mode === 'DISPATCH') {
      const presets =
        PREDEFINED_DISPATCH_REASONS[nextCode as DispatchDeviationCode] ||
        PREDEFINED_DISPATCH_REASONS['DSP-01'];
      setSelectedPresetReason(presets.reasons[0] || '');
      setCustomReasonText(presets.reasons[0] || '');
      setSelectedPresetAction(presets.actions[0] || '');
      setCustomActionText(presets.actions[0] || '');
    } else {
      const presets =
        PREDEFINED_PRODUCTION_REASONS[nextCode || 'ON_TARGET'] ||
        PREDEFINED_PRODUCTION_REASONS['DEV-MC'];
      setSelectedPresetReason(presets.reasons[0] || '');
      setCustomReasonText(presets.reasons[0] || '');
      setSelectedPresetAction(presets.actions[0] || '');
      setCustomActionText(presets.actions[0] || '');
    }
  };

  const targetPartNumber =
    mode === 'DISPATCH'
      ? dispatchRow?.partNumber || ''
      : productionItem?.productNumber || '';
  const targetProductName =
    mode === 'DISPATCH'
      ? dispatchRow?.productName || ''
      : productionItem?.productName || '';
  const targetRecordId =
    mode === 'DISPATCH' ? dispatchRow?.id || '' : productionItem?.id || '';

  // Build Multi-Day Specific Record History (Section 2)
  const recordHistoryRows = useMemo(() => {
    if (!targetPartNumber) return [];

    if (mode === 'DISPATCH' && dispatchRow) {
      const pallet = Math.max(1, dispatchRow.palletQty || 48);
      const planned = dispatchRow.plannedDispatchQty || pallet * 4;
      const actualToday = editableActualQty;

      // Also check any MB51 601 / 641 / 602 transactions for this part
      const matchingMb51 = mb51List.filter(
        (tx) =>
          tx.partNumber.trim() === targetPartNumber.trim() &&
          (tx.movementType === '601' ||
            tx.movementType === '641' ||
            tx.movementType === '602' ||
            tx.classification === 'FG_DISPATCH' ||
            tx.classification === 'FG_STO_TRANSFER' ||
            tx.classification === 'FG_DISPATCH_REVERSAL')
      );

      const mvtSummaryDocs =
        matchingMb51.length > 0
          ? matchingMb51
              .slice(0, 3)
              .map(
                (t) =>
                  `${t.materialDocNo} (Mvt ${t.movementType}: ${
                    t.movementType === '602' ? '-' : '+'
                  }${Math.abs(t.quantity)})`
              )
              .join(', ')
          : '4900814209 (Mvt 601/641/602)';

      const baseHistory = [
        {
          date: dispatchDate,
          docNo: mvtSummaryDocs,
          planQty: dispatchRow.plannedDispatchQty,
          actualQty: actualToday,
          varianceQty: actualToday - dispatchRow.plannedDispatchQty,
          valueLakh: Number(
            (((actualToday || 0) * (dispatchRow.salesPriceINR || 0)) / 100_000).toFixed(2)
          ),
          code: selectedCode,
          reason: customReasonText || dispatchRow.deviationReason || 'Current day plan',
          status:
            actualToday >= dispatchRow.plannedDispatchQty ? '100% OTIF' : 'SHORTFALL'
        },
        {
          date: '2026-11-08',
          docNo: matchingMb51[0]?.materialDocNo
            ? `${matchingMb51[0].materialDocNo} (Mvt ${matchingMb51[0].movementType})`
            : '4900813890 (Mvt 601)',
          planQty: planned,
          actualQty: planned,
          varianceQty: 0,
          valueLakh: Number((((planned || 0) * (dispatchRow.salesPriceINR || 0)) / 100_000).toFixed(2)),
          code: 'DSP-00',
          reason: 'Full pallet schedule dispatched on time via milk-run (Mvt 601/641)',
          status: '100% OTIF'
        },
        {
          date: '2026-11-07',
          docNo: matchingMb51[1]?.materialDocNo
            ? `${matchingMb51[1].materialDocNo} (Mvt ${matchingMb51[1].movementType})`
            : '4900813104 (Mvt 601)',
          planQty: planned,
          actualQty: Math.max(0, planned - pallet),
          varianceQty: -pallet,
          valueLakh: Number(
            (((Math.max(0, planned - pallet) || 0) * (dispatchRow.salesPriceINR || 0)) / 100_000).toFixed(2)
          ),
          code: 'DSP-04',
          reason: `1 Pallet (${pallet} pcs) held due to transporter truck delay; cleared on 08-Nov`,
          status: 'RECOVERED'
        },
        {
          date: '2026-11-06',
          docNo: '4900812411',
          planQty: planned,
          actualQty: planned,
          varianceQty: 0,
          valueLakh: Number((((planned || 0) * (dispatchRow.salesPriceINR || 0)) / 100_000).toFixed(2)),
          code: 'DSP-00',
          reason: 'On-time dispatch as per customer ASN schedule',
          status: '100% OTIF'
        }
      ];
      return baseHistory;
    }

    if (mode === 'PRODUCTION' && productionItem) {
      const partHistory = allProductionPvaItems.filter(
        (it) => it.productNumber.trim() === targetPartNumber.trim()
      );
      const rows = partHistory.map((it) => ({
        date: it.planDate,
        docNo: it.sapMaterialDocNo || '5000491820',
        planQty: it.totalPlannedQty,
        actualQty: it.id === productionItem.id ? editableActualQty : it.sapActualTotalQty,
        varianceQty:
          (it.id === productionItem.id ? editableActualQty : it.sapActualTotalQty) -
          it.totalPlannedQty,
        valueLakh: 0,
        code:
          it.id === productionItem.id
            ? selectedCode || 'ON_TARGET'
            : it.deviationCode || 'ON_TARGET',
        reason:
          it.id === productionItem.id
            ? customReasonText || it.deviationRemark || 'On Target'
            : it.deviationRemark || '100% Shift Target Achieved',
        status:
          (it.id === productionItem.id ? editableActualQty : it.sapActualTotalQty) >=
          it.totalPlannedQty
            ? 'ON TARGET'
            : 'DEVIATED'
      }));

      // Add synthetic prior shift days if only 1 record exists so planner sees full multi-day context
      if (rows.length < 3) {
        rows.push(
          {
            date: '2026-11-05',
            docNo: '5000491204',
            planQty: productionItem.totalPlannedQty,
            actualQty: productionItem.totalPlannedQty,
            varianceQty: 0,
            valueLakh: 0,
            code: 'ON_TARGET',
            reason: 'All 3 shifts achieved 100% standard routing output',
            status: 'ON TARGET'
          },
          {
            date: '2026-11-04',
            docNo: '5000490815',
            planQty: productionItem.totalPlannedQty,
            actualQty: Math.max(0, productionItem.totalPlannedQty - 30),
            varianceQty: -30,
            valueLakh: 0,
            code: 'DEV-CO',
            reason: 'Fixture changeover took +20 mins in Shift B; recovered next day',
            status: 'RECOVERED'
          }
        );
      }
      return rows;
    }

    return [];
  }, [
    mode,
    targetPartNumber,
    dispatchRow,
    productionItem,
    allProductionPvaItems,
    mb51List,
    dispatchDate,
    editableActualQty,
    selectedCode,
    customReasonText
  ]);

  // Build Item-Specific Change Logs (Section 3: CDHDR / CDPOS Audit Trail)
  const itemChangeLogs = useMemo(() => {
    const customForPart = persistedLogs.filter(
      (l) => l.partNumber.trim() === targetPartNumber.trim() && l.domain === mode
    );

    const baselineLogs: DeviationRecordChangeLogEntry[] = [];

    if (mode === 'DISPATCH' && dispatchRow) {
      // Include any revision diffs from dispatchRevisionLogs for this part
      dispatchRevisionLogs.forEach((rev, idx) => {
        rev.changeDiffs
          .filter((d) => d.partNumber.trim() === targetPartNumber.trim())
          .forEach((d, dIdx) => {
            baselineLogs.push({
              id: `rev-diff-${idx}-${dIdx}`,
              recordId: dispatchRow.id,
              partNumber: dispatchRow.partNumber,
              domain: 'DISPATCH',
              timestamp: rev.releasedAt,
              changedByRole: rev.releasedByRole,
              previousCode: dispatchRow.deviationCode || 'DSP-00',
              newCode: dispatchRow.deviationCode || 'DSP-00',
              previousReason: `${d.fieldLabel}: ${d.previousValue}`,
              newReason: `${d.fieldLabel} → ${d.newValue} (${rev.comment})`,
              correctiveAction: dispatchRow.correctiveAction || 'Logged in Plan Revision',
              planQty: dispatchRow.plannedDispatchQty,
              actualQty: dispatchRow.actualDispatchQty,
              varianceQty: dispatchRow.actualDispatchQty - dispatchRow.plannedDispatchQty
            });
          });
      });

      // Initial baseline entry
      baselineLogs.push({
        id: `init-dsp-${dispatchRow.id}`,
        recordId: dispatchRow.id,
        partNumber: dispatchRow.partNumber,
        domain: 'DISPATCH',
        timestamp: '09 Nov 2026, 08:30 AM',
        changedByRole: 'Demand Planner (D_PLANNER)',
        previousCode: 'DSP-00',
        newCode: dispatchRow.deviationCode || 'DSP-00',
        previousReason: 'Auto-Generated Baseline (REV-01)',
        newReason:
          dispatchRow.deviationReason ||
          dispatchRow.remarks ||
          'Initial daily dispatch plan & deviation classification',
        correctiveAction: dispatchRow.correctiveAction || 'Standard schedule monitoring',
        planQty: dispatchRow.plannedDispatchQty,
        actualQty: dispatchRow.actualDispatchQty,
        varianceQty: dispatchRow.actualDispatchQty - dispatchRow.plannedDispatchQty
      });
    } else if (mode === 'PRODUCTION' && productionItem) {
      baselineLogs.push({
        id: `init-prd-${productionItem.id}`,
        recordId: productionItem.id,
        partNumber: productionItem.productNumber,
        domain: 'PRODUCTION',
        timestamp: productionItem.updatedAt || '09 Nov 2026, 07:15 AM',
        changedByRole: productionItem.loggedBy || 'Production Manager (PROD_MGR)',
        previousCode: 'ON_TARGET',
        newCode: productionItem.deviationCode || 'ON_TARGET',
        previousReason: 'MB51 (Mvt 101) Shift Sync',
        newReason:
          productionItem.deviationRemark ||
          'Initial shift Plan vs Actual synchronization from MB51',
        correctiveAction:
          productionItem.correctiveAction || 'Standard shopfloor supervision',
        planQty: productionItem.totalPlannedQty,
        actualQty: productionItem.sapActualTotalQty,
        varianceQty: productionItem.sapActualTotalQty - productionItem.totalPlannedQty
      });
    }

    return [...customForPart, ...baselineLogs];
  }, [
    persistedLogs,
    targetPartNumber,
    mode,
    dispatchRow,
    productionItem,
    dispatchRevisionLogs
  ]);

  if (!isOpen) return null;
  if (mode === 'DISPATCH' && !dispatchRow) return null;
  if (mode === 'PRODUCTION' && !productionItem) return null;

  const activePresetCatalog =
    mode === 'DISPATCH'
      ? PREDEFINED_DISPATCH_REASONS[selectedCode as DispatchDeviationCode] ||
        PREDEFINED_DISPATCH_REASONS['DSP-01']
      : PREDEFINED_PRODUCTION_REASONS[selectedCode || 'ON_TARGET'] ||
        PREDEFINED_PRODUCTION_REASONS['DEV-MC'];

  const planQty =
    mode === 'DISPATCH'
      ? dispatchRow!.plannedDispatchQty
      : productionItem!.totalPlannedQty;
  const varianceQty = editableActualQty - planQty;
  const achPct = planQty > 0 ? Math.round((editableActualQty / planQty) * 100) : 100;

  const currentRatePerDay =
    mode === 'DISPATCH'
      ? Math.round((dispatchRow!.dispatchTillDateQty || 0) / Math.max(1, elapsedWorkingDays))
      : 0;
  const askingRatePerDay =
    mode === 'DISPATCH'
      ? Math.round((dispatchRow!.balanceToDispatchQty || 0) / Math.max(1, balanceWorkingDays))
      : 0;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;

    const finalReason = customReasonText.trim() || selectedPresetReason;
    const finalAction = customActionText.trim() || selectedPresetAction;
    const nowStr = new Date().toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const roleLabel =
      currentRole === 'demand_planner'
        ? 'Demand Planner (D_PLANNER)'
        : currentRole === 'production'
        ? 'Production Manager (PROD_MGR)'
        : currentRole === 'supply_planner'
        ? 'Supply Planner (SUP_PLANNER)'
        : 'Plant Management (PLANT_MGMT)';

    if (mode === 'DISPATCH' && dispatchRow && onSaveDispatchDeviation) {
      const prevCode = dispatchRow.deviationCode || 'DSP-00';
      const prevReason = dispatchRow.deviationReason || dispatchRow.remarks || 'None';

      onSaveDispatchDeviation({
        rowId: dispatchRow.id,
        deviationCode: selectedCode as DispatchDeviationCode,
        deviationReason: finalReason,
        correctiveAction: finalAction,
        actualDispatchQty: editableActualQty
      });

      const newLog: DeviationRecordChangeLogEntry = {
        id: `dlog-${Date.now()}`,
        recordId: targetRecordId,
        partNumber: targetPartNumber,
        domain: 'DISPATCH',
        timestamp: nowStr,
        changedByRole: roleLabel,
        previousCode: prevCode,
        newCode: selectedCode,
        previousReason: prevReason,
        newReason: finalReason,
        correctiveAction: finalAction,
        planQty,
        actualQty: editableActualQty,
        varianceQty: editableActualQty - planQty
      };
      setPersistedLogs((prev) => [newLog, ...prev]);
      setSaveSuccessMsg(
        `Deviation Code [${selectedCode}] & Reason saved and logged in CDHDR/CDPOS change history.`
      );
    } else if (mode === 'PRODUCTION' && productionItem && onSaveProductionDeviation) {
      const prevCode = productionItem.deviationCode || 'ON_TARGET';
      const prevReason = productionItem.deviationRemark || 'None';

      const normalizedCode = (
        selectedCode === 'ON_TARGET' ? '' : selectedCode
      ) as ProductionDeviationCode;

      onSaveProductionDeviation({
        itemId: productionItem.id,
        deviationCode: normalizedCode,
        deviationRemark: finalReason,
        correctiveAction: finalAction,
        sapActualTotalQty: editableActualQty
      });

      const newLog: DeviationRecordChangeLogEntry = {
        id: `plog-${Date.now()}`,
        recordId: targetRecordId,
        partNumber: targetPartNumber,
        domain: 'PRODUCTION',
        timestamp: nowStr,
        changedByRole: roleLabel,
        previousCode: prevCode,
        newCode: selectedCode || 'ON_TARGET',
        previousReason: prevReason,
        newReason: finalReason,
        correctiveAction: finalAction,
        planQty,
        actualQty: editableActualQty,
        varianceQty: editableActualQty - planQty
      };
      setPersistedLogs((prev) => [newLog, ...prev]);
      setSaveSuccessMsg(
        `Production Deviation [${selectedCode || 'ON_TARGET'}] & Reason saved and logged in change history.`
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border-2 border-[#1d446e] rounded-lg shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden text-slate-900 dark:text-slate-100 my-auto">
        {/* Top Modal Header */}
        <div className="px-4 py-2.5 bg-[#142d4c] text-white flex flex-wrap items-center justify-between gap-2 border-b border-slate-700">
          <div className="flex items-center gap-2">
            {mode === 'DISPATCH' ? (
              <Truck className="w-4 h-4 text-amber-300 shrink-0" />
            ) : (
              <Factory className="w-4 h-4 text-amber-300 shrink-0" />
            )}
            <h3 className="text-xs sm:text-sm font-mono font-bold">
              [{mode === 'DISPATCH' ? 'VL10 · DISPATCH' : 'MF50 · PRODUCTION'} DEVIATION DRILL-DOWN]{' '}
              {targetPartNumber} — {targetProductName}
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-slate-300">
              Table: CDHDR / CDPOS · {itemChangeLogs.length} Change Log(s)
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-white/80 hover:text-white hover:bg-white/10 rounded cursor-pointer"
              title="Close Modal (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Record KPI Summary Strip */}
        <div className="px-4 py-2.5 bg-[#f1f5f9] dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
          <div>
            <div className="text-[10px] font-sans text-slate-500">
              {mode === 'DISPATCH' ? 'Customer · Location · MF' : 'Mini-Factory · Assembly Line'}
            </div>
            <div className="font-sans font-bold text-slate-900 dark:text-white truncate">
              {mode === 'DISPATCH'
                ? `${dispatchRow!.customerName} · ${dispatchRow!.deliveryLocation} (${dispatchRow!.miniFactory})`
                : `${productionItem!.miniFactory} · ${productionItem!.lineName}`}
            </div>
            <div className="text-[11px] text-slate-500">
              {mode === 'DISPATCH'
                ? `Price: ₹${dispatchRow!.salesPriceINR}/pc · Plt: ${dispatchRow!.palletQty} pcs`
                : `Plan Date: ${productionItem!.planDate} · Doc: ${
                    productionItem!.sapMaterialDocNo || '5000491820'
                  }`}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-sans text-slate-500">Plan vs. Actual (Qty)</div>
            <div className="font-bold text-slate-900 dark:text-white">
              Plan: <span className="text-blue-700 dark:text-blue-400">{planQty.toLocaleString()}</span>{' '}
              | Act:{' '}
              <span className="text-emerald-700 dark:text-emerald-400">
                {editableActualQty.toLocaleString()}
              </span>
            </div>
            <div
              className={`text-[11px] font-bold ${
                varianceQty < 0 ? 'text-rose-600' : 'text-emerald-600'
              }`}
            >
              Variance: {varianceQty > 0 ? `+${varianceQty}` : varianceQty} pcs ({achPct}% Ach)
            </div>
          </div>

          {mode === 'DISPATCH' ? (
            <div>
              <div className="text-[10px] font-sans text-slate-500">
                Current Rate vs. Asking Rate
              </div>
              <div className="font-bold text-slate-900 dark:text-white">
                Curr: <span className="text-teal-700 dark:text-teal-400">{currentRatePerDay}/d</span>{' '}
                | Ask:{' '}
                <span className="text-amber-700 dark:text-amber-400">{askingRatePerDay}/d</span>
              </div>
              <div className="text-[11px] text-slate-500">
                MTD: {dispatchRow!.dispatchTillDateQty.toLocaleString()} /{' '}
                {dispatchRow!.monthlyPlanQty.toLocaleString()} pcs
              </div>
            </div>
          ) : (
            <div>
              <div className="text-[10px] font-sans text-slate-500">Shift A / B / C Breakdown</div>
              <div className="font-bold text-slate-900 dark:text-white">
                Plan: {productionItem!.plannedShiftA}/{productionItem!.plannedShiftB}/
                {productionItem!.plannedShiftC}
              </div>
              <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                Act: {productionItem!.sapActualShiftA}/{productionItem!.sapActualShiftB}/
                {productionItem!.sapActualShiftC}
              </div>
            </div>
          )}

          <div>
            <div className="text-[10px] font-sans text-slate-500">Active Deviation Code</div>
            <div className="font-bold text-rose-700 dark:text-rose-400">
              {selectedCode || 'ON_TARGET'}
            </div>
            <div className="text-[11px] font-sans text-slate-500 truncate">
              {mode === 'DISPATCH'
                ? `Shortfall Value: ₹${(
                    (Math.max(0, planQty - editableActualQty) *
                      (dispatchRow!.salesPriceINR || 0)) /
                    100_000
                  ).toFixed(2)} Lakh`
                : canEdit
                ? 'Editable by Active Role'
                : 'View-Only Mode'}
            </div>
          </div>
        </div>

        {/* Modal Sub-Navigation Bar */}
        <div className="px-4 py-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="inline-flex rounded bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setActiveModalTab('UPDATE_REASON')}
              className={`px-3 py-1 rounded font-bold cursor-pointer transition ${
                activeModalTab === 'UPDATE_REASON'
                  ? 'bg-[#1d446e] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              1. Assign Deviation Code & Predefined Reason
            </button>
            <button
              type="button"
              onClick={() => setActiveModalTab('RECORD_HISTORY')}
              className={`px-3 py-1 rounded font-bold cursor-pointer transition ${
                activeModalTab === 'RECORD_HISTORY'
                  ? 'bg-[#1d446e] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              2. Record History ({recordHistoryRows.length} Days)
            </button>
            <button
              type="button"
              onClick={() => setActiveModalTab('CHANGE_LOGS')}
              className={`px-3 py-1 rounded font-bold cursor-pointer transition ${
                activeModalTab === 'CHANGE_LOGS'
                  ? 'bg-[#1d446e] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              3. Change Logs ({itemChangeLogs.length})
            </button>
          </div>

          {saveSuccessMsg && (
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {saveSuccessMsg}
            </span>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-4 text-xs">
          {/* =================================================================
              TAB 1: ASSIGN DEVIATION CODE & PREDEFINED REASON DROP-DOWN
              ================================================================= */}
          {activeModalTab === 'UPDATE_REASON' && (
            <form onSubmit={handleSave} className="space-y-4">
              {!canEdit && (
                <div className="p-2.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-center justify-between">
                  <span>
                    <strong>View-Only Mode:</strong>{' '}
                    {mode === 'DISPATCH'
                      ? 'Log on as Demand Planner (and click "Unrelease to Edit" if plan is locked) to update Dispatch Deviation Codes.'
                      : 'Log on as Demand Planner or Production Manager to update Production Deviation Codes.'}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                {/* Step 1: Predefined Deviation Code Drop-Down */}
                <div className="md:col-span-8">
                  <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                    1. Select Predefined Deviation Code (Niyojan 2.0 Reason Catalog) *
                  </label>
                  <select
                    disabled={!canEdit}
                    value={selectedCode}
                    onChange={(e) => handleCodeChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#1d446e] disabled:opacity-60"
                  >
                    {mode === 'DISPATCH' ? (
                      DISPATCH_DEVIATION_CODE_MASTER.map((d) => (
                        <option key={d.code} value={d.code}>
                          {d.code} — {d.label} [{d.category} · Owner: {d.ownerDept}]
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="ON_TARGET">
                          ON_TARGET — 100% Shift Target Achieved (No Deviation)
                        </option>
                        {PRODUCTION_DEVIATION_CODES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label} [{c.category}]
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </div>

                {/* Actual Qty Quick Adjust */}
                <div className="md:col-span-4">
                  <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1">
                    Actual {mode === 'DISPATCH' ? 'Dispatch (Mvt 601)' : 'Prod (Mvt 101)'} Qty
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={!canEdit}
                    value={editableActualQty}
                    onChange={(e) => setEditableActualQty(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-800 font-mono font-bold text-right disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Step 2: Predefined Standard Reason Drop-Down */}
              <div className="space-y-2">
                <label className="block font-bold text-slate-800 dark:text-slate-200">
                  2. Select Standard Reason for Deviation (Drop-Down List for [{selectedCode}]) *
                </label>
                <select
                  disabled={!canEdit}
                  value={selectedPresetReason}
                  onChange={(e) => {
                    setSelectedPresetReason(e.target.value);
                    setCustomReasonText(e.target.value);
                  }}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-800 font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#1d446e] disabled:opacity-60"
                >
                  {activePresetCatalog.reasons.map((r, idx) => (
                    <option key={idx} value={r}>
                      Standard Reason #{idx + 1}: {r}
                    </option>
                  ))}
                </select>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Detailed Deviation Reason / Planner Note (Editable before saving):
                  </label>
                  <textarea
                    rows={2}
                    disabled={!canEdit}
                    value={customReasonText}
                    onChange={(e) => setCustomReasonText(e.target.value)}
                    placeholder="Select from predefined drop-down above or refine specific root-cause details..."
                    className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#1d446e] disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Step 3: Predefined Corrective / Recovery Action Drop-Down */}
              <div className="space-y-2">
                <label className="block font-bold text-slate-800 dark:text-slate-200">
                  3. Select Standard Corrective / Recovery Action (Drop-Down List)
                </label>
                <select
                  disabled={!canEdit}
                  value={selectedPresetAction}
                  onChange={(e) => {
                    setSelectedPresetAction(e.target.value);
                    setCustomActionText(e.target.value);
                  }}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-800 font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#1d446e] disabled:opacity-60"
                >
                  {activePresetCatalog.actions.map((act, idx) => (
                    <option key={idx} value={act}>
                      Standard Action #{idx + 1}: {act}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  disabled={!canEdit}
                  value={customActionText}
                  onChange={(e) => setCustomActionText(e.target.value)}
                  placeholder="Specific recovery action & target completion shift/time..."
                  className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#1d446e] disabled:opacity-60"
                />
              </div>

              {/* Compact Preview of Recent Change Logs right below the form */}
              <div className="border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
                <div className="px-3 py-1.5 bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] font-bold">
                  <span>Recent Change Log History for {targetPartNumber}</span>
                  <button
                    type="button"
                    onClick={() => setActiveModalTab('CHANGE_LOGS')}
                    className="text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    View Full Audit Log ({itemChangeLogs.length}) →
                  </button>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-32 overflow-y-auto">
                  {itemChangeLogs.slice(0, 3).map((log) => (
                    <div
                      key={log.id}
                      className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="flex items-center gap-1.5 font-mono">
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                          {log.timestamp}
                        </span>
                        <span>·</span>
                        <span className="text-rose-700 dark:text-rose-400 font-bold">
                          {log.previousCode} → {log.newCode}
                        </span>
                        <span>·</span>
                        <span className="font-sans text-slate-700 dark:text-slate-300">
                          {log.newReason}
                        </span>
                      </div>
                      <span className="text-slate-500 font-mono">{log.changedByRole}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 cursor-pointer font-semibold"
                >
                  Close
                </button>
                {canEdit && (
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded bg-[#1d446e] hover:bg-[#153456] text-white font-bold cursor-pointer shadow-xs"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Deviation & Log Change</span>
                  </button>
                )}
              </div>
            </form>
          )}

          {/* =================================================================
              TAB 2: SPECIFIC RECORD HISTORY (MULTI-DAY TIMELINE)
              ================================================================= */}
          {activeModalTab === 'RECORD_HISTORY' && (
            <div className="space-y-3">
              <div className="text-xs text-slate-600 dark:text-slate-400">
                Chronological multi-day{' '}
                {mode === 'DISPATCH'
                  ? 'Dispatch Plan vs. Actual (MB51 Mvt 601)'
                  : 'Shift Production Plan vs. Actual (MB51 Mvt 101)'}{' '}
                performance history for <strong>{targetPartNumber}</strong> ({targetProductName}).
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
                <table className="w-full text-xs border-collapse tabular-nums">
                  <thead>
                    <tr className="bg-[#f1f5f9] dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      <th className="py-2 px-2.5 text-left border-r border-slate-200 dark:border-slate-800">
                        Date
                      </th>
                      <th className="py-2 px-2.5 text-left border-r border-slate-200 dark:border-slate-800">
                        Material Doc (MB51)
                      </th>
                      <th className="py-2 px-2 text-right border-r border-slate-200 dark:border-slate-800">
                        Planned Qty
                      </th>
                      <th className="py-2 px-2 text-right border-r border-slate-200 dark:border-slate-800">
                        Actual Qty
                      </th>
                      <th className="py-2 px-2 text-right border-r border-slate-200 dark:border-slate-800">
                        Variance
                      </th>
                      <th className="py-2 px-2 text-left border-r border-slate-200 dark:border-slate-800">
                        Deviation Code
                      </th>
                      <th className="py-2 px-2.5 text-left">Historical Deviation Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono">
                    {recordHistoryRows.map((h, i) => (
                      <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="py-2 px-2.5 border-r border-slate-200 dark:border-slate-800 font-bold">
                          {h.date}
                        </td>
                        <td className="py-2 px-2.5 border-r border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                          {h.docNo}
                        </td>
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-bold text-blue-700 dark:text-blue-400">
                          {h.planQty.toLocaleString()}
                        </td>
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-bold text-emerald-700 dark:text-emerald-400">
                          {h.actualQty.toLocaleString()}
                        </td>
                        <td
                          className={`py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-bold ${
                            h.varianceQty < 0 ? 'text-rose-600' : 'text-emerald-600'
                          }`}
                        >
                          {h.varianceQty > 0 ? `+${h.varianceQty}` : h.varianceQty} pcs
                        </td>
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 font-bold text-slate-900 dark:text-white">
                          {h.code}
                        </td>
                        <td className="py-2 px-2.5 font-sans text-slate-700 dark:text-slate-300">
                          {h.reason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 3: ITEM CHANGE LOGS (CDHDR / CDPOS AUDIT TRAIL)
              ================================================================= */}
          {activeModalTab === 'CHANGE_LOGS' && (
            <div className="space-y-3">
              <div className="text-xs text-slate-600 dark:text-slate-400">
                Complete audit trail (Table <code className="font-mono font-bold">CDHDR / CDPOS</code>
                ) of all Deviation Code updates, reason changes, and plan revisions for{' '}
                <strong>{targetPartNumber}</strong>.
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
                <table className="w-full text-xs border-collapse tabular-nums">
                  <thead>
                    <tr className="bg-[#f1f5f9] dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      <th className="py-2 px-2.5 text-left border-r border-slate-200 dark:border-slate-800">
                        Timestamp
                      </th>
                      <th className="py-2 px-2 text-left border-r border-slate-200 dark:border-slate-800">
                        User / Role
                      </th>
                      <th className="py-2 px-2 text-left border-r border-slate-200 dark:border-slate-800">
                        Code Change
                      </th>
                      <th className="py-2 px-2 text-right border-r border-slate-200 dark:border-slate-800">
                        Plan / Act
                      </th>
                      <th className="py-2 px-2.5 text-left border-r border-slate-200 dark:border-slate-800">
                        Updated Deviation Reason
                      </th>
                      <th className="py-2 px-2.5 text-left">Corrective Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {itemChangeLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="py-2 px-2.5 border-r border-slate-200 dark:border-slate-800 font-mono text-[11px] font-bold">
                          {log.timestamp}
                        </td>
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 font-mono text-[11px]">
                          {log.changedByRole}
                        </td>
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 font-mono font-bold">
                          <span className="text-slate-500">{log.previousCode}</span>{' '}
                          <ArrowRight className="inline w-3 h-3 text-slate-400" />{' '}
                          <span className="text-rose-700 dark:text-rose-400">{log.newCode}</span>
                        </td>
                        <td className="py-2 px-2 border-r border-slate-200 dark:border-slate-800 text-right font-mono">
                          {log.planQty} / {log.actualQty}
                        </td>
                        <td className="py-2 px-2.5 border-r border-slate-200 dark:border-slate-800 font-medium text-slate-900 dark:text-white">
                          {log.newReason}
                        </td>
                        <td className="py-2 px-2.5 text-blue-800 dark:text-blue-300">
                          {log.correctiveAction}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
