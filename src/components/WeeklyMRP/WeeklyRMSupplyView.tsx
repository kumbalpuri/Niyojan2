import React, { useState } from 'react';
import {
  Layers,
  AlertTriangle,
  CheckCircle2,
  Download,
  Search,
  Users,
  Building2,
  Calendar,
  Truck,
  AlertCircle,
  BarChart3
} from 'lucide-react';
import {
  MonthlyPlanItem,
  WeekDefinition,
  BOMItem,
  VendorBuyerItem,
  MB51TransactionItem,
  StockReportItem,
  VendorDeliverySchedule,
  RMWeeklyRequirementSummary
} from '../../types';
import {
  computeRMWeeklyRequirements,
  resolveMonthMB52UploadDate,
  getActiveMonthWeeks,
  formatShortMB52Date
} from '../../utils/weeklyMrpEngine';
import {
  usePersistentTableSort,
  TableSortPinBar,
  SortColumnOption
} from '../../utils/persistentTableSort';

interface WeeklyRMSupplyViewProps {
  monthlyPlans: MonthlyPlanItem[];
  weeks: WeekDefinition[];
  boms: BOMItem[];
  vendorBuyers: VendorBuyerItem[];
  mb51List: MB51TransactionItem[];
  stockList: StockReportItem[];
  vendorDeliverySchedules?: VendorDeliverySchedule[];
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  openingStockDate?: string;
  onUpdateOpeningStockDate?: (date: string) => void;
  globalSearchTerm: string;
  onOpenMaterialTrendExplorer?: (partNumber: string) => void;
}

export const WeeklyRMSupplyView: React.FC<WeeklyRMSupplyViewProps> = ({
  monthlyPlans,
  weeks,
  boms,
  vendorBuyers,
  mb51List,
  stockList,
  vendorDeliverySchedules = [],
  selectedMonth,
  onSelectMonth,
  openingStockDate,
  onUpdateOpeningStockDate,
  globalSearchTerm,
  onOpenMaterialTrendExplorer
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [buyerFilter, setBuyerFilter] = useState<string>('ALL');
  const [categoryFilter] = useState<'ALL' | 'RM' | 'PM'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SHORTAGE' | 'WARNING' | 'OK'>('ALL');
  const [selectedCompForDetail, setSelectedCompForDetail] =
    useState<RMWeeklyRequirementSummary | null>(null);

  const allMonthWeeks = weeks
    .filter((w) => w.month === selectedMonth)
    .sort((a, b) => a.weekNo - b.weekNo);

  // Resolve effective MB52 upload date for the selected month
  const effectiveMb52Date = resolveMonthMB52UploadDate(
    stockList,
    selectedMonth,
    openingStockDate
  );
  const formattedMb52Date = formatShortMB52Date(effectiveMb52Date);

  // Only show non-elapsed weeks (weeks ending on or after the MB52 upload date)
  const activeMonthWeeks = getActiveMonthWeeks(
    weeks,
    selectedMonth,
    effectiveMb52Date
  );

  // Track which weeks were already elapsed prior to the MB52 upload date
  const elapsedWeeks = allMonthWeeks.filter(
    (w) => !activeMonthWeeks.some((aw) => aw.id === w.id)
  );

  const summaries = computeRMWeeklyRequirements(
    selectedMonth,
    monthlyPlans,
    weeks,
    boms,
    vendorBuyers,
    mb51List,
    stockList,
    effectiveMb52Date,
    vendorDeliverySchedules
  );

  const uniqueBuyers = Array.from(new Set(summaries.map((s) => s.buyerName))).filter(Boolean);

  const filteredSummaries = summaries.filter((s) => {
    const term = searchTerm.trim().toLowerCase();
    const globalTerm = globalSearchTerm.trim().toLowerCase();

    const matchesSearch =
      !term ||
      s.componentCode.toLowerCase().includes(term) ||
      s.componentDescription.toLowerCase().includes(term) ||
      s.vendorName.toLowerCase().includes(term) ||
      s.buyerName.toLowerCase().includes(term);

    const matchesGlobal =
      !globalTerm ||
      s.componentCode.toLowerCase().includes(globalTerm) ||
      s.componentDescription.toLowerCase().includes(globalTerm) ||
      s.vendorName.toLowerCase().includes(globalTerm) ||
      s.buyerName.toLowerCase().includes(globalTerm);

    const matchesBuyer = buyerFilter === 'ALL' || s.buyerName === buyerFilter;
    const matchesCategory = categoryFilter === 'ALL' || s.category === categoryFilter;
    const matchesStatus = statusFilter === 'ALL' || s.overallStatus === statusFilter;

    return matchesSearch && matchesGlobal && matchesBuyer && matchesCategory && matchesStatus;
  });

  const rmSortColumns = React.useMemo<SortColumnOption<RMWeeklyRequirementSummary>[]>(
    () => [
      {
        key: 'CRITICALITY',
        label: 'Criticality (Shortages First)',
        defaultDirection: 'asc',
        compare: (a, b) => {
          const rank = (st: RMWeeklyRequirementSummary['overallStatus']) =>
            st === 'SHORTAGE' ? 1 : st === 'WARNING' ? 2 : 3;
          const rDiff = rank(a.overallStatus) - rank(b.overallStatus);
          if (rDiff !== 0) return rDiff;
          return b.maxShortageQty - a.maxShortageQty;
        }
      },
      {
        key: 'DATE',
        label: 'Expected Delivery Date (Oldest First)',
        defaultDirection: 'asc',
        compare: (a, b) => {
          const dA = a.nextExpectedDeliveryDate || '9999-12-31';
          const dB = b.nextExpectedDeliveryDate || '9999-12-31';
          const dDiff = dA.localeCompare(dB);
          if (dDiff !== 0) return dDiff;
          return b.maxShortageQty - a.maxShortageQty;
        }
      },
      {
        key: 'MAX_SHORTAGE',
        label: 'Max Shortage Qty',
        defaultDirection: 'asc',
        compare: (a, b) => b.maxShortageQty - a.maxShortageQty
      },
      {
        key: 'CURRENT_STOCK',
        label: `Current Stock (${formattedMb52Date})`,
        defaultDirection: 'asc',
        compare: (a, b) => a.currentStock - b.currentStock
      },
      {
        key: 'EXPECTED_RECEIPT',
        label: 'Expected Receipt',
        defaultDirection: 'asc',
        compare: (a, b) => b.totalExpectedReceipt - a.totalExpectedReceipt
      },
      {
        key: 'GROSS_REQ',
        label: 'Total Gross Req',
        defaultDirection: 'asc',
        compare: (a, b) => b.totalGrossRequirement - a.totalGrossRequirement
      },
      {
        key: 'PART_CODE',
        label: 'Component Code',
        defaultDirection: 'asc',
        compare: (a, b) => a.componentCode.localeCompare(b.componentCode)
      }
    ],
    [formattedMb52Date]
  );

  const {
    sortedItems: sortedSummaries,
    sortState: rmSortState,
    handleSelectColumn: handleSelectRmSortCol,
    handleTogglePin: handleToggleRmSortPin,
    handleResetDefault: handleResetRmSortDefault
  } = usePersistentTableSort(
    'weekly_rm_supply_v1',
    filteredSummaries,
    rmSortColumns,
    'CRITICALITY',
    'asc'
  );

  // KPI Calculations (strictly from MB52 upload date onwards)
  const criticalShortageCount = summaries.filter((s) => s.overallStatus === 'SHORTAGE').length;
  const warningCount = summaries.filter((s) => s.overallStatus === 'WARNING').length;
  const totalGrossReq = filteredSummaries.reduce(
    (sum, s) => sum + s.totalGrossRequirement,
    0
  );
  const totalExpectedReceipts = filteredSummaries.reduce(
    (sum, s) => sum + s.totalExpectedReceipt,
    0
  );

  const handleExportCSV = () => {
    const headers = [
      'Component Code',
      'Component Description',
      'Category',
      'Buyer Name',
      'Vendor Name',
      'Vendor Code',
      'Lead Time (Days)',
      `Current Stock (MB52: ${formattedMb52Date})`,
      'Safety Stock',
      `Total Expected Receipt (From ${formattedMb52Date})`,
      ...activeMonthWeeks.flatMap((w) => [
        `${w.weekLabel} Gross Req (From MB52)`,
        `${w.weekLabel} Expected Delivery`,
        `${w.weekLabel} Projected Stock`,
        `${w.weekLabel} Status`
      ]),
      `Total Gross Req (From ${formattedMb52Date})`,
      'Overall Status'
    ];

    const rows = sortedSummaries.map((s) => {
      const weekCols = s.weeks.flatMap((w) => [
        w.grossRequirement,
        w.expectedDeliveryQty,
        w.projectedStock,
        w.status
      ]);

      return [
        `"${s.componentCode}"`,
        `"${s.componentDescription}"`,
        `"${s.category}"`,
        `"${s.buyerName}"`,
        `"${s.vendorName}"`,
        `"${s.vendorCode}"`,
        s.leadTimeDays,
        s.currentStock,
        s.safetyStock,
        s.totalExpectedReceipt,
        ...weekCols,
        s.totalGrossRequirement,
        `"${s.overallStatus}"`
      ];
    });

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Weekly_RM_MRP_Consolidated_${selectedMonth}_MB52_${effectiveMb52Date}.csv`;
    link.click();
  };

  return (
    <div className="space-y-2">
      {/* Compact Header, Month Selector, MB52 Baseline Badge, Filters & Export Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-slate-200 shadow-2xs text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <div className="w-6 h-6 rounded bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
              <Layers className="w-3.5 h-3.5" />
            </div>
            <h1 className="text-sm font-bold text-slate-900">Weekly RM/PM MRP Matrix</h1>
          </div>

          <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded px-2 py-0.5">
            <Calendar className="w-3.5 h-3.5 text-amber-600" />
            <span className="font-semibold text-slate-600">Month:</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => onSelectMonth(e.target.value)}
              className="text-xs font-bold bg-transparent text-slate-900 focus:outline-none font-mono"
            />
          </div>

          {/* MB52 Upload Baseline Date Picker & Elapsed Week Indicator */}
          <div
            className="flex items-center gap-1.5 bg-blue-50 border border-blue-200 text-blue-900 px-2 py-0.5 rounded font-mono text-[11px] font-bold"
            title={`Current Stock & Gross Requirements are dynamically derived from the MB52 upload date (${formattedMb52Date}). Elapsed weeks prior to ${formattedMb52Date} are excluded, and partial weeks are prorated for active days from ${formattedMb52Date} onwards.`}
          >
            <span>MB52 Upload Date:</span>
            {onUpdateOpeningStockDate ? (
              <input
                type="date"
                value={effectiveMb52Date}
                onChange={(e) => {
                  if (e.target.value) {
                    onUpdateOpeningStockDate(e.target.value);
                  }
                }}
                className="bg-white border border-blue-300 text-blue-900 rounded px-1.5 py-0.2 text-[11px] font-mono font-bold focus:outline-none focus:border-blue-500 cursor-pointer"
              />
            ) : (
              <span>{formattedMb52Date}</span>
            )}
            {elapsedWeeks.length > 0 && (
              <span className="px-1.5 py-0.2 bg-blue-100 text-blue-800 rounded text-[10px] font-semibold">
                Elapsed Hidden: {elapsedWeeks.map((w) => `W${w.weekNo}`).join(', ')}
              </span>
            )}
          </div>

          <div className="relative w-44">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search component, vendor..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-7 pr-2 py-1 text-xs border border-slate-300 rounded focus:outline-none focus:border-amber-500"
            />
          </div>

          <select
            value={buyerFilter}
            onChange={(e) => setBuyerFilter(e.target.value)}
            className="px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-700 font-medium"
          >
            <option value="ALL">All Buyers ({uniqueBuyers.length})</option>
            {uniqueBuyers.map((buyer) => (
              <option key={buyer} value={buyer}>
                {buyer}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded">
            <button
              onClick={() => setStatusFilter('ALL')}
              className={`px-2 py-0.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                statusFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setStatusFilter('SHORTAGE')}
              className={`px-2 py-0.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                statusFilter === 'SHORTAGE'
                  ? 'bg-red-600 text-white'
                  : 'text-slate-600 hover:text-red-700'
              }`}
            >
              Shortage ({criticalShortageCount})
            </button>
            <button
              onClick={() => setStatusFilter('WARNING')}
              className={`px-2 py-0.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                statusFilter === 'WARNING'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-600 hover:text-amber-700'
              }`}
            >
              Warning ({warningCount})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-500 font-medium">
            <strong className="text-slate-900">{filteredSummaries.length}</strong> Materials
          </span>
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-300 rounded hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Slim 5-Column KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">
        <div className="bg-white px-3 py-2 rounded-lg border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-600 font-semibold">
              Gross RM/PM Req (From {formattedMb52Date})
            </div>
            <div className="text-[10px] text-slate-400">
              {activeMonthWeeks.length} active weeks • {boms.length} BOM relations
            </div>
          </div>
          <div className="text-base font-extrabold text-slate-900 font-mono">
            {totalGrossReq.toLocaleString()}
          </div>
        </div>

        <div className="bg-white px-3 py-2 rounded-lg border border-emerald-200 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[11px] text-emerald-700 font-semibold">
              Expected Receipts (POs)
            </div>
            <div className="text-[10px] text-emerald-600">
              Scheduled deliveries ≥ {formattedMb52Date}
            </div>
          </div>
          <div className="text-base font-extrabold text-emerald-700 font-mono">
            +{totalExpectedReceipts.toLocaleString()}
          </div>
        </div>

        <div className="bg-white px-3 py-2 rounded-lg border border-red-200 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[11px] text-red-600 font-medium">Critical Shortages</div>
            <div className="text-[10px] text-red-500">Projected &lt; 0</div>
          </div>
          <div className="text-base font-extrabold text-red-600 font-mono">
            {criticalShortageCount}
          </div>
        </div>

        <div className="bg-white px-3 py-2 rounded-lg border border-amber-200 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[11px] text-amber-600 font-medium">Below Safety Stock</div>
            <div className="text-[10px] text-amber-600">Buffer breached</div>
          </div>
          <div className="text-base font-extrabold text-amber-600 font-mono">
            {warningCount}
          </div>
        </div>

        <div className="bg-white px-3 py-2 rounded-lg border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-500 font-medium">Assigned Buyers</div>
            <div className="text-[10px] text-slate-400">Active sourcing</div>
          </div>
          <div className="text-base font-extrabold text-slate-900 font-mono">
            {uniqueBuyers.length}
          </div>
        </div>
      </div>

      {/* Main MRP Consolidated Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <TableSortPinBar
          tableLabel="RM/PM MRP Matrix"
          columns={rmSortColumns}
          sortState={rmSortState}
          onSelectColumn={handleSelectRmSortCol}
          onTogglePin={handleToggleRmSortPin}
          onResetDefault={handleResetRmSortDefault}
          rowCount={sortedSummaries.length}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs" data-custom-sort="true">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider font-semibold">
                <th
                  onClick={() => handleSelectRmSortCol('PART_CODE')}
                  className="py-2.5 px-3 cursor-pointer hover:bg-slate-200/60"
                >
                  Component Part{' '}
                  {rmSortState.columnKey === 'PART_CODE'
                    ? rmSortState.direction === 'asc'
                      ? '▲📌'
                      : '▼📌'
                    : ''}
                </th>
                <th className="py-2.5 px-2.5">Category</th>
                <th className="py-2.5 px-3">Assigned Buyer &amp; Vendor</th>
                <th
                  onClick={() => handleSelectRmSortCol('CURRENT_STOCK')}
                  className="py-2 px-3 text-right cursor-pointer hover:bg-blue-100/60 bg-blue-50/50 border-l border-slate-200"
                  title={`Current Unrestricted + Quality Stock as of MB52 Upload Date (${formattedMb52Date})`}
                >
                  <div className="text-slate-900 font-bold">
                    Current Stock{' '}
                    {rmSortState.columnKey === 'CURRENT_STOCK'
                      ? rmSortState.direction === 'asc'
                        ? '▲📌'
                        : '▼📌'
                      : ''}
                  </div>
                  <div className="text-[10px] font-mono font-bold text-blue-700 normal-case mt-0.5">
                    MB52: {formattedMb52Date}
                  </div>
                </th>
                <th className="py-2.5 px-2.5 text-right border-l border-slate-200">
                  Safety Stock
                </th>
                <th
                  onClick={() => handleSelectRmSortCol('EXPECTED_RECEIPT')}
                  className="py-2 px-3 text-right cursor-pointer hover:bg-emerald-100/60 bg-emerald-50/50 border-l border-slate-200"
                  title={`Total Expected Receipt from Vendor Delivery Schedules (POs) on or after MB52 upload date (${formattedMb52Date})`}
                >
                  <div className="text-emerald-900 font-bold">
                    Expected Receipt{' '}
                    {rmSortState.columnKey === 'EXPECTED_RECEIPT'
                      ? rmSortState.direction === 'asc'
                        ? '▲📌'
                        : '▼📌'
                      : ''}
                  </div>
                  <div className="text-[10px] font-mono font-semibold text-emerald-700 normal-case mt-0.5">
                    Open POs (≥ {formattedMb52Date})
                  </div>
                </th>
                {activeMonthWeeks.map((w) => {
                  const isPartialFromMb52 =
                    effectiveMb52Date.startsWith(selectedMonth) &&
                    w.startDate < effectiveMb52Date &&
                    w.endDate >= effectiveMb52Date;
                  return (
                    <th
                      key={w.id}
                      colSpan={3}
                      className="py-2 px-3 text-center border-l border-slate-200 font-bold bg-slate-100/70"
                    >
                      <div className="text-slate-900 font-bold">{w.weekLabel}</div>
                      <div className="text-[10px] text-slate-500 font-normal normal-case">
                        {isPartialFromMb52
                          ? `From ${formattedMb52Date} (Balance Days)`
                          : `${w.daysCount} Days`}
                      </div>
                    </th>
                  );
                })}
                <th
                  onClick={() => handleSelectRmSortCol('CRITICALITY')}
                  className="py-2.5 px-3 text-center border-l border-slate-200 cursor-pointer hover:bg-slate-200/60"
                >
                  Overall Status{' '}
                  {rmSortState.columnKey === 'CRITICALITY'
                    ? rmSortState.direction === 'asc'
                      ? '▲📌'
                      : '▼📌'
                    : ''}
                </th>
              </tr>
              <tr className="bg-slate-100/60 border-b border-slate-200 text-slate-600 text-[10px] font-semibold">
                <th colSpan={3}></th>
                <th className="py-1 px-2 text-right border-l border-slate-200 text-blue-800 bg-blue-50/30 font-mono">
                  As of {formattedMb52Date}
                </th>
                <th className="py-1 px-2 text-right border-l border-slate-200 text-slate-500">
                  Min Buffer
                </th>
                <th className="py-1 px-2 text-right border-l border-slate-200 text-emerald-800 bg-emerald-50/30 font-mono">
                  Total Exp. Delivery
                </th>
                {activeMonthWeeks.map((w) => (
                  <React.Fragment key={w.id}>
                    <th
                      className="py-1.5 px-2 text-right border-l border-slate-200 text-slate-700"
                      title="Gross Requirement calculated from MB52 upload date"
                    >
                      Gross Req
                    </th>
                    <th
                      className="py-1.5 px-2 text-right text-emerald-700 font-bold"
                      title="Expected Delivery from scheduled POs (replaces 101 Inward)"
                    >
                      Exp. Delivery
                    </th>
                    <th className="py-1.5 px-2 text-right text-slate-900 font-bold">
                      Proj Stock
                    </th>
                  </React.Fragment>
                ))}
                <th className="border-l border-slate-200"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {sortedSummaries.length === 0 ? (
                <tr>
                  <td
                    colSpan={7 + activeMonthWeeks.length * 3}
                    className="py-8 text-center text-slate-400"
                  >
                    No components found matching your criteria.
                  </td>
                </tr>
              ) : (
                sortedSummaries.map((s) => {
                  const rowStockDate = formatShortMB52Date(
                    s.stockUploadDate || effectiveMb52Date
                  );
                  return (
                    <tr
                      key={s.componentCode}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                      onClick={() => setSelectedCompForDetail(s)}
                    >
                      <td className="py-2 px-3">
                        <div className="font-bold text-slate-900 font-mono text-xs flex items-center gap-1">
                          <span className="px-1.5 py-0.5 bg-slate-100 text-slate-800 rounded border border-slate-200">
                            {s.componentCode}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5 font-medium">
                          {s.componentDescription}
                        </div>
                      </td>
                      <td className="py-2 px-2.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            s.category === 'PM'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {s.category}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-bold text-slate-900 text-xs flex items-center gap-1">
                          <Users className="w-3 h-3 text-amber-600" />
                          {s.buyerName}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Building2 className="w-3 h-3 text-slate-400" />
                          {s.vendorName} ({s.leadTimeDays}d LT)
                        </div>
                      </td>

                      {/* Current Stock Column with Explicit MB52 Upload Date */}
                      <td className="py-2 px-3 text-right font-mono bg-blue-50/20 border-l border-slate-200">
                        <div className="font-bold text-slate-900 text-xs">
                          {(s.currentStock ?? 0).toLocaleString()}
                        </div>
                        <div className="text-[9.5px] text-blue-700 font-semibold mt-0.5">
                          MB52: {rowStockDate}
                        </div>
                      </td>

                      {/* Safety Stock */}
                      <td className="py-2 px-2.5 text-right font-mono text-slate-500 border-l border-slate-200">
                        {(s.safetyStock ?? 0).toLocaleString()}
                      </td>

                      {/* Dedicated Expected Receipt Summary Column */}
                      <td className="py-2 px-3 text-right font-mono bg-emerald-50/25 border-l border-slate-200">
                        <div
                          className={`font-bold text-xs ${
                            s.totalExpectedReceipt > 0 ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {s.totalExpectedReceipt > 0
                            ? `+${s.totalExpectedReceipt.toLocaleString()}`
                            : '0'}
                        </div>
                        {s.nextExpectedDeliveryDate ? (
                          <div className="text-[9.5px] text-emerald-700 font-semibold mt-0.5 flex items-center justify-end gap-1">
                            <Truck className="w-2.5 h-2.5 shrink-0" />
                            <span>
                              {s.nextExpectedPoNumber ? `${s.nextExpectedPoNumber} • ` : ''}
                              {formatShortMB52Date(s.nextExpectedDeliveryDate).slice(0, 6)}
                            </span>
                          </div>
                        ) : (
                          <div className="text-[9.5px] text-slate-400 mt-0.5">No open PO</div>
                        )}
                      </td>

                      {/* Active Weekly Sub Columns (Elapsed Weeks Excluded, Gross Req derived from MB52 Upload Date) */}
                      {s.weeks.map((w) => {
                        const isShortage = w.status === 'SHORTAGE';
                        const isWarn = w.status === 'WARNING';
                        const isProrated =
                          w.activeDaysCount !== undefined &&
                          w.totalDaysCount !== undefined &&
                          w.activeDaysCount > 0 &&
                          w.activeDaysCount < w.totalDaysCount;
                        const isCompElapsed = w.isElapsedBeforeMb52 === true;
                        const firstPO = w.scheduledPOs?.[0];

                        return (
                          <React.Fragment key={w.weekId}>
                            <td
                              className="py-2 px-2 text-right font-mono text-slate-700 border-l border-slate-200"
                              title={
                                isCompElapsed
                                  ? `Elapsed prior to component MB52 upload date (${rowStockDate}): Gross Req = 0 (Full week: ${(w.fullWeekGrossRequirement ?? 0).toLocaleString()})`
                                  : isProrated
                                  ? `Derived from MB52 upload date (${rowStockDate}): ${w.activeDaysCount}/${w.totalDaysCount} active days (${w.effectiveStartDate} to ${w.endDate}) × ${(w.fullWeekGrossRequirement ?? w.grossRequirement).toLocaleString()} full week = ${w.grossRequirement.toLocaleString()}`
                                  : `Gross Requirement for ${w.weekLabel} (${w.activeDaysCount ?? w.totalDaysCount ?? 7}/${w.totalDaysCount ?? 7} days from MB52 ${rowStockDate})`
                              }
                            >
                              <div className="font-semibold text-slate-900">
                                {w.grossRequirement.toLocaleString()}
                              </div>
                              {isCompElapsed ? (
                                <div className="text-[9px] text-slate-400 font-semibold">
                                  Elapsed (&lt; {rowStockDate.slice(0, 6)})
                                </div>
                              ) : isProrated ? (
                                <div className="text-[9px] text-amber-700 font-semibold">
                                  {w.activeDaysCount}/{w.totalDaysCount}d ≥ {rowStockDate.slice(0, 6)} (Full: {(w.fullWeekGrossRequirement ?? w.grossRequirement).toLocaleString()})
                                </div>
                              ) : (
                                <div className="text-[9px] text-slate-400">
                                  {w.totalDaysCount ?? 7}d full
                                </div>
                              )}
                            </td>
                            <td
                              className="py-2 px-2 text-right font-mono font-bold text-emerald-700 bg-emerald-50/20"
                              title={
                                firstPO
                                  ? `Expected Delivery: ${w.expectedDeliveryQty.toLocaleString()} (${firstPO.poNumber} on ${firstPO.expectedDeliveryDate})`
                                  : 'No scheduled vendor delivery in this week'
                              }
                            >
                              <div>
                                {w.expectedDeliveryQty > 0
                                  ? `+${w.expectedDeliveryQty.toLocaleString()}`
                                  : '0'}
                              </div>
                              {firstPO && (
                                <div className="text-[9px] text-emerald-600 font-normal">
                                  {formatShortMB52Date(firstPO.expectedDeliveryDate).slice(0, 6)}
                                </div>
                              )}
                            </td>
                            <td
                              className={`py-2 px-2 text-right font-mono font-bold ${
                                isShortage
                                  ? 'text-red-700 bg-red-50/60'
                                  : isWarn
                                  ? 'text-amber-700 bg-amber-50/40'
                                  : 'text-slate-900'
                              }`}
                            >
                              {w.projectedStock.toLocaleString()}
                            </td>
                          </React.Fragment>
                        );
                      })}

                      <td className="py-2 px-3 text-center border-l border-slate-200">
                        {s.overallStatus === 'SHORTAGE' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-800 rounded font-bold text-[11px]">
                            <AlertTriangle className="w-3 h-3 text-red-600" />
                            Deficit (-{s.maxShortageQty.toLocaleString()})
                          </span>
                        )}
                        {s.overallStatus === 'WARNING' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-bold text-[11px]">
                            <AlertCircle className="w-3 h-3 text-amber-600" />
                            Low Stock
                          </span>
                        )}
                        {s.overallStatus === 'OK' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-bold text-[11px]">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Balanced
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Component Detail & Expediting Modal */}
      {selectedCompForDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 border border-slate-200 animate-in fade-in zoom-in-95 duration-150 space-y-4">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-slate-100 text-slate-900 rounded font-mono font-bold text-sm border border-slate-200">
                    {selectedCompForDetail.componentCode}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-semibold ${
                      selectedCompForDetail.category === 'PM'
                        ? 'bg-purple-100 text-purple-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {selectedCompForDetail.category}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 font-mono text-xs font-bold">
                    Current Stock: {selectedCompForDetail.currentStock.toLocaleString()} (MB52:{' '}
                    {formatShortMB52Date(
                      selectedCompForDetail.stockUploadDate || effectiveMb52Date
                    )}
                    )
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-1">
                  {selectedCompForDetail.componentDescription}
                </h3>
              </div>
              <button
                onClick={() => setSelectedCompForDetail(null)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Buyer and Vendor Relationship Card */}
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div>
                <div className="font-semibold text-slate-500 mb-1 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-amber-600" />
                  Assigned Supply Buyer:
                </div>
                <div className="font-bold text-slate-900 text-sm">
                  {selectedCompForDetail.buyerName}
                </div>
              </div>

              <div>
                <div className="font-semibold text-slate-500 mb-1 flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-blue-600" />
                  Supplier / Vendor:
                </div>
                <div className="font-bold text-slate-900 text-sm">
                  {selectedCompForDetail.vendorName} ({selectedCompForDetail.vendorCode})
                </div>
                <div className="text-slate-500 mt-0.5">
                  Procurement Lead Time: <strong>{selectedCompForDetail.leadTimeDays} Days</strong>
                </div>
              </div>
            </div>

            {/* Used in FGs BOM breakdown */}
            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">
                Parent Finished Goods (BOM Multipliers)
              </h4>
              <div className="grid grid-cols-2 gap-2">
                {selectedCompForDetail.usedInFGs.map((fg) => (
                  <div
                    key={fg.fgCode}
                    className="p-2.5 bg-white rounded-lg border border-slate-200 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-blue-700">{fg.fgCode}</span>
                      <div className="text-[11px] text-slate-500">{fg.fgDescription}</div>
                    </div>
                    <span className="font-bold text-slate-900 font-mono">
                      {fg.usagePerFG} / unit
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Weekly Flow Table (Active Weeks from MB52 Upload Date) */}
            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">
                Balance Weeks Gross Requirement vs Expected Delivery Schedule (From MB52:{' '}
                {formatShortMB52Date(
                  selectedCompForDetail.stockUploadDate || effectiveMb52Date
                )}
                )
              </h4>
              <table className="w-full text-xs text-left border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-slate-100 text-slate-600 font-semibold">
                  <tr>
                    <th className="p-2">Active Week Bucket</th>
                    <th className="p-2 text-right">Gross Req (From MB52)</th>
                    <th className="p-2 text-right">Expected Delivery (PO)</th>
                    <th className="p-2 text-right">Projected Stock</th>
                    <th className="p-2 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {selectedCompForDetail.weeks.map((w) => (
                    <tr key={w.weekId}>
                      <td className="p-2 font-semibold text-slate-900">{w.weekLabel}</td>
                      <td className="p-2 text-right font-mono">
                        {w.grossRequirement.toLocaleString()}
                      </td>
                      <td className="p-2 text-right font-mono font-bold text-emerald-700">
                        {w.expectedDeliveryQty > 0
                          ? `+${w.expectedDeliveryQty.toLocaleString()}`
                          : '0'}
                      </td>
                      <td
                        className={`p-2 text-right font-mono font-bold ${
                          w.status === 'SHORTAGE' ? 'text-red-600' : 'text-slate-900'
                        }`}
                      >
                        {w.projectedStock.toLocaleString()}
                      </td>
                      <td className="p-2 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            w.status === 'SHORTAGE'
                              ? 'bg-red-100 text-red-800'
                              : w.status === 'WARNING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {w.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
              {onOpenMaterialTrendExplorer && (
                <button
                  type="button"
                  onClick={() => {
                    const part = selectedCompForDetail.componentCode;
                    setSelectedCompForDetail(null);
                    onOpenMaterialTrendExplorer(part);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors cursor-pointer"
                >
                  <BarChart3 className="w-4 h-4 text-indigo-600" />
                  <span>MB51 Monthly Inflow/Outflow Trend</span>
                </button>
              )}
              <button
                onClick={() => setSelectedCompForDetail(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
