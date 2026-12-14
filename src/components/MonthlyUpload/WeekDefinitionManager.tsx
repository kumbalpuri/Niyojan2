import React, { useState } from 'react';
import {
  Calendar,
  Plus,
  Sparkles,
  CalendarRange,
  Clock,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertCircle,
  Download,
  Upload,
  Layers,
  Lock
} from 'lucide-react';
import { WeekDefinition } from '../../types';
import { ExcelUploadDropzone } from '../Common/ExcelUploadDropzone';
import {
  ParsedSpreadsheetResult,
  downloadExcelWorkbook,
  normalizeSpreadsheetDate,
  parseNumericCell,
  parsePastedSpreadsheetText,
  pickSpreadsheetValue
} from '../../utils/excelTemplateEngine';

interface WeekDefinitionManagerProps {
  weeks: WeekDefinition[];
  onUpdateWeeks: (weeks: WeekDefinition[]) => void;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  canEdit?: boolean;
}

export const WeekDefinitionManager: React.FC<WeekDefinitionManagerProps> = ({
  weeks,
  onUpdateWeeks,
  selectedMonth,
  onSelectMonth,
  canEdit = true
}) => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [editingWeek, setEditingWeek] = useState<WeekDefinition | null>(null);
  const [uploadText, setUploadText] = useState('');
  const [parsedSheet, setParsedSheet] = useState<ParsedSpreadsheetResult | null>(null);
  const [uploadMode, setUploadMode] = useState<'MERGE' | 'REPLACE_MONTH'>('MERGE');

  // Form state
  const [formMonth, setFormMonth] = useState(selectedMonth);
  const [formWeekNo, setFormWeekNo] = useState<number>(1);
  const [formStartDate, setFormStartDate] = useState('');
  const [formEndDate, setFormEndDate] = useState('');
  const [formHolidayDays, setFormHolidayDays] = useState<number>(0);
  const [formLabel, setFormLabel] = useState('');

  const currentMonthWeeks = weeks
    .filter((w) => w.month === selectedMonth)
    .sort((a, b) => a.weekNo - b.weekNo);

  const totalDaysInMonthWeeks = currentMonthWeeks.reduce(
    (sum, w) => sum + w.daysCount,
    0
  );

  // Calculate days difference
  const calculateDays = (start: string, end: string): number => {
    if (!start || !end) return 0;
    const s = new Date(start);
    const e = new Date(end);
    const diffTime = e.getTime() - s.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return diffDays > 0 ? diffDays : 0;
  };

  const handleOpenAddModal = (existing?: WeekDefinition) => {
    if (existing) {
      setEditingWeek(existing);
      setFormMonth(existing.month);
      setFormWeekNo(existing.weekNo);
      setFormStartDate(existing.startDate);
      setFormEndDate(existing.endDate);
      setFormHolidayDays(existing.holidayDays || 0);
      setFormLabel(existing.weekLabel);
    } else {
      setEditingWeek(null);
      setFormMonth(selectedMonth);
      const nextNo = currentMonthWeeks.length + 1;
      setFormWeekNo(nextNo);
      setFormStartDate(`${selectedMonth}-01`);
      setFormEndDate(`${selectedMonth}-07`);
      setFormHolidayDays(0);
      setFormLabel(`Week ${nextNo}`);
    }
    setIsAddModalOpen(true);
  };

  const handleSaveWeek = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formStartDate || !formEndDate) {
      alert('Please enter start and end dates');
      return;
    }

    const daysCount = calculateDays(formStartDate, formEndDate);
    if (daysCount <= 0) {
      alert('End date must be on or after start date');
      return;
    }

    const label =
      formLabel.trim() ||
      `Week ${formWeekNo} (${formStartDate.slice(8)}-${formEndDate.slice(8)} ${new Date(
        formStartDate
      ).toLocaleString('default', { month: 'short' })})`;

    if (editingWeek) {
      const updated = weeks.map((w) =>
        w.id === editingWeek.id
          ? {
              ...w,
              month: formMonth,
              weekNo: formWeekNo,
              weekLabel: label,
              startDate: formStartDate,
              endDate: formEndDate,
              daysCount,
              holidayDays: formHolidayDays,
              workingDays: Math.max(1, daysCount - formHolidayDays)
            }
          : w
      );
      onUpdateWeeks(updated);
    } else {
      const newWeek: WeekDefinition = {
        id: `w-${formMonth}-${String(formWeekNo).padStart(2, '0')}-${Date.now()}`,
        month: formMonth,
        weekNo: formWeekNo,
        weekLabel: label,
        startDate: formStartDate,
        endDate: formEndDate,
        daysCount,
        holidayDays: formHolidayDays,
        workingDays: Math.max(1, daysCount - formHolidayDays)
      };
      onUpdateWeeks([...weeks, newWeek]);
    }
    setIsAddModalOpen(false);
  };

  const handleDeleteWeek = (id: string) => {
    if (window.confirm('Delete this week definition?')) {
      onUpdateWeeks(weeks.filter((w) => w.id !== id));
    }
  };

  // Generate prompt sample: (01-09 Aug Week 1 [9d], 10-16 Aug Week 2 [7d], 17-23 Aug Week 3 [7d], 24-31 Aug Week 4 [8d])
  const handleGeneratePromptStandard = () => {
    const year = selectedMonth.split('-')[0];
    const month = selectedMonth.split('-')[1];

    const dInMonth = new Date(parseInt(year), parseInt(month), 0).getDate();

    // Standard 4-week split with 9-7-7-rest pattern as requested by user
    const generated: WeekDefinition[] = [
      {
        id: `w-${selectedMonth}-01`,
        month: selectedMonth,
        weekNo: 1,
        weekLabel: `Week 1 (01-09 ${new Date(parseInt(year), parseInt(month) - 1).toLocaleString('default', { month: 'short' })})`,
        startDate: `${selectedMonth}-01`,
        endDate: `${selectedMonth}-09`,
        daysCount: 9,
        workingDays: 8
      },
      {
        id: `w-${selectedMonth}-02`,
        month: selectedMonth,
        weekNo: 2,
        weekLabel: `Week 2 (10-16 ${new Date(parseInt(year), parseInt(month) - 1).toLocaleString('default', { month: 'short' })})`,
        startDate: `${selectedMonth}-10`,
        endDate: `${selectedMonth}-16`,
        daysCount: 7,
        workingDays: 6
      },
      {
        id: `w-${selectedMonth}-03`,
        month: selectedMonth,
        weekNo: 3,
        weekLabel: `Week 3 (17-23 ${new Date(parseInt(year), parseInt(month) - 1).toLocaleString('default', { month: 'short' })})`,
        startDate: `${selectedMonth}-17`,
        endDate: `${selectedMonth}-23`,
        daysCount: 7,
        workingDays: 6
      },
      {
        id: `w-${selectedMonth}-04`,
        month: selectedMonth,
        weekNo: 4,
        weekLabel: `Week 4 (24-${dInMonth} ${new Date(parseInt(year), parseInt(month) - 1).toLocaleString('default', { month: 'short' })})`,
        startDate: `${selectedMonth}-24`,
        endDate: `${selectedMonth}-${String(dInMonth).padStart(2, '0')}`,
        daysCount: dInMonth - 24 + 1,
        workingDays: dInMonth - 24
      }
    ];

    // Remove existing for this month and add new
    const otherWeeks = weeks.filter((w) => w.month !== selectedMonth);
    onUpdateWeeks([...otherWeeks, ...generated]);
  };

  // Generate for entire year (e.g. 2026)
  const handleGenerateFullYear = () => {
    const year = selectedMonth.split('-')[0] || '2026';
    const allYearWeeks: WeekDefinition[] = [];

    for (let m = 1; m <= 12; m++) {
      const monthStr = `${year}-${String(m).padStart(2, '0')}`;
      const dInMonth = new Date(parseInt(year), m, 0).getDate();
      const monthShort = new Date(parseInt(year), m - 1).toLocaleString('default', {
        month: 'short'
      });

      allYearWeeks.push(
        {
          id: `w-${monthStr}-01`,
          month: monthStr,
          weekNo: 1,
          weekLabel: `Week 1 (01-09 ${monthShort})`,
          startDate: `${monthStr}-01`,
          endDate: `${monthStr}-09`,
          daysCount: 9,
          workingDays: 8
        },
        {
          id: `w-${monthStr}-02`,
          month: monthStr,
          weekNo: 2,
          weekLabel: `Week 2 (10-16 ${monthShort})`,
          startDate: `${monthStr}-10`,
          endDate: `${monthStr}-16`,
          daysCount: 7,
          workingDays: 6
        },
        {
          id: `w-${monthStr}-03`,
          month: monthStr,
          weekNo: 3,
          weekLabel: `Week 3 (17-23 ${monthShort})`,
          startDate: `${monthStr}-17`,
          endDate: `${monthStr}-23`,
          daysCount: 7,
          workingDays: 6
        },
        {
          id: `w-${monthStr}-04`,
          month: monthStr,
          weekNo: 4,
          weekLabel: `Week 4 (24-${dInMonth} ${monthShort})`,
          startDate: `${monthStr}-24`,
          endDate: `${monthStr}-${String(dInMonth).padStart(2, '0')}`,
          daysCount: dInMonth - 24 + 1,
          workingDays: dInMonth - 24
        }
      );
    }

    onUpdateWeeks(allYearWeeks);
    alert(`Successfully generated 48 week buckets for full year ${year}!`);
  };

  const handleDownloadTemplate = () => {
    const sampleRows =
      currentMonthWeeks.length > 0
        ? currentMonthWeeks.map((w) => [
            w.month,
            w.weekNo,
            w.weekLabel,
            w.startDate,
            w.endDate,
            w.holidayDays || 0
          ])
        : [
            [selectedMonth, 1, 'Week 1 (01-09)', `${selectedMonth}-01`, `${selectedMonth}-09`, 1],
            [selectedMonth, 2, 'Week 2 (10-16)', `${selectedMonth}-10`, `${selectedMonth}-16`, 1],
            [selectedMonth, 3, 'Week 3 (17-23)', `${selectedMonth}-17`, `${selectedMonth}-23`, 1],
            [selectedMonth, 4, 'Week 4 (24-30)', `${selectedMonth}-24`, `${selectedMonth}-30`, 1]
          ];

    downloadExcelWorkbook({
      filename: `Niyojan_Week_Definitions_Template_${selectedMonth}.xlsx`,
      sheetName: 'Factory_Weeks',
      headers: [
        'Month (YYYY-MM)',
        'Week Number',
        'Week Label',
        'Start Date (YYYY-MM-DD)',
        'End Date (YYYY-MM-DD)',
        'Holiday Days'
      ],
      rows: sampleRows,
      columnWidths: [18, 14, 24, 24, 24, 14],
      guideRows: [
        ['Month (YYYY-MM)', 'Planning month in YYYY-MM format (e.g. 2026-08).'],
        ['Week Number', 'Numeric week index within the month (1, 2, 3, 4, 5).'],
        ['Week Label', 'Optional display label (auto-generated if left blank).'],
        ['Start Date / End Date', 'Dates in YYYY-MM-DD or native Excel date format.'],
        ['Holiday Days', 'Non-working days inside this week bucket (integer >= 0).']
      ]
    });
  };

  const handleExcelUpload = (e: React.FormEvent) => {
    e.preventDefault();
    const rows =
      parsedSheet && parsedSheet.rows.length > 0
        ? parsedSheet.rows
        : uploadText.trim()
        ? parsePastedSpreadsheetText(uploadText).rows
        : [];

    if (rows.length === 0) {
      alert('Please upload an Excel (.xlsx / .xls / .csv) file or paste rows.');
      return;
    }

    const parsedWeeks: WeekDefinition[] = [];
    rows.forEach((row, idx) => {
      const monthRaw = pickSpreadsheetValue(row, ['Month (YYYY-MM)', 'Month', 'Planning Month'], 0);
      const month = /^\d{4}-\d{2}/.test(monthRaw) ? monthRaw.slice(0, 7) : selectedMonth;
      const weekNo = Math.max(
        1,
        Math.round(parseNumericCell(pickSpreadsheetValue(row, ['Week Number', 'Week No', 'Week'], 1), idx + 1))
      );
      const labelRaw = pickSpreadsheetValue(row, ['Week Label', 'Label'], 2);
      const startDate = normalizeSpreadsheetDate(
        pickSpreadsheetValue(row, ['Start Date (YYYY-MM-DD)', 'Start Date', 'From Date'], 3)
      );
      const endDate = normalizeSpreadsheetDate(
        pickSpreadsheetValue(row, ['End Date (YYYY-MM-DD)', 'End Date', 'To Date'], 4)
      );
      const holidayDays = Math.max(
        0,
        Math.round(parseNumericCell(pickSpreadsheetValue(row, ['Holiday Days', 'Holidays', 'Off Days'], 5), 0))
      );

      if (!startDate || !endDate) return;
      const daysCount = calculateDays(startDate, endDate);
      if (daysCount <= 0) return;

      const label =
        labelRaw ||
        `Week ${weekNo} (${startDate.slice(8)}-${endDate.slice(8)} ${new Date(
          startDate
        ).toLocaleString('default', { month: 'short' })})`;

      parsedWeeks.push({
        id: `w-${month}-${String(weekNo).padStart(2, '0')}-${Date.now()}-${idx}`,
        month,
        weekNo,
        weekLabel: label,
        startDate,
        endDate,
        daysCount,
        holidayDays,
        workingDays: Math.max(1, daysCount - holidayDays)
      });
    });

    if (parsedWeeks.length === 0) {
      alert('No valid week definitions found. Check Start Date and End Date columns.');
      return;
    }

    const uploadedMonths = new Set(parsedWeeks.map((w) => w.month));
    if (uploadMode === 'REPLACE_MONTH') {
      const remaining = weeks.filter((w) => !uploadedMonths.has(w.month));
      onUpdateWeeks([...remaining, ...parsedWeeks]);
    } else {
      const uploadedKeys = new Set(parsedWeeks.map((w) => `${w.month}::${w.weekNo}`));
      const remaining = weeks.filter((w) => !uploadedKeys.has(`${w.month}::${w.weekNo}`));
      onUpdateWeeks([...remaining, ...parsedWeeks]);
    }

    setIsUploadModalOpen(false);
    setParsedSheet(null);
    setUploadText('');
  };

  const handleExportExcel = () => {
    downloadExcelWorkbook({
      filename: `Niyojan_Week_Definitions_${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetName: 'Week_Definitions',
      headers: [
        'Month (YYYY-MM)',
        'Week Number',
        'Week Label',
        'Start Date (YYYY-MM-DD)',
        'End Date (YYYY-MM-DD)',
        'Days Count',
        'Holiday Days',
        'Working Days'
      ],
      rows: weeks.map((w) => [
        w.month,
        w.weekNo,
        w.weekLabel,
        w.startDate,
        w.endDate,
        w.daysCount,
        w.holidayDays || 0,
        w.workingDays || w.daysCount
      ]),
      columnWidths: [18, 14, 24, 24, 24, 14, 14, 14]
    });
  };

  return (
    <div className="space-y-4">
      {/* Compact Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
            <CalendarRange className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-sm font-bold text-slate-900">2.1 Factory Calendar Weeks (SCAL)</h1>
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
                onClick={handleGenerateFullYear}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Generate standard week buckets for all 12 months"
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                Define Full Year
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
                type="button"
                onClick={() => setIsUploadModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5 text-indigo-600" />
                Upload Excel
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
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Custom Week
            </button>
          )}
        </div>
      </div>

      {/* Month Selection and Quick Template Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 whitespace-nowrap">
            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
            Active Planning Month:
          </label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => onSelectMonth(e.target.value)}
            className="px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg bg-slate-50 text-slate-900 focus:ring-2 focus:ring-indigo-500 font-mono"
          />
        </div>

        {canEdit && (
          <div className="flex items-center gap-3 w-full md:w-auto justify-end">
            <button
              onClick={handleGeneratePromptStandard}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 transition-colors cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-indigo-600" />
              Auto-Apply Month Pattern (01-09 W1, 10-16 W2, 17-23 W3, 24-31 W4)
            </button>
          </div>
        )}
      </div>

      {/* Week Definition Cards & Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Defined Weeks</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {currentMonthWeeks.length} Weeks
          </div>
          <div className="text-xs text-indigo-600 font-semibold mt-1">
            For {new Date(`${selectedMonth}-01`).toLocaleString('default', { month: 'long', year: 'numeric' })}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Total Days Covered</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 font-mono">
            {totalDaysInMonthWeeks} Days
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Used for MRP daily prorate distribution
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs text-slate-500 font-medium">Total Working Days</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 font-mono">
            {currentMonthWeeks.reduce((sum, w) => sum + (w.workingDays || w.daysCount), 0)} Days
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Shop floor operational shifts
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-medium">Calendar Status</div>
            <div className="text-sm font-bold text-emerald-700 mt-1 flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Calendar Configured
            </div>
            <div className="text-xs text-slate-500 mt-1">Ready for Monthly Plan</div>
          </div>
        </div>
      </div>

      {/* Weeks Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-bold text-slate-900 text-sm">
            Defined Week Buckets for {selectedMonth}
          </h2>
          <span className="text-xs font-semibold text-slate-500">
            {currentMonthWeeks.length} active buckets
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider font-semibold">
                <th className="py-3.5 px-4">Week No</th>
                <th className="py-3.5 px-4">Week Label & Range</th>
                <th className="py-3.5 px-4">Start Date</th>
                <th className="py-3.5 px-4">End Date</th>
                <th className="py-3.5 px-4 text-center">Days Count</th>
                <th className="py-3.5 px-4 text-center">% Month Weight</th>
                <th className="py-3.5 px-4 text-center">Working Days</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {currentMonthWeeks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No week definitions configured for {selectedMonth}. Click "Auto-Apply Month Pattern" or "Add Custom Week".
                  </td>
                </tr>
              ) : (
                currentMonthWeeks.map((week) => {
                  const weightPct =
                    totalDaysInMonthWeeks > 0
                      ? Math.round((week.daysCount / totalDaysInMonthWeeks) * 1000) / 10
                      : 0;

                  return (
                    <tr key={week.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-900">
                        <span className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-800 font-mono text-xs flex items-center justify-center font-bold">
                          W{week.weekNo}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {week.weekLabel}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700 text-xs">
                        {week.startDate}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700 text-xs">
                        {week.endDate}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-900 font-mono">
                          {week.daysCount} Days
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-16 bg-slate-100 rounded-full h-2 overflow-hidden">
                            <div
                              className="bg-indigo-600 h-2 rounded-full"
                              style={{ width: `${weightPct}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono font-semibold text-slate-600">
                            {weightPct}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center font-mono font-medium text-slate-600">
                        {week.workingDays || week.daysCount}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canEdit ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenAddModal(week)}
                              className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors cursor-pointer"
                              title="Edit Week"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteWeek(week.id)}
                              className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                              title="Delete Week"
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
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
              <CalendarRange className="w-5 h-5 text-indigo-600" />
              {editingWeek ? 'Edit Week Definition' : 'Add Custom Week Definition'}
            </h2>

            <form onSubmit={handleSaveWeek} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Planning Month *
                  </label>
                  <input
                    type="month"
                    required
                    value={formMonth}
                    onChange={(e) => setFormMonth(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Week Number *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="53"
                    required
                    value={formWeekNo}
                    onChange={(e) => setFormWeekNo(parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    End Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formEndDate}
                    onChange={(e) => setFormEndDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Holiday/Off Days *
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={formHolidayDays}
                  onChange={(e) => setFormHolidayDays(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Week Label (Optional)
                </label>
                <input
                  type="text"
                  value={formLabel}
                  onChange={(e) => setFormLabel(e.target.value)}
                  placeholder="e.g. Week 1 (01-09 Aug)"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {formStartDate && formEndDate && (
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs text-slate-700 flex items-center justify-between">
                  <span>Calculated Duration:</span>
                  <span className="font-bold text-slate-900 font-mono">
                    {calculateDays(formStartDate, formEndDate)} Total Days
                  </span>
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
                  className="px-5 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-colors"
                >
                  {editingWeek ? 'Save Changes' : 'Add Week Bucket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Excel Modal */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl max-w-xl w-full p-6 border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-150">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1 flex items-center gap-2">
              <Upload className="w-5 h-5 text-indigo-600" />
              Upload Factory Calendar Weeks (Excel / CSV)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Upload an Excel workbook (.xlsx / .xls / .csv) from the template or paste spreadsheet rows below.
            </p>

            <form onSubmit={handleExcelUpload} className="space-y-4">
              <ExcelUploadDropzone
                accentColor="indigo"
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
                    name="weekUploadMode"
                    checked={uploadMode === 'MERGE'}
                    onChange={() => setUploadMode('MERGE')}
                    className="text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Merge / update matching weeks</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="weekUploadMode"
                    checked={uploadMode === 'REPLACE_MONTH'}
                    onChange={() => setUploadMode('REPLACE_MONTH')}
                    className="text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Replace all weeks for uploaded month(s)</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Or Paste CSV / Excel Tab-Separated Rows
                </label>
                <textarea
                  rows={5}
                  value={uploadText}
                  onChange={(e) => setUploadText(e.target.value)}
                  placeholder={`Month (YYYY-MM),Week Number,Week Label,Start Date (YYYY-MM-DD),End Date (YYYY-MM-DD),Holiday Days\n${selectedMonth},1,Week 1 (01-09),${selectedMonth}-01,${selectedMonth}-09,1\n${selectedMonth},2,Week 2 (10-16),${selectedMonth}-10,${selectedMonth}-16,1`}
                  className="w-full p-3 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono"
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
                  className="px-5 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-colors cursor-pointer"
                >
                  Import Weeks
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
