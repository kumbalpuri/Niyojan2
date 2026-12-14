import React, { useState } from 'react';
import {
  Layers,
  Plus,
  Search,
  Download,
  Upload,
  Edit2,
  Trash2,
  CheckCircle2,
  FileSpreadsheet,
  Lock
} from 'lucide-react';
import { BOMItem } from '../../types';
import {
  downloadExcelWorkbook,
  ParsedSpreadsheetResult,
  parsePastedSpreadsheetText,
  parseNumericCell,
  pickSpreadsheetValue
} from '../../utils/excelTemplateEngine';
import { ExcelUploadDropzone } from '../Common/ExcelUploadDropzone';

interface BOMMasterManagerProps {
  boms: BOMItem[];
  onUpdateBOMs: (boms: BOMItem[]) => void;
  canEdit?: boolean;
}

export const BOMMasterManager: React.FC<BOMMasterManagerProps> = ({
  boms,
  onUpdateBOMs,
  canEdit = true
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'RM' | 'PM'>('ALL');
  const [selectedFGFilter, setSelectedFGFilter] = useState<string>('ALL');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [editingBOM, setEditingBOM] = useState<BOMItem | null>(null);
  const [uploadMode, setUploadMode] = useState<'MERGE' | 'REPLACE'>('MERGE');
  const [pasteInput, setPasteInput] = useState('');
  const [parsedExcel, setParsedExcel] = useState<ParsedSpreadsheetResult | null>(null);
  const [uploadToast, setUploadToast] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState<Partial<BOMItem>>({
    fgCode: '',
    fgDescription: '',
    componentCode: '',
    componentDescription: '',
    qty: 1.0,
    uom: 'PC',
    category: 'RM',
    line: ''
  });

  const uniqueFGs: { code: string; desc: string }[] = Array.from(
    new Map<string, { code: string; desc: string }>(
      boms.map((b) => [b.fgCode, { code: b.fgCode, desc: b.fgDescription }])
    ).values()
  );

  const filteredBOMs = boms.filter((bom) => {
    const matchesSearch =
      bom.fgCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      bom.fgDescription.toLowerCase().includes(searchTerm.toLowerCase()) ||
      bom.componentCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      bom.componentDescription.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesCategory =
      categoryFilter === 'ALL' || bom.category === categoryFilter;

    const matchesFG =
      selectedFGFilter === 'ALL' || bom.fgCode === selectedFGFilter;

    return matchesSearch && matchesCategory && matchesFG;
  });

  const handleOpenAddModal = (existing?: BOMItem) => {
    if (existing) {
      setEditingBOM(existing);
      setFormData(existing);
    } else {
      setEditingBOM(null);
      setFormData({
        fgCode: '7.',
        fgDescription: '',
        componentCode: '',
        componentDescription: '',
        qty: 1.0,
        uom: 'PC',
        category: 'RM',
        line: 'A-PMP1'
      });
    }
    setIsAddModalOpen(true);
  };

  const handleSaveBOM = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !formData.fgCode ||
      !formData.fgDescription ||
      !formData.componentCode ||
      !formData.componentDescription
    ) {
      alert('Please fill all required fields');
      return;
    }

    if (!formData.fgCode.startsWith('7')) {
      alert('Notice: Standard Finished Goods (FG) part numbers start with "7".');
    }

    if (editingBOM) {
      const updated = boms.map((b) =>
        b.id === editingBOM.id ? ({ ...b, ...formData } as BOMItem) : b
      );
      onUpdateBOMs(updated);
    } else {
      const newItem: BOMItem = {
        id: `bom-${Date.now()}`,
        fgCode: formData.fgCode.trim(),
        fgDescription: formData.fgDescription.trim(),
        componentCode: formData.componentCode.trim(),
        componentDescription: formData.componentDescription.trim(),
        qty: Number(formData.qty) || 1,
        uom: formData.uom || 'PC',
        category: (formData.category as 'RM' | 'PM') || 'RM',
        line: formData.line || 'Line 1'
      };
      onUpdateBOMs([newItem, ...boms]);
    }
    setIsAddModalOpen(false);
  };

  const handleDeleteBOM = (id: string) => {
    if (window.confirm('Are you sure you want to remove this BOM component relationship?')) {
      onUpdateBOMs(boms.filter((b) => b.id !== id));
    }
  };

  const handleDownloadTemplate = () => {
    const sampleRows =
      boms.length > 0
        ? boms.slice(0, 6).map((b) => [
            b.fgCode,
            b.fgDescription,
            b.componentCode,
            b.componentDescription,
            b.qty,
            b.uom,
            b.category || 'RM',
            b.line || 'A-PMP1'
          ])
        : [
            [
              '7.06496.03.0',
              'Vacuum Pump Panther 2.0L',
              '100201',
              'Die-Cast Aluminum Housing',
              1,
              'PC',
              'RM',
              'A-PMP1'
            ],
            [
              '7.06496.03.0',
              'Vacuum Pump Panther 2.0L',
              '800101',
              'Corrugated Partition Box 12-Cell',
              1,
              'PC',
              'PM',
              'A-PMP1'
            ]
          ];

    downloadExcelWorkbook({
      filename: `BOM_Master_Template_CS03.xlsx`,
      sheetName: 'BOM_Master',
      headers: [
        'FG Code',
        'FG Description',
        'Component Code',
        'Component Description',
        'Usage Qty Per FG',
        'UOM',
        'Category (RM/PM)',
        'Line'
      ],
      rows: sampleRows,
      guideRows: [
        ['FG Code', 'Finished Good Part Number starting with 7 (e.g. 7.06496.03.0)'],
        ['FG Description', 'Finished Good description text'],
        ['Component Code', 'Child component / raw material or packaging code (e.g. 100201)'],
        ['Component Description', 'Component description'],
        ['Usage Qty Per FG', 'Numeric quantity required per 1 unit of FG (e.g. 1, 2, 0.25)'],
        ['UOM', 'Unit of Measure: PC, SET, KG, MTR, LTR'],
        ['Category (RM/PM)', 'RM for Raw Material or PM for Packaging Material'],
        ['Line', 'Production line identifier (optional, e.g. A-PMP1)']
      ]
    });
  };

  const handleExportExcel = () => {
    downloadExcelWorkbook({
      filename: `BOM_Master_Export_${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetName: 'BOM_Master',
      headers: [
        'FG Code',
        'FG Description',
        'Component Code',
        'Component Description',
        'Usage Qty Per FG',
        'UOM',
        'Category (RM/PM)',
        'Line'
      ],
      rows: filteredBOMs.map((b) => [
        b.fgCode,
        b.fgDescription,
        b.componentCode,
        b.componentDescription,
        b.qty,
        b.uom,
        b.category || 'RM',
        b.line || ''
      ])
    });
  };

  const mapRowsToBOMItems = (rows: Record<string, string>[]): BOMItem[] => {
    const parsed: BOMItem[] = [];
    rows.forEach((row, idx) => {
      const fgCode = pickSpreadsheetValue(
        row,
        ['FG Code', 'FG Part Number', 'Parent Code', 'fgCode'],
        0
      ).trim();
      const fgDescription = pickSpreadsheetValue(
        row,
        ['FG Description', 'Product Description', 'fgDescription'],
        1
      ).trim();
      const componentCode = pickSpreadsheetValue(
        row,
        ['Component Code', 'Child Code', 'Material Code', 'componentCode'],
        2
      ).trim();
      const componentDescription = pickSpreadsheetValue(
        row,
        ['Component Description', 'Child Description', 'componentDescription'],
        3
      ).trim();
      const qtyRaw = pickSpreadsheetValue(
        row,
        ['Usage Qty Per FG', 'Quantity Per Unit', 'Usage / FG', 'Qty', 'Quantity'],
        4
      );
      const uom = pickSpreadsheetValue(row, ['UOM', 'Unit'], 5).trim() || 'PC';
      const catRaw = pickSpreadsheetValue(row, ['Category (RM/PM)', 'Category', 'Type'], 6)
        .trim()
        .toUpperCase();
      const line = pickSpreadsheetValue(row, ['Line', 'Production Line'], 7).trim() || 'Line 1';

      if (!fgCode || !componentCode) return;

      const qty = parseNumericCell(qtyRaw, 1);
      const category: 'RM' | 'PM' =
        catRaw === 'PM' || componentCode.startsWith('8') ? 'PM' : 'RM';

      parsed.push({
        id: `bom-up-${Date.now()}-${idx}`,
        fgCode,
        fgDescription: fgDescription || `Product ${fgCode}`,
        componentCode,
        componentDescription: componentDescription || `Component ${componentCode}`,
        qty: qty > 0 ? qty : 1,
        uom,
        category,
        line
      });
    });
    return parsed;
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sourceRows =
      parsedExcel && parsedExcel.rows.length > 0
        ? parsedExcel.rows
        : pasteInput.trim()
        ? parsePastedSpreadsheetText(pasteInput).rows
        : [];

    if (sourceRows.length === 0) {
      alert('Please select an Excel (.xlsx / .xls / .csv) file or paste tabular rows.');
      return;
    }

    const uploadedItems = mapRowsToBOMItems(sourceRows);
    if (uploadedItems.length === 0) {
      alert('No valid BOM rows detected. Ensure FG Code and Component Code columns are filled.');
      return;
    }

    if (uploadMode === 'REPLACE') {
      onUpdateBOMs(uploadedItems);
    } else {
      const map = new Map<string, BOMItem>();
      boms.forEach((b) => map.set(`${b.fgCode}::${b.componentCode}`, b));
      uploadedItems.forEach((item) => {
        const key = `${item.fgCode}::${item.componentCode}`;
        const existing = map.get(key);
        map.set(key, existing ? { ...item, id: existing.id } : item);
      });
      onUpdateBOMs(Array.from(map.values()));
    }

    setUploadToast(`Imported ${uploadedItems.length} BOM relationship rows (${uploadMode === 'REPLACE' ? 'Replaced Master' : 'Merged/Upserted'}).`);
    setTimeout(() => setUploadToast(null), 5000);
    setParsedExcel(null);
    setPasteInput('');
    setIsUploadModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Compact Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400">
            <Layers className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-sm font-bold text-slate-900 dark:text-white">
              1.1 Material BOM Master (CS03)
            </h1>
            {!canEdit && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                <Lock className="w-3 h-3" /> Display Only (Demand Planner Creates Masters)
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            title="Download Excel (.xlsx) Template for BOM Master"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Download Template (.xlsx)
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setParsedExcel(null);
                setPasteInput('');
                setIsUploadModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-800 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              Upload Excel
            </button>
          )}
          <button
            id="export-bom-csv"
            type="button"
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            Export Excel
          </button>
          {canEdit && (
            <button
              id="add-bom-btn"
              type="button"
              onClick={() => handleOpenAddModal()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add BOM Item
            </button>
          )}
        </div>
      </div>

      {uploadToast && (
        <div className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 px-4 py-2.5 rounded-xl flex items-center justify-between text-xs font-semibold">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{uploadToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setUploadToast(null)}
            className="text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter and Search Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 min-w-[260px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="bom-search-input"
              type="text"
              placeholder="Search FG code, component, description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <select
            id="bom-fg-filter"
            value={selectedFGFilter}
            onChange={(e) => setSelectedFGFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Finished Goods ({uniqueFGs.length})</option>
            {uniqueFGs.map((fg) => (
              <option key={fg.code} value={fg.code}>
                {fg.code} - {fg.desc}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              onClick={() => setCategoryFilter('ALL')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                categoryFilter === 'ALL'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Types
            </button>
            <button
              onClick={() => setCategoryFilter('RM')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                categoryFilter === 'RM'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Raw Material (RM)
            </button>
            <button
              onClick={() => setCategoryFilter('PM')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                categoryFilter === 'PM'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Packaging (PM)
            </button>
          </div>
        </div>

        <div className="text-xs font-medium text-slate-500">
          Showing <span className="text-slate-900 font-bold">{filteredBOMs.length}</span> of {boms.length} BOM relations
        </div>
      </div>

      {/* BOM Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider font-semibold">
                <th className="py-3.5 px-4">Finished Good (FG)</th>
                <th className="py-3.5 px-4">Component Code</th>
                <th className="py-3.5 px-4">Component Description</th>
                <th className="py-3.5 px-4 text-center">Category</th>
                <th className="py-3.5 px-4 text-right">Usage / FG</th>
                <th className="py-3.5 px-4 text-center">UOM</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredBOMs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No BOM records matching your search or filters.
                  </td>
                </tr>
              ) : (
                filteredBOMs.map((bom) => (
                  <tr key={bom.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded font-mono text-xs border border-blue-200 font-bold">
                          {bom.fgCode}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{bom.fgDescription}</div>
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-slate-800">
                      {bom.componentCode}
                    </td>
                    <td className="py-3 px-4 text-slate-700 font-medium">
                      {bom.componentDescription}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${
                          bom.category === 'PM'
                            ? 'bg-purple-100 text-purple-800 border border-purple-200'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {bom.category || 'RM'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900 font-mono">
                      {bom.qty}
                    </td>
                    <td className="py-3 px-4 text-center text-xs font-medium text-slate-500">
                      {bom.uom}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {canEdit ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenAddModal(bom)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                            title="Edit BOM item"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteBOM(bom.id)}
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                            title="Delete BOM item"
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
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-600" />
              {editingBOM ? 'Edit BOM Item' : 'Add New BOM Item'}
            </h2>

            <form onSubmit={handleSaveBOM} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    FG Part Number * (Starts with 7)
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.fgCode || ''}
                    onChange={(e) => setFormData({ ...formData, fgCode: e.target.value })}
                    placeholder="e.g. 7.06496.03.0"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    FG Description *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.fgDescription || ''}
                    onChange={(e) => setFormData({ ...formData, fgDescription: e.target.value })}
                    placeholder="e.g. Vacuum Pump Panther 2.0L"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Component Code * (RM / PM)
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.componentCode || ''}
                    onChange={(e) => setFormData({ ...formData, componentCode: e.target.value })}
                    placeholder="e.g. 100201 or RM-CAST-01"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Component Description *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.componentDescription || ''}
                    onChange={(e) => setFormData({ ...formData, componentDescription: e.target.value })}
                    placeholder="e.g. Die-Cast Aluminum Housing"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Quantity per FG *
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={formData.qty ?? 1}
                    onChange={(e) => setFormData({ ...formData, qty: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    UOM *
                  </label>
                  <select
                    value={formData.uom || 'PC'}
                    onChange={(e) => setFormData({ ...formData, uom: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="PC">PC (Pieces)</option>
                    <option value="SET">SET</option>
                    <option value="KG">KG (Kilograms)</option>
                    <option value="MTR">MTR (Meters)</option>
                    <option value="LTR">LTR (Liters)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category *
                  </label>
                  <select
                    value={formData.category || 'RM'}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value as 'RM' | 'PM' })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="RM">Raw Material (RM)</option>
                    <option value="PM">Packaging Material (PM)</option>
                  </select>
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
                  {editingBOM ? 'Save Changes' : 'Create BOM Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Excel Modal */}
      {isUploadModalOpen && canEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl max-w-xl w-full p-6 border border-slate-200 dark:border-slate-700">
            <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1 flex items-center gap-2">
              <Upload className="w-4 h-4 text-blue-600" />
              Upload Material BOM Master Excel (CS03)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Upload an .xlsx, .xls, or .csv workbook using the BOM Master template, or paste cells copied from Excel.
            </p>

            <form onSubmit={handleImportSubmit} className="space-y-4">
              <ExcelUploadDropzone
                accentColor="blue"
                onDownloadTemplate={handleDownloadTemplate}
                templateLabel="Download BOM Template (.xlsx)"
                selectedFileName={parsedExcel?.fileName}
                parsedRowCount={parsedExcel?.rows.length}
                onParsedFile={(res) => setParsedExcel(res)}
                onClearFile={() => setParsedExcel(null)}
              />

              <div className="flex items-center gap-4 text-xs font-medium text-slate-700 dark:text-slate-300">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="bomUploadMode"
                    checked={uploadMode === 'MERGE'}
                    onChange={() => setUploadMode('MERGE')}
                  />
                  <span>Merge / Upsert (by FG Code + Component)</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="bomUploadMode"
                    checked={uploadMode === 'REPLACE'}
                    onChange={() => setUploadMode('REPLACE')}
                  />
                  <span>Replace All BOM Records</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Or Paste CSV / Excel Cells Directly (Optional if file uploaded)
                </label>
                <textarea
                  rows={4}
                  value={pasteInput}
                  onChange={(e) => setPasteInput(e.target.value)}
                  placeholder={`FG Code\tFG Description\tComponent Code\tComponent Description\tUsage Qty Per FG\tUOM\tCategory\tLine`}
                  className="w-full p-2.5 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  Import BOM Data
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
