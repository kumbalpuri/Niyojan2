import React, { useState } from 'react';
import { SalesPriceMasterItem, IncoTermCode } from '../../types';
import {
  downloadExcelWorkbook,
  ParsedSpreadsheetResult,
  parsePastedSpreadsheetText,
  parseNumericCell,
  pickSpreadsheetValue,
  normalizeSpreadsheetDate
} from '../../utils/excelTemplateEngine';
import { ExcelUploadDropzone } from '../Common/ExcelUploadDropzone';
import {
  DollarSign,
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

interface SalesPriceMasterManagerProps {
  items: SalesPriceMasterItem[];
  onUpdateItems: (items: SalesPriceMasterItem[]) => void;
  onResetToDefault?: () => void;
  globalSearchTerm?: string;
  canEdit?: boolean;
}

export const SalesPriceMasterManager: React.FC<SalesPriceMasterManagerProps> = ({
  items,
  onUpdateItems,
  onResetToDefault,
  globalSearchTerm = '',
  canEdit = true
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [mfFilter, setMfFilter] = useState<string>('ALL');
  const [incoFilter, setIncoFilter] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SalesPriceMasterItem | null>(null);
  const [csvInput, setCsvInput] = useState('');
  const [parsedExcel, setParsedExcel] = useState<ParsedSpreadsheetResult | null>(null);
  const [uploadMode, setUploadMode] = useState<'MERGE' | 'REPLACE'>('MERGE');

  const [formData, setFormData] = useState<Partial<SalesPriceMasterItem>>({
    partNumber: '',
    productName: '',
    customerName: 'MAHINDRA',
    deliveryLocation: 'Chakan',
    miniFactory: 'MF2',
    salesPriceINR: 2745,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01'
  });

  const filteredItems = items.filter((item) => {
    const q = (searchTerm || globalSearchTerm).trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.partNumber.toLowerCase().includes(q) ||
      item.productName.toLowerCase().includes(q) ||
      item.customerName.toLowerCase().includes(q) ||
      item.deliveryLocation.toLowerCase().includes(q);
    const matchesMf = mfFilter === 'ALL' || item.miniFactory === mfFilter;
    const matchesInco = incoFilter === 'ALL' || item.incoTerm === incoFilter;
    return matchesSearch && matchesMf && matchesInco;
  });

  const handleOpenModal = (existing?: SalesPriceMasterItem) => {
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
        salesPriceINR: 2500,
        currency: 'INR',
        incoTerm: 'EXW',
        effectiveFrom: '2026-04-01'
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !formData.partNumber || !formData.productName) return;

    const salesPriceINR = Math.max(0, Number(formData.salesPriceINR) || 0);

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
                salesPriceINR,
                updatedAt: new Date().toISOString().slice(0, 10)
              } as SalesPriceMasterItem)
            : it
        )
      );
    } else {
      const newItem: SalesPriceMasterItem = {
        id: `prc-${Date.now()}`,
        partNumber: formData.partNumber.trim(),
        productName: formData.productName.trim(),
        customerName: (formData.customerName || 'OEM').trim().toUpperCase(),
        deliveryLocation: (formData.deliveryLocation || 'Chakan').trim(),
        miniFactory: formData.miniFactory || 'MF2',
        salesPriceINR,
        currency: 'INR',
        incoTerm: (formData.incoTerm as IncoTermCode) || 'EXW',
        effectiveFrom: formData.effectiveFrom || '2026-04-01',
        remarks: formData.remarks || '',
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

  const handleInlinePriceChange = (id: string, price: number) => {
    if (!canEdit) return;
    onUpdateItems(
      items.map((item) =>
        item.id === id
          ? {
              ...item,
              salesPriceINR: Math.max(0, price || 0),
              updatedAt: new Date().toISOString().slice(0, 10)
            }
          : item
      )
    );
  };

  const handleInlineIncoChange = (id: string, inco: IncoTermCode) => {
    if (!canEdit) return;
    onUpdateItems(
      items.map((item) =>
        item.id === id
          ? {
              ...item,
              incoTerm: inco,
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
            i.salesPriceINR,
            i.incoTerm,
            i.effectiveFrom
          ])
        : [['7.11861.21.0', 'VOP 3D15', 'MAHINDRA', 'Chakan', 'MF2', 2745, 'EXW', '2026-04-01']];

    downloadExcelWorkbook({
      filename: 'Niyojan_Sales_Price_Template_VK11.xlsx',
      sheetName: 'Sales_Price_Master',
      headers: [
        'Part Number',
        'Product Name',
        'Customer',
        'Location',
        'Mini Factory',
        'Sales Price (INR)',
        'Inco Term',
        'Effective From'
      ],
      rows: sampleRows,
      guideRows: [
        ['Part Number', 'Finished Good Part Number'],
        ['Product Name', 'Product description'],
        ['Customer', 'Customer / OEM name'],
        ['Location', 'Delivery plant / city'],
        ['Mini Factory', 'MF1, MF2, MF3, or MF4'],
        ['Sales Price (INR)', 'Unit selling price in INR'],
        ['Inco Term', 'EXW, DDP, CIF, or FCA'],
        ['Effective From', 'YYYY-MM-DD effective date (e.g. 2026-04-01)']
      ]
    });
  };

  const handleExportExcel = () => {
    downloadExcelWorkbook({
      filename: `Niyojan_Sales_Price_Master_VK11_${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetName: 'Sales_Price_Master',
      headers: [
        'Part Number',
        'Product Name',
        'Customer',
        'Location',
        'Mini Factory',
        'Sales Price (INR)',
        'Inco Term',
        'Effective From'
      ],
      rows: filteredItems.map((i) => [
        i.partNumber,
        i.productName,
        i.customerName,
        i.deliveryLocation,
        i.miniFactory,
        i.salesPriceINR,
        i.incoTerm,
        i.effectiveFrom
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

    const parsed: SalesPriceMasterItem[] = [];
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
      const salesPriceINR = Math.max(
        0,
        parseNumericCell(
          pickSpreadsheetValue(row, ['Sales Price (INR)', 'Sales Price', 'Price'], 5),
          0
        )
      );
      const rawInco = (
        pickSpreadsheetValue(row, ['Inco Term', 'IncoTerm', 'Inco'], 6).trim() || 'EXW'
      ).toUpperCase();
      const incoTerm: IncoTermCode = ['EXW', 'DDP', 'CIF', 'FCA'].includes(rawInco)
        ? (rawInco as IncoTermCode)
        : 'EXW';
      const effectiveFrom =
        normalizeSpreadsheetDate(
          pickSpreadsheetValue(row, ['Effective From', 'Effective Date'], 7),
          '2026-04-01'
        ) || '2026-04-01';

      parsed.push({
        id: `prc-up-${Date.now()}-${idx}`,
        partNumber,
        productName,
        customerName,
        deliveryLocation,
        miniFactory,
        salesPriceINR,
        currency: 'INR',
        incoTerm,
        effectiveFrom,
        updatedAt: new Date().toISOString().slice(0, 10)
      });
    });

    if (parsed.length === 0) {
      alert('No valid Sales Price rows found.');
      return;
    }

    if (uploadMode === 'REPLACE') {
      onUpdateItems(parsed);
    } else {
      const map = new Map<string, SalesPriceMasterItem>();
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
          <div className="w-7 h-7 rounded bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
            <DollarSign className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            [VK11] 1.6 Customer Sales Price & IncoTerm Master ({filteredItems.length} FGs)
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
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded hover:bg-emerald-100 cursor-pointer whitespace-nowrap"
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
              Add Sales Price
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
            value={incoFilter}
            onChange={(e) => setIncoFilter(e.target.value)}
            className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-950 font-mono font-bold"
          >
            <option value="ALL">All IncoTerms</option>
            <option value="EXW">EXW</option>
            <option value="DDP">DDP</option>
            <option value="CIF">CIF</option>
            <option value="FCA">FCA</option>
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
                <th className="py-2 px-3 text-right bg-yellow-400/20">Sales Price (INR)</th>
                <th className="py-2 px-3 text-center">Inco Term</th>
                <th className="py-2 px-3 text-center">Effective From</th>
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
                  <td className="py-1.5 px-3 text-right bg-yellow-50/80 dark:bg-yellow-950/20">
                    {canEdit ? (
                      <input
                        type="number"
                        min={0}
                        value={item.salesPriceINR}
                        onChange={(e) =>
                          handleInlinePriceChange(item.id, parseFloat(e.target.value) || 0)
                        }
                        className="w-24 px-2 py-0.5 text-right font-mono font-bold bg-white dark:bg-slate-900 border border-amber-400 rounded text-slate-900 dark:text-white focus:outline-none"
                      />
                    ) : (
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {item.salesPriceINR.toLocaleString()}
                      </span>
                    )}
                  </td>
                  <td className="py-1.5 px-3 text-center">
                    {canEdit ? (
                      <select
                        value={item.incoTerm}
                        onChange={(e) =>
                          handleInlineIncoChange(item.id, e.target.value as IncoTermCode)
                        }
                        className="px-2 py-0.5 font-mono font-bold border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-900 text-xs"
                      >
                        <option value="EXW">EXW</option>
                        <option value="DDP">DDP</option>
                        <option value="CIF">CIF</option>
                        <option value="FCA">FCA</option>
                      </select>
                    ) : (
                      <span className="font-mono font-bold">{item.incoTerm}</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-center font-mono text-slate-500">
                    {item.effectiveFrom}
                  </td>
                  <td className="py-2 px-3 text-right">
                    {canEdit ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenModal(item)}
                          className="p-1 text-slate-400 hover:text-blue-600 cursor-pointer"
                          title="Edit Sales Price"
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
              {editingItem ? 'Edit Sales Price Master (VK11)' : 'Add Sales Price Master (VK11)'}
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
                  <label className="block font-semibold mb-1">Sales Price (INR/PC) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={formData.salesPriceINR ?? 0}
                    onChange={(e) =>
                      setFormData({ ...formData, salesPriceINR: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Inco Term *</label>
                  <select
                    value={formData.incoTerm || 'EXW'}
                    onChange={(e) =>
                      setFormData({ ...formData, incoTerm: e.target.value as IncoTermCode })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono bg-white"
                  >
                    <option value="EXW">EXW</option>
                    <option value="DDP">DDP</option>
                    <option value="CIF">CIF</option>
                    <option value="FCA">FCA</option>
                  </select>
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
                  Save Sales Price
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
              <Upload className="w-4 h-4 text-emerald-600" />
              Upload Customer Sales Price Master Excel (VK11)
            </h3>
            <p className="text-slate-500 dark:text-slate-400 mb-3">
              Upload an .xlsx, .xls, or .csv workbook or paste rows copied from Excel.
            </p>
            <form onSubmit={handleExcelUpload} className="space-y-3">
              <ExcelUploadDropzone
                accentColor="emerald"
                onDownloadTemplate={handleDownloadTemplate}
                templateLabel="Download Price Template (.xlsx)"
                selectedFileName={parsedExcel?.fileName}
                parsedRowCount={parsedExcel?.rows.length}
                onParsedFile={(res) => setParsedExcel(res)}
                onClearFile={() => setParsedExcel(null)}
              />

              <div className="flex items-center gap-4 font-medium text-slate-700 dark:text-slate-300">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="priceUploadMode"
                    checked={uploadMode === 'MERGE'}
                    onChange={() => setUploadMode('MERGE')}
                  />
                  <span>Merge / Upsert by Part Number</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="priceUploadMode"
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
                  placeholder={`7.11861.21.0,VOP 3D15,MAHINDRA,Chakan,MF2,2745,EXW,2026-04-01`}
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
                  Import Sales Price Master
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
