import React, { useState, useRef, useMemo } from 'react';
import {
  LineCapacityMasterItem,
  LineCapacityStudyConfig
} from '../../types';
import {
  downloadExcelWorkbook,
  parseSpreadsheetFile,
  pickSpreadsheetValue,
  parseNumericCell
} from '../../utils/excelTemplateEngine';
import {
  Factory,
  Plus,
  Trash2,
  Upload,
  FileSpreadsheet,
  RotateCcw,
  Search,
  CheckCircle2,
  Gauge,
  ExternalLink,
  Lock
} from 'lucide-react';

interface LineCapacityMasterManagerProps {
  items: LineCapacityMasterItem[];
  onUpdateItems: (items: LineCapacityMasterItem[]) => void;
  config?: LineCapacityStudyConfig;
  onUpdateConfig?: (config: LineCapacityStudyConfig) => void;
  onResetToDefault?: () => void;
  onOpenOperationalCapacity?: () => void;
  globalSearchTerm?: string;
  canEdit?: boolean;
}

export const LineCapacityMasterManager: React.FC<LineCapacityMasterManagerProps> = ({
  items,
  onUpdateItems,
  onResetToDefault,
  onOpenOperationalCapacity,
  globalSearchTerm = '',
  canEdit = true
}) => {
  const [selectedMiniFactory, setSelectedMiniFactory] = useState<string>('ALL');
  const [selectedLine, setSelectedLine] = useState<string>('ALL');
  const [localSearch, setLocalSearch] = useState<string>('');
  const [isAddRowOpen, setIsAddRowOpen] = useState<boolean>(false);
  const [isCustomMFInput, setIsCustomMFInput] = useState<boolean>(false);
  const [uploadStatusMsg, setUploadStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [newRow, setNewRow] = useState<{
    miniFactory: string;
    line: string;
    partNo: string;
    description: string;
    maxOutputPerHr: number;
    efficiency: number;
  }>({
    miniFactory: 'MF1',
    line: 'Line-1',
    partNo: '',
    description: '',
    maxOutputPerHr: 60,
    efficiency: 0.8
  });

  // Extract distinct Mini-Factories dynamically (supports >3 Mini-Factories)
  const miniFactories = useMemo(() => {
    const set = new Set<string>(['MF1', 'MF2', 'MF3', 'MF4']);
    items.forEach((it) => {
      if (it.miniFactory && it.miniFactory.trim()) {
        set.add(it.miniFactory.trim());
      }
    });
    return Array.from(set).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    );
  }, [items]);

  // Extract distinct Lines for the selected Mini-Factory
  const availableLines = useMemo(() => {
    const set = new Set<string>();
    items
      .filter((it) => selectedMiniFactory === 'ALL' || it.miniFactory === selectedMiniFactory)
      .forEach((it) => set.add(it.line));
    return Array.from(set);
  }, [items, selectedMiniFactory]);

  const effectiveSearch = (localSearch || globalSearchTerm).trim().toLowerCase();

  // Filtered master items grouped by Mini-Factory + Line
  const groupedMasterLines = useMemo(() => {
    const filtered = items.filter((it) => {
      if (selectedMiniFactory !== 'ALL' && it.miniFactory !== selectedMiniFactory) {
        return false;
      }
      if (selectedLine !== 'ALL' && it.line !== selectedLine) {
        return false;
      }
      if (effectiveSearch) {
        const matchPart = it.partNo.toLowerCase().includes(effectiveSearch);
        const matchDesc = it.description.toLowerCase().includes(effectiveSearch);
        const matchLine = it.line.toLowerCase().includes(effectiveSearch);
        const matchMF = it.miniFactory.toLowerCase().includes(effectiveSearch);
        if (!matchPart && !matchDesc && !matchLine && !matchMF) return false;
      }
      return true;
    });

    const order: string[] = [];
    const map = new Map<string, LineCapacityMasterItem[]>();
    filtered.forEach((row) => {
      const key = `${row.miniFactory}::${row.line}`;
      if (!map.has(key)) {
        map.set(key, []);
        order.push(key);
      }
      map.get(key)!.push(row);
    });

    return order.map((key) => {
      const rows = map.get(key) || [];
      const avgEff =
        rows.length > 0
          ? rows.reduce((sum, r) => sum + (r.efficiency || 0.8), 0) / rows.length
          : 0.8;
      return {
        key,
        miniFactory: rows[0].miniFactory,
        line: rows[0].line,
        lineEfficiency: Math.round(avgEff * 100) / 100,
        rows
      };
    });
  }, [items, selectedMiniFactory, selectedLine, effectiveSearch]);

  // Inline update handler for a single row
  const handleUpdateField = (
    id: string,
    field: keyof LineCapacityMasterItem,
    value: string | number
  ) => {
    const updated = items.map((item) => {
      if (item.id !== id) return item;
      return {
        ...item,
        [field]: value
      };
    });
    onUpdateItems(updated);
  };

  // Update Line Efficiency for a specific Line in a Mini-Factory
  const handleUpdateLineEfficiency = (
    miniFactory: string,
    line: string,
    newEff: number
  ) => {
    if (isNaN(newEff) || newEff <= 0) return;
    const normalizedEff = newEff > 1.5 ? newEff / 100 : newEff;
    const updated = items.map((item) => {
      if (item.miniFactory === miniFactory && item.line === line) {
        return {
          ...item,
          efficiency: Math.round(normalizedEff * 100) / 100
        };
      }
      return item;
    });
    onUpdateItems(updated);
  };

  const handleDeleteRow = (id: string) => {
    onUpdateItems(items.filter((i) => i.id !== id));
  };

  const handleAddRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRow.partNo.trim() || !newRow.description.trim()) return;
    const targetMF =
      newRow.miniFactory.trim() ||
      (selectedMiniFactory !== 'ALL' ? selectedMiniFactory : 'MF1');
    const rawEff = Number(newRow.efficiency) || 0.8;
    const normalizedEff = rawEff > 1.5 ? rawEff / 100 : rawEff;

    const created: LineCapacityMasterItem = {
      id: `cap-${Date.now()}`,
      miniFactory: targetMF,
      line: newRow.line.trim() || 'Line-1',
      partNo: newRow.partNo.trim(),
      description: newRow.description.trim(),
      maxOutputPerHr: Number(newRow.maxOutputPerHr) || 60,
      efficiency: Math.round(normalizedEff * 100) / 100,
      balanceQty: -1500
    };
    onUpdateItems([...items, created]);
    setNewRow({
      ...newRow,
      partNo: '',
      description: ''
    });
    setIsAddRowOpen(false);
  };

  // Download Excel Template (.xlsx) with Line-Specific Efficiency per Line/Part
  const handleDownloadTemplate = () => {
    const sampleRows = items
      .filter((it) => selectedMiniFactory === 'ALL' || it.miniFactory === selectedMiniFactory)
      .map((it) => {
        const eff = it.efficiency || 0.8;
        const effOut = Math.round(it.maxOutputPerHr * eff);
        return [
          it.miniFactory,
          it.line,
          it.partNo,
          it.description,
          it.maxOutputPerHr,
          eff,
          effOut
        ];
      });

    downloadExcelWorkbook({
      filename: `Line_Capacity_Master_Template_${selectedMiniFactory}.xlsx`,
      sheetName: 'Line_Capacity_Master',
      headers: [
        'Mini Factory',
        'Lines',
        'Part no.',
        'Description',
        'Output / Hr',
        'Line Efficiency',
        'Effective Output / Hr'
      ],
      rows:
        sampleRows.length > 0
          ? sampleRows
          : [['MF1', 'Line-1', '7.06496.03.0', 'Vacuum Pump Panther 2.0L', 60, 0.85, 51]],
      guideRows: [
        ['Mini Factory', 'Plant / Mini-Factory identifier (e.g. MF1, MF2, MF3, MF4)'],
        ['Lines', 'Assembly / machining line name (e.g. Line-1, Cooler)'],
        ['Part no.', 'Finished Good Part Number'],
        ['Description', 'Product description'],
        ['Output / Hr', 'Theoretical max pieces per hour at 100% speed'],
        ['Line Efficiency', 'Decimal (e.g. 0.85) or percentage (e.g. 85)'],
        ['Effective Output / Hr', 'Calculated reference output/hr (Output * Efficiency)']
      ]
    });
  };

  // Upload Excel (.xlsx / .xls) or CSV File per Template
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.rows.length === 0) {
        setUploadStatusMsg('Uploaded file is empty or missing data rows.');
        return;
      }

      const uploadedItems: LineCapacityMasterItem[] = [];
      let currentLineName = 'Line-1';
      let currentMFName = selectedMiniFactory === 'ALL' ? 'MF1' : selectedMiniFactory;
      let currentLineEff = 0.8;

      const hasMFHeader = parsed.headers.some((h) => {
        const l = h.toLowerCase();
        return l.includes('mini') || l.includes('mf') || l.includes('factory');
      });

      parsed.rows.forEach((row, i) => {
        let mf = currentMFName;
        let lineCode = currentLineName;
        let partNo = '';
        let description = '';
        let maxOut = 60;
        let eff = currentLineEff;

        if (hasMFHeader || parsed.headers.length >= 6) {
          mf =
            pickSpreadsheetValue(row, ['Mini Factory', 'MF', 'Factory'], 0).trim() ||
            currentMFName;
          lineCode =
            pickSpreadsheetValue(row, ['Lines', 'Line', 'Line Name'], 1).trim() ||
            currentLineName;
          partNo = pickSpreadsheetValue(
            row,
            ['Part no.', 'Part Number', 'Product Number'],
            2
          ).trim();
          description = pickSpreadsheetValue(row, ['Description', 'Product Name'], 3).trim();
          maxOut = parseNumericCell(
            pickSpreadsheetValue(row, ['Output / Hr', 'Output', 'Max Output'], 4),
            60
          );
          const rawEff = parseNumericCell(
            pickSpreadsheetValue(row, ['Line Efficiency', 'Efficiency'], 5),
            eff
          );
          if (rawEff > 0) {
            eff = rawEff > 1.5 ? rawEff / 100 : rawEff;
          }
        } else {
          lineCode = pickSpreadsheetValue(row, ['Lines', 'Line'], 0).trim() || currentLineName;
          partNo = pickSpreadsheetValue(row, ['Part no.', 'Part Number'], 1).trim();
          description = pickSpreadsheetValue(row, ['Description'], 2).trim();
          maxOut = parseNumericCell(
            pickSpreadsheetValue(row, ['Output / Hr', 'Output'], 3),
            60
          );
          const rawEff = parseNumericCell(
            pickSpreadsheetValue(row, ['Line Efficiency', 'Efficiency'], 4),
            eff
          );
          if (rawEff > 0) {
            eff = rawEff > 1.5 ? rawEff / 100 : rawEff;
          }
        }

        if (!partNo) return;
        currentLineName = lineCode;
        currentMFName = mf;
        currentLineEff = eff;

        const existing = items.find(
          (ex) => ex.partNo === partNo && ex.miniFactory === mf
        );

        uploadedItems.push({
          id: existing ? existing.id : `cap-up-${Date.now()}-${i}`,
          miniFactory: mf,
          line: lineCode,
          partNo,
          description: description || partNo,
          maxOutputPerHr: maxOut,
          efficiency: Math.round(eff * 100) / 100,
          balanceQty: existing ? existing.balanceQty : -1500
        });
      });

      if (uploadedItems.length > 0) {
        const uploadedKeys = new Set(
          uploadedItems.map((u) => `${u.miniFactory}::${u.partNo}`)
        );
        const keptItems = items.filter(
          (it) => !uploadedKeys.has(`${it.miniFactory}::${it.partNo}`)
        );
        onUpdateItems([...keptItems, ...uploadedItems]);
        setUploadStatusMsg(
          `Successfully uploaded ${uploadedItems.length} Line Capacity Master records from "${file.name}".`
        );
        setTimeout(() => setUploadStatusMsg(null), 5000);
      } else {
        setUploadStatusMsg('No valid Part no. rows found in the uploaded file.');
      }
    } catch (err) {
      setUploadStatusMsg(
        err instanceof Error ? `Upload error: ${err.message}` : 'Failed to parse uploaded Excel file.'
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4 text-slate-900">
      {/* 1. Compact Header Card */}
      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
            <Factory className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-sm font-extrabold text-slate-900">
              1.3 Work Center / Line Capacity Master (CR03) ({miniFactories.join(', ')})
            </h1>
            {!canEdit && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-300">
                <Lock className="w-3 h-3" /> Display Only (Demand Planner Creates Masters)
              </span>
            )}
          </div>
        </div>

        {/* Template Download, Excel Upload & Add Buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileUpload}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold transition cursor-pointer whitespace-nowrap"
            title="Download Excel (.xlsx) Template with Line-Specific Efficiency column"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Download Template (.xlsx)</span>
          </button>

          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition cursor-pointer whitespace-nowrap"
                title="Upload Excel (.xlsx / .xls) or CSV file with Mini-Factory, Line, Output/Hr, and Line Efficiency"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Capacity Excel</span>
              </button>

              <button
                type="button"
                onClick={() => setIsAddRowOpen(!isAddRowOpen)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Master Row / MF</span>
              </button>
            </>
          )}

          {onOpenOperationalCapacity && (
            <button
              type="button"
              onClick={onOpenOperationalCapacity}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
            >
              <span>Capacity Load (CM01)</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}

          {canEdit && onResetToDefault && (
            <button
              type="button"
              onClick={onResetToDefault}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 text-xs font-semibold transition cursor-pointer"
              title="Reset Line Capacity Master to initial baseline"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Upload Confirmation Banner */}
      {uploadStatusMsg && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 px-4 py-3 rounded-xl flex items-center justify-between text-xs font-bold shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{uploadStatusMsg}</span>
          </div>
          <button
            onClick={() => setUploadStatusMsg(null)}
            className="text-emerald-700 hover:text-emerald-950"
          >
            ✕
          </button>
        </div>
      )}

      {/* 2. Filter Bar: Dynamic Mini-Factory Filter (>3 MFs), Line Filter & Search */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Dynamic Mini-Factory Filter Pills + Dropdown */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200">
            <span className="text-xs font-bold text-slate-600 px-2">Mini-Factory Filter:</span>
            <button
              type="button"
              onClick={() => {
                setSelectedMiniFactory('ALL');
                setSelectedLine('ALL');
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-extrabold transition cursor-pointer ${
                selectedMiniFactory === 'ALL'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              All ({miniFactories.length} MFs)
            </button>
            {miniFactories.map((mf) => (
              <button
                key={mf}
                type="button"
                onClick={() => {
                  setSelectedMiniFactory(mf);
                  setSelectedLine('ALL');
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-extrabold transition cursor-pointer ${
                  selectedMiniFactory === mf
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                {mf}
              </button>
            ))}
          </div>

          {/* Line Selector */}
          <select
            value={selectedLine}
            onChange={(e) => setSelectedLine(e.target.value)}
            className="px-3 py-2 text-xs font-bold border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:border-blue-500"
          >
            <option value="ALL">All Lines ({availableLines.length})</option>
            {availableLines.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-semibold">
            <Gauge className="w-3.5 h-3.5 text-emerald-600" />
            <span>Each line uses its own Master Efficiency (no single plant-wide override)</span>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search Part no., Description, Line, MF..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* Add Row Form (Supports Selecting Existing MF or Creating Any New Mini-Factory e.g. MF5) */}
      {isAddRowOpen && (
        <form
          onSubmit={handleAddRow}
          className="bg-amber-50/70 border border-amber-300 rounded-xl p-4 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-950">
              Add New Line Capacity Master Record (Supports Any Mini-Factory &amp; Line Efficiency)
            </h4>
            <button
              type="button"
              onClick={() => setIsAddRowOpen(false)}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-700">Mini-Factory</label>
                <button
                  type="button"
                  onClick={() => setIsCustomMFInput(!isCustomMFInput)}
                  className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  {isCustomMFInput ? 'Select Existing' : '+ New MF'}
                </button>
              </div>
              {isCustomMFInput ? (
                <input
                  type="text"
                  required
                  placeholder="e.g. MF5"
                  value={newRow.miniFactory}
                  onChange={(e) => setNewRow({ ...newRow, miniFactory: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-blue-400 rounded-md font-bold"
                />
              ) : (
                <select
                  value={newRow.miniFactory}
                  onChange={(e) => setNewRow({ ...newRow, miniFactory: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md font-bold"
                >
                  {miniFactories.map((mf) => (
                    <option key={mf} value={mf}>
                      {mf}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Line</label>
              <input
                type="text"
                required
                placeholder="e.g. Line-11"
                value={newRow.line}
                onChange={(e) => setNewRow({ ...newRow, line: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Part no.
              </label>
              <input
                type="text"
                required
                placeholder="e.g. 7.11861.21.0"
                value={newRow.partNo}
                onChange={(e) => setNewRow({ ...newRow, partNo: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Description
              </label>
              <input
                type="text"
                required
                placeholder="e.g. 3D 15"
                value={newRow.description}
                onChange={(e) => setNewRow({ ...newRow, description: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Output / Hr (Max)
              </label>
              <input
                type="number"
                required
                min="1"
                value={newRow.maxOutputPerHr}
                onChange={(e) =>
                  setNewRow({ ...newRow, maxOutputPerHr: Number(e.target.value) })
                }
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Line Efficiency (e.g. 0.85)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step="0.01"
                  min="0.1"
                  max="1.5"
                  required
                  value={newRow.efficiency}
                  onChange={(e) =>
                    setNewRow({ ...newRow, efficiency: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md font-mono font-bold"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-md shrink-0 cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* 3. Master Input Table with Line-Specific Efficiency */}
      <div className="bg-white rounded-xl border border-slate-300 shadow-xs overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
            Master Capacity Input Table — {selectedMiniFactory === 'ALL' ? `All Mini-Factories (${miniFactories.join(', ')})` : selectedMiniFactory}
          </span>
          <span className="text-xs text-slate-500 font-mono">
            Upload Template Columns: Mini Factory | Lines | Part no. | Description | Output / Hr | Line Efficiency | Effective Output / Hr
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b-2 border-slate-400 text-slate-900 font-bold text-xs">
                {selectedMiniFactory === 'ALL' && (
                  <th className="py-3.5 px-3 border-r border-slate-300 text-center w-24">
                    Mini Factory
                  </th>
                )}
                <th className="py-3.5 px-4 border-r border-slate-300 text-center w-40">
                  Lines (with Line Eff)
                </th>
                <th className="py-3.5 px-4 border-r border-slate-300 text-center min-w-[140px]">
                  Part no.
                </th>
                <th className="py-3.5 px-4 border-r border-slate-300 text-center min-w-[180px]">
                  Description
                </th>
                <th className="py-3.5 px-4 border-r border-slate-300 text-center bg-sky-200/70 w-32">
                  Output / Hr
                </th>
                <th className="py-3.5 px-4 border-r border-slate-300 text-center bg-amber-100/80 w-40">
                  Line Efficiency (Master)
                </th>
                <th className="py-3.5 px-4 border-r border-slate-300 text-center bg-emerald-50 w-36">
                  Effective Output / Hr
                </th>
                <th className="py-3.5 px-3 text-center w-20">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-300">
              {groupedMasterLines.map((group) =>
                group.rows.map((row, rowIdx) => {
                  const isFirstInLine = rowIdx === 0;
                  const rowEff = row.efficiency || 0.8;
                  const effectiveOutputPerHr = Math.round(row.maxOutputPerHr * rowEff);

                  return (
                    <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                      {selectedMiniFactory === 'ALL' && isFirstInLine && (
                        <td
                          rowSpan={group.rows.length}
                          className="py-3 px-3 border-r border-slate-300 text-center align-middle font-mono font-bold text-slate-800 bg-slate-50/60"
                        >
                          <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-800 text-xs font-extrabold">
                            {group.miniFactory}
                          </span>
                        </td>
                      )}

                      {isFirstInLine && (
                        <td
                          rowSpan={group.rows.length}
                          className="py-3 px-4 border-r border-slate-300 text-center align-middle font-bold text-sm text-slate-900 bg-white"
                        >
                          <div className="space-y-1.5">
                            <div>{group.line}</div>
                            <div className="inline-flex items-center gap-1 bg-amber-50 border border-amber-300 rounded px-2 py-0.5 text-[11px]">
                              <span className="text-amber-900 font-semibold">Line Eff:</span>
                              <input
                                type="number"
                                step="0.01"
                                min="0.1"
                                max="1.5"
                                disabled={!canEdit}
                                value={group.lineEfficiency}
                                onChange={(e) =>
                                  handleUpdateLineEfficiency(
                                    group.miniFactory,
                                    group.line,
                                    parseFloat(e.target.value)
                                  )
                                }
                                className="w-14 text-center font-mono text-xs font-extrabold bg-white border border-amber-400 rounded px-1 py-0.2 text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:opacity-60"
                                title={`Set efficiency for all parts on ${group.miniFactory} ${group.line}`}
                              />
                              <span className="font-mono text-[10px] font-bold text-amber-800">
                                ({Math.round(group.lineEfficiency * 100)}%)
                              </span>
                            </div>
                          </div>
                        </td>
                      )}

                      <td className="py-3 px-4 border-r border-slate-300 text-center font-mono font-bold text-slate-900">
                        {row.partNo}
                      </td>

                      <td className="py-3 px-4 border-r border-slate-300 text-center font-medium text-slate-900">
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={row.description}
                          onChange={(e) =>
                            handleUpdateField(row.id, 'description', e.target.value)
                          }
                          className="w-full text-center bg-transparent hover:bg-white focus:bg-white border border-transparent hover:border-slate-300 focus:border-blue-500 rounded px-2 py-1 focus:outline-none disabled:opacity-75"
                        />
                      </td>

                      <td className="py-2.5 px-4 border-r border-slate-300 text-center bg-sky-50/30">
                        <input
                          type="number"
                          min="1"
                          disabled={!canEdit}
                          value={row.maxOutputPerHr}
                          onChange={(e) =>
                            handleUpdateField(
                              row.id,
                              'maxOutputPerHr',
                              Math.max(1, Number(e.target.value))
                            )
                          }
                          className="w-20 text-center font-mono font-bold text-slate-900 bg-white border border-slate-300 rounded px-2 py-1 focus:outline-none focus:border-blue-500 disabled:opacity-60"
                        />
                      </td>

                      {/* Line / Part Specific Efficiency Input */}
                      <td className="py-2.5 px-4 border-r border-slate-300 text-center bg-amber-50/30">
                        <div className="flex items-center justify-center gap-1.5">
                          <input
                            type="number"
                            step="0.01"
                            min="0.1"
                            max="1.5"
                            disabled={!canEdit}
                            value={rowEff}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              if (!isNaN(val) && val > 0) {
                                const norm = val > 1.5 ? val / 100 : val;
                                handleUpdateField(
                                  row.id,
                                  'efficiency',
                                  Math.round(norm * 100) / 100
                                );
                              }
                            }}
                            className="w-16 text-center font-mono font-bold text-slate-900 bg-white border border-amber-300 rounded px-2 py-1 focus:outline-none focus:border-amber-600 disabled:opacity-60"
                          />
                          <span className="font-mono text-[11px] font-bold text-amber-800">
                            ({Math.round(rowEff * 100)}%)
                          </span>
                        </div>
                      </td>

                      {/* Effective Output / Hr */}
                      <td className="py-3 px-4 border-r border-slate-300 text-center font-mono font-bold text-slate-900 text-sm bg-emerald-50/20">
                        {effectiveOutputPerHr}
                      </td>

                      <td className="py-3 px-3 text-center">
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(row.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition cursor-pointer"
                            title="Delete Master Row"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-slate-400 mx-auto" />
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
    </div>
  );
};
