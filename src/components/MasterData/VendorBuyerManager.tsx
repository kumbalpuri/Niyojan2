import React, { useState } from 'react';
import {
  Users,
  Plus,
  Search,
  Download,
  Upload,
  FileSpreadsheet,
  Edit2,
  Trash2,
  UserCheck,
  Clock,
  PackageCheck,
  Mail,
  Lock,
  Table2,
  LayoutGrid,
  CheckCircle2
} from 'lucide-react';
import { VendorBuyerItem } from '../../types';
import {
  downloadExcelWorkbook,
  ParsedSpreadsheetResult,
  parsePastedSpreadsheetText,
  parseNumericCell,
  pickSpreadsheetValue
} from '../../utils/excelTemplateEngine';
import { ExcelUploadDropzone } from '../Common/ExcelUploadDropzone';

interface VendorBuyerManagerProps {
  vendorBuyers: VendorBuyerItem[];
  onUpdateVendorBuyers: (items: VendorBuyerItem[]) => void;
  canEdit?: boolean;
}

export const VendorBuyerManager: React.FC<VendorBuyerManagerProps> = ({
  vendorBuyers,
  onUpdateVendorBuyers,
  canEdit = true
}) => {
  // Tabular view is the explicit default as requested
  const [viewMode, setViewMode] = useState<'TABULAR' | 'DETAIL'>('TABULAR');
  const [searchTerm, setSearchTerm] = useState('');
  const [buyerFilter, setBuyerFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'RM' | 'PM'>('ALL');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<VendorBuyerItem | null>(null);

  const [uploadMode, setUploadMode] = useState<'MERGE' | 'REPLACE'>('MERGE');
  const [parsedExcel, setParsedExcel] = useState<ParsedSpreadsheetResult | null>(null);
  const [pasteInput, setPasteInput] = useState('');
  const [uploadToast, setUploadToast] = useState<string | null>(null);

  const [formData, setFormData] = useState<Partial<VendorBuyerItem>>({
    vendorCode: '',
    vendorName: '',
    buyerName: '',
    buyerEmail: '',
    buyerPhone: '',
    category: 'RM',
    suppliedComponents: [],
    leadTimeDays: 7,
    city: '',
    gstNo: ''
  });

  const [componentsInput, setComponentsInput] = useState('');

  const uniqueBuyers = Array.from(new Set(vendorBuyers.map((v) => v.buyerName))).filter(Boolean);

  const filteredItems = vendorBuyers.filter((item) => {
    const matchesSearch =
      item.vendorCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.vendorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.buyerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.city || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.suppliedComponents.some((c) => c.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesBuyer = buyerFilter === 'ALL' || item.buyerName === buyerFilter;
    const matchesCategory = categoryFilter === 'ALL' || item.category === categoryFilter;

    return matchesSearch && matchesBuyer && matchesCategory;
  });

  const handleOpenModal = (item?: VendorBuyerItem) => {
    if (item) {
      setEditingItem(item);
      setFormData(item);
      setComponentsInput(item.suppliedComponents.join(', '));
    } else {
      setEditingItem(null);
      setFormData({
        vendorCode: 'V-',
        vendorName: '',
        buyerName: 'Rajesh Kumar (Buyer - Castings)',
        buyerEmail: '',
        buyerPhone: '',
        category: 'RM',
        leadTimeDays: 7,
        city: '',
        gstNo: ''
      });
      setComponentsInput('');
    }
    setIsAddModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.vendorCode || !formData.vendorName || !formData.buyerName) {
      alert('Please fill vendor code, vendor name, and buyer name.');
      return;
    }

    const parts = componentsInput
      .split(/[,;|]/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingItem) {
      const updated = vendorBuyers.map((v) =>
        v.id === editingItem.id
          ? ({
              ...v,
              ...formData,
              suppliedComponents: parts
            } as VendorBuyerItem)
          : v
      );
      onUpdateVendorBuyers(updated);
    } else {
      const newItem: VendorBuyerItem = {
        id: `vb-${Date.now()}`,
        vendorCode: formData.vendorCode.trim(),
        vendorName: formData.vendorName.trim(),
        buyerName: formData.buyerName.trim(),
        buyerEmail: formData.buyerEmail?.trim() || '',
        buyerPhone: formData.buyerPhone?.trim() || '',
        category: (formData.category as 'RM' | 'PM') || 'RM',
        suppliedComponents: parts,
        leadTimeDays: Number(formData.leadTimeDays) || 7,
        city: formData.city?.trim() || '',
        gstNo: formData.gstNo?.trim() || ''
      };
      onUpdateVendorBuyers([newItem, ...vendorBuyers]);
    }
    setIsAddModalOpen(false);
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Delete this Vendor & Buyer relationship?')) {
      onUpdateVendorBuyers(vendorBuyers.filter((v) => v.id !== id));
    }
  };

  const handleDownloadTemplate = () => {
    const sampleRows =
      vendorBuyers.length > 0
        ? vendorBuyers.slice(0, 5).map((v) => [
            v.vendorCode,
            v.vendorName,
            v.buyerName,
            v.buyerEmail || '',
            v.buyerPhone || '',
            v.category,
            v.suppliedComponents.join(', '),
            v.leadTimeDays,
            v.city || ''
          ])
        : [
            [
              'V-1001',
              'Endurance Technologies Ltd',
              'Rajesh Kumar (Buyer - Castings)',
              'rajesh.kumar@niyojan.com',
              '+91-98220-11223',
              'RM',
              '100201, 100301, 100401',
              7,
              'Aurangabad, MH'
            ],
            [
              'V-2004',
              'Signode Packaging Solutions',
              'Priya Nair (Buyer - Packaging)',
              'priya.nair@niyojan.com',
              '+91-98230-44556',
              'PM',
              '800101, 800102',
              4,
              'Pune, MH'
            ]
          ];

    downloadExcelWorkbook({
      filename: `Vendor_Material_Relationship_Template_XK03.xlsx`,
      sheetName: 'Vendor_Material_Map',
      headers: [
        'Vendor Code',
        'Vendor Name',
        'Buyer Name',
        'Buyer Email',
        'Buyer Phone',
        'Category (RM/PM)',
        'Supplied Component Codes',
        'Lead Time (Days)',
        'City'
      ],
      rows: sampleRows,
      guideRows: [
        ['Vendor Code', 'Unique supplier code (e.g. V-1001)'],
        ['Vendor Name', 'Legal supplier name'],
        ['Buyer Name', 'Assigned supply planner / buyer name'],
        ['Buyer Email', 'Buyer email address (optional)'],
        ['Buyer Phone', 'Buyer phone number (optional)'],
        ['Category (RM/PM)', 'RM for Raw Material or PM for Packaging Material'],
        ['Supplied Component Codes', 'Comma or semicolon separated part codes (e.g. 100201, 100301)'],
        ['Lead Time (Days)', 'Integer replenishment lead time in calendar days (e.g. 7)'],
        ['City', 'Supplier manufacturing location / city (optional)']
      ]
    });
  };

  const handleExportExcel = () => {
    downloadExcelWorkbook({
      filename: `Vendor_Buyer_Master_${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetName: 'Vendor_Material_Map',
      headers: [
        'Vendor Code',
        'Vendor Name',
        'Buyer Name',
        'Buyer Email',
        'Buyer Phone',
        'Category (RM/PM)',
        'Supplied Component Codes',
        'Lead Time (Days)',
        'City'
      ],
      rows: filteredItems.map((v) => [
        v.vendorCode,
        v.vendorName,
        v.buyerName,
        v.buyerEmail || '',
        v.buyerPhone || '',
        v.category,
        v.suppliedComponents.join(', '),
        v.leadTimeDays,
        v.city || ''
      ])
    });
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
      alert('Please select an Excel (.xlsx / .xls / .csv) file or paste vendor mapping rows.');
      return;
    }

    const uploadedItems: VendorBuyerItem[] = [];
    sourceRows.forEach((row, idx) => {
      const vendorCode = pickSpreadsheetValue(row, ['Vendor Code', 'Supplier Code'], 0).trim();
      const vendorName = pickSpreadsheetValue(row, ['Vendor Name', 'Supplier Name'], 1).trim();
      const buyerName = pickSpreadsheetValue(row, ['Buyer Name', 'Buyer'], 2).trim();
      const buyerEmail = pickSpreadsheetValue(row, ['Buyer Email', 'Email'], 3).trim();
      const buyerPhone = pickSpreadsheetValue(row, ['Buyer Phone', 'Phone'], 4).trim();
      const catRaw = pickSpreadsheetValue(row, ['Category (RM/PM)', 'Category', 'Type'], 5)
        .trim()
        .toUpperCase();
      const partsStr = pickSpreadsheetValue(
        row,
        ['Supplied Component Codes', 'Component Codes', 'Part Numbers', 'Materials'],
        6
      );
      const leadRaw = pickSpreadsheetValue(
        row,
        ['Lead Time (Days)', 'Lead Time', 'LT Days'],
        7
      );
      const city = pickSpreadsheetValue(row, ['City', 'Location'], 8).trim();

      if (!vendorCode || !vendorName) return;

      const suppliedComponents = partsStr
        .split(/[,;|\n]/)
        .map((s) => s.trim())
        .filter(Boolean);

      uploadedItems.push({
        id: `vb-up-${Date.now()}-${idx}`,
        vendorCode,
        vendorName,
        buyerName: buyerName || 'Unassigned Buyer',
        buyerEmail,
        buyerPhone,
        category: catRaw === 'PM' ? 'PM' : 'RM',
        suppliedComponents,
        leadTimeDays: Math.max(1, Math.round(parseNumericCell(leadRaw, 7))),
        city,
        gstNo: ''
      });
    });

    if (uploadedItems.length === 0) {
      alert('No valid Vendor rows found. Ensure Vendor Code and Vendor Name columns are present.');
      return;
    }

    if (uploadMode === 'REPLACE') {
      onUpdateVendorBuyers(uploadedItems);
    } else {
      const map = new Map<string, VendorBuyerItem>();
      vendorBuyers.forEach((v) => map.set(v.vendorCode, v));
      uploadedItems.forEach((item) => {
        const existing = map.get(item.vendorCode);
        map.set(item.vendorCode, existing ? { ...item, id: existing.id } : item);
      });
      onUpdateVendorBuyers(Array.from(map.values()));
    }

    setUploadToast(
      `Imported ${uploadedItems.length} Vendor-Material relationship mappings (${uploadMode === 'REPLACE' ? 'Replaced Master' : 'Merged by Vendor Code'}).`
    );
    setTimeout(() => setUploadToast(null), 5000);
    setParsedExcel(null);
    setPasteInput('');
    setIsUploadModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-400">
            <Users className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-sm font-bold text-slate-900 dark:text-white">
              1.2 Vendor &amp; Buyer Master (XK03)
            </h1>
            {!canEdit && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                <Lock className="w-3 h-3" /> Display Only (Demand Planner Creates Masters)
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Tabular vs Detail View Switcher (Tabular is default) */}
          <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setViewMode('TABULAR')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'TABULAR'
                  ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="High-density Tabular View"
            >
              <Table2 className="w-3.5 h-3.5" />
              Tabular
            </button>
            <button
              type="button"
              onClick={() => setViewMode('DETAIL')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'DETAIL'
                  ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Detailed Supplier Cards View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Detail
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            title="Download Excel (.xlsx) Template for Vendor Material Relationship"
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
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              Upload Excel
            </button>
          )}

          <button
            type="button"
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            Export Excel
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={() => handleOpenModal()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-amber-600 rounded-lg hover:bg-amber-700 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Relationship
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

      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 min-w-[260px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search vendor code, name, buyer, part code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
            />
          </div>

          <select
            value={buyerFilter}
            onChange={(e) => setBuyerFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
          >
            <option value="ALL">All Buyers ({uniqueBuyers.length})</option>
            {uniqueBuyers.map((buyer) => (
              <option key={buyer} value={buyer}>
                {buyer}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setCategoryFilter('ALL')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                categoryFilter === 'ALL'
                  ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Types
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('RM')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                categoryFilter === 'RM'
                  ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              RM
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('PM')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                categoryFilter === 'PM'
                  ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              PM
            </button>
          </div>
        </div>

        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
          Showing <span className="text-slate-900 dark:text-white font-bold">{filteredItems.length}</span> of{' '}
          {vendorBuyers.length} vendor mappings
        </div>
      </div>

      {/* DEFAULT VIEW: HIGH-DENSITY TABULAR MATRIX */}
      {viewMode === 'TABULAR' ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 uppercase tracking-wider font-semibold">
                  <th className="py-3 px-3.5 whitespace-nowrap">Vendor Code</th>
                  <th className="py-3 px-3.5">Vendor Name &amp; City</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Category</th>
                  <th className="py-3 px-3.5">Assigned Buyer</th>
                  <th className="py-3 px-3.5">Buyer Contact</th>
                  <th className="py-3 px-3.5">Supplied Material Codes</th>
                  <th className="py-3 px-3.5 text-right whitespace-nowrap">Lead Time</th>
                  <th className="py-3 px-3.5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      No vendor-material mappings match your current filters.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-2.5 px-3.5 font-mono font-bold text-amber-700 dark:text-amber-400 whitespace-nowrap">
                        {item.vendorCode}
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {item.vendorName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.city || 'Domestic Supplier'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold whitespace-nowrap">
                        <span
                          className={
                            item.category === 'PM'
                              ? 'text-purple-700 dark:text-purple-400'
                              : 'text-blue-700 dark:text-blue-400'
                          }
                        >
                          {item.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 font-medium text-slate-800 dark:text-slate-200">
                        {item.buyerName}
                      </td>
                      <td className="py-2.5 px-3.5 text-slate-600 dark:text-slate-400">
                        <div>{item.buyerEmail || '—'}</div>
                        {item.buyerPhone && (
                          <div className="text-[11px] font-mono tabular-nums text-slate-500">
                            {item.buyerPhone}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div className="font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200 max-w-xs break-words">
                          {item.suppliedComponents.length > 0
                            ? item.suppliedComponents.join(' · ')
                            : '—'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {item.suppliedComponents.length} part{item.suppliedComponents.length === 1 ? '' : 's'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {item.leadTimeDays} d
                      </td>
                      <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                        {canEdit ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenModal(item)}
                              className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded transition-colors cursor-pointer"
                              title="Edit Vendor & Buyer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item.id)}
                              className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 rounded transition-colors cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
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
      ) : (
        /* DETAIL VIEW: CARD GRID */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredItems.length === 0 ? (
            <div className="col-span-full bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No vendor-material mappings match your current filters.
            </div>
          ) : (
            filteredItems.map((item) => (
              <div
                key={item.id}
                className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs hover:border-amber-300 dark:hover:border-amber-700 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-mono font-bold flex items-center justify-center text-xs border border-amber-200 dark:border-amber-800">
                        {item.vendorCode}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                          {item.vendorName}
                        </h3>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {item.city || 'Domestic Supplier'} · {item.category}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Buyer Assignment */}
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-100 dark:border-slate-800 my-3">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1">
                      <UserCheck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      Assigned Buyer / Supply Planner
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {item.buyerName}
                    </div>
                    {item.buyerEmail && (
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-1">
                        <Mail className="w-3 h-3 text-slate-400" />
                        {item.buyerEmail}
                      </div>
                    )}
                  </div>

                  {/* Supplied Components */}
                  <div className="mb-3">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1">
                      <PackageCheck className="w-3.5 h-3.5 text-slate-400" />
                      Supplied Part Numbers ({item.suppliedComponents.length})
                    </div>
                    <div className="text-xs font-mono text-slate-800 dark:text-slate-200 font-semibold break-words leading-relaxed">
                      {item.suppliedComponents.join(' · ') || '—'}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between mt-2 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex items-center gap-1.5 font-medium tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    Lead Time:{' '}
                    <span className="font-bold text-slate-900 dark:text-white">
                      {item.leadTimeDays} Days
                    </span>
                  </div>

                  {canEdit ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenModal(item)}
                        className="p-1 text-slate-500 hover:text-amber-600 rounded transition-colors cursor-pointer"
                        title="Edit Vendor & Buyer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="p-1 text-slate-500 hover:text-red-600 rounded transition-colors cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Lock className="w-3 h-3" /> Display
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Add / Edit Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl max-w-lg w-full p-6 border border-slate-200 dark:border-slate-700">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <Users className="w-5 h-5 text-amber-600" />
              {editingItem ? 'Edit Vendor & Buyer Mapping' : 'Add Vendor & Buyer Relationship'}
            </h2>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Vendor Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.vendorCode || ''}
                    onChange={(e) => setFormData({ ...formData, vendorCode: e.target.value })}
                    placeholder="e.g. V-1001"
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Vendor Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.vendorName || ''}
                    onChange={(e) => setFormData({ ...formData, vendorName: e.target.value })}
                    placeholder="e.g. Endurance Technologies Ltd"
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Assigned Buyer Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.buyerName || ''}
                  onChange={(e) => setFormData({ ...formData, buyerName: e.target.value })}
                  placeholder="e.g. Rajesh Kumar (Buyer - Castings)"
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Buyer Email
                  </label>
                  <input
                    type="email"
                    value={formData.buyerEmail || ''}
                    onChange={(e) => setFormData({ ...formData, buyerEmail: e.target.value })}
                    placeholder="e.g. buyer@autoparts.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lead Time (Days) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={formData.leadTimeDays ?? 7}
                    onChange={(e) =>
                      setFormData({ ...formData, leadTimeDays: parseInt(e.target.value, 10) || 1 })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Supplied Component Codes (Comma separated) *
                </label>
                <textarea
                  rows={3}
                  value={componentsInput}
                  onChange={(e) => setComponentsInput(e.target.value)}
                  placeholder="e.g. 100201, 100301, 100401"
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500 font-mono"
                />
                <div className="text-[11px] text-slate-500 mt-1">
                  Enter component codes without 7 (e.g. 100201, 200405, 800101).
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Category *
                  </label>
                  <select
                    value={formData.category || 'RM'}
                    onChange={(e) =>
                      setFormData({ ...formData, category: e.target.value as 'RM' | 'PM' })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-amber-500 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  >
                    <option value="RM">Raw Material (RM)</option>
                    <option value="PM">Packaging Material (PM)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Location / City
                  </label>
                  <input
                    type="text"
                    value={formData.city || ''}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="e.g. Pune, Maharashtra"
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-lg focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-sm transition-colors cursor-pointer"
                >
                  {editingItem ? 'Save Changes' : 'Save Relationship'}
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
              <Upload className="w-4 h-4 text-amber-600" />
              Upload Vendor-Material Relationship Excel (XK03)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Upload an .xlsx, .xls, or .csv workbook following the Vendor-Material Relationship template, or paste spreadsheet rows directly below.
            </p>

            <form onSubmit={handleImportSubmit} className="space-y-4">
              <ExcelUploadDropzone
                accentColor="amber"
                onDownloadTemplate={handleDownloadTemplate}
                templateLabel="Download Vendor Template (.xlsx)"
                selectedFileName={parsedExcel?.fileName}
                parsedRowCount={parsedExcel?.rows.length}
                onParsedFile={(res) => setParsedExcel(res)}
                onClearFile={() => setParsedExcel(null)}
              />

              <div className="flex items-center gap-4 text-xs font-medium text-slate-700 dark:text-slate-300">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="vendorUploadMode"
                    checked={uploadMode === 'MERGE'}
                    onChange={() => setUploadMode('MERGE')}
                  />
                  <span>Merge / Upsert by Vendor Code</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="vendorUploadMode"
                    checked={uploadMode === 'REPLACE'}
                    onChange={() => setUploadMode('REPLACE')}
                  />
                  <span>Replace All Vendor Mappings</span>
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
                  placeholder={`Vendor Code\tVendor Name\tBuyer Name\tBuyer Email\tPhone\tCategory\tSupplied Component Codes\tLead Time (Days)\tCity`}
                  className="w-full p-2.5 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg focus:ring-2 focus:ring-amber-500 font-mono"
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
                  className="px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  Import Vendor Mappings
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
