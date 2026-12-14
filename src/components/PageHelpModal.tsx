import React, { useState, useEffect } from 'react';
import { SubViewTab } from './Sidebar';
import { HelpCircle, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export interface HelpStepRow {
  step: string;
  sectionOrControl: string;
  actionToPerform: string;
  expectedResult: string;
}

export interface PageHelpGuide {
  viewId: SubViewTab;
  title: string;
  steps: HelpStepRow[];
}

export const PAGE_HELP_GUIDES: Record<SubViewTab, PageHelpGuide> = {
  sap_easy_access: {
    viewId: 'sap_easy_access',
    title: '[SESSION_MANAGER] Niyojan 2.0 Easy Access Menu & OK-Code Command Bar',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Top OK-Code Command Field',
        actionToPerform: 'Type any Niyojan 2.0 T-Code (e.g. MF50, MD04, MD07, MB52, MB51, CS03, ME38, CM01, SE16N, or /nMD04) and press Enter.',
        expectedResult: 'Immediately launches the corresponding Niyojan 2.0 transaction screen and updates the bottom Status Bar.'
      },
      {
        step: '02',
        sectionOrControl: 'F4 Value Help Button',
        actionToPerform: 'Click the "F4" button next to the Command Field.',
        expectedResult: 'Opens the searchable Niyojan 2.0 Transaction Directory (Table TSTC) showing all T-Codes, programs, and transparent tables.'
      },
      {
        step: '03',
        sectionOrControl: 'Auto-Collapsible Left Easy Access Tree',
        actionToPerform: 'Hover over the left-hand side panel to automatically expand the folder tree, click a transaction node, or click the Pin icon to lock it open.',
        expectedResult: 'Navigates to the selected transaction and automatically collapses the left panel when you move your cursor away.'
      }
    ]
  },
  sap_table_browser: {
    viewId: 'sap_table_browser',
    title: '[SE16N] General Table Display — Live Niyojan 2.0 Transparent Tables',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Table Name (DD02L-TABNAME)',
        actionToPerform: 'Select a transparent table (MARD, STPO, MSEG, LFA1, CRHD, PBED, EKET, AFKO, or CDHDR).',
        expectedResult: 'Loads live plant records formatted with technical column names (MATNR, WERKS, LGORT, LABST, MENGE).'
      },
      {
        step: '02',
        sectionOrControl: 'Selection Filter & Max Hits',
        actionToPerform: 'Enter a part number, vendor, or work center in the Selection Filter box.',
        expectedResult: 'Filters the grid rows in real time and displays the matching entry count.'
      },
      {
        step: '03',
        sectionOrControl: 'Spreadsheet Export (Shift+F4)',
        actionToPerform: 'Click "Spreadsheet Export (Shift+F4)" in the SE16N toolbar.',
        expectedResult: 'Downloads the Niyojan 2.0 table extract as a CSV file with technical field headers.'
      }
    ]
  },
  daily_production_plan: {
    viewId: 'daily_production_plan',
    title: '[MF50] Daily Shift Production Plan (Save/Release/Unrelease & Revision Log)',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Role-Based Visibility & Save Button',
        actionToPerform: 'Log on as Demand Planner (D_PLANNER) and click "Save & Release Plan" in the top bar.',
        expectedResult: 'Saves the current Shift Plan (REV-01) and makes it visible in View-Only mode to Production (PROD_MGR) and Supply Planner (SUP_PLANNER).'
      },
      {
        step: '02',
        sectionOrControl: 'Unrelease Plan to Make Changes',
        actionToPerform: 'If a released plan requires changes, Demand Planner clicks "Unrelease to Edit", edits shift quantities or parameters, enters a mandatory revision comment, and clicks "Save & Release (REV-02)".',
        expectedResult: 'Automatically diffs all field changes against the previous snapshot and appends a new Revision Entry (REV-02) with comment, user, timestamp, and field-level diff log.'
      },
      {
        step: '03',
        sectionOrControl: 'Revision Log Drawer',
        actionToPerform: 'Click "Revisions (N)" in the top bar (available to Demand Planner, Production, and Supply Planner).',
        expectedResult: 'Expands the chronological Revision Log showing every revision number, planner comment, and exact before/after shift quantity changes.'
      },
      {
        step: '04',
        sectionOrControl: '1-Page PDF (Shopfloor Notice Board)',
        actionToPerform: 'Click "1-Page PDF" in the top bar.',
        expectedResult: 'Opens the formatted A4 Landscape 1-Page Shopfloor Notice Board Sheet with document control header, latest revision banner, 3-day shift table, and signature blocks for printing.'
      },
      {
        step: '05',
        sectionOrControl: 'Sync MRP & Auto-Suggest Plan',
        actionToPerform: 'When plan is unreleased (editable), click "Sync MRP" or "Auto-Suggest" or "+ New Plan".',
        expectedResult: 'Computes Balance Production Qty from Monthly Plan minus MB51 (101) receipts and populates Day 1 Firm + Day 2–3 Tentative shift quantities.'
      },
      {
        step: '06',
        sectionOrControl: 'Tab 2: Plan vs Actual & Tab 3: Changeover Master',
        actionToPerform: 'Use Tab 2 to log Plan vs Actual deviation codes (Production & Demand Planner) and Tab 3 to maintain Changeover & Routing Master (Demand Planner only).',
        expectedResult: 'Tracks daily achievement % against MB51 (101) receipts and maintains line setup times.'
      }
    ]
  },
  master_changeover_matrix: {
    viewId: 'master_changeover_matrix',
    title: 'Master Data: Changeover Matrix & STD/Alt Routing Pack Master',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Mini-Factory & Line Selector',
        actionToPerform: 'Select the target Mini-Factory (MF1–MF4) and Line Name (e.g. Cooler, EMEGR -1, MODULE - 1).',
        expectedResult: 'Displays the pairwise From Product × To Product changeover matrix for that line.'
      },
      {
        step: '02',
        sectionOrControl: 'Changeover Matrix Template',
        actionToPerform: 'Click "Download Changeover Matrix Template (CSV)", edit setup minutes, and click "Upload Changeover Matrix CSV".',
        expectedResult: 'Bulk imports setup times (Mins) and categories (MINOR_VARIANT, SAME_FAMILY, MAJOR_FIXTURE).'
      },
      {
        step: '03',
        sectionOrControl: 'Routing & Pack Size Template',
        actionToPerform: 'Click "Download Routing & Pack Template (CSV)" and upload completed CSV.',
        expectedResult: 'Updates STD rout. per hr, Alt. rout. per hr, Std Pack size, and Balance Production Qty.'
      },
      {
        step: '04',
        sectionOrControl: '2D Matrix Cell Edit',
        actionToPerform: 'Edit any minute value directly inside the From × To grid.',
        expectedResult: 'Immediately updates setup loss calculation in the Daily Production Plan.'
      }
    ]
  },
  monday_review_cockpit: {
    viewId: 'monday_review_cockpit',
    title: 'Monday Review Cockpit',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Week & Mini-Factory Filter',
        actionToPerform: 'Select the active Week bucket (W1–W4) and Mini-Factory filter.',
        expectedResult: 'Displays FG Weekly Gross Target (Plan + Prior Backlog) and Max Buildable units.'
      },
      {
        step: '02',
        sectionOrControl: 'FG Row Expand',
        actionToPerform: 'Click any Finished Good (FG) row in the main table.',
        expectedResult: 'Explodes multi-level BOM components showing MB52 Stock, Required Qty, Deficit, and Vendor PO Schedules.'
      },
      {
        step: '03',
        sectionOrControl: 'Update PO Schedule',
        actionToPerform: 'Click "Edit Schedule" on any child part delivery row and enter revised date/qty + mandatory reason.',
        expectedResult: 'Updates projected coverage and records the revision in the System Audit Log.'
      },
      {
        step: '04',
        sectionOrControl: 'Freeze / Lock Plan',
        actionToPerform: 'Toggle Plan Status from DRAFT to REVIEWED or FROZEN.',
        expectedResult: 'Reserves common child part stock for frozen FG programs.'
      }
    ]
  },
  operational_line_capacity: {
    viewId: 'operational_line_capacity',
    title: 'Capacity Heatmap & Shift Working',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Mini-Factory Filter',
        actionToPerform: 'Select MF1, MF2, MF3, MF4, or All MFs.',
        expectedResult: 'Filters line capacity utilization table and shift requirements.'
      },
      {
        step: '02',
        sectionOrControl: 'Per-Line Sunday Toggle',
        actionToPerform: 'Click the "+Sun / Sun ON" button on any overloaded line (> 3.0 Shifts/Day).',
        expectedResult: 'Adds Sunday working days to that specific line and recalculates Per-Day Shift load.'
      },
      {
        step: '03',
        sectionOrControl: 'Part Balance & Efficiency Edit',
        actionToPerform: 'Review or edit part-level Output/Hr, Efficiency %, or Balance Qty in the table.',
        expectedResult: 'Recalculates Required Hours, Required Shifts (7.5h), and Required Days.'
      }
    ]
  },
  part_shortage_root_cause: {
    viewId: 'part_shortage_root_cause',
    title: 'Part Shortage Root-Cause & Communication Log',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Part Selector / Search',
        actionToPerform: 'Select a shortage RM/PM component from the table or search by part number.',
        expectedResult: 'Loads Opening Stock (MB52), Buyer Schedule, Actual MB51 101 Receipts, and Schedule Revisions.'
      },
      {
        step: '02',
        sectionOrControl: 'Schedule Revision History',
        actionToPerform: 'Review the chronological table of buyer PO date/quantity changes.',
        expectedResult: 'Shows exact vendor delay root causes and revision timestamps.'
      },
      {
        step: '03',
        sectionOrControl: 'Log Communication / Action',
        actionToPerform: 'Enter supplier call/email notes, root-cause category, and corrective action.',
        expectedResult: 'Saves the entry to the persistent Part Communication Log.'
      }
    ]
  },
  supply_chain_one_pager: {
    viewId: 'supply_chain_one_pager',
    title: 'Critical Material Shortages Report',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Horizon & Buyer Filter',
        actionToPerform: 'Select Current Week or Month-End horizon and filter by Buyer or Vendor.',
        expectedResult: 'Lists all critical RM/PM shortages impacting FG assembly.'
      },
      {
        step: '02',
        sectionOrControl: 'Quick PO Update / Drilldown',
        actionToPerform: 'Click on any shortage row to update vendor commitment or jump to the cockpit.',
        expectedResult: 'Synchronizes updated delivery promise across all MRP views.'
      }
    ]
  },
  management_loss_report: {
    viewId: 'management_loss_report',
    title: 'Critical Items Production Loss Report',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Criticality Filter',
        actionToPerform: 'Filter by Severest Immediate Stoppage or High Production Loss.',
        expectedResult: 'Displays impacted FG programs, projected unit loss, and stoppage day estimate.'
      },
      {
        step: '02',
        sectionOrControl: 'Executive Mitigation Decision',
        actionToPerform: 'Select decision status (Expedite Approved, Stock Reallocated, Line Rescheduled) in the table.',
        expectedResult: 'Records management approval and assigns owner for recovery.'
      }
    ]
  },
  performance_dashboard: {
    viewId: 'performance_dashboard',
    title: 'Performance Dashboard (KPIs)',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Month Selector',
        actionToPerform: 'Select target planning month (YYYY-MM) in the top header.',
        expectedResult: 'Updates FG Plan vs Actual fulfillment rates, RM availability, and buyer performance tables.'
      },
      {
        step: '02',
        sectionOrControl: 'Drilldown Actions',
        actionToPerform: 'Click table rows to navigate to Weekly FG Matrix or RM Shortage Matrix.',
        expectedResult: 'Opens detailed part-level breakdown.'
      }
    ]
  },
  update_delivery_schedule: {
    viewId: 'update_delivery_schedule',
    title: 'Update Delivery Schedule (Buyer)',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Buyer & Status Filter',
        actionToPerform: 'Filter PO schedules by assigned Buyer Name or Delivery Status.',
        expectedResult: 'Displays active vendor inward schedules and consolidated RM requirements.'
      },
      {
        step: '02',
        sectionOrControl: 'Edit / Upload PO Schedule',
        actionToPerform: 'Edit Expected Delivery Date / Promised Qty in the table or upload CSV schedule.',
        expectedResult: 'Logs change reason in Audit Log and updates weekly RM coverage.'
      }
    ]
  },
  weekly_fg_matrix: {
    viewId: 'weekly_fg_matrix',
    title: 'FG Weekly Supply & Dispatch Matrix',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Search & Month Filter',
        actionToPerform: 'Filter by FG Part Number or Customer Name.',
        expectedResult: 'Shows W1–W4 Plan Target, MB51 101 Production Receipt, Variance, 601 Dispatch, and Closing Stock.'
      },
      {
        step: '02',
        sectionOrControl: 'Export CSV',
        actionToPerform: 'Click "Export CSV" to download the weekly FG matrix.',
        expectedResult: 'Downloads tabular report for offline review.'
      }
    ]
  },
  weekly_rm_matrix: {
    viewId: 'weekly_rm_matrix',
    title: 'Weekly RM/PM MRP & Shortages Matrix',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Status & Buyer Filter',
        actionToPerform: 'Filter by SHORTAGE / WARNING / OK or by Buyer Name.',
        expectedResult: 'Displays exploded gross requirements (FG Plan × BOM Qty), MB51 101 Inward, and Projected Stock.'
      },
      {
        step: '02',
        sectionOrControl: 'Where-Used FG Check',
        actionToPerform: 'Review the Used-In FG column in the table.',
        expectedResult: 'Identifies parent Finished Goods impacted by any child part deficit.'
      }
    ]
  },
  monthly_define_weeks: {
    viewId: 'monthly_define_weeks',
    title: 'Monthly Calendar: Define Week No.',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Auto-Generate / Add Week',
        actionToPerform: 'Click "Generate Standard 4 Weeks" or "Add Week" for the selected month.',
        expectedResult: 'Creates calendar week buckets (Start Date, End Date, Calendar Days, Working Days).'
      },
      {
        step: '02',
        sectionOrControl: 'Edit Working Days',
        actionToPerform: 'Adjust holiday/off days on any week row.',
        expectedResult: 'Updates working-day weights used to prorate the Monthly FG Plan.'
      }
    ]
  },
  monthly_plan_upload: {
    viewId: 'monthly_plan_upload',
    title: 'Monthly Plan & Prorating',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Add / Upload Monthly FG Plan',
        actionToPerform: 'Click "Upload CSV" or "Add Plan" and enter Monthly Target Qty per FG.',
        expectedResult: 'Automatically prorates monthly target across defined weeks based on working days.'
      },
      {
        step: '02',
        sectionOrControl: 'Recalculate Prorating',
        actionToPerform: 'Click "Recalculate Prorated Breakdown" after changing week definitions.',
        expectedResult: 'Refreshes W1–W4 targets for all FGs in the selected month.'
      }
    ]
  },
  monday_mb51_report: {
    viewId: 'monday_mb51_report',
    title: 'Monday MRP Upload: Niyojan 2.0 MB51 Movement Report (MB51-MON)',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Dual Stream Selector (Monday Cockpit vs Daily Prod/Dispatch)',
        actionToPerform: 'Use the top stream banner to switch between Monday MRP Cockpit MB51 and Daily Prod & Dispatch MB51.',
        expectedResult: 'Ensures Monday MRP Cockpit movements are completely isolated from Daily Production & Dispatch live movements.'
      },
      {
        step: '02',
        sectionOrControl: 'Upload MB51 CSV / Movement Filter (101, 601, 641, 602)',
        actionToPerform: 'Click "Upload MB51 CSV" or "Add Movement" to import 101 GR, 601 Customer GI (+), 641 STO GI (+), and 602 GI Reversal (-).',
        expectedResult: 'Auto-classifies movement types and calculates Net FG Dispatches = 601 + 641 - 602.'
      }
    ]
  },
  monday_stock_report: {
    viewId: 'monday_stock_report',
    title: 'Monday MRP Upload: Stock Report (MB52-MON)',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Monday MRP Stock Snapshot',
        actionToPerform: 'Set the Monday Opening Stock Date and click "Upload MB52 CSV" (Replace or Append mode).',
        expectedResult: 'Updates unrestricted on-hand stock for Monday MRP Cockpit (ZMON, MD04, MD07, ME38) without overwriting Daily Production/Dispatch stock.'
      },
      {
        step: '02',
        sectionOrControl: 'Material Type Filter',
        actionToPerform: 'Filter table by FG, RM, or PM.',
        expectedResult: 'Displays unrestricted, quality, and blocked stock balances for weekly MRP.'
      }
    ]
  },
  daily_mb51_report: {
    viewId: 'daily_mb51_report',
    title: 'Daily Prod & Dispatch Upload: Material Docs (MB51D — 101 & 601/641/602)',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Daily Dispatch Movements (601 + 641 - 602)',
        actionToPerform: 'Filter or upload Movement 601 (Customer Delivery GI +), Movement 641 (STO Transit GI +), and Movement 602 (Delivery Reversal -).',
        expectedResult: 'Automatically computes Net Dispatched Qty = Qty(601) + Qty(641) - Qty(602) for Daily Dispatch Plan (VL10).'
      },
      {
        step: '02',
        sectionOrControl: 'Daily Production Movements (101 / 131)',
        actionToPerform: 'Upload or add FG 101 Production Receipts for current shift execution.',
        expectedResult: 'Feeds Daily Shift Production Plan vs Actual (MF50) independently of the Monday MRP Cockpit.'
      }
    ]
  },
  daily_stock_report: {
    viewId: 'daily_stock_report',
    title: 'Daily Prod & Dispatch Upload: Live Warehouse Stock (MB52D)',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Separate Daily Stock Upload (MB52-DAILY)',
        actionToPerform: 'Click "Upload MB52 CSV" or edit unrestricted stock inline for today\'s shift & dispatch planning.',
        expectedResult: 'Updates live FG & RM/PM stock for Daily Production (MF50) & Daily Dispatch (VL10) while keeping Monday MRP stock untouched.'
      },
      {
        step: '02',
        sectionOrControl: 'Switch Between Monday & Daily Streams',
        actionToPerform: 'Click "1. Monday Cockpit MB52" or "2. Daily Prod & Dispatch MB52" in the top banner.',
        expectedResult: 'Toggles between the two independent MB52 inventory datasets.'
      }
    ]
  },
  master_bom: {
    viewId: 'master_bom',
    title: 'Master Data: 1. BOM Master',
    steps: [
      {
        step: '01',
        sectionOrControl: 'FG & Category Filter',
        actionToPerform: 'Filter by Parent FG Code (starts with 7) or Component Category (RM / PM).',
        expectedResult: 'Displays parent-to-child usage multipliers and UOM.'
      },
      {
        step: '02',
        sectionOrControl: 'Add / Edit / Export BOM',
        actionToPerform: 'Click "Add BOM Item" or edit existing rows and click "Export CSV".',
        expectedResult: 'Updates BOM explosion rules across Weekly MRP and Child Part status checks.'
      }
    ]
  },
  master_vendor_buyer: {
    viewId: 'master_vendor_buyer',
    title: 'Master Data: 2. Vendor & Buyer Relationship',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Buyer & Category Filter',
        actionToPerform: 'Filter by assigned Buyer Name or RM/PM category.',
        expectedResult: 'Lists vendor codes, lead times (days), and supplied component codes.'
      },
      {
        step: '02',
        sectionOrControl: 'Add / Edit Relationship',
        actionToPerform: 'Click "Add Relationship" or edit vendor-component mappings.',
        expectedResult: 'Links components to buyers and vendors in shortage and schedule views.'
      }
    ]
  },
  master_line_capacity: {
    viewId: 'master_line_capacity',
    title: 'Master Data: 3. Line Capacity Master',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Mini-Factory & Line Filter',
        actionToPerform: 'Select MF1, MF2, MF3, MF4, or All MFs.',
        expectedResult: 'Displays part-level Max Output / Hr, Line Efficiency %, and Effective Output / Hr.'
      },
      {
        step: '02',
        sectionOrControl: 'Download Template & Upload CSV',
        actionToPerform: 'Click "Download Template", update Output/Hr and Efficiency in CSV, and click "Upload Capacity CSV".',
        expectedResult: 'Updates master line capacities across all operational capacity studies.'
      }
    ]
  },
  daily_dispatch_plan: {
    viewId: 'daily_dispatch_plan',
    title: '[VL10] Daily Dispatch Plan & Tracker (Auto-Generate, Save/Release & 1-Page PDF)',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Auto-Generate Dispatch Plan (Stock + Today Prod. + Plt Qty + Bal. Plan)',
        actionToPerform: 'Log on as Demand Planner (D_PLANNER), unrelease the plan if locked, and click "Auto-Generate Dispatch" or "Sync Stock & Prod".',
        expectedResult: 'Calculates Available FG = Stock in Niyojan (MB52) + Today Prod. (MF50), caps by Balance PIR Plan (Monthly Plan − Dispatch till Date), and rounds to full Pallet Multiples (Plt Qty).'
      },
      {
        step: '02',
        sectionOrControl: 'Demand Planner Manual Overwrite & Remarks',
        actionToPerform: 'Type a custom dispatch quantity in the "<Date> Plan" column or enter justification notes in the "Remarks" column.',
        expectedResult: 'Flags the row with an "OVR" badge and immediately recalculates Mini-Factory (MF01–MF04) and Total Sales Mio INR in the top Dispatch Tracker header.'
      },
      {
        step: '03',
        sectionOrControl: 'Save & Release / Unrelease + Mandatory Revision Comment',
        actionToPerform: 'Click "Save & Release Plan" to publish REV-01 to Production and Supply Planners (View-Only). To modify a released plan, click "Unrelease to Edit", enter a mandatory comment, and click "Save & Release (REV-02)".',
        expectedResult: 'Records a full field-level diff in the Revision Log drawer so Production & Supply Planners can inspect every change.'
      },
      {
        step: '04',
        sectionOrControl: '1-Page Dispatch Notice Board PDF (FF/LOG/002)',
        actionToPerform: 'Click "1-Page PDF" in the top bar.',
        expectedResult: 'Opens the printable A4 Landscape Daily Dispatch & Logistics Notice Board sheet with MF Mio INR summary, pallet count, and sign-off blocks.'
      }
    ]
  },
  master_pallet_size: {
    viewId: 'master_pallet_size',
    title: '[POP1] Master Data: 1.5 Pallet Size & Packaging Master',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Pallet Quantity (Plt Qty) Maintenance',
        actionToPerform: 'Demand Planner (D_PLANNER) can edit Pallet Qty (Pcs/Pallet), Container Type, or Max Stack directly in the grid or click "+ Add Pallet Spec".',
        expectedResult: 'Updates the standard pallet multiple used by the VL10 Daily Dispatch Auto-Generation engine.'
      },
      {
        step: '02',
        sectionOrControl: 'CSV Upload / Export',
        actionToPerform: 'Click "Upload CSV" or "Export" in the top bar.',
        expectedResult: 'Bulk imports or exports FG pallet specifications across MF1–MF4.'
      }
    ]
  },
  master_sales_price: {
    viewId: 'master_sales_price',
    title: '[VK11] Master Data: 1.6 Customer Sales Price & IncoTerm Master',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Unit Sales Price (INR) & IncoTerm Maintenance',
        actionToPerform: 'Demand Planner (D_PLANNER) can update Unit Sales Price (INR) and IncoTerm (EXW, DDP, DAP, FCA, FOB, CIF) inline or click "+ Add Price Condition".',
        expectedResult: 'Immediately updates the Mio INR valuation in the VL10 Dispatch Tracker summary table (MF01–MF04 & Total Sales).'
      },
      {
        step: '02',
        sectionOrControl: 'CSV Upload / Export',
        actionToPerform: 'Click "Upload CSV" or "Export" in the top bar.',
        expectedResult: 'Bulk imports or exports customer pricing conditions (Table KONP).'
      }
    ]
  },
  audit_log: {
    viewId: 'audit_log',
    title: 'System Audit Log',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Log Type & Search Filter',
        actionToPerform: 'Filter by Delivery Schedule Revisions or FG Plan Freeze logs.',
        expectedResult: 'Displays immutable timestamped audit trail with old value, new value, user, and mandatory reason.'
      }
    ]
  },
  alert_management: {
    viewId: 'alert_management',
    title: '[ZALRT] Alert Management & Threshold Notification Rules',
    steps: [
      {
        step: '01',
        sectionOrControl: 'Stock Level & Production Delay Thresholds',
        actionToPerform: 'Adjust sliders or numeric inputs for Minimum Free Stock, Safety Stock Coverage %, Max Weekly Deficit, Plan Attainment %, and Max Production Delay Units.',
        expectedResult: 'Immediately evaluates all RM/PM stock levels and shop-floor production lines against the new thresholds and triggers toast notifications for breaches.'
      },
      {
        step: '02',
        sectionOrControl: 'Active Breach Feed & Custom Part/Line Rules',
        actionToPerform: 'Switch to Active Breach Feed or Part & Line Rules tabs to inspect live breaches, trigger test toasts, or add custom part/line rules.',
        expectedResult: 'Provides one-click navigation to the impacted MRP or Production view and persists custom alert rules in browser storage.'
      }
    ]
  }
};

interface PageHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSubView: SubViewTab;
}

export const PageHelpModal: React.FC<PageHelpModalProps> = ({
  isOpen,
  onClose,
  activeSubView
}) => {
  const [selectedGuideKey, setSelectedGuideKey] = useState<SubViewTab>(activeSubView);
  const [activeHelpTab, setActiveHelpTab] = useState<'GUIDE' | 'RBAC'>('GUIDE');

  useEffect(() => {
    setSelectedGuideKey(activeSubView);
  }, [activeSubView, isOpen]);

  if (!isOpen) return null;

  const activeGuide =
    PAGE_HELP_GUIDES[selectedGuideKey] || PAGE_HELP_GUIDES.daily_production_plan;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-slate-900 border-2 border-[#1d446e] shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden text-slate-900 dark:text-slate-100">
        {/* Minimalist Modal Header */}
        <div className="px-4 py-2.5 border-b border-[#8da0b8] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-[#1d446e] text-white">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-4 h-4 text-amber-300 shrink-0" />
            <h3 className="text-xs sm:text-sm font-mono font-bold">
              [F1] Niyojan 2.0 Documentation & Role Authorization Help
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex border border-white/30 bg-[#142d4c] p-0.5 text-xs font-mono">
              <button
                type="button"
                onClick={() => setActiveHelpTab('GUIDE')}
                className={`px-2.5 py-0.5 font-bold cursor-pointer ${
                  activeHelpTab === 'GUIDE' ? 'bg-white text-[#1d446e]' : 'text-slate-200 hover:text-white'
                }`}
              >
                1. Screen Guide
              </button>
              <button
                type="button"
                onClick={() => setActiveHelpTab('RBAC')}
                className={`px-2.5 py-0.5 font-bold cursor-pointer ${
                  activeHelpTab === 'RBAC' ? 'bg-white text-[#1d446e]' : 'text-slate-200 hover:text-white'
                }`}
              >
                2. Role-Based Access (USR02)
              </button>
            </div>

            {activeHelpTab === 'GUIDE' && (
              <select
                value={selectedGuideKey}
                onChange={(e) => setSelectedGuideKey(e.target.value as SubViewTab)}
                className="px-2 py-1 text-xs font-mono bg-white text-slate-900 border border-slate-300 focus:outline-none"
                title="Switch guide for any transaction screen"
              >
                {Object.values(PAGE_HELP_GUIDES).map((g) => (
                  <option key={g.viewId} value={g.viewId}>
                    {g.title}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1 text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title="Close Help (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto flex-1">
          {activeHelpTab === 'GUIDE' ? (
            <div className="border border-slate-200 dark:border-slate-800 overflow-hidden">
              <table className="w-full text-xs border-collapse text-left">
                <thead>
                  <tr className="bg-[#e4ecf5] dark:bg-slate-950 border-b border-[#9eb0c7] dark:border-slate-800 text-[#142d4c] dark:text-slate-200 font-bold">
                    <th className="py-2 px-3 border-r border-[#cbd5e1] dark:border-slate-800 w-14 text-center font-mono">
                      Step
                    </th>
                    <th className="py-2 px-3 border-r border-[#cbd5e1] dark:border-slate-800 w-52">
                      Control / Feature
                    </th>
                    <th className="py-2 px-3 border-r border-[#cbd5e1] dark:border-slate-800">
                      Action to Perform
                    </th>
                    <th className="py-2 px-3 w-72">
                      System Behavior / Output
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {activeGuide.steps.map((row) => (
                    <tr
                      key={row.step}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-2 px-3 border-r border-slate-200 dark:border-slate-800 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                        {row.step}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-200 dark:border-slate-800 font-semibold text-slate-900 dark:text-white">
                        {row.sectionOrControl}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 leading-relaxed">
                        {row.actionToPerform}
                      </td>
                      <td className="py-2 px-3 text-slate-600 dark:text-slate-400 leading-relaxed">
                        {row.expectedResult}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="text-xs text-slate-700 dark:text-slate-300 bg-[#eef3f8] dark:bg-slate-800 p-2.5 border border-[#9eb0c7] dark:border-slate-700">
                <strong>Niyojan 2.0 Authorization Concept (Table USR02):</strong> Demand Planner (<code className="font-mono font-bold">D_PLANNER</code>) owns and creates all Master Data, Monthly Plans, Stock/MB51 uploads, and saves/releases the Daily Shift Production Plan. Use the <strong>Log Off</strong> button in the top-right header to switch users via the Niyojan 2.0 Logon screen.
              </div>
              <div className="border border-slate-200 dark:border-slate-800 overflow-hidden">
                <table className="w-full text-xs border-collapse text-left">
                  <thead>
                    <tr className="bg-[#e4ecf5] dark:bg-slate-950 border-b border-[#9eb0c7] dark:border-slate-800 text-[#142d4c] dark:text-slate-200 font-bold">
                      <th className="py-2 px-3 border-r border-[#cbd5e1] w-36">User ID / Role</th>
                      <th className="py-2 px-3 border-r border-[#cbd5e1]">1. All Master Data (CS03, XK03, CR03, CA03) & 2. Uploads (SCAL, MD61, MB52, MB51)</th>
                      <th className="py-2 px-3 border-r border-[#cbd5e1]">3. MRP & Vendor Schedules (MD04, MD07, ME38, CM01)</th>
                      <th className="py-2 px-3">4. Daily Shift Plan (MF50) & 5. Reports</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    <tr>
                      <td className="py-2.5 px-3 border-r border-slate-200 font-mono font-bold text-[#1d446e] dark:text-blue-300">
                        D_PLANNER<br />
                        <span className="font-sans font-normal text-[11px] text-slate-500">Demand Planner</span>
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200 text-emerald-800 dark:text-emerald-300 font-semibold">
                        FULL CREATE / EDIT / UPLOAD / DELETE ACCESS on all Masters & Uploads
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200">
                        Full MRP Evaluation (MD04, MD07), Monday Cockpit (ZMON) Freeze/Lock, CM01 Capacity
                      </td>
                      <td className="py-2.5 px-3">
                        <strong>Plan Owner:</strong> Create, Edit, Save & Release Plan, Unrelease + Comment + Re-Save, 1-Page PDF
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 border-r border-slate-200 font-mono font-bold text-[#1d446e] dark:text-blue-300">
                        SUP_PLANNER<br />
                        <span className="font-sans font-normal text-[11px] text-slate-500">Supply Planner / Buyer</span>
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200 text-slate-500">
                        Display Only (Read-Only)
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200 text-emerald-800 dark:text-emerald-300 font-semibold">
                        FULL EDIT / UPLOAD on Vendor Delivery Schedules (ME38), PO Promises & Shortage Root-Cause (CO24)
                      </td>
                      <td className="py-2.5 px-3">
                        <strong>View-Only</strong> on Released Plan (MF50), Revision Log & 1-Page Shopfloor PDF
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 border-r border-slate-200 font-mono font-bold text-[#1d446e] dark:text-blue-300">
                        PROD_MGR<br />
                        <span className="font-sans font-normal text-[11px] text-slate-500">Production & Shopfloor</span>
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200 text-slate-500">
                        Display Only (Read-Only)
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200">
                        Toggle Sunday Working in CM01 Line Capacity; Display MRP Lists
                      </td>
                      <td className="py-2.5 px-3">
                        <strong>View-Only</strong> on Released Shift Plan, Print <strong>1-Page Shopfloor Notice Board PDF</strong>, Log Plan vs Actual Deviation Codes
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 border-r border-slate-200 font-mono font-bold text-[#1d446e] dark:text-blue-300">
                        PLANT_MGMT<br />
                        <span className="font-sans font-normal text-[11px] text-slate-500">Plant Management</span>
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200 text-slate-500">
                        Display Only (Read-Only)
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-200">
                        Display All MRP & Capacity Views
                      </td>
                      <td className="py-2.5 px-3">
                        Approve Executive Mitigation Decisions in <strong>Production Loss Report (ZLOSS)</strong>; View-Only on MF50 & 1-Page PDF
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Minimalist Footer */}
        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between text-xs text-slate-500">
          <span>All detailed operational instructions are stored in this F1 Help dialog to keep the workspace minimalist.</span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1 bg-[#1d446e] text-white font-mono font-bold hover:bg-[#152e4a] transition cursor-pointer"
          >
            Close (Esc)
          </button>
        </div>
      </div>
    </div>
  );
};
