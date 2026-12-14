import React, { useState, useRef, useEffect } from 'react';
import {
  FileText,
  Upload,
  Plus,
  Download,
  Filter,
  Search,
  Package,
  Truck,
  Factory,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Layers,
  Trash2,
  CheckSquare,
  Square,
  X,
  Lock,
  BarChart3
} from 'lucide-react';
import {
  MB51TransactionItem,
  MB51Classification,
  WeekDefinition,
  StockReportItem,
  InventoryDatasetStream
} from '../../types';
import { getWeekForTransaction } from '../../utils/weeklyMrpEngine';
import { isMB51TxReadOnly, getLineItemMB52UploadDate } from '../../utils/mb52LockEngine';
import { ExcelUploadDropzone } from '../Common/ExcelUploadDropzone';
import {
  ParsedSpreadsheetResult,
  downloadExcelWorkbook,
  normalizeSpreadsheetDate,
  parseNumericCell,
  parsePastedSpreadsheetText,
  pickSpreadsheetValue
} from '../../utils/excelTemplateEngine';

interface MB51ReportManagerProps {
  mb51List: MB51TransactionItem[];
  onUpdateMB51: (items: MB51TransactionItem[]) => void;
  weeks: WeekDefinition[];
  selectedMonth: string;
  stockList?: StockReportItem[];
  openingStockDate?: string;
  canEdit?: boolean;
  datasetStream?: InventoryDatasetStream;
  onSwitchDatasetStream?: (stream: InventoryDatasetStream) => void;
  mondayCount?: number;
  dailyCount?: number;
  onExplorePartTrend?: (partNumber?: string) => void;
}

export const MB51ReportManager: React.FC<MB51ReportManagerProps> = ({
  mb51List,
  onUpdateMB51,
  weeks,
  selectedMonth,
  stockList = [],
  openingStockDate,
  canEdit = true,
  datasetStream = 'MONDAY_MRP',
  onSwitchDatasetStream,
  mondayCount,
  dailyCount,
  onExplorePartTrend
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTab, setSelectedTab] = useState<
    | 'ALL'
    | '101_FG'
    | '101_RMPM'
    | '601_DISPATCH'
    | '601_ONLY'
    | '641_STO'
    | '602_REVERSAL'
  >('ALL');
  const [selectedWeekFilter, setSelectedWeekFilter] = useState<string>('ALL');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  // Checkbox selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const selectAllCheckboxRef = useRef<HTMLInputElement>(null);

  // Form State
  const [formData, setFormData] = useState<Partial<MB51TransactionItem>>({
    materialDocument: '',
    postingDate: new Date().toISOString().slice(0, 10),
    movementType: '101',
    partNumber: '',
    materialDescription: '',
    quantity: 1000,
    uom: 'PC',
    storageLocation: 'FG01',
    plant: '1001',
    vendorOrCustomer: '',
    poOrOrderNumber: ''
  });

  const [csvInput, setCsvInput] = useState('');
  const [parsedSheet, setParsedSheet] = useState<ParsedSpreadsheetResult | null>(null);

  const monthWeeks = weeks
    .filter((w) => w.month === selectedMonth)
    .sort((a, b) => a.weekNo - b.weekNo);

  // Derive Classification supporting 101, 601 (+), 641 (+), and 602 (-)
  const deriveClassification = (mvt: string, part: string): MB51Classification => {
    const cleanMvt = String(mvt || '').trim();
    if (cleanMvt === '101') {
      return part.startsWith('7') ? 'FG_PRODUCTION_RECEIPT' : 'RMPM_RECEIPT';
    }
    if (cleanMvt === '601') {
      return 'FG_DISPATCH';
    }
    if (cleanMvt === '641') {
      return 'FG_STO_TRANSFER';
    }
    if (cleanMvt === '602') {
      return 'FG_DISPATCH_REVERSAL';
    }
    return 'OTHER';
  };

  // Filtered List
  const filteredList = mb51List.filter((tx) => {
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !term ||
      tx.partNumber.toLowerCase().includes(term) ||
      tx.materialDescription.toLowerCase().includes(term) ||
      tx.materialDocument.toLowerCase().includes(term) ||
      tx.movementType.toLowerCase().includes(term) ||
      (tx.vendorOrCustomer || '').toLowerCase().includes(term);

    let matchesWeek = true;
    if (selectedWeekFilter !== 'ALL') {
      const mappedWeek = getWeekForTransaction(tx, weeks);
      matchesWeek = tx.weekId === selectedWeekFilter || mappedWeek?.id === selectedWeekFilter;
    }

    let matchesTab = true;
    if (selectedTab === '101_FG') {
      matchesTab = tx.classification === 'FG_PRODUCTION_RECEIPT';
    } else if (selectedTab === '101_RMPM') {
      matchesTab = tx.classification === 'RMPM_RECEIPT';
    } else if (selectedTab === '601_DISPATCH') {
      matchesTab =
        tx.movementType === '601' ||
        tx.movementType === '641' ||
        tx.movementType === '602' ||
        tx.classification === 'FG_DISPATCH' ||
        tx.classification === 'FG_STO_TRANSFER' ||
        tx.classification === 'FG_DISPATCH_REVERSAL';
    } else if (selectedTab === '601_ONLY') {
      matchesTab = tx.movementType === '601' || tx.classification === 'FG_DISPATCH';
    } else if (selectedTab === '641_STO') {
      matchesTab = tx.movementType === '641' || tx.classification === 'FG_STO_TRANSFER';
    } else if (selectedTab === '602_REVERSAL') {
      matchesTab = tx.movementType === '602' || tx.classification === 'FG_DISPATCH_REVERSAL';
    }

    return matchesSearch && matchesWeek && matchesTab;
  });

  const isTxReadOnly = (tx: MB51TransactionItem) => {
    return isMB51TxReadOnly(tx, stockList, openingStockDate);
  };

  // Checkbox selection logic - only selectable (non-read-only) records
  const selectableFiltered = filteredList.filter((tx) => !isTxReadOnly(tx));
  const isAllSelected =
    selectableFiltered.length > 0 &&
    selectableFiltered.every((tx) => selectedIds.has(tx.id));
  const isSomeSelected =
    selectableFiltered.some((tx) => selectedIds.has(tx.id)) && !isAllSelected;

  useEffect(() => {
    if (selectAllCheckboxRef.current) {
      selectAllCheckboxRef.current.indeterminate = isSomeSelected;
    }
  }, [isSomeSelected]);

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      const next = new Set(selectedIds);
      selectableFiltered.forEach((tx) => next.delete(tx.id));
      setSelectedIds(next);
    } else {
      const next = new Set(selectedIds);
      selectableFiltered.forEach((tx) => next.add(tx.id));
      setSelectedIds(next);
    }
  };

  const handleToggleSelect = (id: string) => {
    const tx = mb51List.find((t) => t.id === id);
    if (tx && isTxReadOnly(tx)) return; // Block selecting read-only records
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  const handleDeleteSelected = () => {
    if (selectedIds.size === 0) return;
    const count = selectedIds.size;
    if (
      window.confirm(
        `Are you sure you want to delete ${count} selected MB51 transaction record${
          count > 1 ? 's' : ''
        }?`
      )
    ) {
      // Only delete non-readonly records
      const remaining = mb51List.filter((tx) => !selectedIds.has(tx.id) || isTxReadOnly(tx));
      onUpdateMB51(remaining);
      setSelectedIds(new Set());
    }
  };

  // KPI Calculations (including 601 Customer GI +, 641 STO Transit GI +, 602 GI Reversal -)
  const fgProductionQty = mb51List
    .filter((tx) => tx.classification === 'FG_PRODUCTION_RECEIPT')
    .reduce((sum, tx) => sum + tx.quantity, 0);

  const rmpmReceiptQty = mb51List
    .filter((tx) => tx.classification === 'RMPM_RECEIPT')
    .reduce((sum, tx) => sum + tx.quantity, 0);

  const mvt601Qty = mb51List
    .filter((tx) => tx.movementType === '601' || tx.classification === 'FG_DISPATCH')
    .reduce((sum, tx) => sum + Math.abs(tx.quantity || 0), 0);

  const mvt641Qty = mb51List
    .filter((tx) => tx.movementType === '641' || tx.classification === 'FG_STO_TRANSFER')
    .reduce((sum, tx) => sum + Math.abs(tx.quantity || 0), 0);

  const mvt602Qty = mb51List
    .filter((tx) => tx.movementType === '602' || tx.classification === 'FG_DISPATCH_REVERSAL')
    .reduce((sum, tx) => sum + Math.abs(tx.quantity || 0), 0);

  const fgDispatchQty = Math.max(0, mvt601Qty + mvt641Qty - mvt602Qty);
  const isDailyStream = datasetStream === 'DAILY_PROD_DISPATCH';

  const handleSaveTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.materialDocument || !formData.partNumber || !formData.quantity) {
      alert('Please fill material document, part number, and quantity.');
      return;
    }

    const postingDate = formData.postingDate || new Date().toISOString().slice(0, 10);
    const minAllowedDate = getLineItemMB52UploadDate(
      formData.partNumber.trim(),
      stockList,
      openingStockDate
    );
    if (postingDate < minAllowedDate) {
      alert(
        `Cannot add MB51 transaction: Posting date (${postingDate}) is before the MB52 upload baseline date (${minAllowedDate}) for line item ${formData.partNumber}. All data prior to the upload date is read-only.`
      );
      return;
    }

    const classification = deriveClassification(
      formData.movementType || '101',
      formData.partNumber || ''
    );

    const mappedWeek = getWeekForTransaction(
      { ...formData, classification } as MB51TransactionItem,
      weeks
    );

    const newItem: MB51TransactionItem = {
      id: `mb51-${Date.now()}`,
      materialDocument: formData.materialDocument.trim(),
      postingDate: formData.postingDate || new Date().toISOString().slice(0, 10),
      movementType: formData.movementType || '101',
      partNumber: formData.partNumber.trim(),
      materialDescription: formData.materialDescription?.trim() || 'Material Item',
      quantity: Number(formData.quantity) || 0,
      uom: formData.uom || 'PC',
      storageLocation: formData.storageLocation || 'SL01',
      plant: formData.plant || '1001',
      vendorOrCustomer: formData.vendorOrCustomer?.trim() || '',
      poOrOrderNumber: formData.poOrOrderNumber?.trim() || '',
      classification,
      weekId: mappedWeek?.id
    };

    onUpdateMB51([newItem, ...mb51List]);
    setIsAddModalOpen(false);
  };

  const handleDownloadTemplate = () => {
    const sampleRows =
      mb51List.length > 0
        ? mb51List.slice(0, 15).map((tx) => [
            tx.materialDocument,
            tx.postingDate,
            tx.movementType,
            tx.partNumber,
            tx.materialDescription,
            tx.quantity,
            tx.uom || 'PC',
            tx.storageLocation || 'SL01',
            tx.vendorOrCustomer || '',
            tx.poOrOrderNumber || ''
          ])
        : [
            ['4900812001', '2026-11-09', '601', '7.11861.21.0', 'VOP 3D15', 280, 'PC', 'FG01', 'MAHINDRA Chakan', ''],
            ['4900812014', '2026-11-09', '641', '7.11861.21.0', 'VOP 3D15', 80, 'PC', 'FG01', 'MAHINDRA STO Depot', ''],
            ['4900812039', '2026-11-09', '602', '7.11861.21.0', 'VOP 3D15', 40, 'PC', 'FG01', 'MAHINDRA Reversal', ''],
            ['5001928201', '2026-11-06', '101', '7.06496.03.0', 'Vacuum Pump Panther 2.0L', 768, 'PC', 'FG01', 'Line-5', '']
          ];

    downloadExcelWorkbook({
      filename: `Niyojan_MB51_${isDailyStream ? 'Daily' : 'Monday'}_Template_${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetName: 'MB51_Movements',
      headers: [
        'Material Document',
        'Posting Date (YYYY-MM-DD)',
        'Movement Type',
        'Part Number',
        'Description',
        'Quantity',
        'UOM',
        'Storage Location',
        'Partner / Vendor / Line',
        'PO / Order No'
      ],
      rows: sampleRows,
      columnWidths: [18, 24, 15, 18, 30, 12, 10, 18, 24, 16],
      guideRows: [
        ['Material Document', 'Unique Niyojan / ERP material document number.'],
        ['Posting Date', 'Transaction posting date (YYYY-MM-DD or native Excel date cell).'],
        ['Movement Type', '101 (Receipt: prefix 7 = FG Prod, non-7 = RM/PM), 601 (Customer GI +), 641 (STO +), 602 (Reversal -).'],
        ['Part Number', 'Finished Good or RM/PM material code.'],
        ['Quantity', 'Positive movement quantity in UOM.']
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
      alert('Please upload an Excel (.xlsx / .xls / .csv) file or paste MB51 rows.');
      return;
    }

    const parsed: MB51TransactionItem[] = [];
    const fallbackDate = new Date().toISOString().slice(0, 10);

    rows.forEach((row, i) => {
      const matDoc = pickSpreadsheetValue(row, ['Material Document', 'MatDoc', 'Mat Doc', 'Doc No'], 0) || `DOC-${Date.now()}-${i}`;
      const rawDate = pickSpreadsheetValue(row, ['Posting Date (YYYY-MM-DD)', 'Posting Date', 'Pstng Date', 'Date'], 1);
      const date = normalizeSpreadsheetDate(rawDate, fallbackDate) || fallbackDate;
      const mvt = pickSpreadsheetValue(row, ['Movement Type', 'Mvt', 'MvT', 'Movement'], 2) || '101';
      const partNo = pickSpreadsheetValue(row, ['Part Number', 'Material', 'Part No'], 3);
      const desc = pickSpreadsheetValue(row, ['Description', 'Material Description', 'Desc'], 4) || `Material ${partNo}`;
      const qty = parseNumericCell(pickSpreadsheetValue(row, ['Quantity', 'Qty'], 5), 0);
      const uom = pickSpreadsheetValue(row, ['UOM', 'Unit'], 6) || 'PC';
      const sloc = pickSpreadsheetValue(row, ['Storage Location', 'SLOC', 'Stor Loc'], 7) || 'SL01';
      const partner = pickSpreadsheetValue(row, ['Partner / Vendor / Line', 'Partner', 'Vendor', 'Customer', 'Line'], 8);
      const poOrder = pickSpreadsheetValue(row, ['PO / Order No', 'PO No', 'Order No'], 9);

      if (partNo && qty > 0) {
        const classification = deriveClassification(mvt, partNo);
        const mappedWeek = getWeekForTransaction(
          { postingDate: date, partNumber: partNo } as MB51TransactionItem,
          weeks
        );

        parsed.push({
          id: `mb51-${Date.now()}-${i}`,
          materialDocument: matDoc,
          postingDate: date,
          movementType: mvt,
          partNumber: partNo,
          materialDescription: desc,
          quantity: qty,
          uom,
          storageLocation: sloc,
          plant: '1001',
          vendorOrCustomer: partner,
          poOrOrderNumber: poOrder,
          classification,
          weekId: mappedWeek?.id
        });
      }
    });

    if (parsed.length === 0) {
      alert('No valid MB51 records found. Check columns format.');
      return;
    }

    // Overwrite previous MB51 report completely as requested
    onUpdateMB51(parsed);
    setSelectedIds(new Set());
    setIsUploadModalOpen(false);
    setParsedSheet(null);
    setCsvInput('');
  };

  const handleDelete = (id: string) => {
    const tx = mb51List.find((t) => t.id === id);
    if (tx && isTxReadOnly(tx)) {
      alert(`Cannot delete MB51 transaction: posting date (${tx.postingDate}) is before the MB52 upload baseline date for this material (${getLineItemMB52UploadDate(tx.partNumber, stockList, openingStockDate)}). All prior data is read-only.`);
      return;
    }
    if (window.confirm('Delete this MB51 transaction record?')) {
      onUpdateMB51(mb51List.filter((tx) => tx.id !== id));
      if (selectedIds.has(id)) {
        const next = new Set(selectedIds);
        next.delete(id);
        setSelectedIds(next);
      }
    }
  };

  const handleExportExcel = () => {
    downloadExcelWorkbook({
      filename: `Niyojan_MB51_Movement_Report_${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetName: 'MB51_Movements',
      headers: [
        'Material Document',
        'Posting Date (YYYY-MM-DD)',
        'Movement Type',
        'Classification',
        'Part Number',
        'Description',
        'Quantity',
        'UOM',
        'Storage Location',
        'Partner / Vendor / Line',
        'PO / Order No'
      ],
      rows: filteredList.map((tx) => [
        tx.materialDocument,
        tx.postingDate,
        tx.movementType,
        tx.classification,
        tx.partNumber,
        tx.materialDescription,
        tx.quantity,
        tx.uom,
        tx.storageLocation,
        tx.vendorOrCustomer || '',
        tx.poOrOrderNumber || ''
      ]),
      columnWidths: [18, 24, 15, 22, 18, 30, 12, 10, 18, 24, 16]
    });
  };

  return (
    <div className="space-y-4">
      {/* Dual Upload Stream Selector Banner (Monday MRP Cockpit vs Daily Production & Dispatch) */}
      <div className="bg-white dark:bg-slate-900 border-2 border-[#1d446e] rounded-xl p-3 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#1d446e] text-white font-mono text-[11px] font-bold">
              SEPARATE MB51 UPLOAD STREAMS
            </span>
            <span className="text-xs font-extrabold text-slate-900 dark:text-white">
              {isDailyStream
                ? 'Active Dataset: [MB51-DAILY] Daily Production (101) & Outbound Dispatch (601 + 641 - 602) Docs'
                : 'Active Dataset: [MB51-MON] Monday MRP Review Cockpit (ZMON / MD04 / MD07) Material Docs'}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            {isDailyStream
              ? 'This MB51 upload feeds Daily Shift Production (MF50: Mvt 101) and Daily Outbound Dispatch (VL10: Mvt 601 Customer GI + Mvt 641 STO Transit - Mvt 602 Reversal). Separate from Monday MRP Cockpit.'
              : 'This MB51 upload is dedicated exclusively to the Monday MRP Cockpit (ZMON), Weekly FG Matrix (MD04), and Weekly RM/PM MRP (MD07). Daily Production & Dispatch use a separate MB51 upload.'}
          </p>
        </div>

        {onSwitchDatasetStream && (
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-300 dark:border-slate-700 shrink-0">
            <button
              type="button"
              onClick={() => onSwitchDatasetStream('MONDAY_MRP')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
                !isDailyStream
                  ? 'bg-[#1d446e] text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900'
              }`}
            >
              1. Monday Cockpit MB51 {mondayCount !== undefined ? `(${mondayCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => onSwitchDatasetStream('DAILY_PROD_DISPATCH')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
                isDailyStream
                  ? 'bg-purple-700 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900'
              }`}
            >
              2. Daily Prod &amp; Dispatch MB51 {dailyCount !== undefined ? `(${dailyCount})` : ''}
            </button>
          </div>
        )}
      </div>

      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white px-4 py-3 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
            <FileText className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-sm font-bold text-slate-900">
              {isDailyStream
                ? '[MB51-DAILY] Daily Production (101) & Dispatch (601 / 641 / 602) Material Docs'
                : '[MB51-MON] Monday MRP Cockpit Material Document List'}
            </h1>
            {!canEdit && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300 text-[10px] font-mono font-bold">
                <Lock className="w-2.5 h-2.5" /> Display Only (Demand Planner Master)
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onExplorePartTrend && (
            <button
              type="button"
              onClick={() => onExplorePartTrend()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors shadow-sm cursor-pointer whitespace-nowrap shrink-0"
              title="Open Material Trend Explorer to visualize monthly inflow vs. outflow trends from MB51"
            >
              <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
              Material Trend Explorer
            </button>
          )}
          {canEdit && (
            <>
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
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors shadow-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5 text-blue-600" />
                Upload {isDailyStream ? 'Daily MB51' : 'Monday MB51'} Excel
              </button>
            </>
          )}
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            Export Excel
          </button>
          {canEdit && (
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Material Doc
            </button>
          )}
        </div>
      </div>

      {/* Niyojan 2.0 Movement Logic Specification Banner (101 FG, 101 RM/PM, and Net Dispatch 601 + 641 - 602) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: 101 FG */}
        <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-sm flex items-start gap-3">
          <div className="p-2.5 bg-blue-50 rounded-lg text-blue-700 font-bold text-xs shrink-0">
            101 (7xxx)
          </div>
          <div>
            <div className="text-xs font-bold text-blue-900 uppercase">101 FG Production Receipts</div>
            <div className="text-xl font-bold text-slate-900 mt-1 font-mono">
              {fgProductionQty.toLocaleString()} <span className="text-xs font-normal text-slate-500">Units</span>
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Part starts with '7' (Finished Goods)</div>
          </div>
        </div>

        {/* Card 2: 101 RM/PM */}
        <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm flex items-start gap-3">
          <div className="p-2.5 bg-emerald-50 rounded-lg text-emerald-700 font-bold text-xs shrink-0">
            101 (Non-7)
          </div>
          <div>
            <div className="text-xs font-bold text-emerald-900 uppercase">101 RM/PM Inward Receipts</div>
            <div className="text-xl font-bold text-slate-900 mt-1 font-mono">
              {rmpmReceiptQty.toLocaleString()} <span className="text-xs font-normal text-slate-500">Units</span>
            </div>
            <div className="text-xs text-slate-500 mt-0.5">Part starts other than '7' (Vendor receipts)</div>
          </div>
        </div>

        {/* Card 3: Net FG Dispatch (601 + 641 - 602) */}
        <div className="bg-white p-4 rounded-xl border border-purple-200 shadow-sm flex items-start gap-3">
          <div className="p-2.5 bg-purple-50 rounded-lg text-purple-700 font-bold text-xs shrink-0 font-mono">
            601/641/602
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold text-purple-900 uppercase">
              Net FG Dispatches (601 + 641 - 602)
            </div>
            <div className="text-xl font-bold text-slate-900 mt-1 font-mono">
              {fgDispatchQty.toLocaleString()}{' '}
              <span className="text-xs font-normal text-slate-500">Net Units</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px] font-mono">
              <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200 font-bold">
                601 GI: +{mvt601Qty.toLocaleString()}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-bold">
                641 STO: +{mvt641Qty.toLocaleString()}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-bold">
                602 Rev: -{mvt602Qty.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bulk Delete / Selection Bar */}
      {selectedIds.size > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-blue-50 border border-blue-300 p-3.5 rounded-xl text-sm shadow-sm animate-in fade-in">
          <div className="flex items-center gap-2.5 text-blue-900 font-semibold">
            <CheckCircle2 className="w-5 h-5 text-blue-600" />
            <span>
              {selectedIds.size} transaction record{selectedIds.size > 1 ? 's' : ''} selected
            </span>
            <span className="text-xs text-blue-700 font-normal">
              (out of {filteredList.length} visible)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors font-medium"
            >
              Deselect All
            </button>
            <button
              type="button"
              onClick={handleDeleteSelected}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-sm transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Delete Selected ({selectedIds.size})
            </button>
          </div>
        </div>
      )}

      {/* Tabs and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              onClick={() => setSelectedTab('ALL')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                selectedTab === 'ALL'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Movements ({mb51List.length})
            </button>
            <button
              onClick={() => setSelectedTab('101_FG')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors flex items-center gap-1.5 ${
                selectedTab === '101_FG'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Factory className="w-3.5 h-3.5 text-blue-600" />
              101 FG Production
            </button>
            <button
              onClick={() => setSelectedTab('101_RMPM')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors flex items-center gap-1.5 ${
                selectedTab === '101_RMPM'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
              101 RM/PM Inward
            </button>
            <button
              onClick={() => setSelectedTab('601_DISPATCH')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors flex items-center gap-1.5 ${
                selectedTab === '601_DISPATCH'
                  ? 'bg-white text-purple-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Truck className="w-3.5 h-3.5 text-purple-600" />
              All Dispatches (601/641/602)
            </button>
            <button
              onClick={() => setSelectedTab('601_ONLY')}
              className={`px-2.5 py-1.5 text-xs font-mono font-bold rounded-md transition-colors ${
                selectedTab === '601_ONLY'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-purple-700 hover:bg-purple-50'
              }`}
            >
              601 (+)
            </button>
            <button
              onClick={() => setSelectedTab('641_STO')}
              className={`px-2.5 py-1.5 text-xs font-mono font-bold rounded-md transition-colors ${
                selectedTab === '641_STO'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-indigo-700 hover:bg-indigo-50'
              }`}
            >
              641 STO (+)
            </button>
            <button
              onClick={() => setSelectedTab('602_REVERSAL')}
              className={`px-2.5 py-1.5 text-xs font-mono font-bold rounded-md transition-colors ${
                selectedTab === '602_REVERSAL'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-rose-700 hover:bg-rose-50'
              }`}
            >
              602 Rev (-)
            </button>
          </div>

          <select
            value={selectedWeekFilter}
            onChange={(e) => setSelectedWeekFilter(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 font-medium"
          >
            <option value="ALL">All Weeks</option>
            {monthWeeks.map((w) => (
              <option key={w.id} value={w.id}>
                {w.weekLabel}
              </option>
            ))}
          </select>
        </div>

        {/* Real-time Text-Based Search Input */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative min-w-[280px] w-full md:w-80">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by material code or description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setSearchTerm('');
              }}
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all shadow-inner"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 rounded transition-colors"
                title="Clear search (Esc)"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {searchTerm.trim() && (
            <span className="hidden sm:inline-flex shrink-0 items-center px-2.5 py-1 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 rounded-lg">
              {filteredList.length} matching
            </span>
          )}
        </div>
      </div>

      {/* Transactions Table with Checkboxes */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider font-semibold">
                {/* Select All Checkbox */}
                <th className="py-3.5 px-4 w-12 text-center">
                  <div className="flex items-center justify-center">
                    <input
                      type="checkbox"
                      ref={selectAllCheckboxRef}
                      checked={isAllSelected}
                      onChange={handleToggleSelectAll}
                      className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                      title={isAllSelected ? 'Deselect all visible records' : 'Select all visible records'}
                    />
                  </div>
                </th>
                <th className="py-3.5 px-4">Material Doc</th>
                <th className="py-3.5 px-4">Posting Date</th>
                <th className="py-3.5 px-4 text-center">Movement Type</th>
                <th className="py-3.5 px-4">Classification</th>
                <th className="py-3.5 px-4">Part Number</th>
                <th className="py-3.5 px-4">Material Description</th>
                <th className="py-3.5 px-4 text-right">Quantity</th>
                <th className="py-3.5 px-4 text-center">UOM</th>
                <th className="py-3.5 px-4">SLOC</th>
                <th className="py-3.5 px-4">Partner / Line / Vendor</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                      <Search className="w-8 h-8 text-slate-300 mb-2" />
                      <p className="text-sm font-semibold text-slate-700">
                        {searchTerm.trim()
                          ? `No transactions match "${searchTerm.trim()}"`
                          : 'No SAP MB51 material documents found.'}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {searchTerm.trim()
                          ? 'Try searching by a different material code or keyword.'
                          : 'Change the movement type tab or add new transactions.'}
                      </p>
                      {searchTerm.trim() && (
                        <button
                          type="button"
                          onClick={() => setSearchTerm('')}
                          className="mt-3 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
                        >
                          Clear search filter
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredList.map((tx) => {
                  const isReadOnly = isTxReadOnly(tx);
                  const isFG101 = tx.classification === 'FG_PRODUCTION_RECEIPT';
                  const isRM101 = tx.classification === 'RMPM_RECEIPT';
                  const isDisp601 =
                    tx.movementType === '601' || tx.classification === 'FG_DISPATCH';
                  const isSto641 =
                    tx.movementType === '641' || tx.classification === 'FG_STO_TRANSFER';
                  const isRev602 =
                    tx.movementType === '602' || tx.classification === 'FG_DISPATCH_REVERSAL';
                  const isSelected = selectedIds.has(tx.id);

                  return (
                    <tr
                      key={tx.id}
                      className={`transition-colors ${
                        isReadOnly
                          ? 'bg-slate-50/70 text-slate-500'
                          : isSelected
                          ? 'bg-blue-50/70 hover:bg-blue-50'
                          : isRev602
                          ? 'bg-rose-50/30 hover:bg-rose-50/60'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      {/* Row Checkbox */}
                      <td className="py-3 px-4 w-12 text-center">
                        <div className="flex items-center justify-center">
                          {isReadOnly ? (
                            <div title="Read-Only: Posting date is prior to MB52 upload baseline">
                              <Lock className="w-3.5 h-3.5 text-slate-400" />
                            </div>
                          ) : (
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelect(tx.id)}
                              className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                              aria-label={`Select ${tx.materialDocument}`}
                            />
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-900 text-xs">
                        {tx.materialDocument}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          {isReadOnly && <Lock className="w-2.5 h-2.5 text-slate-400" />}
                          {tx.postingDate}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded font-mono text-xs font-bold ${
                            tx.movementType === '101'
                              ? 'bg-blue-100 text-blue-800'
                              : tx.movementType === '641'
                              ? 'bg-indigo-100 text-indigo-800'
                              : tx.movementType === '602'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-purple-100 text-purple-800'
                          }`}
                        >
                          {tx.movementType}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {isFG101 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-semibold border border-blue-200">
                            <Factory className="w-3 h-3 text-blue-600" />
                            101 FG Production (+)
                          </span>
                        )}
                        {isRM101 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded text-xs font-semibold border border-emerald-200">
                            <ArrowDownLeft className="w-3 h-3 text-emerald-600" />
                            101 RM/PM Inward (+)
                          </span>
                        )}
                        {isDisp601 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-50 text-purple-700 rounded text-xs font-semibold border border-purple-200">
                            <Truck className="w-3 h-3 text-purple-600" />
                            601 Customer GI (+)
                          </span>
                        )}
                        {isSto641 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded text-xs font-semibold border border-indigo-200">
                            <ArrowUpRight className="w-3 h-3 text-indigo-600" />
                            641 STO Transit GI (+)
                          </span>
                        )}
                        {isRev602 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-50 text-rose-700 rounded text-xs font-semibold border border-rose-200">
                            <AlertCircle className="w-3 h-3 text-rose-600" />
                            602 GI Reversal (-)
                          </span>
                        )}
                        {!isFG101 && !isRM101 && !isDisp601 && !isSto641 && !isRev602 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-800 rounded text-xs font-semibold border border-amber-200">
                            {tx.movementType === '261' ? '261 Consumption GI (-)' : `${tx.movementType} Movement`}
                          </span>
                        )}
                        {isReadOnly && (
                          <span className="ml-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.2 bg-slate-100 text-slate-500 rounded text-[10px] font-medium border border-slate-200">
                            <Lock className="w-2.5 h-2.5" /> Locked
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-900 text-xs">
                        {tx.partNumber}
                      </td>
                      <td className={`py-3 px-4 font-medium text-xs ${isReadOnly ? 'text-slate-500 italic' : 'text-slate-700'}`}>
                        {tx.materialDescription}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-bold ${
                          isReadOnly
                            ? 'text-slate-400'
                            : isRev602
                            ? 'text-rose-600'
                            : 'text-slate-900'
                        }`}
                      >
                        {isRev602 ? `-${Math.abs(tx.quantity).toLocaleString()}` : `+${Math.abs(tx.quantity).toLocaleString()}`}
                      </td>
                      <td className="py-3 px-4 text-center text-xs font-medium text-slate-500">
                        {tx.uom}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-slate-600">
                        {tx.storageLocation}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {tx.vendorOrCustomer || '-'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {onExplorePartTrend && (
                            <button
                              type="button"
                              onClick={() => onExplorePartTrend(tx.partNumber)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded transition-colors cursor-pointer"
                              title={`Explore monthly inflow vs. outflow trends for ${tx.partNumber}`}
                            >
                              <BarChart3 className="w-3 h-3" />
                              <span>Trend</span>
                            </button>
                          )}
                          {isReadOnly || !canEdit ? (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 border border-slate-200 rounded text-[11px] text-slate-400 font-medium"
                              title={!canEdit ? 'Display Only' : `Read-Only: Posting date (${tx.postingDate}) is before MB52 baseline.`}
                            >
                              <Lock className="w-3 h-3 text-slate-400" />
                              {!canEdit ? 'Display' : 'Locked'}
                            </span>
                          ) : (
                            <button
                              onClick={() => handleDelete(tx.id)}
                              className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                              title="Delete transaction"
                            >
                              <Trash2 className="w-4 h-4" />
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

      {/* Add Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-600" />
              Add SAP MB51 Material Document
            </h2>

            <form onSubmit={handleSaveTransaction} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Material Document No *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.materialDocument || ''}
                    onChange={(e) => setFormData({ ...formData, materialDocument: e.target.value })}
                    placeholder="e.g. 5000210080"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Posting Date *
                    </label>
                    {formData.partNumber && (
                      <span className="text-[10px] text-amber-700 font-medium flex items-center gap-0.5">
                        <Lock className="w-2.5 h-2.5" /> ≥ {getLineItemMB52UploadDate(formData.partNumber.trim(), stockList, openingStockDate)}
                      </span>
                    )}
                  </div>
                  <input
                    type="date"
                    required
                    min={formData.partNumber ? getLineItemMB52UploadDate(formData.partNumber.trim(), stockList, openingStockDate) : undefined}
                    value={formData.postingDate || ''}
                    onChange={(e) => setFormData({ ...formData, postingDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Movement Type *
                  </label>
                  <select
                    value={formData.movementType || '101'}
                    onChange={(e) => setFormData({ ...formData, movementType: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white font-mono font-bold"
                  >
                    <option value="101">101 - Goods Receipt (FG Prod / RM Inward)</option>
                    <option value="601">601 - Customer Delivery GI (+ Dispatch)</option>
                    <option value="641">641 - Stock-in-Transit / STO GI (+ Dispatch)</option>
                    <option value="602">602 - Delivery GI Reversal (- Dispatch)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Part Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.partNumber || ''}
                    onChange={(e) => setFormData({ ...formData, partNumber: e.target.value })}
                    placeholder="e.g. 7.06496.03.0 (FG) or 100201 (RM)"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Material Description
                </label>
                <input
                  type="text"
                  value={formData.materialDescription || ''}
                  onChange={(e) => setFormData({ ...formData, materialDescription: e.target.value })}
                  placeholder="e.g. Vacuum Pump Panther 2.0L"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    required
                    value={formData.quantity ?? 1000}
                    onChange={(e) =>
                      setFormData({ ...formData, quantity: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    UOM *
                  </label>
                  <input
                    type="text"
                    value={formData.uom || 'PC'}
                    onChange={(e) => setFormData({ ...formData, uom: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Storage Location
                  </label>
                  <input
                    type="text"
                    value={formData.storageLocation || 'SL01'}
                    onChange={(e) => setFormData({ ...formData, storageLocation: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Partner / Vendor / Line
                  </label>
                  <input
                    type="text"
                    value={formData.vendorOrCustomer || ''}
                    onChange={(e) => setFormData({ ...formData, vendorOrCustomer: e.target.value })}
                    placeholder="e.g. Endurance Technologies / Tata Motors"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    PO / Prod Order No
                  </label>
                  <input
                    type="text"
                    value={formData.poOrOrderNumber || ''}
                    onChange={(e) => setFormData({ ...formData, poOrOrderNumber: e.target.value })}
                    placeholder="e.g. PO-4500091211"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
              </div>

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
                  className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors"
                >
                  Save Material Doc
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl max-w-xl w-full p-6 border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-150">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-2">
              <Upload className="w-5 h-5 text-blue-600" />
              Upload Niyojan 2.0 MB51 Report (Overwrites Previous)
            </h2>
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2 mb-3">
              <Lock className="w-4 h-4 text-amber-700 dark:text-amber-400 mt-0.5 flex-shrink-0" />
              <div>
                <strong>Overwriting Policy:</strong> Uploading will <strong>overwrite and replace</strong> all existing MB51 transactions with this new report. Transactions dated prior to the MB52 upload baseline are locked as read-only.
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              Upload an Excel workbook (.xlsx / .xls / .csv) or paste rows from your Niyojan 2.0 MB51 export. System automatically classifies{' '}
              <strong>101</strong> receipts (prefix 7 as FG Production, non-7 as RM/PM) and Outbound Dispatches across{' '}
              <strong>601</strong> (Customer GI +), <strong>641</strong> (STO Transit GI +), and{' '}
              <strong>602</strong> (Delivery GI Reversal -).
            </p>

            <form onSubmit={handleExcelUpload} className="space-y-4">
              <ExcelUploadDropzone
                accentColor="blue"
                onDownloadTemplate={handleDownloadTemplate}
                onParsedFile={(res) => setParsedSheet(res)}
                selectedFileName={parsedSheet?.fileName || null}
                parsedRowCount={parsedSheet?.rows.length ?? null}
                onClearFile={() => setParsedSheet(null)}
              />

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Or Paste MB51 Data (CSV / TSV)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setCsvInput(
                        `MatDoc,PostingDate,Mvt,PartNumber,Description,Qty,UOM,SLOC,Partner\n4900812001,2026-11-09,601,7.11861.21.0,VOP 3D15,280,PC,FG01,MAHINDRA Chakan\n4900812014,2026-11-09,641,7.11861.21.0,VOP 3D15,80,PC,FG01,MAHINDRA Chakan STO Depot\n4900812039,2026-11-09,602,7.11861.21.0,VOP 3D15,40,PC,FG01,MAHINDRA ASN Reversal\n4900812130,2026-11-09,601,7.12148.00.0,VOP 4D15,540,PC,FG01,MAHINDRA MHEPL\n4900812138,2026-11-09,641,7.12148.00.0,VOP 4D15,180,PC,FG01,MAHINDRA STO Hub\n4900812145,2026-11-09,602,7.12148.00.0,VOP 4D15,90,PC,FG01,MAHINDRA Dock Hold Reversal\n5001928201,2026-11-06,101,7.06496.03.0,Vacuum Pump Panther 2.0L,768,PC,FG01,Line-5`
                      )
                    }
                    className="text-[11px] font-bold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Load Sample 601 / 641 / 602 &amp; 101 Rows
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={csvInput}
                  onChange={(e) => setCsvInput(e.target.value)}
                  placeholder={`MatDoc,PostingDate,Mvt,PartNumber,Description,Qty,UOM,SLOC,Partner\n4900812001,2026-11-09,601,7.11861.21.0,VOP 3D15,280,PC,FG01,MAHINDRA`}
                  className="w-full p-3 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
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
                  className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Upload & Overwrite MB51 Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
