import React, { useState } from 'react';
import {
  Factory,
  TrendingUp,
  Calendar,
  Download,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownLeft,
  Truck,
  Layers,
  PackageCheck
} from 'lucide-react';
import {
  MonthlyPlanItem,
  WeekDefinition,
  MB51TransactionItem,
  StockReportItem
} from '../../types';
import {
  computeFGWeeklyCoverage,
  resolveMonthMB52UploadDate,
  getActiveMonthWeeks,
  formatShortMB52Date
} from '../../utils/weeklyMrpEngine';

interface WeeklyFGSupplyViewProps {
  monthlyPlans: MonthlyPlanItem[];
  weeks: WeekDefinition[];
  mb51List: MB51TransactionItem[];
  stockList: StockReportItem[];
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  openingStockDate?: string;
  globalSearchTerm: string;
}

export const WeeklyFGSupplyView: React.FC<WeeklyFGSupplyViewProps> = ({
  monthlyPlans,
  weeks,
  mb51List,
  stockList,
  selectedMonth,
  onSelectMonth,
  openingStockDate,
  globalSearchTerm
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFG, setSelectedFG] = useState<string>('ALL');

  const effectiveMb52Date = resolveMonthMB52UploadDate(
    stockList,
    selectedMonth,
    openingStockDate
  );
  const formattedMb52Date = formatShortMB52Date(effectiveMb52Date);

  const monthWeeks = getActiveMonthWeeks(
    weeks,
    selectedMonth,
    effectiveMb52Date
  );

  const coverageSummaries = computeFGWeeklyCoverage(
    selectedMonth,
    monthlyPlans,
    weeks,
    mb51List,
    stockList,
    effectiveMb52Date
  );

  const filteredSummaries = coverageSummaries.filter((s) => {
    const term = searchTerm.trim().toLowerCase();
    const globalTerm = globalSearchTerm.trim().toLowerCase();

    const matchesSearch =
      !term ||
      s.fgCode.toLowerCase().includes(term) ||
      s.fgDescription.toLowerCase().includes(term) ||
      (s.customerName || '').toLowerCase().includes(term);

    const matchesGlobal =
      !globalTerm ||
      s.fgCode.toLowerCase().includes(globalTerm) ||
      s.fgDescription.toLowerCase().includes(globalTerm) ||
      (s.customerName || '').toLowerCase().includes(globalTerm);

    const matchesFG = selectedFG === 'ALL' || s.fgCode === selectedFG;

    return matchesSearch && matchesGlobal && matchesFG;
  });

  // KPI Calculations
  const totalPlannedTarget = filteredSummaries.reduce(
    (sum, s) => sum + s.monthlyPlanTarget,
    0
  );
  const totalActualProduced = filteredSummaries.reduce(
    (sum, s) => sum + s.totalActualProduction,
    0
  );
  const totalActualDispatched = filteredSummaries.reduce(
    (sum, s) => sum + s.totalActualDispatch,
    0
  );
  const overallAvgAchievement =
    totalPlannedTarget > 0 ? (totalActualProduced / totalPlannedTarget) * 100 : 0;

  const handleExportCSV = () => {
    const headers = [
      'FG Code',
      'FG Description',
      'Customer',
      'Starting Stock',
      'Monthly Target',
      ...monthWeeks.flatMap((w) => [
        `${w.weekLabel} Plan`,
        `${w.weekLabel} 101 Prod`,
        `${w.weekLabel} 601 Disp`,
        `${w.weekLabel} Closing`
      ]),
      'Total 101 Prod',
      'Total 601 Disp',
      'Plan Achievement %'
    ];

    const rows = filteredSummaries.map((s) => {
      const weekCols = s.weeks.flatMap((w) => [
        w.planTarget,
        w.actualProductionReceipt,
        w.actualDispatch,
        w.closingStock
      ]);

      return [
        `"${s.fgCode}"`,
        `"${s.fgDescription}"`,
        `"${s.customerName || ''}"`,
        s.startingStock,
        s.monthlyPlanTarget,
        ...weekCols,
        s.totalActualProduction,
        s.totalActualDispatch,
        `${s.overallAchievementRate}%`
      ];
    });

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Weekly_FG_Supply_Coverage_${selectedMonth}.csv`;
    link.click();
  };

  return (
    <div className="space-y-2">
      {/* Compact Header, Month Selector, Search & Export Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-slate-200 shadow-2xs text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <div className="w-6 h-6 rounded bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
              <Factory className="w-3.5 h-3.5" />
            </div>
            <h1 className="text-sm font-bold text-slate-900">Weekly FG Supply Matrix</h1>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded px-2 py-0.5">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            <span className="font-semibold text-slate-600">Month:</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => onSelectMonth(e.target.value)}
              className="text-xs font-bold bg-transparent text-slate-900 focus:outline-none font-mono"
            />
          </div>

          <div className="hidden lg:flex items-center gap-1 text-[11px] font-mono text-slate-600">
            {monthWeeks.map((w) => (
              <span
                key={w.id}
                className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-slate-800"
              >
                {w.weekLabel} ({w.daysCount}d)
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-52">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search FG, OEM customer..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-7 pr-2.5 py-1 text-xs border border-slate-300 rounded focus:outline-none focus:border-blue-500"
            />
          </div>

          <span className="text-[11px] text-slate-500 font-medium">
            <strong className="text-slate-900">{filteredSummaries.length}</strong> FGs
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

      {/* Slim 4-Column KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
        <div className="bg-white px-3 py-2 rounded-lg border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-500 font-medium">Planned Target</div>
            <div className="text-[10px] text-blue-600 font-semibold">{filteredSummaries.length} FG Variants</div>
          </div>
          <div className="text-base font-extrabold text-slate-900 font-mono">
            {totalPlannedTarget.toLocaleString()}
          </div>
        </div>

        <div className="bg-white px-3 py-2 rounded-lg border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-500 font-medium">Actual Prod (101)</div>
            <div className="text-[10px] text-emerald-600 font-medium">FG Receipts</div>
          </div>
          <div className="text-base font-extrabold text-emerald-700 font-mono">
            {totalActualProduced.toLocaleString()}
          </div>
        </div>

        <div className="bg-white px-3 py-2 rounded-lg border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-500 font-medium">Dispatches (601)</div>
            <div className="text-[10px] text-slate-500">OEM Deliveries</div>
          </div>
          <div className="text-base font-extrabold text-purple-700 font-mono">
            {totalActualDispatched.toLocaleString()}
          </div>
        </div>

        <div className="bg-white px-3 py-2 rounded-lg border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-500 font-medium">Fulfillment Rate</div>
            <div className="text-[10px] text-slate-500">101 vs Plan</div>
          </div>
          <div className="text-base font-extrabold text-slate-900 font-mono flex items-center gap-1">
            {Math.round(overallAvgAchievement * 10) / 10}%
            {overallAvgAchievement >= 90 ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-500" />
            )}
          </div>
        </div>
      </div>

      {/* Main Weekly FG Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider font-semibold">
                <th className="py-3 px-3">Finished Good (Part No)</th>
                <th className="py-3 px-3">OEM Customer</th>
                <th className="py-2 px-3 text-right bg-blue-50/40">
                  <div>Current Stock</div>
                  <div className="text-[10px] font-mono font-bold text-blue-700 normal-case">
                    MB52: {formattedMb52Date}
                  </div>
                </th>
                <th className="py-3 px-3 text-right bg-blue-50/50 text-blue-900">
                  Balance Plan (≥ {formattedMb52Date.slice(0, 6)})
                </th>
                {monthWeeks.map((w) => (
                  <th
                    key={w.id}
                    colSpan={4}
                    className="py-2 px-3 text-center border-l border-slate-200 font-bold bg-slate-100/70"
                  >
                    <div className="text-slate-900 font-bold">{w.weekLabel}</div>
                    <div className="text-[10px] text-slate-500 font-normal lowercase">
                      {w.daysCount} Days
                    </div>
                  </th>
                ))}
                <th className="py-3 px-3 text-right border-l border-slate-200">Total 101 Prod</th>
                <th className="py-3 px-3 text-right">Total 601 Disp</th>
                <th className="py-3 px-3 text-center min-w-[130px] w-36">Plan Progress</th>
              </tr>
              <tr className="bg-slate-100/50 border-b border-slate-200 text-slate-500 text-[10px] font-semibold">
                <th colSpan={4}></th>
                {monthWeeks.map((w) => (
                  <React.Fragment key={w.id}>
                    <th className="py-1.5 px-2 text-right border-l border-slate-200 text-slate-600">
                      Plan
                    </th>
                    <th className="py-1.5 px-2 text-right text-emerald-700 font-bold">101 Prod</th>
                    <th className="py-1.5 px-2 text-right text-purple-700">601 Disp</th>
                    <th className="py-1.5 px-2 text-right text-slate-600">Stock</th>
                  </React.Fragment>
                ))}
                <th colSpan={3} className="border-l border-slate-200"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredSummaries.length === 0 ? (
                <tr>
                  <td colSpan={6 + monthWeeks.length * 4} className="py-8 text-center text-slate-400">
                    No Finished Good monthly plan data found for {selectedMonth}.
                  </td>
                </tr>
              ) : (
                filteredSummaries.map((s) => (
                  <tr key={s.fgCode} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900 font-mono text-xs flex items-center gap-1">
                        <span className="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded border border-blue-200">
                          {s.fgCode}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{s.fgDescription}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 font-medium">
                      {s.customerName || 'Standard'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-700">
                      {s.startingStock.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-900 bg-blue-50/30">
                      {s.monthlyPlanTarget.toLocaleString()}
                    </td>

                    {/* Week Sub-columns */}
                    {s.weeks.map((w) => (
                      <React.Fragment key={w.weekId}>
                        <td className="py-2.5 px-2 text-right font-mono text-slate-700 border-l border-slate-200">
                          {w.planTarget.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-700 bg-emerald-50/20">
                          {w.actualProductionReceipt.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-purple-700">
                          {w.actualDispatch.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-semibold text-slate-900">
                          {w.closingStock.toLocaleString()}
                        </td>
                      </React.Fragment>
                    ))}

                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-800 border-l border-slate-200">
                      {s.totalActualProduction.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-purple-800">
                      {s.totalActualDispatch.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 min-w-[130px] max-w-[160px]">
                      <div
                        className="flex flex-col gap-1 cursor-help"
                        title={`Monthly Plan Fulfillment for ${s.fgCode}:\n• Total Plan Target: ${s.monthlyPlanTarget.toLocaleString()} units\n• Produced to Date (101): ${s.totalActualProduction.toLocaleString()} units (${s.overallAchievementRate}%)\n• Dispatched (601): ${s.totalActualDispatch.toLocaleString()} units\n• Remaining Target: ${Math.max(0, s.monthlyPlanTarget - s.totalActualProduction).toLocaleString()} units`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono leading-tight">
                          <span className="text-slate-600 font-semibold truncate">
                            {s.totalActualProduction.toLocaleString()} / {s.monthlyPlanTarget.toLocaleString()}
                          </span>
                          <span
                            className={`px-1 py-0.2 rounded font-mono font-bold text-[9px] ${
                              s.overallAchievementRate >= 90
                                ? 'bg-emerald-100 text-emerald-800'
                                : s.overallAchievementRate >= 70
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {s.overallAchievementRate}%
                          </span>
                        </div>

                        {/* Visual Progress Bar Track & Fill */}
                        <div className="w-full bg-slate-200/90 h-2 rounded-full overflow-hidden flex shadow-inner relative">
                          <div
                            className={`h-full transition-all duration-300 rounded-full ${
                              s.overallAchievementRate >= 90
                                ? 'bg-emerald-500'
                                : s.overallAchievementRate >= 70
                                ? 'bg-indigo-600'
                                : 'bg-amber-500'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, s.overallAchievementRate))}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
