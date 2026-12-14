import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Plus,
  Download,
  Calendar,
  Layers,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  SlidersHorizontal,
  Info,
  Lock
} from 'lucide-react';
import { MonthlyPlanItem, WeekDefinition, BOMItem } from '../../types';
import { calculateProratedWeeklyBreakdown } from '../../data/sapInitialData';
import { ExcelUploadDropzone } from '../Common/ExcelUploadDropzone';
import {
  ParsedSpreadsheetResult,
  downloadExcelWorkbook,
  parseNumericCell,
  parsePastedSpreadsheetText,
  pickSpreadsheetValue
} from '../../utils/excelTemplateEngine';

interface MonthlyPlanManagerProps {
  monthlyPlans: MonthlyPlanItem[];
  onUpdateMonthlyPlans: (plans: MonthlyPlanItem[]) => void;
  weeks: WeekDefinition[];
  boms: BOMItem[];
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  canEdit?: boolean;
}

export const MonthlyPlanManager: React.FC<MonthlyPlanManagerProps> = ({
  monthlyPlans,
  onUpdateMonthlyPlans,
  weeks,
  boms,
  selectedMonth,
  onSelectMonth,
  canEdit = true
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<MonthlyPlanItem | null>(null);

  // Form State
  const [formData, setFormData] = useState<Partial<MonthlyPlanItem>>({
    fgCode: '',
    fgDescription: '',
    customerName: '',
    monthlyTarget: 5000,
    uom: 'PC',
    customNotes: ''
  });

  const [csvInput, setCsvInput] = useState('');
  const [parsedSheet, setParsedSheet] = useState<ParsedSpreadsheetResult | null>(null);
  const [uploadMode, setUploadMode] = useState<'REPLACE' | 'MERGE'>('REPLACE');

  // Active weeks for this month
  const monthWeeks = weeks
    .filter((w) => w.month === selectedMonth)
    .sort((a, b) => a.weekNo - b.weekNo);

  const totalMonthDays = monthWeeks.reduce((sum, w) => sum + w.daysCount, 0);

  // Unique FGs from BOM
  const fgOptions: { code: string; desc: string }[] = Array.from(
    new Map<string, { code: string; desc: string }>(
      boms.map((b) => [b.fgCode, { code: b.fgCode, desc: b.fgDescription }])
    ).values()
  );

  const currentMonthPlans = monthlyPlans.filter((p) => p.month === selectedMonth);

  const filteredPlans = currentMonthPlans.filter((p) => {
    return (
      p.fgCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.fgDescription.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.customerName || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  // Calculate totals
  const totalMonthlyDemand = filteredPlans.reduce((sum, p) => sum + p.monthlyTarget, 0);
  const weeklyConsolidatedTotals: Record<string, number> = {};
  monthWeeks.forEach((w) => {
    weeklyConsolidatedTotals[w.id] = filteredPlans.reduce(
      (sum, p) => sum + (p.weeklyBreakdown[w.id] || 0),
      0
    );
  });

  const handleOpenAddModal = (existing?: MonthlyPlanItem) => {
    if (existing) {
      setEditingPlan(existing);
      setFormData(existing);
    } else {
      setEditingPlan(null);
      const firstFG = fgOptions[0] || { code: '7.06496.03.0', desc: 'Vacuum Pump Panther 2.0L' };
      setFormData({
        fgCode: firstFG.code,
        fgDescription: firstFG.desc,
        customerName: '',
        monthlyTarget: 5000,
        uom: 'PC',
        customNotes: ''
      });
    }
    setIsAddModalOpen(true);
  };

  const handleFGSelectChange = (code: string) => {
    const found = fgOptions.find((f) => f.code === code);
    setFormData({
      ...formData,
      fgCode: code,
      fgDescription: found ? found.desc : formData.fgDescription
    });
  };

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fgCode || !formData.monthlyTarget) {
      alert('Please select FG code and enter monthly target.');
      return;
    }

    const targetQty = Number(formData.monthlyTarget) || 0;
    const weeklyBreakdown = calculateProratedWeeklyBreakdown(targetQty, monthWeeks);

    if (editingPlan) {
      const updated = monthlyPlans.map((p) =>
        p.id === editingPlan.id
          ? ({
              ...p,
              ...formData,
              monthlyTarget: targetQty,
              weeklyBreakdown
            } as MonthlyPlanItem)
          : p
      );
      onUpdateMonthlyPlans(updated);
    } else {
      const newPlan: MonthlyPlanItem = {
        id: `mp-${Date.now()}`,
        fgCode: formData.fgCode,
        fgDescription: formData.fgDescription || 'Finished Good',
        customerName: formData.customerName || 'OEM Customer',
        month: selectedMonth,
        monthlyTarget: targetQty,
        uom: formData.uom || 'PC',
        weeklyBreakdown,
        customNotes: formData.customNotes || ''
      };
      onUpdateMonthlyPlans([...monthlyPlans, newPlan]);
    }
    setIsAddModalOpen(false);
  };

  const handleRecalculateAllProrated = () => {
    if (monthWeeks.length === 0) {
      alert('Please define weeks for this month first under "Define Week No."');
      return;
    }
    const updated = monthlyPlans.map((p) => {
      if (p.month === selectedMonth) {
        return {
          ...p,
          weeklyBreakdown: calculateProratedWeeklyBreakdown(p.monthlyTarget, monthWeeks)
        };
      }
      return p;
    });
    onUpdateMonthlyPlans(updated);
  };

  const handleDeletePlan = (id: string) => {
    if (window.confirm('Delete this FG monthly plan?')) {
      onUpdateMonthlyPlans(monthlyPlans.filter((p) => p.id !== id));
    }
  };

  const handleDownloadTemplate = () => {
    const templateRows =
      currentMonthPlans.length > 0
        ? currentMonthPlans.map((p) => [
            p.fgCode,
            p.fgDescription,
            p.customerName || '',
            p.monthlyTarget,
            p.uom || 'PC',
            p.customNotes || ''
          ])
        : fgOptions.length > 0
        ? fgOptions.slice(0, 12).map((fg) => [fg.code, fg.desc, 'OEM Customer', 5000, 'PC', ''])
        : [
            ['7.06496.03.0', 'Vacuum Pump Panther 2.0L', 'Tata Motors PV', 10000, 'PC', ''],
            ['7.09629.01.0', 'FAM B Tandem Vacuum Pump', 'Mahindra Auto', 8000, 'PC', ''],
            ['7.02551.11.0', 'Variable Flow Oil Pump', 'Hyundai India', 6200, 'PC', '']
          ];

    downloadExcelWorkbook({
      filename: `Niyojan_Monthly_PIR_Template_${selectedMonth}.xlsx`,
      sheetName: 'Monthly_PIR_Plan',
      headers: [
        'FG Code',
        'FG Description',
        'Customer Name',
        'Monthly Target',
        'UOM',
        'Custom Notes'
      ],
      rows: templateRows,
      columnWidths: [18, 34, 22, 16, 10, 26],
      guideRows: [
        ['FG Code', 'Finished Good part number matching BOM Master (e.g. 7.06496.03.0).'],
        ['FG Description', 'Optional; auto-looked up from BOM Master if left blank.'],
        ['Customer Name', 'OEM / Customer program name.'],
        ['Monthly Target', `Numeric monthly demand quantity for ${selectedMonth}. Auto-prorated into active weeks.`],
        ['UOM', 'Unit of measure (default PC).'],
        ['Custom Notes', 'Optional planner remarks.']
      ]
    });
  };

  const handleExcelUpload = (e: React.FormEvent) => {
    e.preventDefault();
    const rows =
      parsedSheet && parsedSheet.rows.length > 0
        ? parsedSheet.rows
        : csvInput.trim()
        ? parsePastedSpreadsheetText(csvInput).rows
        : [];

    if (rows.length === 0) {
      alert('Please upload an Excel (.xlsx / .xls / .csv) file or paste spreadsheet rows.');
      return;
    }

    const parsed: MonthlyPlanItem[] = [];
    rows.forEach((row, idx) => {
      const fgCode = pickSpreadsheetValue(
        row,
        ['FG Code', 'FG Part Number', 'Part Number', 'Product Code', 'Material'],
        0
      );
      if (!fgCode) return;

      // Support both 6-col template (FG Code, Desc, Customer, Target, UOM, Notes)
      // and legacy 3-col paste (FG Code, Customer, Target)
      const explicitTarget = pickSpreadsheetValue(row, [
        'Monthly Target',
        'Monthly Target Qty',
        'Target Qty',
        'Target',
        'Plan Qty',
        'Qty'
      ]);
      const explicitDesc = pickSpreadsheetValue(row, ['FG Description', 'Product Name', 'Description']);
      const explicitCustomer = pickSpreadsheetValue(row, ['Customer Name', 'Customer / OEM', 'Customer', 'OEM']);

      let fgDesc = explicitDesc;
      let customer = explicitCustomer;
      let target = parseNumericCell(explicitTarget, 0);

      if (!explicitTarget) {
        const col2 = row['__col_2'] || '';
        const col3 = row['__col_3'] || '';
        if (col3 && parseNumericCell(col3, 0) > 0) {
          fgDesc = fgDesc || row['__col_1'] || '';
          customer = customer || col2;
          target = parseNumericCell(col3, 0);
        } else {
          customer = customer || row['__col_1'] || '';
          target = parseNumericCell(col2, 0);
        }
      }

      if (target <= 0) return;

      const uom = pickSpreadsheetValue(row, ['UOM', 'Unit'], 4) || 'PC';
      const customNotes = pickSpreadsheetValue(row, ['Custom Notes', 'Notes', 'Remarks'], 5);
      const bomMatch = boms.find((b) => b.fgCode === fgCode);

      parsed.push({
        id: `mp-${Date.now()}-${idx}`,
        fgCode,
        fgDescription: fgDesc || (bomMatch ? bomMatch.fgDescription : `Product ${fgCode}`),
        customerName: customer || 'OEM Customer',
        month: selectedMonth,
        monthlyTarget: target,
        uom: uom || (bomMatch ? bomMatch.uom : 'PC'),
        weeklyBreakdown: calculateProratedWeeklyBreakdown(target, monthWeeks),
        customNotes
      });
    });

    if (parsed.length === 0) {
      alert('No valid records found. Check FG Code and Monthly Target columns.');
      return;
    }

    if (uploadMode === 'REPLACE') {
      const otherMonthPlans = monthlyPlans.filter((p) => p.month !== selectedMonth);
      onUpdateMonthlyPlans([...otherMonthPlans, ...parsed]);
    } else {
      const uploadedFGs = new Set(parsed.map((p) => p.fgCode));
      const keptPlans = monthlyPlans.filter(
        (p) => p.month !== selectedMonth || !uploadedFGs.has(p.fgCode)
      );
      onUpdateMonthlyPlans([...keptPlans, ...parsed]);
    }

    setIsUploadModalOpen(false);
    setParsedSheet(null);
    setCsvInput('');
  };

  const handleExportExcel = () => {
    const headers = [
      'FG Code',
      'FG Description',
      'Customer Name',
      'Month',
      'Monthly Target',
      ...monthWeeks.map((w) => `${w.weekLabel} (${w.daysCount}d)`),
      'UOM',
      'Custom Notes'
    ];

    const rows = filteredPlans.map((p) => [
      p.fgCode,
      p.fgDescription,
      p.customerName || '',
      p.month,
      p.monthlyTarget,
      ...monthWeeks.map((w) => p.weeklyBreakdown[w.id] || 0),
      p.uom,
      p.customNotes || ''
    ]);

    downloadExcelWorkbook({
      filename: `Niyojan_Monthly_PIR_${selectedMonth}.xlsx`,
      sheetName: 'Monthly_PIR_Plan',
      headers,
      rows
    });
  };

  return (
    <div className="space-y-4">
      {/* Compact Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
            <FileSpreadsheet className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-sm font-bold text-slate-900">2.2 Monthly PIR Plan &amp; Weekly Distribution (MD61)</h1>
            {!canEdit && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-300">
                <Lock className="w-3 h-3" /> Display Only
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <>
              <button
                onClick={handleRecalculateAllProrated}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Recalculate weekly breakdown based on active week definitions"
              >
                <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                Recalculate Weeks
              </button>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" />
                Template (.xlsx)
              </button>
              <button
                onClick={() => setIsUploadModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-600" />
                Upload Plan Excel
              </button>
            </>
          )}
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            Export Excel
          </button>
          {canEdit && (
            <button
              onClick={() => handleOpenAddModal()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add FG Plan
            </button>
          )}
        </div>
      </div>

      {/* Month & Calendar Days Notification Banner */}
      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <label className="text-sm font-bold text-slate-700 flex items-center gap-1.5 whitespace-nowrap">
            <Calendar className="w-4 h-4 text-emerald-600" />
            Planning Month:
          </label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => onSelectMonth(e.target.value)}
            className="px-3.5 py-2 text-sm font-bold border border-slate-300 rounded-lg bg-white text-slate-900 focus:ring-2 focus:ring-emerald-500 font-mono"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
          <span className="text-slate-500">Active Week Weights ({totalMonthDays} Total Days):</span>
          {monthWeeks.map((w) => (
            <span
              key={w.id}
              className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-slate-800 font-mono shadow-xs"
            >
              <strong className="text-emerald-700">{w.weekLabel}</strong>: {w.daysCount}d ({Math.round((w.daysCount / (totalMonthDays || 1)) * 100)}%)
            </span>
          ))}
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Monthly FG Plan Volume</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 font-mono">
            {totalMonthlyDemand.toLocaleString()} <span className="text-xs text-slate-500 font-normal">Units</span>
          </div>
          <div className="text-xs text-emerald-700 font-semibold mt-1">
            Across {filteredPlans.length} Finished Good variants
          </div>
        </div>

        {monthWeeks.slice(0, 3).map((w) => (
          <div key={w.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-500 font-medium">{w.weekLabel} ({w.daysCount} Days)</div>
            <div className="text-2xl font-bold text-slate-900 mt-1 font-mono">
              {(weeklyConsolidatedTotals[w.id] || 0).toLocaleString()} <span className="text-xs text-slate-500 font-normal">Units</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Consolidated weekly requirement
            </div>
          </div>
        ))}
      </div>

      {/* Main Consolidated Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900 text-sm">
              Monthly FG Plan vs Prorated Weekly Consolidated Requirements
            </h2>
            <p className="text-xs text-slate-500">
              Each row displays the monthly target and its automatic proportional distribution across weeks by days count
            </p>
          </div>

          <div className="relative min-w-[240px]">
            <input
              type="text"
              placeholder="Search FG code, name, customer..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-3 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider font-semibold">
                <th className="py-3.5 px-4">Finished Good (Part No)</th>
                <th className="py-3.5 px-4">Customer / OEM</th>
                <th className="py-3.5 px-4 text-right bg-emerald-50/50 text-emerald-950 font-bold">
                  Monthly Target
                </th>
                {monthWeeks.map((w) => (
                  <th key={w.id} className="py-3.5 px-4 text-right font-bold text-slate-700">
                    <div>{w.weekLabel}</div>
                    <div className="text-[10px] text-slate-400 font-normal lowercase">
                      {w.daysCount} days weight
                    </div>
                  </th>
                ))}
                <th className="py-3.5 px-4 text-center">UOM</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredPlans.length === 0 ? (
                <tr>
                  <td colSpan={5 + monthWeeks.length} className="py-8 text-center text-slate-400">
                    No monthly plans for {selectedMonth}. Click "Add FG Plan" or "Upload Plan Excel".
                  </td>
                </tr>
              ) : (
                filteredPlans.map((plan) => (
                  <tr key={plan.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 font-mono text-xs flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded border border-blue-200">
                          {plan.fgCode}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{plan.fgDescription}</div>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-700">
                      {plan.customerName || 'Standard Production'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-800 bg-emerald-50/30">
                      {plan.monthlyTarget.toLocaleString()}
                    </td>
                    {monthWeeks.map((w) => (
                      <td key={w.id} className="py-3 px-4 text-right font-mono text-slate-800 font-semibold">
                        {(plan.weeklyBreakdown[w.id] || 0).toLocaleString()}
                      </td>
                    ))}
                    <td className="py-3 px-4 text-center text-xs font-medium text-slate-500">
                      {plan.uom}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {canEdit ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenAddModal(plan)}
                            className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded transition-colors cursor-pointer"
                            title="Edit plan"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeletePlan(plan.id)}
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                            title="Delete plan"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 text-slate-500 rounded text-[11px] font-medium">
                          <Lock className="w-3 h-3" /> Display
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filteredPlans.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
                  <td className="py-3.5 px-4" colSpan={2}>
                    Total Consolidated Requirement
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-emerald-800 bg-emerald-100/50">
                    {totalMonthlyDemand.toLocaleString()}
                  </td>
                  {monthWeeks.map((w) => (
                    <td key={w.id} className="py-3.5 px-4 text-right font-mono text-slate-900">
                      {(weeklyConsolidatedTotals[w.id] || 0).toLocaleString()}
                    </td>
                  ))}
                  <td className="py-3.5 px-4 text-center text-xs text-slate-500">PC</td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Add / Edit FG Plan Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
              {editingPlan ? 'Edit Finished Good Plan' : 'Add Monthly FG Plan'}
            </h2>

            <form onSubmit={handleSavePlan} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Finished Good (FG Part Number) *
                </label>
                <select
                  value={formData.fgCode || ''}
                  onChange={(e) => handleFGSelectChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white font-mono"
                >
                  {fgOptions.map((fg) => (
                    <option key={fg.code} value={fg.code}>
                      {fg.code} - {fg.desc}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  FG Description
                </label>
                <input
                  type="text"
                  value={formData.fgDescription || ''}
                  onChange={(e) => setFormData({ ...formData, fgDescription: e.target.value })}
                  placeholder="e.g. Vacuum Pump Panther 2.0L"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Customer / OEM Program
                  </label>
                  <input
                    type="text"
                    value={formData.customerName || ''}
                    onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                    placeholder="e.g. Tata Motors PV"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Total Monthly Target Qty *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={formData.monthlyTarget ?? 5000}
                    onChange={(e) =>
                      setFormData({ ...formData, monthlyTarget: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 font-mono font-bold"
                  />
                </div>
              </div>

              {/* Live Preview of Weekly Prorated calculation */}
              {formData.monthlyTarget && formData.monthlyTarget > 0 && (
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div className="text-xs font-semibold text-slate-700 mb-2 flex items-center gap-1">
                    <Info className="w-3.5 h-3.5 text-emerald-600" />
                    Auto-Prorated Weekly Quantities ({totalMonthDays} Days Total):
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center text-xs">
                    {monthWeeks.map((w, idx) => {
                      const computed = calculateProratedWeeklyBreakdown(
                        Number(formData.monthlyTarget) || 0,
                        monthWeeks
                      )[w.id];
                      return (
                        <div key={w.id} className="bg-white p-2 rounded border border-slate-200">
                          <div className="text-slate-500 text-[11px]">W{w.weekNo} ({w.daysCount}d)</div>
                          <div className="font-bold text-slate-900 font-mono mt-0.5">
                            {computed?.toLocaleString()}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-colors"
                >
                  {editingPlan ? 'Save Changes' : 'Add Monthly Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Excel / CSV Modal */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl max-w-xl w-full p-6 border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-150">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1 flex items-center gap-2">
              <Upload className="w-5 h-5 text-emerald-600" />
              Upload Monthly PIR Plan (Excel / CSV)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Upload an Excel workbook (.xlsx / .xls / .csv) or paste spreadsheet rows below. Weekly quantities are automatically prorated for {selectedMonth}.
            </p>

            <form onSubmit={handleExcelUpload} className="space-y-4">
              <ExcelUploadDropzone
                accentColor="emerald"
                onDownloadTemplate={handleDownloadTemplate}
                onParsedFile={(res) => setParsedSheet(res)}
                selectedFileName={parsedSheet?.fileName || null}
                parsedRowCount={parsedSheet?.rows.length ?? null}
                onClearFile={() => setParsedSheet(null)}
              />

              <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700 dark:text-slate-300">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="pirUploadMode"
                    checked={uploadMode === 'REPLACE'}
                    onChange={() => setUploadMode('REPLACE')}
                    className="text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Replace all PIR rows for {selectedMonth}</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="pirUploadMode"
                    checked={uploadMode === 'MERGE'}
                    onChange={() => setUploadMode('MERGE')}
                    className="text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Merge / update matching FG codes</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Or Paste CSV / Excel Tab-Separated Data
                </label>
                <textarea
                  rows={5}
                  value={csvInput}
                  onChange={(e) => setCsvInput(e.target.value)}
                  placeholder={`FG Code,FG Description,Customer Name,Monthly Target,UOM\n7.06496.03.0,Vacuum Pump Panther 2.0L,Tata Motors PV,10000,PC\n7.09629.01.0,FAM B Tandem Vacuum Pump,Mahindra Auto,8000,PC`}
                  className="w-full p-3 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-emerald-500 font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsUploadModalOpen(false);
                    setParsedSheet(null);
                  }}
                  className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-colors cursor-pointer"
                >
                  Import & Prorate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
