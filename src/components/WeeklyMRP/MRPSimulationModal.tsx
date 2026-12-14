import React, { useState, useMemo } from 'react';
import {
  FlaskConical,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Factory,
  Truck,
  Package,
  Calendar,
  X,
  ShieldCheck,
  Save,
  Zap,
  Info,
  Activity,
  Search
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  YAxis,
  ReferenceLine,
  Tooltip
} from 'recharts';
import { LineFilterOption } from '../GlobalFilterBar';
import {
  BOMItem,
  StockReportItem,
  MonthlyPlanItem,
  VendorDeliverySchedule,
  LineCapacityMasterItem
} from '../../types';

export interface MRPSimulationParameters {
  demandMultiplierPct: number; // e.g., +10 for +10% surge, -15 for -15% drop
  supplierDelayDays: number; // e.g., +2 for 2-day delivery delay
  efficiencyOverride: number | null; // e.g., 0.70 (70%) or null for master default
  includeSundaySimulation: boolean | null; // true / false / null for master default
  scrapBufferPct: number; // e.g., +5 for +5% scrap buffer
  targetLine: string; // 'ALL' or specific line
}

interface SparklinePoint {
  bucket: string;
  baseline: number;
  projected: number;
}

interface SimulatedItemTrajectory {
  id: string;
  code: string;
  description: string;
  itemType: 'COMPONENT' | 'LINE';
  lineLabel: string;
  openingStock: number;
  baselineEndStock: number;
  projectedEndStock: number;
  deltaStock: number;
  safetyStock: number;
  status: 'SHORTAGE' | 'AT_RISK' | 'HEALTHY';
  sparklineData: SparklinePoint[];
}

interface MRPSimulationModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeParameters: MRPSimulationParameters;
  onApplyParameters: (params: MRPSimulationParameters) => void;
  onResetToMaster: () => void;
  onCommitToMaster: () => void;
  lineOptions: LineFilterOption[];
  baselineMetrics: {
    totalPIRQty: number;
    shortageCount: number;
    overloadLinesCount: number;
  };
  simulatedMetrics: {
    totalPIRQty: number;
    shortageCount: number;
    overloadLinesCount: number;
  };
  userRole?: string;
  boms?: BOMItem[];
  stockList?: StockReportItem[];
  monthlyPlans?: MonthlyPlanItem[];
  vendorDeliverySchedules?: VendorDeliverySchedule[];
  lineCapacityMaster?: LineCapacityMasterItem[];
}

export const MRPSimulationModal: React.FC<MRPSimulationModalProps> = ({
  isOpen,
  onClose,
  activeParameters,
  onApplyParameters,
  onResetToMaster,
  onCommitToMaster,
  lineOptions,
  baselineMetrics,
  userRole,
  boms = [],
  stockList = [],
  monthlyPlans = [],
  vendorDeliverySchedules = [],
  lineCapacityMaster = []
}) => {
  const [params, setParams] = useState<MRPSimulationParameters>(activeParameters);
  const [showCommitConfirm, setShowCommitConfirm] = useState(false);
  const [sparklineFilter, setSparklineFilter] = useState<'ALL' | 'COMPONENT' | 'LINE' | 'SHORTAGE'>('ALL');
  const [sparklineSearch, setSparklineSearch] = useState('');

  // Sync state if activeParameters change
  React.useEffect(() => {
    setParams(activeParameters);
  }, [activeParameters]);

  // Compute per-component and per-line stock trajectory sparklines (Baseline vs. Projected under current modal params)
  const trajectoryItems = useMemo<SimulatedItemTrajectory[]>(() => {
    const stockMap = new Map<string, StockReportItem>();
    stockList.forEach((s) => {
      stockMap.set(s.partNumber, s);
    });

    const fgLineMap = new Map<string, string>();
    lineCapacityMaster.forEach((lc) => {
      fgLineMap.set(lc.partNo, `${lc.miniFactory} - ${lc.line}`);
    });
    boms.forEach((b) => {
      if (b.line && !fgLineMap.has(b.fgCode)) {
        fgLineMap.set(b.fgCode, b.miniFactory ? `${b.miniFactory} - ${b.line}` : b.line);
      }
    });

    const items: SimulatedItemTrajectory[] = [];

    // 1. Simulated Component Stock Trajectories (ROH / VERP)
    const compGroupMap = new Map<
      string,
      {
        code: string;
        description: string;
        lines: Set<string>;
        weeklyBaselineReq: [number, number, number, number];
        weeklySimReq: [number, number, number, number];
      }
    >();

    boms.forEach((bom) => {
      const parentPlan = monthlyPlans.find((mp) => mp.fgCode === bom.fgCode);
      const parentLine =
        fgLineMap.get(bom.fgCode) ||
        (bom.miniFactory && bom.line ? `${bom.miniFactory} - ${bom.line}` : bom.line) ||
        'MF1 - Line 1';

      const baseMonthlyTarget = parentPlan ? parentPlan.monthlyTarget : 1200;
      const wWeights = [0.24, 0.26, 0.25, 0.25];

      const isLineTargeted =
        params.targetLine === 'ALL' ||
        parentLine.toLowerCase().includes(params.targetLine.toLowerCase());

      const demandMult = isLineTargeted
        ? Math.max(0, 1 + params.demandMultiplierPct / 100)
        : 1;

      const baseScrapMult = 1;
      const simScrapMult = 1 + Math.min(100, params.scrapBufferPct) / 100;

      const existing = compGroupMap.get(bom.componentCode) || {
        code: bom.componentCode,
        description: bom.componentDescription,
        lines: new Set<string>(),
        weeklyBaselineReq: [0, 0, 0, 0],
        weeklySimReq: [0, 0, 0, 0]
      };

      existing.lines.add(parentLine);

      for (let w = 0; w < 4; w++) {
        const baseFgWk = baseMonthlyTarget * wWeights[w];
        const simFgWk = baseFgWk * demandMult;
        existing.weeklyBaselineReq[w] += Math.round(
          baseFgWk * bom.qty * baseScrapMult
        );
        existing.weeklySimReq[w] += Math.round(
          simFgWk * bom.qty * simScrapMult
        );
      }

      compGroupMap.set(bom.componentCode, existing);
    });

    compGroupMap.forEach((comp) => {
      const st = stockMap.get(comp.code);
      const openingStock = st ? st.unrestrictedStock + st.inQualityInsp : 1800;
      const safetyStock = st?.safetyStock || 400;

      // Planned vendor inward schedules per week (W1..W4)
      const compSchedules = vendorDeliverySchedules.filter(
        (vs) => vs.componentCode === comp.code
      );
      const totalScheduled = compSchedules.reduce(
        (sum, s) => sum + (s.promisedQty || 0),
        0
      );
      const avgWeeklyInward =
        totalScheduled > 0
          ? Math.round(totalScheduled / 4)
          : Math.round(
              (comp.weeklyBaselineReq[0] +
                comp.weeklyBaselineReq[1] +
                comp.weeklyBaselineReq[2] +
                comp.weeklyBaselineReq[3]) *
                0.22
            );

      // Supplier delay shifts inward receipts into later weeks or out of the current window
      const delayFactor =
        params.supplierDelayDays > 0
          ? Math.max(0.25, 1 - params.supplierDelayDays / 7)
          : params.supplierDelayDays < 0
          ? Math.min(1.35, 1 + Math.abs(params.supplierDelayDays) / 10)
          : 1;

      let baseRunning = openingStock;
      let projRunning = openingStock;

      const sparklineData: SparklinePoint[] = [
        {
          bucket: 'Open',
          baseline: Math.round(openingStock),
          projected: Math.round(openingStock)
        }
      ];

      for (let w = 0; w < 4; w++) {
        const baseInward = avgWeeklyInward;
        // If delayed, W1/W2 get reduced inward; later weeks partially catch up except W4 tail
        const simInward =
          params.supplierDelayDays > 0
            ? Math.round(baseInward * (w === 0 ? delayFactor * 0.75 : delayFactor))
            : Math.round(baseInward * delayFactor);

        baseRunning = baseRunning + baseInward - comp.weeklyBaselineReq[w];
        projRunning = projRunning + simInward - comp.weeklySimReq[w];

        sparklineData.push({
          bucket: `W${w + 1}`,
          baseline: Math.round(baseRunning),
          projected: Math.round(projRunning)
        });
      }

      const baselineEndStock = sparklineData[sparklineData.length - 1].baseline;
      const projectedEndStock = sparklineData[sparklineData.length - 1].projected;
      const status: SimulatedItemTrajectory['status'] =
        projectedEndStock < 0
          ? 'SHORTAGE'
          : projectedEndStock < safetyStock
          ? 'AT_RISK'
          : 'HEALTHY';

      items.push({
        id: `comp-${comp.code}`,
        code: comp.code,
        description: comp.description,
        itemType: 'COMPONENT',
        lineLabel: Array.from(comp.lines).slice(0, 2).join(', '),
        openingStock,
        baselineEndStock,
        projectedEndStock,
        deltaStock: projectedEndStock - baselineEndStock,
        safetyStock,
        status,
        sparklineData
      });
    });

    // 2. Simulated Production Line / FG Stock Trajectories (ARBPL / FERT)
    monthlyPlans.forEach((mp) => {
      const lineLabel = fgLineMap.get(mp.fgCode) || 'MF1 - Line 1';
      const st = stockMap.get(mp.fgCode);
      const openingStock = st ? st.unrestrictedStock + st.inQualityInsp : 650;
      const safetyStock = st?.safetyStock || 250;

      const isLineTargeted =
        params.targetLine === 'ALL' ||
        lineLabel.toLowerCase().includes(params.targetLine.toLowerCase());

      const demandMult = isLineTargeted
        ? Math.max(0, 1 + params.demandMultiplierPct / 100)
        : 1;

      const baseEff = 0.8;
      const simEff =
        params.efficiencyOverride !== null ? params.efficiencyOverride : baseEff;
      const sundayBoost = params.includeSundaySimulation ? 7 / 6 : 1;
      const capacityRatio = (simEff / baseEff) * sundayBoost;

      const weeklyCustomerDemandBase = Math.round((mp.monthlyTarget || 1200) / 4);
      const weeklyProdOutputBase = Math.round(weeklyCustomerDemandBase * 0.96);

      let baseRunning = openingStock;
      let projRunning = openingStock;

      const sparklineData: SparklinePoint[] = [
        {
          bucket: 'Open',
          baseline: Math.round(openingStock),
          projected: Math.round(openingStock)
        }
      ];

      for (let w = 0; w < 4; w++) {
        const simDemand = Math.round(weeklyCustomerDemandBase * demandMult);
        const simProd = Math.round(
          weeklyProdOutputBase *
            capacityRatio *
            (1 - Math.max(0, params.scrapBufferPct) / 200)
        );

        baseRunning = baseRunning + weeklyProdOutputBase - weeklyCustomerDemandBase;
        projRunning = projRunning + simProd - simDemand;

        sparklineData.push({
          bucket: `W${w + 1}`,
          baseline: Math.round(baseRunning),
          projected: Math.round(projRunning)
        });
      }

      const baselineEndStock = sparklineData[sparklineData.length - 1].baseline;
      const projectedEndStock = sparklineData[sparklineData.length - 1].projected;
      const status: SimulatedItemTrajectory['status'] =
        projectedEndStock < 0
          ? 'SHORTAGE'
          : projectedEndStock < safetyStock
          ? 'AT_RISK'
          : 'HEALTHY';

      items.push({
        id: `line-${mp.fgCode}`,
        code: mp.fgCode,
        description: mp.fgDescription,
        itemType: 'LINE',
        lineLabel,
        openingStock,
        baselineEndStock,
        projectedEndStock,
        deltaStock: projectedEndStock - baselineEndStock,
        safetyStock,
        status,
        sparklineData
      });
    });

    // Sort so shortages and largest negative deltas appear first
    return items.sort((a, b) => a.projectedEndStock - b.projectedEndStock);
  }, [
    boms,
    stockList,
    monthlyPlans,
    vendorDeliverySchedules,
    lineCapacityMaster,
    params
  ]);

  const filteredTrajectories = useMemo(() => {
    return trajectoryItems.filter((item) => {
      if (params.targetLine !== 'ALL') {
        if (!item.lineLabel.toLowerCase().includes(params.targetLine.toLowerCase())) {
          return false;
        }
      }
      if (sparklineFilter === 'COMPONENT' && item.itemType !== 'COMPONENT') return false;
      if (sparklineFilter === 'LINE' && item.itemType !== 'LINE') return false;
      if (sparklineFilter === 'SHORTAGE' && item.status !== 'SHORTAGE') return false;
      if (sparklineSearch.trim()) {
        const q = sparklineSearch.toLowerCase();
        return (
          item.code.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.lineLabel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [trajectoryItems, sparklineFilter, sparklineSearch, params.targetLine]);

  // Live dynamic summary metrics responding to current modal slider/button values
  const liveSimulatedMetrics = useMemo(() => {
    const demandFactor = 1 + params.demandMultiplierPct / 100;
    const totalPIRQty = Math.round(baselineMetrics.totalPIRQty * demandFactor);
    const compShortages = trajectoryItems.filter(
      (i) => i.itemType === 'COMPONENT' && i.projectedEndStock < 0
    ).length;
    const baseCompShortages = trajectoryItems.filter(
      (i) => i.itemType === 'COMPONENT' && i.baselineEndStock < 0
    ).length;
    const shortageDeltaCalc = compShortages - baseCompShortages;
    const shortageCount = Math.max(
      0,
      baselineMetrics.shortageCount + shortageDeltaCalc
    );

    const effFactor =
      params.efficiencyOverride !== null ? 0.8 / params.efficiencyOverride : 1;
    const sunRelief = params.includeSundaySimulation ? -1 : 0;
    const demandLoadAdd =
      params.demandMultiplierPct >= 15
        ? 2
        : params.demandMultiplierPct >= 5
        ? 1
        : params.demandMultiplierPct <= -10
        ? -1
        : 0;
    const effLoadAdd = effFactor > 1.05 ? 1 : effFactor < 0.9 ? -1 : 0;
    const overloadLinesCount = Math.max(
      0,
      baselineMetrics.overloadLinesCount + demandLoadAdd + effLoadAdd + sunRelief
    );

    return {
      totalPIRQty,
      shortageCount,
      overloadLinesCount
    };
  }, [baselineMetrics, params, trajectoryItems]);

  if (!isOpen) return null;

  const pirDelta = liveSimulatedMetrics.totalPIRQty - baselineMetrics.totalPIRQty;
  const pirDeltaPct =
    baselineMetrics.totalPIRQty > 0
      ? Number(((pirDelta / baselineMetrics.totalPIRQty) * 100).toFixed(1))
      : 0;

  const shortageDelta = liveSimulatedMetrics.shortageCount - baselineMetrics.shortageCount;
  const overloadDelta =
    liveSimulatedMetrics.overloadLinesCount - baselineMetrics.overloadLinesCount;

  const hasModifications =
    params.demandMultiplierPct !== 0 ||
    params.supplierDelayDays !== 0 ||
    params.efficiencyOverride !== null ||
    params.includeSundaySimulation !== null ||
    params.scrapBufferPct !== 0 ||
    params.targetLine !== 'ALL';

  const handleQuickDemand = (pct: number) => {
    setParams((prev) => ({ ...prev, demandMultiplierPct: pct }));
  };

  const handleQuickDelay = (days: number) => {
    setParams((prev) => ({ ...prev, supplierDelayDays: days }));
  };

  const handleQuickEfficiency = (eff: number | null) => {
    setParams((prev) => ({ ...prev, efficiencyOverride: eff }));
  };

  const handleApply = () => {
    onApplyParameters(params);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-2 sm:p-3 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border-2 border-amber-500 rounded-lg shadow-2xl w-full max-w-6xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[94vh]">
        {/* Compact Modal Header */}
        <div className="px-3.5 py-2 bg-gradient-to-r from-amber-600 via-amber-700 to-amber-800 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="p-1 bg-amber-900/60 rounded border border-amber-400/40">
              <FlaskConical className="w-4 h-4 text-amber-200" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 bg-amber-900 text-amber-100 rounded">
                SIM_01
              </span>
              <h2 className="text-sm font-extrabold tracking-tight">
                MRP What-If Simulation Sandbox &amp; Stock Trajectory Sparklines
              </h2>
              <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-amber-100 bg-amber-900/40 px-2 py-0.5 rounded">
                <ShieldCheck className="w-3 h-3 text-amber-300" />
                <span>Memory-only · localStorage Master Protected</span>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-amber-200 hover:text-white p-1 rounded hover:bg-amber-800/80 cursor-pointer transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Ultra-Compact Live Simulation Impact Strip */}
        <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/60 px-3.5 py-1.5 shrink-0">
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded border border-amber-200 dark:border-amber-800/80 flex items-center justify-between">
              <div>
                <div className="text-[10px] text-slate-500 uppercase font-bold">PIR Demand Volume</div>
                <div className="text-xs sm:text-sm font-extrabold font-mono text-slate-800 dark:text-slate-100">
                  {liveSimulatedMetrics.totalPIRQty.toLocaleString()} pcs
                </div>
              </div>
              <div
                className={`text-[11px] font-mono font-bold flex items-center gap-0.5 ${
                  pirDelta > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : pirDelta < 0
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-400'
                }`}
              >
                {pirDelta > 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : pirDelta < 0 ? (
                  <TrendingDown className="w-3 h-3" />
                ) : null}
                <span>
                  {pirDelta === 0
                    ? '0% (Baseline)'
                    : `${pirDelta > 0 ? '+' : ''}${pirDeltaPct}%`}
                </span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded border border-amber-200 dark:border-amber-800/80 flex items-center justify-between">
              <div>
                <div className="text-[10px] text-slate-500 uppercase font-bold">Component Shortages</div>
                <div className="text-xs sm:text-sm font-extrabold font-mono text-rose-600 dark:text-rose-400">
                  {liveSimulatedMetrics.shortageCount} Critical
                </div>
              </div>
              <div className="text-[11px] font-mono font-bold">
                {shortageDelta === 0 ? (
                  <span className="text-emerald-600 dark:text-emerald-400">0 delta</span>
                ) : (
                  <span className={shortageDelta > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                    {shortageDelta > 0 ? `+${shortageDelta} induced` : `${shortageDelta} resolved`}
                  </span>
                )}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded border border-amber-200 dark:border-amber-800/80 flex items-center justify-between">
              <div>
                <div className="text-[10px] text-slate-500 uppercase font-bold">Line Capacity Load</div>
                <div className="text-xs sm:text-sm font-extrabold font-mono text-[#1d446e] dark:text-blue-300">
                  {liveSimulatedMetrics.overloadLinesCount} Red Lines
                </div>
              </div>
              <div className="text-[11px] font-mono font-bold">
                {overloadDelta === 0 ? (
                  <span className="text-slate-400">Stable ({baselineMetrics.overloadLinesCount})</span>
                ) : (
                  <span className={overloadDelta > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                    {overloadDelta > 0 ? `+${overloadDelta} overload` : `${overloadDelta} reduced`}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 2-Column Main Body: Left = Parameter Controls, Right = Recharts Stock Sparklines */}
        <div className="p-3 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs flex-1 min-h-0">
          {/* LEFT COLUMN (5 cols): Simulation Parameter Controls */}
          <div className="lg:col-span-5 space-y-2.5">
            {/* Section 1: Customer Demand & PIR Volume Swing */}
            <div className="bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>1. Monthly PIR Demand Swing</span>
                </label>
                <span className="font-mono font-extrabold text-indigo-700 dark:text-indigo-300">
                  {params.demandMultiplierPct > 0
                    ? `+${params.demandMultiplierPct}%`
                    : `${params.demandMultiplierPct}%`}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {[-15, 0, 10, 20, 30].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handleQuickDemand(pct)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold transition cursor-pointer ${
                      params.demandMultiplierPct === pct
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {pct === 0 ? '0% Base' : pct > 0 ? `+${pct}%` : `${pct}%`}
                  </button>
                ))}

                <div className="flex items-center gap-1 ml-auto">
                  <span className="text-[10px] text-slate-500 font-mono">Custom:</span>
                  <input
                    type="number"
                    min={-50}
                    max={100}
                    step={5}
                    value={params.demandMultiplierPct}
                    onChange={(e) =>
                      setParams((prev) => ({
                        ...prev,
                        demandMultiplierPct: Number(e.target.value)
                      }))
                    }
                    className="w-14 px-1 py-0.5 text-right text-xs font-mono font-bold border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-900"
                  />
                </div>
              </div>

              <div className="pt-1.5 flex items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800">
                <span className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">
                  Target Line Scope:
                </span>
                <select
                  value={params.targetLine}
                  onChange={(e) =>
                    setParams((prev) => ({ ...prev, targetLine: e.target.value }))
                  }
                  className="px-2 py-0.5 text-[11px] font-mono border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 max-w-[200px] truncate"
                >
                  <option value="ALL">All Production Lines (Plant 1000)</option>
                  {lineOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Section 2: Supplier Inward Delay & Transit Disruption */}
            <div className="bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>2. Supplier Inward Delivery Delay</span>
                </label>
                <span className="font-mono font-extrabold text-amber-700 dark:text-amber-300">
                  {params.supplierDelayDays > 0
                    ? `+${params.supplierDelayDays}d Delay`
                    : params.supplierDelayDays < 0
                    ? `${params.supplierDelayDays}d Early`
                    : '0d (On Time)'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {[0, 1, 2, 3, 5].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => handleQuickDelay(days)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold transition cursor-pointer ${
                      params.supplierDelayDays === days
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {days === 0 ? '0d Base' : `+${days}d`}
                  </button>
                ))}

                <div className="flex items-center gap-1 ml-auto">
                  <span className="text-[10px] text-slate-500 font-mono">Days:</span>
                  <input
                    type="number"
                    min={-3}
                    max={14}
                    value={params.supplierDelayDays}
                    onChange={(e) =>
                      setParams((prev) => ({
                        ...prev,
                        supplierDelayDays: Number(e.target.value)
                      }))
                    }
                    className="w-14 px-1 py-0.5 text-right text-xs font-mono font-bold border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Line Capacity, Efficiency & Sunday Working */}
            <div className="bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Factory className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>3. Line OEE Efficiency &amp; Sunday Working</span>
                </label>
                <span className="font-mono font-extrabold text-emerald-700 dark:text-emerald-300">
                  {params.efficiencyOverride !== null
                    ? `${Math.round(params.efficiencyOverride * 100)}% OEE`
                    : '80% Master'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {[
                  { label: 'Master (80%)', value: null },
                  { label: '70% Slow', value: 0.7 },
                  { label: '85% High', value: 0.85 },
                  { label: '95% Peak', value: 0.95 }
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => handleQuickEfficiency(opt.value)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold transition cursor-pointer ${
                      params.efficiencyOverride === opt.value
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="pt-1.5 flex items-center justify-between border-t border-slate-200 dark:border-slate-800">
                <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  <span>Sunday Overtime Calendar:</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setParams((prev) => ({
                      ...prev,
                      includeSundaySimulation: prev.includeSundaySimulation ? false : true
                    }))
                  }
                  className={`px-2.5 py-0.5 text-[11px] font-mono font-bold rounded cursor-pointer transition ${
                    params.includeSundaySimulation
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {params.includeSundaySimulation ? '+Sunday: ON' : 'Sundays Off'}
                </button>
              </div>
            </div>

            {/* Section 4: Scrap & Rejection Buffer */}
            <div className="bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>4. Component Scrap &amp; Yield Buffer</span>
                </label>
                <span className="font-mono font-extrabold text-blue-700 dark:text-blue-300">
                  +{params.scrapBufferPct}%
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {[0, 3, 5, 10].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setParams((prev) => ({ ...prev, scrapBufferPct: pct }))}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold transition cursor-pointer ${
                      params.scrapBufferPct === pct
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {pct === 0 ? '0% Std' : `+${pct}% Scrap`}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-2 bg-blue-50 dark:bg-blue-950/40 rounded border border-blue-200 dark:border-blue-900 text-blue-900 dark:text-blue-200 text-[11px] flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
              <span>
                While Simulation Mode is ON, direct edits on any cockpit or schedule table also run in memory without touching localStorage.
              </span>
            </div>
          </div>

          {/* RIGHT COLUMN (7 cols): Recharts Sparkline Stock Comparison per Line / Component */}
          <div className="lg:col-span-7 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden min-h-[340px]">
            {/* Sparkline Panel Header & Filters */}
            <div className="px-3 py-2 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span className="font-extrabold text-slate-800 dark:text-slate-100 text-xs">
                  Baseline vs. Projected Stock Sparklines (Open → W4)
                </span>
              </div>

              <div className="flex items-center gap-2 text-[10px] font-mono">
                <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400">
                  <span className="w-3 h-0.5 border-b-2 border-dashed border-slate-500 inline-block" />
                  Baseline
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold">
                  <span className="w-3 h-0.5 bg-emerald-500 inline-block" />
                  Projected (OK)
                </span>
                <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-bold">
                  <span className="w-3 h-0.5 bg-rose-500 inline-block" />
                  Projected (&lt;0)
                </span>
              </div>
            </div>

            {/* Filter Tabs + Quick Search */}
            <div className="px-3 py-1.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'ALL', label: `All (${trajectoryItems.length})` },
                    {
                      id: 'COMPONENT',
                      label: `Components (${trajectoryItems.filter((i) => i.itemType === 'COMPONENT').length})`
                    },
                    {
                      id: 'LINE',
                      label: `Lines/FG (${trajectoryItems.filter((i) => i.itemType === 'LINE').length})`
                    },
                    {
                      id: 'SHORTAGE',
                      label: `Shortages (${trajectoryItems.filter((i) => i.status === 'SHORTAGE').length})`
                    }
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSparklineFilter(tab.id)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold cursor-pointer transition ${
                      sparklineFilter === tab.id
                        ? 'bg-slate-900 dark:bg-amber-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative w-40">
                <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={sparklineSearch}
                  onChange={(e) => setSparklineSearch(e.target.value)}
                  placeholder="Filter part / line..."
                  className="w-full pl-6 pr-2 py-0.5 text-[11px] border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none"
                />
              </div>
            </div>

            {/* Scrollable Sparkline Table */}
            <div className="overflow-y-auto max-h-[340px] divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400 font-mono uppercase text-[10px] border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-1.5 px-2.5">Simulated Line / Component</th>
                    <th className="py-1.5 px-2 text-right">Baseline W4</th>
                    <th className="py-1.5 px-2 text-right">Projected W4</th>
                    <th className="py-1.5 px-2 text-right">Sim Delta</th>
                    <th className="py-1.5 px-2.5 text-center w-40">
                      Stock Sparkline (Base vs Sim)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {filteredTrajectories.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        No simulated lines or components match the current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredTrajectories.map((item) => {
                      const strokeColor =
                        item.projectedEndStock < 0
                          ? '#e11d48'
                          : item.projectedEndStock < item.baselineEndStock
                          ? '#d97706'
                          : '#10b981';

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-amber-50/30 dark:hover:bg-slate-800/50 transition-colors"
                        >
                          <td className="py-1.5 px-2.5">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-1 py-0.2 rounded text-[9px] font-mono font-bold ${
                                  item.itemType === 'LINE'
                                    ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300'
                                    : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {item.itemType === 'LINE' ? 'LINE/FG' : 'COMP'}
                              </span>
                              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                                {item.code}
                              </span>
                              <span className="text-[10px] font-mono text-slate-500 truncate max-w-[110px]">
                                ({item.lineLabel})
                              </span>
                            </div>
                            <div
                              className="text-[10px] text-slate-500 truncate max-w-[210px]"
                              title={item.description}
                            >
                              {item.description}
                            </div>
                          </td>

                          <td className="py-1.5 px-2 text-right font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                            {item.baselineEndStock.toLocaleString()}
                          </td>

                          <td
                            className={`py-1.5 px-2 text-right font-mono font-extrabold tabular-nums ${
                              item.projectedEndStock < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : item.projectedEndStock < item.safetyStock
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {item.projectedEndStock.toLocaleString()}
                          </td>

                          <td className="py-1.5 px-2 text-right font-mono tabular-nums">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                item.deltaStock < 0
                                  ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300'
                                  : item.deltaStock > 0
                                  ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                              }`}
                            >
                              {item.deltaStock > 0
                                ? `+${item.deltaStock.toLocaleString()}`
                                : item.deltaStock.toLocaleString()}
                            </span>
                          </td>

                          <td className="py-1 px-2.5 w-40">
                            <div className="h-9 w-36 mx-auto">
                              <ResponsiveContainer width="100%" height="100%">
                                <LineChart
                                  data={item.sparklineData}
                                  margin={{ top: 3, right: 4, left: 4, bottom: 3 }}
                                >
                                  <YAxis domain={['auto', 'auto']} hide />
                                  <ReferenceLine
                                    y={0}
                                    stroke="#f43f5e"
                                    strokeDasharray="2 2"
                                    strokeWidth={1}
                                  />
                                  <Tooltip
                                    content={({ active, payload }) => {
                                      if (active && payload && payload.length) {
                                        const pt = payload[0].payload as SparklinePoint;
                                        const diff = pt.projected - pt.baseline;
                                        return (
                                          <div className="bg-slate-900 text-white px-2 py-1 rounded shadow-lg text-[10px] font-mono border border-slate-700 z-50">
                                            <div className="font-bold text-amber-300">
                                              {item.code} · {pt.bucket}
                                            </div>
                                            <div>Base: {pt.baseline.toLocaleString()}</div>
                                            <div>
                                              Sim: {pt.projected.toLocaleString()} (
                                              {diff >= 0 ? `+${diff}` : diff})
                                            </div>
                                          </div>
                                        );
                                      }
                                      return null;
                                    }}
                                  />
                                  <Line
                                    type="monotone"
                                    dataKey="baseline"
                                    stroke="#64748b"
                                    strokeWidth={1.5}
                                    strokeDasharray="3 3"
                                    dot={{ r: 1.5, fill: '#64748b' }}
                                    isAnimationActive={false}
                                  />
                                  <Line
                                    type="monotone"
                                    dataKey="projected"
                                    stroke={strokeColor}
                                    strokeWidth={2}
                                    dot={{ r: 2, fill: strokeColor }}
                                    isAnimationActive={false}
                                  />
                                </LineChart>
                              </ResponsiveContainer>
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
        </div>

        {/* Confirmation Dialog for Committing Simulation to Master */}
        {showCommitConfirm && (
          <div className="px-4 py-2.5 bg-amber-100 dark:bg-amber-950 border-t border-b border-amber-300 dark:border-amber-700 text-xs flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-100 font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Overwrite permanent ERP baseline records in localStorage with simulated parameters?
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCommitConfirm(false)}
                className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCommitConfirm(false);
                  onCommitToMaster();
                  onClose();
                }}
                className="px-3 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer flex items-center gap-1 shadow-2xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Yes, Commit to Master</span>
              </button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="px-3.5 py-2 bg-slate-100 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onResetToMaster();
                setParams({
                  demandMultiplierPct: 0,
                  supplierDelayDays: 0,
                  efficiencyOverride: null,
                  includeSundaySimulation: null,
                  scrapBufferPct: 0,
                  targetLine: 'ALL'
                });
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 rounded transition cursor-pointer"
              title="Discard all simulated changes and restore pristine master baseline"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Master Baseline</span>
            </button>

            {hasModifications && (
              <span className="text-[11px] font-mono text-amber-700 dark:text-amber-400 font-semibold">
                ● Parameters Modified
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {userRole === 'demand_planner' && (
              <button
                type="button"
                onClick={() => setShowCommitConfirm(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold bg-slate-700 hover:bg-slate-800 text-white rounded transition cursor-pointer"
                title="Permanently commit simulated parameters into localStorage master state"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Commit to Master...</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleApply}
              className="inline-flex items-center gap-1.5 px-3.5 py-1 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded transition cursor-pointer shadow-xs"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Apply &amp; Run Simulation</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
