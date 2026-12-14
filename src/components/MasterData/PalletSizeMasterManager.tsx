import React, { useState } from 'react';
import { PalletSizeMasterItem } from '../../types';
import {
  downloadExcelWorkbook,
  ParsedSpreadsheetResult,
  parsePastedSpreadsheetText,
  parseNumericCell,
  pickSpreadsheetValue
} from '../../utils/excelTemplateEngine';
import { ExcelUploadDropzone } from '../Common/ExcelUploadDropzone';
import {
  Package,
  Plus,
  Upload,
  Download,
  FileSpreadsheet,
  Search,
  Edit2,
  Trash2,
  Lock,
  RotateCcw,
  X
} from 'lucide-react';

interface PalletSizeMasterManagerProps {
  items: PalletSizeMasterItem[];
  onUpdateItems: (items: PalletSizeMasterItem[]) => void;
  onResetToDefault?: () => void;
  globalSearchTerm?: string;
  canEdit?: boolean;
}

export const PalletSizeMasterManager: React.FC<PalletSizeMasterManagerProps> = ({
  items,
  onUpdateItems,
  onResetToDefault,
  globalSearchTerm = '',
  canEdit = true
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [mfFilter, setMfFilter] = useState<string>('ALL');
  const [customerFilter, setCustomerFilter] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PalletSizeMasterItem | null>(null);
  const [csvInput, setCsvInput] = useState('');
  const [parsedExcel, setParsedExcel] = useState<ParsedSpreadsheetResult | null>(null);
  const [uploadMode, setUploadMode] = useState<'MERGE' | 'REPLACE'>('MERGE');

  const [formData, setFormData] = useState<Partial<PalletSizeMasterItem>>({
    partNumber: '',
    productName: '',
    customerName: 'MAHINDRA',
    deliveryLocation: 'Chakan',
    miniFactory: 'MF2',
    palletQty: 48,
    stdBinQty: 12,
    boxesPerPallet: 4,
    palletType: 'RETURNABLE_PP',
    uom: 'PC'
  });

  const distinctCustomers = Array.from(new Set(items.map((i) => i.customerName))).sort();

  const filteredItems = items.filter((item) => {
    const q = (searchTerm || globalSearchTerm).trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.partNumber.toLowerCase().includes(q) ||
      item.productName.toLowerCase().includes(q) ||
      item.customerName.toLowerCase().includes(q) ||
      item.deliveryLocation.toLowerCase().includes(q);
    const matchesMf = mfFilter === 'ALL' || item.miniFactory === mfFilter;
    const matchesCust = customerFilter === 'ALL' || item.customerName === customerFilter;
    return matchesSearch && matchesMf && matchesCust;
  });

  const handleOpenModal = (existing?: PalletSizeMasterItem) => {
    if (!canEdit) return;
    if (existing) {
      setEditingItem(existing);
      setFormData(existing);
    } else {
      setEditingItem(null);
      setFormData({
        partNumber: '7.',
        productName: '',
        customerName: 'MAHINDRA',
        deliveryLocation: 'Chakan',
        miniFactory: 'MF2',
        palletQty: 48,
        stdBinQty: 12,
        boxesPerPallet: 4,
        palletType: 'RETURNABLE_PP',
        uom: 'PC'
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !formData.partNumber || !formData.productName) return;

    const palletQty = Math.max(1, Number(formData.palletQty) || 48);
    const stdBinQty = Math.max(1, Number(formData.stdBinQty) || 12);
    const boxesPerPallet = Math.max(1, Math.round(palletQty / stdBinQty));

    if (editingItem) {
      onUpdateItems(
        items.map((it) =>
          it.id === editingItem.id
            ? ({
                ...it,
                ...formData,
                partNumber: formData.partNumber!.trim(),
                productName: formData.productName!.trim(),
                customerName: (formData.customerName || 'OEM').trim().toUpperCase(),
                deliveryLocation: (formData.deliveryLocation || 'Chakan').trim(),
                palletQty,
                stdBinQty,
                boxesPerPallet,
                updatedAt: new Date().toISOString().slice(0, 10)
              } as PalletSizeMasterItem)
            : it
        )
      );
    } else {
      const newItem: PalletSizeMasterItem = {
        id: `plt-${Date.now()}`,
        partNumber: formData.partNumber.trim(),
        productName: formData.productName.trim(),
        customerName: (formData.customerName || 'OEM').trim().toUpperCase(),
        deliveryLocation: (formData.deliveryLocation || 'Chakan').trim(),
        miniFactory: formData.miniFactory || 'MF2',
        palletQty,
        stdBinQty,
        boxesPerPallet,
        palletType: formData.palletType || 'RETURNABLE_PP',
        uom: formData.uom || 'PC',
        updatedAt: new Date().toISOString().slice(0, 10)
      };
      onUpdateItems([newItem, ...items]);
    }
    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    if (!canEdit) return;
    onUpdateItems(items.filter((i) => i.id !== id));
  };

  const handleInlinePalletQtyChange = (id: string, val: number) => {
    if (!canEdit) return;
    const safeVal = Math.max(1, val || 1);
    onUpdateItems(
      items.map((item) =>
        item.id === id
          ? {
              ...item,
              palletQty: safeVal,
              boxesPerPallet: Math.max(1, Math.round(safeVal / (item.stdBinQty || 12))),
              updatedAt: new Date().toISOString().slice(0, 10)
            }
          : item
      )
    );
  };

  const handleDownloadTemplate = () => {
    const sampleRows =
      items.length > 0
        ? items.slice(0, 5).map((i) => [
            i.partNumber,
            i.productName,
            i.customerName,
            i.deliveryLocation,
            i.miniFactory,
            i.palletQty,
            i.stdBinQty,
            i.palletType,
            i.uom
          ])
        : [['7.11861.21.0', 'VOP 3D15', 'MAHINDRA', 'Chakan', 'MF2', 40, 10, 'RETURNABLE_PP', 'PC']];

    downloadExcelWorkbook({
      filename: 'Niyojan_Pallet_Size_Template_POP1.xlsx',
      sheetName: 'Pallet_Master',
      headers: [
        'Part Number',
        'Product Name',
        'Customer',
        'Location',
        'Mini Factory',
        'Pallet Qty (Plt Qty)',
        'Std Bin Qty',
        'Pallet Type',
        'UOM'
      ],
      rows: sampleRows,
      guideRows: [
        ['Part Number', 'Finished Good Part Number'],
        ['Product Name', 'Product description'],
        ['Customer', 'Customer / OEM code (e.g. MAHINDRA, TATA, FIAT)'],
        ['Location', 'Delivery plant / city (e.g. Chakan, Ranjangaon)'],
        ['Mini Factory', 'MF1, MF2, MF3, or MF4'],
        ['Pallet Qty (Plt Qty)', 'Standard pieces per pallet (integer >= 1)'],
        ['Std Bin Qty', 'Pieces per standard bin / tote (integer >= 1)'],
        ['Pallet Type', 'RETURNABLE_PP, CORRUGATED_BOX, WOODEN_PALLET, etc.'],
        ['UOM', 'PC, SET, etc.']
      ]
    });
  };

  const handleExportExcel = () => {
    downloadExcelWorkbook({
      filename: `Niyojan_Pallet_Size_Master_POP1_${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetName: 'Pallet_Master',
      headers: [
        'Part Number',
        'Product Name',
        'Customer',
        'Location',
        'Mini Factory',
        'Pallet Qty (Plt Qty)',
        'Std Bin Qty',
        'Boxes Per Pallet',
        'Pallet Type',
        'UOM'
      ],
      rows: filteredItems.map((i) => [
        i.partNumber,
        i.productName,
        i.customerName,
        i.deliveryLocation,
        i.miniFactory,
        i.palletQty,
        i.stdBinQty,
        i.boxesPerPallet,
        i.palletType,
        i.uom
      ])
    });
  };

  const handleExcelUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const sourceRows =
      parsedExcel && parsedExcel.rows.length > 0
        ? parsedExcel.rows
        : csvInput.trim()
        ? parsePastedSpreadsheetText(csvInput).rows
        : [];

    if (sourceRows.length === 0) {
      alert('Please select an Excel (.xlsx / .xls / .csv) file or paste tabular rows.');
      return;
    }

    const parsed: PalletSizeMasterItem[] = [];
    sourceRows.forEach((row, idx) => {
      const partNumber = pickSpreadsheetValue(row, ['Part Number', 'Part #', 'FG Part'], 0).trim();
      if (!partNumber) return;
      const productName =
        pickSpreadsheetValue(row, ['Product Name', 'Products', 'Description'], 1).trim() ||
        partNumber;
      const customerName = (
        pickSpreadsheetValue(row, ['Customer', 'Customer Name', 'OEM'], 2).trim() || 'OEM'
      ).toUpperCase();
      const deliveryLocation =
        pickSpreadsheetValue(row, ['Location', 'Delivery Location'], 3).trim() || 'Chakan';
      const miniFactory =
        pickSpreadsheetValue(row, ['Mini Factory', 'MF'], 4).trim() || 'MF2';
      const palletQty = Math.max(
        1,
        Math.round(
          parseNumericCell(
            pickSpreadsheetValue(row, ['Pallet Qty (Plt Qty)', 'Plt Qty', 'Pallet Qty'], 5),
            48
          )
        )
      );
      const stdBinQty = Math.max(
        1,
        Math.round(parseNumericCell(pickSpreadsheetValue(row, ['Std Bin Qty', 'Bin Qty'], 6), 12))
      );
      const rawPalletType = pickSpreadsheetValue(
        row,
        ['Pallet Type', 'Packaging Type'],
        7
      )
        .trim()
        .toUpperCase();
      const palletType: PalletSizeMasterItem['palletType'] =
        rawPalletType === 'WOODEN_EURO'
          ? 'WOODEN_EURO'
          : rawPalletType === 'EXPORT_SEA_WORTHY'
          ? 'EXPORT_SEA_WORTHY'
          : rawPalletType === 'CORRUGATED_PALLET'
          ? 'CORRUGATED_PALLET'
          : 'RETURNABLE_PP';
      const uom = pickSpreadsheetValue(row, ['UOM'], 8).trim() || 'PC';

      parsed.push({
        id: `plt-up-${Date.now()}-${idx}`,
        partNumber,
        productName,
        customerName,
        deliveryLocation,
        miniFactory,
        palletQty,
        stdBinQty,
        boxesPerPallet: Math.max(1, Math.round(palletQty / stdBinQty)),
        palletType,
        uom,
        updatedAt: new Date().toISOString().slice(0, 10)
      });
    });

    if (parsed.length === 0) {
      alert('No valid Pallet Master rows found.');
      return;
    }

    if (uploadMode === 'REPLACE') {
      onUpdateItems(parsed);
    } else {
      const map = new Map<string, PalletSizeMasterItem>();
      items.forEach((it) => map.set(it.partNumber, it));
      parsed.forEach((p) => {
        const ex = map.get(p.partNumber);
        map.set(p.partNumber, ex ? { ...p, id: ex.id } : p);
      });
      onUpdateItems(Array.from(map.values()));
    }

    setParsedExcel(null);
    setCsvInput('');
    setIsUploadModalOpen(false);
  };

  return (
    <div className="space-y-3">
      {/* Minimalist Single-Line Header Bar */}
      <div className="bg-white dark:bg-slate-900 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded bg-indigo-50 dark:bg-indigo-950 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-indigo-700 dark:text-indigo-300">
            <Package className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            [POP1] 1.5 Pallet Size & Packaging Master ({filteredItems.length} FGs)
          </h2>
          {!canEdit && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300 text-[10px] font-mono font-bold">
              <Lock className="w-2.5 h-2.5" /> Display Only (Demand Planner Master)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            Template (.xlsx)
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => {
                  setParsedExcel(null);
                  setCsvInput('');
                  setIsUploadModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-indigo-800 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 rounded hover:bg-indigo-100 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Excel
              </button>
              {onResetToDefault && (
                <button
                  type="button"
                  onClick={onResetToDefault}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Excel
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => handleOpenModal()}
              className="inline-flex items-center gap-1 px-3 py-1 text-xs font-bold text-white bg-[#1d446e] hover:bg-[#153456] rounded cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Pallet Master
            </button>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-slate-900 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded bg-slate-100 dark:bg-slate-800 p-0.5">
            {['ALL', 'MF1', 'MF2', 'MF3', 'MF4'].map((mf) => (
              <button
                key={mf}
                type="button"
                onClick={() => setMfFilter(mf)}
                className={`px-2.5 py-1 font-mono font-bold rounded transition cursor-pointer ${
                  mfFilter === mf
                    ? 'bg-[#1d446e] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                {mf}
              </button>
            ))}
          </div>

          <select
            value={customerFilter}
            onChange={(e) => setCustomerFilter(e.target.value)}
            className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-950 font-medium"
          >
            <option value="ALL">All Customers ({distinctCustomers.length})</option>
            {distinctCustomers.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search Part #, Product, Customer..."
            className="w-full pl-8 pr-6 py-1 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950 focus:bg-white focus:outline-none"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#1d446e] text-white font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-2 px-3">MF</th>
                <th className="py-2 px-3">Products</th>
                <th className="py-2 px-3">Customer</th>
                <th className="py-2 px-3">Location</th>
                <th className="py-2 px-3">Part #</th>
                <th className="py-2 px-3 text-right bg-amber-500/20">Plt Qty (Pcs/Pallet)</th>
                <th className="py-2 px-3 text-right">Std Bin Qty</th>
                <th className="py-2 px-3 text-right">Bins / Pallet</th>
                <th className="py-2 px-3">Packaging Type</th>
                <th className="py-2 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredItems.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="py-2 px-3 font-mono font-bold text-[#1d446e] dark:text-blue-300">
                    {item.miniFactory}
                  </td>
                  <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                    {item.productName}
                  </td>
                  <td className="py-2 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                    {item.customerName}
                  </td>
                  <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                    {item.deliveryLocation}
                  </td>
                  <td className="py-2 px-3 font-mono font-bold text-slate-900 dark:text-slate-100">
                    {item.partNumber}
                  </td>
                  <td className="py-1.5 px-3 text-right bg-amber-50/60 dark:bg-amber-950/20">
                    {canEdit ? (
                      <input
                        type="number"
                        min={1}
                        value={item.palletQty}
                        onChange={(e) =>
                          handleInlinePalletQtyChange(item.id, parseInt(e.target.value, 10) || 1)
                        }
                        className="w-20 px-2 py-0.5 text-right font-mono font-bold bg-white dark:bg-slate-900 border border-amber-400 rounded text-slate-900 dark:text-white focus:outline-none"
                      />
                    ) : (
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {item.palletQty.toLocaleString()}
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                    {item.stdBinQty}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                    {item.boxesPerPallet}
                  </td>
                  <td className="py-2 px-3">
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-semibold text-slate-700 dark:text-slate-300">
                      {item.palletType}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right">
                    {canEdit ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenModal(item)}
                          className="p-1 text-slate-400 hover:text-blue-600 cursor-pointer"
                          title="Edit Pallet Master"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10px] font-mono text-slate-400">Display</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && canEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-lg shadow-xl max-w-md w-full p-5 border border-slate-300 dark:border-slate-700 text-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              {editingItem ? 'Edit Pallet Size Master (POP1)' : 'Add FG Pallet Size Master (POP1)'}
            </h3>
            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">FG Part # *</label>
                  <input
                    type="text"
                    required
                    value={formData.partNumber || ''}
                    onChange={(e) => setFormData({ ...formData, partNumber: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                    placeholder="e.g. 7.11861.21.0"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Mini-Factory *</label>
                  <select
                    value={formData.miniFactory || 'MF2'}
                    onChange={(e) => setFormData({ ...formData, miniFactory: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono bg-white"
                  >
                    <option value="MF1">MF1</option>
                    <option value="MF2">MF2</option>
                    <option value="MF3">MF3</option>
                    <option value="MF4">MF4</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Product Description *</label>
                <input
                  type="text"
                  required
                  value={formData.productName || ''}
                  onChange={(e) => setFormData({ ...formData, productName: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                  placeholder="e.g. VOP 3D15"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Customer *</label>
                  <input
                    type="text"
                    required
                    value={formData.customerName || ''}
                    onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                    placeholder="e.g. MAHINDRA"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Delivery Location *</label>
                  <input
                    type="text"
                    required
                    value={formData.deliveryLocation || ''}
                    onChange={(e) => setFormData({ ...formData, deliveryLocation: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                    placeholder="e.g. Chakan"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Pallet Qty (Plt Qty) *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={formData.palletQty ?? 40}
                    onChange={(e) =>
                      setFormData({ ...formData, palletQty: parseInt(e.target.value, 10) || 1 })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Std Bin Qty</label>
                  <input
                    type="number"
                    min={1}
                    value={formData.stdBinQty ?? 10}
                    onChange={(e) =>
                      setFormData({ ...formData, stdBinQty: parseInt(e.target.value, 10) || 1 })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#1d446e] text-white font-bold rounded cursor-pointer"
                >
                  Save Pallet Master
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Excel / CSV Modal */}
      {isUploadModalOpen && canEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl max-w-xl w-full p-5 border border-slate-300 dark:border-slate-700 text-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1 flex items-center gap-2">
              <Upload className="w-4 h-4 text-indigo-600" />
              Upload Pallet Size Master Excel (POP1)
            </h3>
            <p className="text-slate-500 dark:text-slate-400 mb-3">
              Upload an .xlsx, .xls, or .csv workbook or paste rows copied from Excel.
            </p>
            <form onSubmit={handleExcelUpload} className="space-y-3">
              <ExcelUploadDropzone
                accentColor="indigo"
                onDownloadTemplate={handleDownloadTemplate}
                templateLabel="Download Pallet Template (.xlsx)"
                selectedFileName={parsedExcel?.fileName}
                parsedRowCount={parsedExcel?.rows.length}
                onParsedFile={(res) => setParsedExcel(res)}
                onClearFile={() => setParsedExcel(null)}
              />

              <div className="flex items-center gap-4 font-medium text-slate-700 dark:text-slate-300">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="palletUploadMode"
                    checked={uploadMode === 'MERGE'}
                    onChange={() => setUploadMode('MERGE')}
                  />
                  <span>Merge / Upsert by Part Number</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="palletUploadMode"
                    checked={uploadMode === 'REPLACE'}
                    onChange={() => setUploadMode('REPLACE')}
                  />
                  <span>Replace All Records</span>
                </label>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Or Paste CSV / Excel Rows Directly
                </label>
                <textarea
                  rows={4}
                  value={csvInput}
                  onChange={(e) => setCsvInput(e.target.value)}
                  placeholder={`7.11861.21.0,VOP 3D15,MAHINDRA,Chakan,MF2,40,10\n7.05625.01.0,FAM-B VOP,FIAT,Ranjangaon,MF2,200,25`}
                  className="w-full p-2.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded font-mono text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#1d446e] text-white font-bold rounded cursor-pointer"
                >
                  Import Pallet Master
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
