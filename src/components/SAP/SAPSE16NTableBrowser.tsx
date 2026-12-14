import React, { useState, useMemo } from 'react';
import {
  BOMItem,
  VendorBuyerItem,
  LineCapacityMasterItem,
  StockReportItem,
  MB51TransactionItem,
  MonthlyPlanItem,
  VendorDeliverySchedule,
  DailyShiftProductionPlanRow,
  VendorDeliveryScheduleChangeLog
} from '../../types';
import { Database, Download, Search, Hash, Table } from 'lucide-react';

interface SAPSE16NTableBrowserProps {
  boms: BOMItem[];
  vendorBuyers: VendorBuyerItem[];
  lineCapacityMaster: LineCapacityMasterItem[];
  stockList: StockReportItem[];
  mb51List: MB51TransactionItem[];
  monthlyPlans: MonthlyPlanItem[];
  vendorDeliverySchedules: VendorDeliverySchedule[];
  dailyProductionPlanRows: DailyShiftProductionPlanRow[];
  deliveryScheduleChangeLogs: VendorDeliveryScheduleChangeLog[];
}

type SAPTableKey =
  | 'MARD'
  | 'STPO'
  | 'MSEG'
  | 'LFA1'
  | 'CRHD'
  | 'PBED'
  | 'EKET'
  | 'AFKO'
  | 'CDHDR';

interface SAPTableMetadata {
  tableName: SAPTableKey;
  description: string;
  relatedTCode: string;
  module: string;
  columns: { techName: string; label: string; align?: 'left' | 'right' | 'center' }[];
}

const SAP_TABLES: SAPTableMetadata[] = [
  {
    tableName: 'MARD',
    description: 'Storage Location Data for Material (MB52 Stock Snapshot)',
    relatedTCode: 'MB52',
    module: 'MM-IM',
    columns: [
      { techName: 'MANDT', label: 'Client', align: 'center' },
      { techName: 'MATNR', label: 'Material Number' },
      { techName: 'MAKTX', label: 'Material Description' },
      { techName: 'WERKS', label: 'Plant', align: 'center' },
      { techName: 'LGORT', label: 'Stor. Loc.', align: 'center' },
      { techName: 'MTART', label: 'Mat. Type', align: 'center' },
      { techName: 'LABST', label: 'Unrestricted Stock', align: 'right' },
      { techName: 'INSME', label: 'Quality Insp. Stock', align: 'right' },
      { techName: 'SPEME', label: 'Blocked Stock', align: 'right' },
      { techName: 'MEINS', label: 'Base UoM', align: 'center' },
      { techName: 'ERSDA', label: 'Snapshot Date', align: 'center' }
    ]
  },
  {
    tableName: 'STPO',
    description: 'BOM Item / Material Bill of Materials Explosion (CS03)',
    relatedTCode: 'CS03',
    module: 'PP-BD',
    columns: [
      { techName: 'MANDT', label: 'Client', align: 'center' },
      { techName: 'STLNR', label: 'BOM Header (FG MATNR)' },
      { techName: 'FGTXT', label: 'Parent FG Description' },
      { techName: 'IDNRK', label: 'BOM Component (Child)' },
      { techName: 'OJTXP', label: 'Component Description' },
      { techName: 'MTART', label: 'Cat (ROH/VERP)', align: 'center' },
      { techName: 'MENGE', label: 'Comp. Qty (Per FG)', align: 'right' },
      { techName: 'MEINS', label: 'Comp. UoM', align: 'center' },
      { techName: 'AUSCH', label: 'Scrap %', align: 'right' },
      { techName: 'ARBPL', label: 'Work Center / Line' }
    ]
  },
  {
    tableName: 'MSEG',
    description: 'Document Segment: Material Movements 101, 131, 261, 601 (MB51)',
    relatedTCode: 'MB51',
    module: 'MM-IM',
    columns: [
      { techName: 'MANDT', label: 'Client', align: 'center' },
      { techName: 'MBLNR', label: 'Material Doc.' },
      { techName: 'BUDAT', label: 'Posting Date', align: 'center' },
      { techName: 'BWART', label: 'Mvmt Type', align: 'center' },
      { techName: 'MATNR', label: 'Material Number' },
      { techName: 'MAKTX', label: 'Material Description' },
      { techName: 'MENGE', label: 'Quantity', align: 'right' },
      { techName: 'MEINS', label: 'UoM', align: 'center' },
      { techName: 'LGORT', label: 'Stor. Loc.', align: 'center' },
      { techName: 'BWTXT', label: 'Movement Classification' }
    ]
  },
  {
    tableName: 'LFA1',
    description: 'Vendor Master & Purchasing Info Record (XK03 / ME13)',
    relatedTCode: 'XK03',
    module: 'MM-PUR',
    columns: [
      { techName: 'MANDT', label: 'Client', align: 'center' },
      { techName: 'LIFNR', label: 'Vendor Account' },
      { techName: 'NAME1', label: 'Vendor Name' },
      { techName: 'EKGRP', label: 'Purch. Group / Buyer' },
      { techName: 'MTART', label: 'Material Class', align: 'center' },
      { techName: 'APLFZ', label: 'Planned Deliv. Days', align: 'right' },
      { techName: 'TELF1', label: 'Buyer Contact / Email' },
      { techName: 'IDNRK_CNT', label: 'Supplied Parts Count', align: 'right' }
    ]
  },
  {
    tableName: 'CRHD',
    description: 'Work Center Header & Line Capacity Parameters (CR03 / CM01)',
    relatedTCode: 'CR03',
    module: 'PP-CRP',
    columns: [
      { techName: 'MANDT', label: 'Client', align: 'center' },
      { techName: 'WERKS', label: 'Plant', align: 'center' },
      { techName: 'VERAN', label: 'Mini-Factory', align: 'center' },
      { techName: 'ARBPL', label: 'Work Center / Line' },
      { techName: 'MATNR', label: 'Assigned FG Part' },
      { techName: 'MAKTX', label: 'FG Description' },
      { techName: 'VGW01', label: 'Cycle Time (s)', align: 'right' },
      { techName: 'NGRAD', label: 'OEE Target %', align: 'right' },
      { techName: 'KAPAZ', label: 'Cap / Shift (Pcs)', align: 'right' }
    ]
  },
  {
    tableName: 'PBED',
    description: 'Planned Independent Requirements Data Across Weeks (MD61)',
    relatedTCode: 'MD61',
    module: 'PP-MP',
    columns: [
      { techName: 'MANDT', label: 'Client', align: 'center' },
      { techName: 'WERKS', label: 'Plant', align: 'center' },
      { techName: 'MATNR', label: 'FG Material Number' },
      { techName: 'MAKTX', label: 'FG Description' },
      { techName: 'PERXX', label: 'Planning Month', align: 'center' },
      { techName: 'PLNMG', label: 'Monthly Total Plan', align: 'right' },
      { techName: 'W1_QTY', label: 'Week 1 Qty', align: 'right' },
      { techName: 'W2_QTY', label: 'Week 2 Qty', align: 'right' },
      { techName: 'W3_QTY', label: 'Week 3 Qty', align: 'right' },
      { techName: 'W4_QTY', label: 'Week 4 Qty', align: 'right' }
    ]
  },
  {
    tableName: 'EKET',
    description: 'Scheduling Agreement Schedule Lines (ME38 Vendor Commits)',
    relatedTCode: 'ME38',
    module: 'MM-PUR',
    columns: [
      { techName: 'MANDT', label: 'Client', align: 'center' },
      { techName: 'MATNR', label: 'Component Material' },
      { techName: 'MAKTX', label: 'Component Description' },
      { techName: 'LIFNR', label: 'Vendor Code' },
      { techName: 'NAME1', label: 'Vendor Name' },
      { techName: 'EINDT', label: 'Week Bucket', align: 'center' },
      { techName: 'MENGE', label: 'MRP Required Qty', align: 'right' },
      { techName: 'WEMNG', label: 'Vendor Committed Qty', align: 'right' },
      { techName: 'STATU', label: 'Confirmation Status', align: 'center' }
    ]
  },
  {
    tableName: 'AFKO',
    description: 'Order Header Data PP Orders / Daily Shift Production Plan (MF50)',
    relatedTCode: 'MF50',
    module: 'PP-SFC',
    columns: [
      { techName: 'MANDT', label: 'Client', align: 'center' },
      { techName: 'VERAN', label: 'Mini-Factory', align: 'center' },
      { techName: 'ARBPL', label: 'Production Line' },
      { techName: 'PLNBEZ', label: 'FG Material Number' },
      { techName: 'MAKTX', label: 'Product Description' },
      { techName: 'GAMNG', label: 'Monthly Target', align: 'right' },
      { techName: 'IGMNG', label: 'MTD Actual (131)', align: 'right' },
      { techName: 'DISPO', label: 'Child Part Status', align: 'center' },
      { techName: 'FEHGR', label: 'Bottleneck RM/PM' }
    ]
  },
  {
    tableName: 'CDHDR',
    description: 'Change Document Header & Schedule Line Audit Log (AUT10)',
    relatedTCode: 'AUT10',
    module: 'BC-SRV',
    columns: [
      { techName: 'MANDT', label: 'Client', align: 'center' },
      { techName: 'CHANGENR', label: 'Change Doc. No.' },
      { techName: 'UDATE', label: 'Timestamp', align: 'center' },
      { techName: 'USERNAME', label: 'Changed By Role' },
      { techName: 'OBJECTID', label: 'Material (MATNR)' },
      { techName: 'LIFNR', label: 'Vendor' },
      { techName: 'FNAME', label: 'Week Bucket', align: 'center' },
      { techName: 'VALUE_OLD', label: 'Old Commit Qty', align: 'right' },
      { techName: 'VALUE_NEW', label: 'New Commit Qty', align: 'right' }
    ]
  }
];

export const SAPSE16NTableBrowser: React.FC<SAPSE16NTableBrowserProps> = ({
  boms,
  vendorBuyers,
  lineCapacityMaster,
  stockList,
  mb51List,
  monthlyPlans,
  vendorDeliverySchedules,
  dailyProductionPlanRows,
  deliveryScheduleChangeLogs
}) => {
  const [selectedTable, setSelectedTable] = useState<SAPTableKey>('MARD');
  const [materialFilter, setMaterialFilter] = useState('');
  const [maxHits, setMaxHits] = useState<number>(500);
  const [showCountBanner, setShowCountBanner] = useState<string | null>(null);

  const activeTableMeta = useMemo(
    () => SAP_TABLES.find((t) => t.tableName === selectedTable) || SAP_TABLES[0],
    [selectedTable]
  );

  const tableRows = useMemo(() => {
    const q = materialFilter.trim().toLowerCase();
    let rows: Record<string, string | number>[] = [];

    switch (selectedTable) {
      case 'MARD':
        rows = stockList.map((s) => ({
          MANDT: '800',
          MATNR: s.partNumber,
          MAKTX: s.partDescription,
          WERKS: '1000',
          LGORT: s.storageLocation || 'RM01',
          MTART: s.materialType === 'FG' ? 'FERT' : s.materialType === 'PM' ? 'VERP' : 'ROH',
          LABST: s.unrestrictedStock.toLocaleString(),
          INSME: (s.qualityInspectionStock || 0).toLocaleString(),
          SPEME: (s.blockedStock || 0).toLocaleString(),
          MEINS: s.uom || 'EA',
          ERSDA: s.stockDate || s.lastUpdated
        }));
        break;

      case 'STPO':
        rows = boms.map((b) => ({
          MANDT: '800',
          STLNR: b.fgCode,
          FGTXT: b.fgDescription,
          IDNRK: b.componentCode,
          OJTXP: b.componentDescription,
          MTART: b.category === 'PM' ? 'VERP' : 'ROH',
          MENGE: b.qtyPerFg,
          MEINS: b.uom,
          AUSCH: `${b.scrapPercent || 0}%`,
          ARBPL: b.line || 'MF2-LINE'
        }));
        break;

      case 'MSEG':
        rows = mb51List.map((m) => ({
          MANDT: '800',
          MBLNR: m.materialDocNo || m.id.toUpperCase(),
          BUDAT: m.postingDate,
          BWART: m.movementType,
          MATNR: m.partNumber,
          MAKTX: m.partDescription,
          MENGE: m.quantity.toLocaleString(),
          MEINS: m.uom || 'EA',
          LGORT: m.storageLocation || '0001',
          BWTXT: m.classification
        }));
        break;

      case 'LFA1':
        rows = vendorBuyers.map((v) => ({
          MANDT: '800',
          LIFNR: v.vendorCode,
          NAME1: v.vendorName,
          EKGRP: v.buyerName,
          MTART: v.category === 'PM' ? 'VERP' : 'ROH',
          APLFZ: v.leadTimeDays,
          TELF1: v.contactEmail || v.contactPhone || 'purchasing@pierburg.com',
          IDNRK_CNT: v.suppliedComponents.length
        }));
        break;

      case 'CRHD':
        rows = lineCapacityMaster.map((c) => ({
          MANDT: '800',
          WERKS: '1000',
          VERAN: c.miniFactory,
          ARBPL: c.displayLine || c.line,
          MATNR: c.fgPartNumber,
          MAKTX: c.description,
          VGW01: c.cycleTimeSec,
          NGRAD: `${c.efficiencyPercent}%`,
          KAPAZ: c.perShiftCapacity.toLocaleString()
        }));
        break;

      case 'PBED':
        rows = monthlyPlans.map((p) => {
          const wVals = Object.values(p.weeklyAllocatedQty || {});
          return {
            MANDT: '800',
            WERKS: '1000',
            MATNR: p.fgCode,
            MAKTX: p.fgDescription,
            PERXX: p.month,
            PLNMG: p.monthlyTotalTarget.toLocaleString(),
            W1_QTY: (wVals[0] ?? 0).toLocaleString(),
            W2_QTY: (wVals[1] ?? 0).toLocaleString(),
            W3_QTY: (wVals[2] ?? 0).toLocaleString(),
            W4_QTY: (wVals[3] ?? 0).toLocaleString()
          };
        });
        break;

      case 'EKET':
        rows = vendorDeliverySchedules.map((v) => ({
          MANDT: '800',
          MATNR: v.componentCode,
          MAKTX: v.componentDescription,
          LIFNR: v.vendorCode,
          NAME1: v.vendorName,
          EINDT: v.weekId,
          MENGE: v.requiredQty.toLocaleString(),
          WEMNG: v.committedQty.toLocaleString(),
          STATU: v.status
        }));
        break;

      case 'AFKO':
        rows = dailyProductionPlanRows.map((r) => ({
          MANDT: '800',
          VERAN: r.miniFactory,
          ARBPL: r.lineName,
          PLNBEZ: r.productNumber,
          MAKTX: r.productName,
          GAMNG: r.monthlyCustomerPlan.toLocaleString(),
          IGMNG: r.mtdActualProduction.toLocaleString(),
          DISPO: r.childPartStatus,
          FEHGR: r.bottleneckChildPart || 'NONE'
        }));
        break;

      case 'CDHDR':
        rows = deliveryScheduleChangeLogs.map((l) => ({
          MANDT: '800',
          CHANGENR: l.id.toUpperCase(),
          UDATE: l.changedAt,
          USERNAME: l.changedByRole.toUpperCase(),
          OBJECTID: l.componentCode,
          LIFNR: l.vendorName,
          FNAME: l.weekLabel,
          VALUE_OLD: l.previousCommittedQty.toLocaleString(),
          VALUE_NEW: l.newCommittedQty.toLocaleString()
        }));
        break;
    }

    if (q) {
      rows = rows.filter((r) =>
        Object.values(r).some((val) => String(val).toLowerCase().includes(q))
      );
    }

    return rows.slice(0, maxHits);
  }, [
    selectedTable,
    materialFilter,
    maxHits,
    stockList,
    boms,
    mb51List,
    vendorBuyers,
    lineCapacityMaster,
    monthlyPlans,
    vendorDeliverySchedules,
    dailyProductionPlanRows,
    deliveryScheduleChangeLogs
  ]);

  const handleExportCSV = () => {
    const headers = activeTableMeta.columns.map((c) => `${c.techName} (${c.label})`).join(',');
    const csvLines = tableRows.map((row) =>
      activeTableMeta.columns
        .map((c) => `"${String(row[c.techName] ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const csvContent = [headers, ...csvLines].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `NIYOJAN2_SE16N_${selectedTable}_PLANT1000.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      {/* SE16N Selection Screen Header */}
      <div className="bg-white dark:bg-slate-900 border border-[#8da0b8] dark:border-slate-700">
        <div className="px-3 py-1.5 bg-[#dce6f2] dark:bg-slate-800 border-b border-[#8da0b8] dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#1d446e] dark:text-blue-400" />
            <span className="text-xs font-bold text-[#142d4c] dark:text-slate-100">
              [SE16N] General Table Display — Niyojan 2.0 Dictionary Transparent Table Inspector
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setShowCountBanner(
                  `Table ${selectedTable} (${activeTableMeta.description}): ${tableRows.length} entries match selection criteria in Client 800 / Plant 1000.`
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono font-semibold bg-[#eef3f8] dark:bg-slate-900 hover:bg-[#d0dfef] text-[#142d4c] dark:text-slate-200 border border-[#7b91ab] dark:border-slate-600 cursor-pointer"
            >
              <Hash className="w-3.5 h-3.5" />
              <span>Number of Entries (Ctrl+Shift+F10)</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono font-semibold bg-[#eef3f8] dark:bg-slate-900 hover:bg-[#d0dfef] text-[#142d4c] dark:text-slate-200 border border-[#7b91ab] dark:border-slate-600 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Spreadsheet Export (Shift+F4)</span>
            </button>
          </div>
        </div>

        {/* Selection Fields Grid */}
        <div className="p-3 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs bg-[#f4f7fb] dark:bg-slate-900/70">
          <div>
            <label className="block font-mono font-bold text-[#142d4c] dark:text-slate-300 mb-1">
              Table Name (DD02L-TABNAME):
            </label>
            <select
              value={selectedTable}
              onChange={(e) => {
                setSelectedTable(e.target.value as SAPTableKey);
                setShowCountBanner(null);
              }}
              className="w-full px-2.5 py-1.5 font-mono font-bold bg-white dark:bg-slate-950 border border-[#7b91ab] dark:border-slate-600 text-slate-900 dark:text-slate-100"
            >
              {SAP_TABLES.map((t) => (
                <option key={t.tableName} value={t.tableName}>
                  {t.tableName} — {t.description.slice(0, 42)} ({t.relatedTCode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono font-bold text-[#142d4c] dark:text-slate-300 mb-1">
              Plant (WERKS) / Client (MANDT):
            </label>
            <input
              type="text"
              readOnly
              value="WERKS = 1000 | MANDT = 800"
              className="w-full px-2.5 py-1.5 font-mono bg-slate-100 dark:bg-slate-800 border border-[#b0bac5] dark:border-slate-700 text-slate-600 dark:text-slate-400"
            />
          </div>

          <div>
            <label className="block font-mono font-bold text-[#142d4c] dark:text-slate-300 mb-1">
              Selection Filter (MATNR / LIFNR / ARBPL):
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={materialFilter}
                onChange={(e) => setMaterialFilter(e.target.value)}
                placeholder="Enter part number, vendor, line..."
                className="w-full pl-8 pr-2.5 py-1.5 font-mono bg-white dark:bg-slate-950 border border-[#7b91ab] dark:border-slate-600 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono font-bold text-[#142d4c] dark:text-slate-300 mb-1">
              Maximum No. of Hits:
            </label>
            <input
              type="number"
              min={10}
              max={5000}
              value={maxHits}
              onChange={(e) => setMaxHits(Number(e.target.value) || 500)}
              className="w-full px-2.5 py-1.5 font-mono bg-white dark:bg-slate-950 border border-[#7b91ab] dark:border-slate-600 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Quick Table Tabs */}
        <div className="px-3 py-1.5 border-t border-[#cbd5e1] dark:border-slate-800 flex flex-wrap items-center gap-1.5 bg-white dark:bg-slate-950">
          <span className="text-[11px] font-mono font-bold text-slate-500 mr-1">
            Niyojan 2.0 Transparent Tables:
          </span>
          {SAP_TABLES.map((t) => (
            <button
              key={t.tableName}
              type="button"
              onClick={() => {
                setSelectedTable(t.tableName);
                setShowCountBanner(null);
              }}
              className={`px-2 py-0.5 text-xs font-mono font-bold border cursor-pointer ${
                selectedTable === t.tableName
                  ? 'bg-[#1d446e] text-white border-[#0d1d30]'
                  : 'bg-[#f4f7fb] dark:bg-slate-900 text-[#142d4c] dark:text-slate-300 border-[#9eb0c7] dark:border-slate-700 hover:bg-[#dce6f2]'
              }`}
            >
              {t.tableName} ({t.relatedTCode})
            </button>
          ))}
        </div>
      </div>

      {showCountBanner && (
        <div className="px-3 py-2 bg-[#e1ebf5] dark:bg-slate-800 border border-[#5c92c7] text-xs font-mono text-[#142d4c] dark:text-blue-200 flex items-center justify-between">
          <span>S: {showCountBanner}</span>
          <button
            type="button"
            onClick={() => setShowCountBanner(null)}
            className="text-xs font-bold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Grid Table Output */}
      <div className="bg-white dark:bg-slate-900 border border-[#8da0b8] dark:border-slate-700">
        <div className="px-3 py-1.5 bg-[#e4ecf5] dark:bg-slate-800 border-b border-[#8da0b8] dark:border-slate-700 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 font-bold text-[#142d4c] dark:text-slate-100">
            <Table className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
            <span>
              Table {activeTableMeta.tableName}: {activeTableMeta.description}
            </span>
          </div>
          <span className="font-mono font-bold text-[#1d446e] dark:text-blue-300">
            {tableRows.length} Entries Displayed
          </span>
        </div>

        <div className="overflow-x-auto max-h-[65vh]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#dce6f2] dark:bg-slate-800 text-[#142d4c] dark:text-slate-200 border-b border-[#8da0b8] dark:border-slate-700">
                <th className="py-1.5 px-2 border-r border-[#9eb0c7] dark:border-slate-700 w-10 text-center font-mono">
                  #
                </th>
                {activeTableMeta.columns.map((col) => (
                  <th
                    key={col.techName}
                    className={`py-1.5 px-2.5 border-r border-[#9eb0c7] dark:border-slate-700 ${
                      col.align === 'right'
                        ? 'text-right'
                        : col.align === 'center'
                        ? 'text-center'
                        : 'text-left'
                    }`}
                  >
                    <div className="font-mono font-bold text-[11px] text-[#1d446e] dark:text-blue-300">
                      {col.techName}
                    </div>
                    <div className="font-normal text-[10px] text-slate-600 dark:text-slate-400">
                      {col.label}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#cbd5e1] dark:divide-slate-800 font-mono">
              {tableRows.map((row, idx) => (
                <tr
                  key={idx}
                  className="hover:bg-[#e8f0f8] dark:hover:bg-slate-800/70 transition-colors"
                >
                  <td className="py-1 px-2 border-r border-[#cbd5e1] dark:border-slate-800 text-center text-slate-500">
                    {idx + 1}
                  </td>
                  {activeTableMeta.columns.map((col) => (
                    <td
                      key={col.techName}
                      className={`py-1 px-2.5 border-r border-[#cbd5e1] dark:border-slate-800 ${
                        col.align === 'right'
                          ? 'text-right font-semibold'
                          : col.align === 'center'
                          ? 'text-center'
                          : 'text-left'
                      }`}
                    >
                      {row[col.techName]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
