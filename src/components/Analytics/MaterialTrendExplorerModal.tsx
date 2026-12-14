import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Search,
  TrendingUp,
  TrendingDown,
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  BarChart3,
  Layers,
  Calendar,
  FileText,
  RotateCcw,
  Package
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell
} from 'recharts';
import {
  MB51TransactionItem,
  BOMItem,
  StockReportItem
} from '../../types';
import { normalizeToISODate } from '../../utils/mb52LockEngine';

export interface MaterialTrendExplorerModalProps {
  isOpen: boolean;
  onClose: () => void;
  mb51Transactions: MB51TransactionItem[];
  boms?: BOMItem[];
  stockList?: StockReportItem[];
  initialPartNumber?: string | null;
}

type MaterialCategoryScope = 'ALL' | 'FG' | 'RM' | 'PM';
type ChartViewMode = 'INFLOW_VS_OUTFLOW' | 'NET_CUMULATIVE' | 'MVT_BREAKDOWN';

interface PartCatalogEntry {
  partNumber: string;
  description: string;
  category: 'FG' | 'RM' | 'PM';
  uom: string;
  currentStock: number | null;
  safetyStock: number | null;
  mb51Count: number;
  totalInflow: number;
  totalOutflow: number;
  latestPostingDate: string;
}

interface MonthlyMovementPoint {
  monthKey: string;
  monthLabel: string;
  inflowQty: number;
  outflowQty: number;
  netChange: number;
  cumulativeNetFlow: number;
  docCount: number;
  mvt101Inflow: number;
  mvt602ReversalInflow: number;
  mvt601DispatchOutflow: number;
  mvt641StoOutflow: number;
  mvt261ConsumptionOutflow: number;
  otherFlowQty: number;
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

function formatMonthLabel(monthKey: string): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const [yr, mo] = monthKey.split('-');
  const idx = Math.max(0, Math.min(11, parseInt(mo, 10) - 1));
  return `${MONTH_NAMES[idx]} ${yr}`;
}

function derivePartCategory(partNumber: string, explicitType?: string): 'FG' | 'RM' | 'PM' {
  if (explicitType === 'FG' || explicitType === 'RM' || explicitType === 'PM') {
    return explicitType;
  }
  if (partNumber.startsWith('7')) return 'FG';
  if (partNumber.startsWith('8')) return 'PM';
  return 'RM';
}

export interface ClassifiedMB51Direction {
  direction: 'INFLOW' | 'OUTFLOW';
  signedQty: number;
  absQty: number;
  mvtLabel: string;
}

export function classifyMB51MovementDirection(
  tx: MB51TransactionItem
): ClassifiedMB51Direction {
  const mvt = String(tx.movementType || '').trim();
  const absQty = Math.abs(Number(tx.quantity) || 0);

  if (mvt === '101' || mvt === '131' || mvt === '501' || mvt === '561') {
    const label =
      tx.classification === 'FG_PRODUCTION_RECEIPT'
        ? `${mvt} FG Prod Receipt`
        : `${mvt} GR Receipt`;
    return {
      direction: 'INFLOW',
      signedQty: absQty,
      absQty,
      mvtLabel: label
    };
  }

  if (mvt === '602' || tx.classification === 'FG_DISPATCH_REVERSAL') {
    return {
      direction: 'INFLOW',
      signedQty: absQty,
      absQty,
      mvtLabel: '602 Dispatch Reversal (Return)'
    };
  }

  if (mvt === '601' || tx.classification === 'FG_DISPATCH') {
    return {
      direction: 'OUTFLOW',
      signedQty: -absQty,
      absQty,
      mvtLabel: '601 Customer GI'
    };
  }

  if (mvt === '641' || tx.classification === 'FG_STO_TRANSFER') {
    return {
      direction: 'OUTFLOW',
      signedQty: -absQty,
      absQty,
      mvtLabel: '641 STO Transfer GI'
    };
  }

  if (mvt === '261' || mvt === '201') {
    return {
      direction: 'OUTFLOW',
      signedQty: -absQty,
      absQty,
      mvtLabel: `${mvt} Prod Consumption GI`
    };
  }

  if (
    tx.classification === 'FG_PRODUCTION_RECEIPT' ||
    tx.classification === 'RMPM_RECEIPT'
  ) {
    return {
      direction: 'INFLOW',
      signedQty: absQty,
      absQty,
      mvtLabel: `${mvt || 'IN'} Receipt`
    };
  }

  return {
    direction: 'OUTFLOW',
    signedQty: -absQty,
    absQty,
    mvtLabel: `${mvt || 'GI'} Issue / Consumption`
  };
}

export const MaterialTrendExplorerModal: React.FC<MaterialTrendExplorerModalProps> = ({
  isOpen,
  onClose,
  mb51Transactions,
  boms = [],
  stockList = [],
  initialPartNumber
}) => {
  const [partSearch, setPartSearch] = useState('');
  const [categoryScope, setCategoryScope] = useState<MaterialCategoryScope>('ALL');
  const [chartMode, setChartMode] = useState<ChartViewMode>('INFLOW_VS_OUTFLOW');
  const [selectedMonthFilter, setSelectedMonthFilter] = useState<string | null>(null);
  const [selectedPartNumber, setSelectedPartNumber] = useState<string>('');

  // Build unified catalog of parts sorted so parts with richer MB51 movement history appear prominently
  const partCatalog = useMemo<PartCatalogEntry[]>(() => {
    const map = new Map<string, PartCatalogEntry>();

    // Seed from Stock List
    stockList.forEach((st) => {
      if (st.isPreviousUpload) return;
      const existing = map.get(st.partNumber);
      const totalStock = (Number(st.unrestrictedStock) || 0) + (Number(st.inQualityInsp) || 0);
      if (!existing) {
        map.set(st.partNumber, {
          partNumber: st.partNumber,
          description: st.materialDescription,
          category: derivePartCategory(st.partNumber, st.materialType),
          uom: st.uom || 'PC',
          currentStock: totalStock,
          safetyStock: Number(st.safetyStock) || 0,
          mb51Count: 0,
          totalInflow: 0,
          totalOutflow: 0,
          latestPostingDate: ''
        });
      } else if (existing.currentStock === null) {
        existing.currentStock = totalStock;
        existing.safetyStock = Number(st.safetyStock) || 0;
      }
    });

    // Seed from BOM Master (FG + Child Components)
    boms.forEach((bom) => {
      if (!map.has(bom.fgCode)) {
        map.set(bom.fgCode, {
          partNumber: bom.fgCode,
          description: bom.fgDescription,
          category: 'FG',
          uom: 'PC',
          currentStock: null,
          safetyStock: null,
          mb51Count: 0,
          totalInflow: 0,
          totalOutflow: 0,
          latestPostingDate: ''
        });
      }
      if (!map.has(bom.componentCode)) {
        map.set(bom.componentCode, {
          partNumber: bom.componentCode,
          description: bom.componentDescription,
          category: derivePartCategory(bom.componentCode, bom.category),
          uom: bom.uom || 'PC',
          currentStock: null,
          safetyStock: null,
          mb51Count: 0,
          totalInflow: 0,
          totalOutflow: 0,
          latestPostingDate: ''
        });
      }
    });

    // Aggregate MB51 counts, totals, and any MB51-only parts
    mb51Transactions.forEach((tx) => {
      const partNo = tx.partNumber;
      if (!partNo) return;
      const dir = classifyMB51MovementDirection(tx);
      const isoDate = normalizeToISODate(tx.postingDate);

      let entry = map.get(partNo);
      if (!entry) {
        entry = {
          partNumber: partNo,
          description: tx.materialDescription || partNo,
          category: derivePartCategory(partNo),
          uom: tx.uom || 'PC',
          currentStock: null,
          safetyStock: null,
          mb51Count: 0,
          totalInflow: 0,
          totalOutflow: 0,
          latestPostingDate: ''
        };
        map.set(partNo, entry);
      }

      entry.mb51Count += 1;
      if (dir.direction === 'INFLOW') {
        entry.totalInflow += dir.absQty;
      } else {
        entry.totalOutflow += dir.absQty;
      }
      if (isoDate && isoDate > entry.latestPostingDate) {
        entry.latestPostingDate = isoDate;
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      // Parts with MB51 activity first, then by document count desc, then part number
      if (b.mb51Count !== a.mb51Count) return b.mb51Count - a.mb51Count;
      return a.partNumber.localeCompare(b.partNumber);
    });
  }, [mb51Transactions, boms, stockList]);

  // Synchronize selected part when modal opens or initialPartNumber changes
  useEffect(() => {
    if (!isOpen) return;
    setSelectedMonthFilter(null);
    if (initialPartNumber) {
      setSelectedPartNumber(initialPartNumber);
      setCategoryScope('ALL');
      setPartSearch('');
      return;
    }
    if (!selectedPartNumber || !partCatalog.some((p) => p.partNumber === selectedPartNumber)) {
      const firstActive = partCatalog.find((p) => p.mb51Count > 0) || partCatalog[0];
      if (firstActive) {
        setSelectedPartNumber(firstActive.partNumber);
      }
    }
  }, [isOpen, initialPartNumber, partCatalog]);

  const filteredCatalog = useMemo(() => {
    const q = partSearch.trim().toLowerCase();
    return partCatalog.filter((entry) => {
      if (categoryScope !== 'ALL' && entry.category !== categoryScope) return false;
      if (!q) return true;
      return (
        entry.partNumber.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q)
      );
    });
  }, [partCatalog, categoryScope, partSearch]);

  const activePart = useMemo(() => {
    return (
      partCatalog.find((p) => p.partNumber === selectedPartNumber) ||
      filteredCatalog[0] ||
      partCatalog[0] ||
      null
    );
  }, [partCatalog, filteredCatalog, selectedPartNumber]);

  // Filter MB51 documents for the active selected part
  const partTransactions = useMemo(() => {
    if (!activePart) return [];
    return mb51Transactions
      .filter((tx) => tx.partNumber === activePart.partNumber)
      .map((tx) => {
        const isoDate = normalizeToISODate(tx.postingDate) || tx.postingDate;
        const monthKey = isoDate.slice(0, 7);
        const classified = classifyMB51MovementDirection(tx);
        return {
          ...tx,
          isoDate,
          monthKey,
          classified
        };
      })
      .sort((a, b) => b.isoDate.localeCompare(a.isoDate));
  }, [mb51Transactions, activePart]);

  // Aggregate by Month (YYYY-MM) chronologically for Monthly Inflow vs Outflow trend charts
  const monthlySeries = useMemo<MonthlyMovementPoint[]>(() => {
    if (partTransactions.length === 0) return [];
    const monthMap = new Map<string, MonthlyMovementPoint>();

    partTransactions.forEach((tx) => {
      const mKey = tx.monthKey || 'Unknown';
      let bucket = monthMap.get(mKey);
      if (!bucket) {
        bucket = {
          monthKey: mKey,
          monthLabel: formatMonthLabel(mKey),
          inflowQty: 0,
          outflowQty: 0,
          netChange: 0,
          cumulativeNetFlow: 0,
          docCount: 0,
          mvt101Inflow: 0,
          mvt602ReversalInflow: 0,
          mvt601DispatchOutflow: 0,
          mvt641StoOutflow: 0,
          mvt261ConsumptionOutflow: 0,
          otherFlowQty: 0
        };
        monthMap.set(mKey, bucket);
      }

      const qty = tx.classified.absQty;
      const mvt = String(tx.movementType || '').trim();
      bucket.docCount += 1;

      if (tx.classified.direction === 'INFLOW') {
        bucket.inflowQty += qty;
        if (mvt === '602') {
          bucket.mvt602ReversalInflow += qty;
        } else {
          bucket.mvt101Inflow += qty;
        }
      } else {
        bucket.outflowQty += qty;
        if (mvt === '601') {
          bucket.mvt601DispatchOutflow += qty;
        } else if (mvt === '641') {
          bucket.mvt641StoOutflow += qty;
        } else if (mvt === '261' || mvt === '201') {
          bucket.mvt261ConsumptionOutflow += qty;
        } else {
          bucket.otherFlowQty += qty;
        }
      }
    });

    const sorted = Array.from(monthMap.values()).sort((a, b) =>
      a.monthKey.localeCompare(b.monthKey)
    );

    let runningCumulative = 0;
    return sorted.map((m) => {
      const net = m.inflowQty - m.outflowQty;
      runningCumulative += net;
      return {
        ...m,
        netChange: net,
        cumulativeNetFlow: runningCumulative
      };
    });
  }, [partTransactions]);

  const kpiSummary = useMemo(() => {
    const totalInflow = monthlySeries.reduce((s, m) => s + m.inflowQty, 0);
    const totalOutflow = monthlySeries.reduce((s, m) => s + m.outflowQty, 0);
    const netDelta = totalInflow - totalOutflow;
    const activeMonthsCount = monthlySeries.length;
    const avgMonthlyInflow =
      activeMonthsCount > 0 ? Math.round(totalInflow / activeMonthsCount) : 0;
    const avgMonthlyOutflow =
      activeMonthsCount > 0 ? Math.round(totalOutflow / activeMonthsCount) : 0;
    const peakInflowMonth =
      monthlySeries.length > 0
        ? [...monthlySeries].sort((a, b) => b.inflowQty - a.inflowQty)[0]
        : null;
    const peakOutflowMonth =
      monthlySeries.length > 0
        ? [...monthlySeries].sort((a, b) => b.outflowQty - a.outflowQty)[0]
        : null;

    return {
      totalInflow,
      totalOutflow,
      netDelta,
      activeMonthsCount,
      avgMonthlyInflow,
      avgMonthlyOutflow,
      peakInflowMonth,
      peakOutflowMonth
    };
  }, [monthlySeries]);

  const visibleLedgerDocs = useMemo(() => {
    if (!selectedMonthFilter) return partTransactions;
    return partTransactions.filter((tx) => tx.monthKey === selectedMonthFilter);
  }, [partTransactions, selectedMonthFilter]);

  const handleExportMonthlyCSV = () => {
    if (!activePart || monthlySeries.length === 0) return;
    const headers = [
      'Part Number',
      'Description',
      'Category',
      'Month',
      'Total Inflow (+)',
      'Total Outflow (-)',
      'Net Movement',
      'Cumulative Net Flow',
      'Mvt 101 GR',
      'Mvt 602 Reversal (+)',
      'Mvt 261 Consumption (-)',
      'Mvt 601 GI (-)',
      'Mvt 641 STO (-)',
      'MB51 Documents Count',
      'UOM'
    ];
    const rows = monthlySeries.map((m) => [
      `"${activePart.partNumber}"`,
      `"${activePart.description.replace(/"/g, '""')}"`,
      activePart.category,
      m.monthKey,
      m.inflowQty,
      m.outflowQty,
      m.netChange,
      m.cumulativeNetFlow,
      m.mvt101Inflow,
      m.mvt602ReversalInflow,
      m.mvt261ConsumptionOutflow,
      m.mvt601DispatchOutflow,
      m.mvt641StoOutflow,
      m.docCount,
      activePart.uom
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `MB51_Material_Trend_${activePart.partNumber}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[1px] p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="material-trend-explorer-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl shadow-2xl w-full max-w-[1360px] max-h-[92vh] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-4 py-3 bg-[#142d4c] dark:bg-slate-950 text-white border-b border-slate-700 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-500/20 border border-blue-400/40 flex items-center justify-center text-blue-200">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="material-trend-explorer-title"
                className="text-sm sm:text-base font-bold tracking-tight flex items-center gap-2"
              >
                <span>Material Trend Explorer — Monthly Inflow vs. Outflow</span>
              </h2>
              <p className="text-[11px] text-slate-300 font-mono">
                Live Niyojan 2.0 MB51 Material Document Ledger ·{' '}
                {mb51Transactions.length.toLocaleString()} total docs across{' '}
                {partCatalog.filter((p) => p.mb51Count > 0).length} active materials
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {monthlySeries.length > 0 && (
              <button
                type="button"
                onClick={handleExportMonthlyCSV}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 transition cursor-pointer"
                title="Export monthly inflow vs outflow table to CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Trend CSV</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-slate-800/80 hover:bg-rose-600 text-slate-200 hover:text-white border border-slate-600 transition cursor-pointer"
              title="Close Material Trend Explorer"
              aria-label="Close Material Trend Explorer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Workspace Split: Left Part Selector Rail + Right Chart & Ledger */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left 3 Cols: Searchable Material Part Catalog */}
          <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-col min-h-[200px] max-h-[260px] lg:max-h-none overflow-hidden">
            <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={partSearch}
                  onChange={(e) => setPartSearch(e.target.value)}
                  placeholder="Filter part code or name..."
                  className="w-full pl-8 pr-7 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                {partSearch && (
                  <button
                    type="button"
                    onClick={() => setPartSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    title="Clear search"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Material Category Scope Tabs */}
              <div className="grid grid-cols-4 gap-1 bg-slate-200/70 dark:bg-slate-800 p-0.5 rounded-md text-[11px] font-semibold">
                {(['ALL', 'RM', 'PM', 'FG'] as MaterialCategoryScope[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryScope(cat)}
                    className={`py-1 rounded text-center transition cursor-pointer ${
                      categoryScope === cat
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-bold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Part List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
              {filteredCatalog.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  No materials match &ldquo;{partSearch}&rdquo;
                </div>
              ) : (
                filteredCatalog.map((entry) => {
                  const isSelected = activePart?.partNumber === entry.partNumber;
                  return (
                    <button
                      key={entry.partNumber}
                      type="button"
                      onClick={() => {
                        setSelectedPartNumber(entry.partNumber);
                        setSelectedMonthFilter(null);
                      }}
                      className={`w-full text-left px-3 py-2.5 transition cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50 dark:bg-blue-950/60 border-r-2 border-blue-600'
                          : 'hover:bg-white dark:hover:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {entry.partNumber}
                        </span>
                        <span className="font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                          {entry.category} · {entry.mb51Count} docs
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                        {entry.description}
                      </div>
                      {entry.mb51Count > 0 && (
                        <div className="flex items-center gap-2 mt-1 text-[10px] font-mono tabular-nums">
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            +{entry.totalInflow.toLocaleString()}
                          </span>
                          <span className="text-slate-400">/</span>
                          <span className="text-rose-700 dark:text-rose-400 font-semibold">
                            -{entry.totalOutflow.toLocaleString()}
                          </span>
                          <span className="text-slate-400 ml-auto">{entry.uom}</span>
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right 9 Cols: Analytics Header, Recharts Canvas, Monthly Table & Document Ledger */}
          <div className="lg:col-span-9 overflow-y-auto p-4 space-y-4 bg-white dark:bg-slate-900">
            {activePart ? (
              <>
                {/* Selected Part Header + Telemetry Strip */}
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {activePart.partNumber}
                      </span>
                      <span>·</span>
                      <span>
                        {activePart.category === 'FG'
                          ? 'Finished Good (FERT)'
                          : activePart.category === 'PM'
                          ? 'Packaging Material (VERP)'
                          : 'Raw Material / Component (ROH)'}
                      </span>
                      <span>·</span>
                      <span>UOM: {activePart.uom}</span>
                      {activePart.currentStock !== null && (
                        <>
                          <span>·</span>
                          <span className="text-blue-700 dark:text-blue-400 font-semibold tabular-nums">
                            MB52 Stock: {activePart.currentStock.toLocaleString()} {activePart.uom}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                      {activePart.description}
                    </h3>
                  </div>

                  {/* View Mode Switcher */}
                  <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-800 text-xs font-semibold self-start">
                    <button
                      type="button"
                      onClick={() => setChartMode('INFLOW_VS_OUTFLOW')}
                      className={`px-2.5 py-1.5 rounded-md transition cursor-pointer whitespace-nowrap ${
                        chartMode === 'INFLOW_VS_OUTFLOW'
                          ? 'bg-slate-900 dark:bg-blue-600 text-white font-bold'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Inflow vs. Outflow
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartMode('NET_CUMULATIVE')}
                      className={`px-2.5 py-1.5 rounded-md transition cursor-pointer whitespace-nowrap ${
                        chartMode === 'NET_CUMULATIVE'
                          ? 'bg-slate-900 dark:bg-blue-600 text-white font-bold'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Net &amp; Cumulative Flow
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartMode('MVT_BREAKDOWN')}
                      className={`px-2.5 py-1.5 rounded-md transition cursor-pointer whitespace-nowrap ${
                        chartMode === 'MVT_BREAKDOWN'
                          ? 'bg-slate-900 dark:bg-blue-600 text-white font-bold'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      By Movement Type
                    </button>
                  </div>
                </div>

                {/* 4 Clean Single-Elevation KPI Figures */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <span>Total Inflow (101 / 602)</span>
                      <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                    </div>
                    <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                      +{kpiSummary.totalInflow.toLocaleString()}{' '}
                      <span className="text-xs font-normal text-slate-500">{activePart.uom}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      Avg {kpiSummary.avgMonthlyInflow.toLocaleString()} {activePart.uom}/mo
                    </div>
                  </div>

                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <span>Total Outflow (261 / 601 / 641)</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-rose-600" />
                    </div>
                    <div className="text-lg font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400 mt-1">
                      -{kpiSummary.totalOutflow.toLocaleString()}{' '}
                      <span className="text-xs font-normal text-slate-500">{activePart.uom}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      Avg {kpiSummary.avgMonthlyOutflow.toLocaleString()} {activePart.uom}/mo
                    </div>
                  </div>

                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <span>Net Historical Balance</span>
                      {kpiSummary.netDelta >= 0 ? (
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
                      )}
                    </div>
                    <div
                      className={`text-lg font-bold font-mono tabular-nums mt-1 ${
                        kpiSummary.netDelta >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {kpiSummary.netDelta > 0
                        ? `+${kpiSummary.netDelta.toLocaleString()}`
                        : kpiSummary.netDelta.toLocaleString()}{' '}
                      <span className="text-xs font-normal text-slate-500">{activePart.uom}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {kpiSummary.netDelta >= 0 ? 'Net stock build' : 'Net inventory drawdown'}
                    </div>
                  </div>

                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <span>MB51 Coverage</span>
                      <Calendar className="w-3.5 h-3.5 text-blue-600" />
                    </div>
                    <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                      {kpiSummary.activeMonthsCount}{' '}
                      <span className="text-xs font-normal text-slate-500">
                        mo · {partTransactions.length} docs
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {kpiSummary.peakOutflowMonth
                        ? `Peak outflow: ${kpiSummary.peakOutflowMonth.monthLabel}`
                        : 'No recorded movements'}
                    </div>
                  </div>
                </div>

                {/* Recharts Visualization Surface */}
                {monthlySeries.length === 0 ? (
                  <div className="p-10 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/40 text-center">
                    <Package className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      No MB51 Stock Movements Recorded for {activePart.partNumber}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                      Upload MB51 material documents (Mvt 101, 261, 601, 641, or 602) or select a
                      material with active movement logs from the left panel to visualize monthly
                      inflow vs. outflow trends.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 bg-white dark:bg-slate-950/40">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                          {chartMode === 'INFLOW_VS_OUTFLOW' &&
                            'Monthly Inflow vs. Outflow Trend with Net Delta'}
                          {chartMode === 'NET_CUMULATIVE' &&
                            'Monthly Net Movement & Cumulative Stock Flow'}
                          {chartMode === 'MVT_BREAKDOWN' &&
                            'Monthly Movement Type Composition (101 / 602 / 261 / 601 / 641)'}
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Click any row in the Monthly Breakdown table below to filter material
                          documents for that month.
                        </p>
                      </div>
                      {selectedMonthFilter && (
                        <button
                          type="button"
                          onClick={() => setSelectedMonthFilter(null)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset Month Filter ({formatMonthLabel(selectedMonthFilter)})</span>
                        </button>
                      )}
                    </div>

                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        {chartMode === 'INFLOW_VS_OUTFLOW' ? (
                          <ComposedChart
                            data={monthlySeries}
                            margin={{ top: 10, right: 16, left: 4, bottom: 4 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis
                              dataKey="monthLabel"
                              tick={{ fontSize: 11, fill: '#475569' }}
                              axisLine={{ stroke: '#cbd5e1' }}
                              tickLine={false}
                            />
                            <YAxis
                              tick={{ fontSize: 11, fill: '#475569' }}
                              axisLine={false}
                              tickLine={false}
                              width={64}
                              tickFormatter={(v) => Number(v).toLocaleString()}
                            />
                            <Tooltip
                              contentStyle={{
                                fontSize: '11px',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                backgroundColor: '#ffffff',
                                color: '#0f172a'
                              }}
                              formatter={(value: unknown, name: unknown) => [
                                `${Number(value).toLocaleString()} ${activePart.uom}`,
                                name === 'inflowQty'
                                  ? 'Monthly Inflow (+)'
                                  : name === 'outflowQty'
                                  ? 'Monthly Outflow (-)'
                                  : 'Net Change (Inflow - Outflow)'
                              ]}
                            />
                            <Legend
                              wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
                              formatter={(val) =>
                                val === 'inflowQty'
                                  ? 'Inflow (+ Receipts / Reversals)'
                                  : val === 'outflowQty'
                                  ? 'Outflow (- Dispatches / Consumption)'
                                  : 'Net Monthly Delta'
                              }
                            />
                            <ReferenceLine y={0} stroke="#64748b" strokeDasharray="3 3" />
                            <Bar
                              dataKey="inflowQty"
                              fill="#059669"
                              radius={[4, 4, 0, 0]}
                              maxBarSize={42}
                            />
                            <Bar
                              dataKey="outflowQty"
                              fill="#e11d48"
                              radius={[4, 4, 0, 0]}
                              maxBarSize={42}
                            />
                            <Line
                              type="monotone"
                              dataKey="netChange"
                              stroke="#1d4ed8"
                              strokeWidth={2.5}
                              dot={{ r: 4, fill: '#1d4ed8', stroke: '#ffffff', strokeWidth: 1.5 }}
                              activeDot={{ r: 6 }}
                            />
                          </ComposedChart>
                        ) : chartMode === 'NET_CUMULATIVE' ? (
                          <ComposedChart
                            data={monthlySeries}
                            margin={{ top: 10, right: 16, left: 4, bottom: 4 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis
                              dataKey="monthLabel"
                              tick={{ fontSize: 11, fill: '#475569' }}
                              axisLine={{ stroke: '#cbd5e1' }}
                              tickLine={false}
                            />
                            <YAxis
                              tick={{ fontSize: 11, fill: '#475569' }}
                              axisLine={false}
                              tickLine={false}
                              width={64}
                              tickFormatter={(v) => Number(v).toLocaleString()}
                            />
                            <Tooltip
                              contentStyle={{
                                fontSize: '11px',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                backgroundColor: '#ffffff',
                                color: '#0f172a'
                              }}
                              formatter={(value: unknown, name: unknown) => [
                                `${Number(value).toLocaleString()} ${activePart.uom}`,
                                name === 'netChange'
                                  ? 'Monthly Net Delta'
                                  : 'Cumulative Net Movement'
                              ]}
                            />
                            <Legend
                              wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
                              formatter={(val) =>
                                val === 'netChange'
                                  ? 'Monthly Net Movement (Inflow - Outflow)'
                                  : 'Cumulative Net Trajectory'
                              }
                            />
                            <ReferenceLine y={0} stroke="#475569" strokeWidth={1.2} />
                            <Area
                              type="monotone"
                              dataKey="cumulativeNetFlow"
                              stroke="#2563eb"
                              fill="#dbeafe"
                              fillOpacity={0.55}
                              strokeWidth={2}
                            />
                            <Bar dataKey="netChange" maxBarSize={44} radius={[4, 4, 0, 0]}>
                              {monthlySeries.map((entry) => (
                                <Cell
                                  key={entry.monthKey}
                                  fill={entry.netChange >= 0 ? '#059669' : '#e11d48'}
                                />
                              ))}
                            </Bar>
                          </ComposedChart>
                        ) : (
                          <BarChart
                            data={monthlySeries}
                            margin={{ top: 10, right: 16, left: 4, bottom: 4 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis
                              dataKey="monthLabel"
                              tick={{ fontSize: 11, fill: '#475569' }}
                              axisLine={{ stroke: '#cbd5e1' }}
                              tickLine={false}
                            />
                            <YAxis
                              tick={{ fontSize: 11, fill: '#475569' }}
                              axisLine={false}
                              tickLine={false}
                              width={64}
                              tickFormatter={(v) => Number(v).toLocaleString()}
                            />
                            <Tooltip
                              contentStyle={{
                                fontSize: '11px',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                backgroundColor: '#ffffff',
                                color: '#0f172a'
                              }}
                            />
                            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                            <Bar
                              dataKey="mvt101Inflow"
                              name="101 GR Receipt (+)"
                              stackId="inflow"
                              fill="#059669"
                              maxBarSize={38}
                            />
                            <Bar
                              dataKey="mvt602ReversalInflow"
                              name="602 GI Reversal (+)"
                              stackId="inflow"
                              fill="#0d9488"
                              maxBarSize={38}
                            />
                            <Bar
                              dataKey="mvt261ConsumptionOutflow"
                              name="261 Consumption (-)"
                              stackId="outflow"
                              fill="#f59e0b"
                              maxBarSize={38}
                            />
                            <Bar
                              dataKey="mvt601DispatchOutflow"
                              name="601 Customer GI (-)"
                              stackId="outflow"
                              fill="#e11d48"
                              maxBarSize={38}
                            />
                            <Bar
                              dataKey="mvt641StoOutflow"
                              name="641 STO Transfer (-)"
                              stackId="outflow"
                              fill="#6366f1"
                              maxBarSize={38}
                            />
                          </BarChart>
                        )}
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {/* Monthly Aggregated Summary & Raw MB51 Ledger Split */}
                {monthlySeries.length > 0 && (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                    {/* Monthly Summary Table (5 cols) */}
                    <div className="xl:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                      <div className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-blue-600" />
                          Monthly Inflow vs. Outflow Summary
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">
                          Click row to filter docs
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-100/80 dark:bg-slate-800 text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                              <th className="py-2 px-2.5">Month</th>
                              <th className="py-2 px-2.5 text-right">Inflow (+)</th>
                              <th className="py-2 px-2.5 text-right">Outflow (-)</th>
                              <th className="py-2 px-2.5 text-right">Net</th>
                              <th className="py-2 px-2.5 text-center">Docs</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                            {monthlySeries.map((m) => {
                              const isSelected = selectedMonthFilter === m.monthKey;
                              return (
                                <tr
                                  key={m.monthKey}
                                  onClick={() =>
                                    setSelectedMonthFilter(isSelected ? null : m.monthKey)
                                  }
                                  className={`cursor-pointer transition ${
                                    isSelected
                                      ? 'bg-blue-50 dark:bg-blue-950/60 font-semibold'
                                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                  }`}
                                >
                                  <td className="py-2 px-2.5 font-mono font-bold text-slate-900 dark:text-slate-100">
                                    {m.monthLabel}
                                  </td>
                                  <td className="py-2 px-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                                    +{m.inflowQty.toLocaleString()}
                                  </td>
                                  <td className="py-2 px-2.5 text-right font-mono tabular-nums text-rose-700 dark:text-rose-400">
                                    -{m.outflowQty.toLocaleString()}
                                  </td>
                                  <td
                                    className={`py-2 px-2.5 text-right font-mono tabular-nums font-bold ${
                                      m.netChange >= 0
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : 'text-rose-700 dark:text-rose-400'
                                    }`}
                                  >
                                    {m.netChange > 0
                                      ? `+${m.netChange.toLocaleString()}`
                                      : m.netChange.toLocaleString()}
                                  </td>
                                  <td className="py-2 px-2.5 text-center font-mono tabular-nums text-slate-500">
                                    {m.docCount}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* MB51 Material Document Ledger (7 cols) */}
                    <div className="xl:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                      <div className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                          MB51 Material Documents ({visibleLedgerDocs.length})
                          {selectedMonthFilter && (
                            <span className="font-mono text-blue-700 dark:text-blue-400">
                              · {formatMonthLabel(selectedMonthFilter)}
                            </span>
                          )}
                        </span>
                        {selectedMonthFilter && (
                          <button
                            type="button"
                            onClick={() => setSelectedMonthFilter(null)}
                            className="text-[11px] font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            Show all months
                          </button>
                        )}
                      </div>
                      <div className="overflow-x-auto max-h-60 overflow-y-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="sticky top-0 z-10">
                            <tr className="bg-slate-100 dark:bg-slate-800 text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                              <th className="py-2 px-2.5">Posting Date</th>
                              <th className="py-2 px-2.5">Mat. Doc</th>
                              <th className="py-2 px-2.5">Movement Type</th>
                              <th className="py-2 px-2.5 text-right">Quantity</th>
                              <th className="py-2 px-2.5">SLOC</th>
                              <th className="py-2 px-2.5">Partner / Line / Order</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                            {visibleLedgerDocs.map((tx) => {
                              const isInflow = tx.classified.direction === 'INFLOW';
                              return (
                                <tr
                                  key={tx.id}
                                  className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                                >
                                  <td className="py-1.5 px-2.5 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                    {tx.isoDate}
                                  </td>
                                  <td className="py-1.5 px-2.5 font-mono font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                                    {tx.materialDocument}
                                  </td>
                                  <td className="py-1.5 px-2.5 text-[11px]">
                                    <span
                                      className={`font-semibold ${
                                        isInflow
                                          ? 'text-emerald-700 dark:text-emerald-400'
                                          : 'text-rose-700 dark:text-rose-400'
                                      }`}
                                    >
                                      {tx.classified.mvtLabel}
                                    </span>
                                  </td>
                                  <td
                                    className={`py-1.5 px-2.5 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                                      isInflow
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : 'text-rose-700 dark:text-rose-400'
                                    }`}
                                  >
                                    {isInflow ? '+' : '-'}
                                    {tx.classified.absQty.toLocaleString()} {tx.uom}
                                  </td>
                                  <td className="py-1.5 px-2.5 font-mono text-slate-500">
                                    {tx.storageLocation}
                                  </td>
                                  <td className="py-1.5 px-2.5 text-[11px] text-slate-600 dark:text-slate-300 truncate max-w-[200px]">
                                    {tx.vendorOrCustomer || tx.poOrOrderNumber || '—'}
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
              </>
            ) : (
              <div className="p-12 text-center text-sm text-slate-500">
                No material records available.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
