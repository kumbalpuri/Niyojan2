import { SubViewTab } from '../components/Sidebar';

export interface SAPTCodeDefinition {
  tcode: string;
  aliases: string[];
  subView: SubViewTab;
  title: string;
  shortTitle: string;
  sapMenuPath: string;
  module: 'PP' | 'MM' | 'SCM' | 'QM' | 'LIS' | 'BC';
  programName: string;
  screenNumber: string;
  sapTableNames: string[];
  description: string;
  stepGroup: 'favorites' | 'master' | 'uploads' | 'mrp' | 'execution' | 'reports' | 'basis';
}

export const SAP_TCODE_REGISTRY: SAPTCodeDefinition[] = [
  {
    tcode: 'SESSION_MANAGER',
    aliases: ['/N', '/NSESSION_MANAGER', 'EASY', 'SMEN', 'HOME', '0.0'],
    subView: 'sap_easy_access',
    title: 'Niyojan 2.0 Easy Access - User Menu for Pierburg India [Plant 1000]',
    shortTitle: 'Niyojan 2.0 Easy Access Menu',
    sapMenuPath: 'Niyojan 2.0 Menu',
    module: 'BC',
    programName: 'SAPLSMTR_NAVIGATION',
    screenNumber: '0100',
    sapTableNames: ['TSTC', 'TSTCT', 'SMEN_BUFFC'],
    description: 'Central Niyojan 2.0 Easy Access cockpit, favorite transactions, and module navigator.',
    stepGroup: 'basis'
  },
  // STEP 1: MASTER DATA SETUP
  {
    tcode: 'CS03',
    aliases: ['CS01', 'CS02', 'CS11', 'CS12', 'CS15', '1.1', 'BOM'],
    subView: 'master_bom',
    title: 'Display Material BOM: Multilevel Explosion (FG to RM/PM)',
    shortTitle: 'CS03 - Material BOM Master',
    sapMenuPath: 'Logistics > Production > Master Data > Bills of Material > Material BOM > Display',
    module: 'PP',
    programName: 'SAPLCSDI',
    screenNumber: '0100',
    sapTableNames: ['MAST', 'STKO', 'STPO', 'MARA'],
    description: 'Parent FG to Child RM/PM Bill of Materials ratios, scrap factors, and work center assignments.',
    stepGroup: 'master'
  },
  {
    tcode: 'XK03',
    aliases: ['XK01', 'XK02', 'MK03', 'BP', 'ME13', '1.2', 'VENDOR'],
    subView: 'master_vendor_buyer',
    title: 'Display Vendor: Purchasing Organization & Buyer Assignment',
    shortTitle: 'XK03 - Vendor & Buyer Master',
    sapMenuPath: 'Logistics > Materials Management > Purchasing > Master Data > Vendor > Central > Display',
    module: 'MM',
    programName: 'SAPMF02K',
    screenNumber: '0120',
    sapTableNames: ['LFA1', 'LFM1', 'EINA', 'EINE', 'T024'],
    description: 'Vendor master codes (LIFNR), purchasing groups (EKGRP), lead times, and supplied RM/PM parts.',
    stepGroup: 'master'
  },
  {
    tcode: 'CR03',
    aliases: ['CR01', 'CR02', 'CRC3', 'CR05', '1.3', 'WORKCENTER'],
    subView: 'master_line_capacity',
    title: 'Display Work Center: Capacity Header & Takt Time Master',
    shortTitle: 'CR03 - Work Center Capacity',
    sapMenuPath: 'Logistics > Production > Master Data > Work Centers > Work Center > Display',
    module: 'PP',
    programName: 'SAPLCR01',
    screenNumber: '0200',
    sapTableNames: ['CRHD', 'KAKO', 'KAPA', 'MAPL'],
    description: 'Mini-Factory work centers (MF1-MF4), cycle time (sec), OEE targets, and shift capacity parameters.',
    stepGroup: 'master'
  },
  {
    tcode: 'CA03',
    aliases: ['CA01', 'CA02', 'CA51', '1.4', 'ROUTING'],
    subView: 'master_changeover_matrix',
    title: 'Display Routing: Setup & Changeover Time Matrix',
    shortTitle: 'CA03 - Routing & Changeover',
    sapMenuPath: 'Logistics > Production > Master Data > Routings > Standard Routings > Display',
    module: 'PP',
    programName: 'SAPLCPDI',
    screenNumber: '1010',
    sapTableNames: ['PLKO', 'PLPO', 'MAPL'],
    description: 'From-Product to To-Product setup changeover times (mins), fixture changes, and poka-yoke validations.',
    stepGroup: 'master'
  },
  {
    tcode: 'POP1',
    aliases: ['POP2', 'POP3', '1.5', 'PALLET'],
    subView: 'master_pallet_size',
    title: 'Maintain Packing Instruction & Pallet Size Master (Plt Qty)',
    shortTitle: 'POP1 - Pallet Size Master',
    sapMenuPath: 'Logistics > Central Functions > Handling Unit Management > Master Data > Packing Instruction',
    module: 'MM',
    programName: 'SAPLVHUPO',
    screenNumber: '0100',
    sapTableNames: ['PACKKP', 'PACKPO', 'MARA'],
    description: 'FG Pallet quantity (Plt Qty), standard bin quantity, boxes per pallet, and returnable packaging type.',
    stepGroup: 'master'
  },
  {
    tcode: 'VK11',
    aliases: ['VK12', 'VK13', '1.6', 'PRICE', 'SALESPRICE'],
    subView: 'master_sales_price',
    title: 'Maintain Condition Records: Customer Sales Price & IncoTerm Master',
    shortTitle: 'VK11 - Sales Price Master',
    sapMenuPath: 'Logistics > Sales and Distribution > Master Data > Conditions > Select Using Condition Type',
    module: 'SCM',
    programName: 'SAPMV13A',
    screenNumber: '0100',
    sapTableNames: ['KONP', 'KONA', 'A005'],
    description: 'Customer FG unit sales price (INR/PC), IncoTerms (EXW, DDP, CIF), and Mini-Factory revenue valuation.',
    stepGroup: 'master'
  },

  // STEP 2: PLAN & UPLOADS
  {
    tcode: 'SCAL',
    aliases: ['OSP4', '2.1', 'CALENDAR'],
    subView: 'monthly_define_weeks',
    title: 'Factory Calendar & MRP Weekly Period Split Definition',
    shortTitle: 'SCAL - Factory Calendar',
    sapMenuPath: 'Logistics > Production > Production Planning > Demand Management > Environment > Calendar',
    module: 'PP',
    programName: 'SAPMSCAL',
    screenNumber: '0100',
    sapTableNames: ['TFACD', 'THOC', 'T439A'],
    description: 'Define working days per week bucket (W1-W4) for prorating monthly customer demand.',
    stepGroup: 'uploads'
  },
  {
    tcode: 'MD61',
    aliases: ['MD62', 'MD63', 'MC81', '2.2', 'PIR'],
    subView: 'monthly_plan_upload',
    title: 'Maintain Planned Independent Requirements (PIR): Monthly FG Plan',
    shortTitle: 'MD61 - Planned Indep. Reqmts',
    sapMenuPath: 'Logistics > Production > Production Planning > Demand Management > Planned Independent Requirements > Create',
    module: 'PP',
    programName: 'SAPMM60X',
    screenNumber: '0100',
    sapTableNames: ['PBIM', 'PBED', 'PBHI'],
    description: 'Upload and prorate monthly Finished Goods (FERT) demand across weekly buckets W1 to W4.',
    stepGroup: 'uploads'
  },
  {
    tcode: 'MB52',
    aliases: ['MMBE', 'MARD', 'WMBE', 'MB52-MON', '2.3', 'STOCK'],
    subView: 'monday_stock_report',
    title: 'Monday MRP Cockpit Stock Snapshot (MB52-MON): Unrestricted, Quality & Blocked',
    shortTitle: 'MB52 - Monday MRP Stock Snapshot',
    sapMenuPath: 'Logistics > Materials Management > Inventory Management > Environment > Stock > Monday MRP Snapshot',
    module: 'MM',
    programName: 'RM07MLBS',
    screenNumber: '1000',
    sapTableNames: ['MARD', 'MARC', 'MCHB', 'MBEW'],
    description: 'Dedicated Monday MRP Cockpit stock snapshot (ZMON, MD04, MD07, ME38). Isolated from Daily Production & Dispatch live stock.',
    stepGroup: 'uploads'
  },
  {
    tcode: 'MB51',
    aliases: ['MIGO', 'CO15', 'MB03', 'MB51-MON', '2.4', 'MOVEMENTS'],
    subView: 'monday_mb51_report',
    title: 'Monday MRP Cockpit Material Document List (Movements 101, 131, 261, 601, 641, 602)',
    shortTitle: 'MB51 - Monday MRP Material Docs',
    sapMenuPath: 'Logistics > Materials Management > Inventory Management > Environment > List Displays > Monday MRP Material Docs',
    module: 'MM',
    programName: 'RM07DOCS',
    screenNumber: '1000',
    sapTableNames: ['MKPF', 'MSEG'],
    description: 'Dedicated Monday MRP Cockpit movement ledger (101 GR, 131 FG Prod, 261 GI, 601 Customer GI, 641 STO GI, 602 GI Reversal).',
    stepGroup: 'uploads'
  },
  {
    tcode: 'MB52D',
    aliases: ['MB52-DAILY', 'DAILYMB52', '2.5', 'DAILYSTOCK'],
    subView: 'daily_stock_report',
    title: 'Daily Production & Dispatch Live Warehouse Stocks (MB52-DAILY)',
    shortTitle: 'MB52D - Daily Prod/Disp Stock',
    sapMenuPath: 'Logistics > Shop Floor & Dispatch > Daily Execution Uploads > Daily Warehouse Stock (MB52-DAILY)',
    module: 'MM',
    programName: 'RM07MLBS_DAILY',
    screenNumber: '1000',
    sapTableNames: ['MARD', 'MARC', 'MCHB'],
    description: 'Separate daily live stock upload for Daily Shift Production (MF50) & Daily Customer Dispatch (VL10). Does not overwrite Monday MRP.',
    stepGroup: 'uploads'
  },
  {
    tcode: 'MB51D',
    aliases: ['MB51-DAILY', 'DAILYMB51', '2.6', 'DAILYMOVEMENTS'],
    subView: 'daily_mb51_report',
    title: 'Daily Production & Dispatch Material Docs (MB51-DAILY: 101/131 Prod & 601/641/602 Dispatch)',
    shortTitle: 'MB51D - Daily Prod/Disp Docs',
    sapMenuPath: 'Logistics > Shop Floor & Dispatch > Daily Execution Uploads > Daily Material Documents (MB51-DAILY)',
    module: 'MM',
    programName: 'RM07DOCS_DAILY',
    screenNumber: '1000',
    sapTableNames: ['MKPF', 'MSEG'],
    description: 'Separate daily movement ledger for MF50 Production (101/131) & VL10 Dispatch (601 Customer GI +, 641 STO GI +, 602 Reversal -).',
    stepGroup: 'uploads'
  },

  // STEP 3: WEEKLY MRP & SUPPLY
  {
    tcode: 'MD04',
    aliases: ['MD05', '3.1', 'FGMATRIX'],
    subView: 'weekly_fg_matrix',
    title: 'Stock/Requirements List: Weekly Finished Goods (FERT) Supply Matrix',
    shortTitle: 'MD04 - Stock/Reqmts List (FG)',
    sapMenuPath: 'Logistics > Production > MRP > Evaluations > Stock/Requirements List',
    module: 'PP',
    programName: 'SAPMM61R',
    screenNumber: '0300',
    sapTableNames: ['MDKP', 'MDBS', 'RESB'],
    description: 'Dynamic FG net requirement evaluation: Opening Stock + Production Receipts (131) - Customer Dispatches (601).',
    stepGroup: 'mrp'
  },
  {
    tcode: 'MD07',
    aliases: ['MD01', 'MD02', 'ZMRP', 'MS07', '3.2', 'RMMATRIX'],
    subView: 'weekly_rm_matrix',
    title: 'Current Material Overview: Weekly RM/PM BOM Explosion & Shortages',
    shortTitle: 'MD07 - Collective RM/PM MRP',
    sapMenuPath: 'Logistics > Production > MRP > Evaluations > Current Material Overview',
    module: 'PP',
    programName: 'SAPMM61R',
    screenNumber: '0710',
    sapTableNames: ['MDKP', 'RESB', 'MARD', 'EKET'],
    description: 'Explodes FG weekly plans via CS03 BOMs into child RM/PM requirements, coverage days, and net shortages.',
    stepGroup: 'mrp'
  },
  {
    tcode: 'ME38',
    aliases: ['ME33L', 'ME2N', 'ME32L', 'ZASN', '3.3', 'SCHEDULE'],
    subView: 'update_delivery_schedule',
    title: 'Maintain Scheduling Agreement Delivery Schedule Lines (Vendor ASN)',
    shortTitle: 'ME38 - Vendor Schedule Lines',
    sapMenuPath: 'Logistics > Materials Management > Purchasing > Outline Agreement > Scheduling Agreement > Delivery Schedule > Maintain',
    module: 'MM',
    programName: 'SAPMM06E',
    screenNumber: '0220',
    sapTableNames: ['EKKO', 'EKPO', 'EKET', 'EKES'],
    description: 'Track and update vendor committed delivery quantities (W1-W4) against MRP required quantities.',
    stepGroup: 'mrp'
  },
  {
    tcode: 'CM01',
    aliases: ['CM07', 'CM50', 'CM21', '3.4', 'CAPACITY'],
    subView: 'operational_line_capacity',
    title: 'Capacity Planning: Work Center Load & Shift Overload Evaluation',
    shortTitle: 'CM01 - Work Center Capacity Load',
    sapMenuPath: 'Logistics > Production > Capacity Planning > Evaluation > Work Center View > Load',
    module: 'PP',
    programName: 'SAPLCMFU',
    screenNumber: '1000',
    sapTableNames: ['KBED', 'KAKO', 'CRHD'],
    description: 'Evaluates required machine hours vs available shifts/day across Mini-Factories MF1, MF2, MF3, and MF4.',
    stepGroup: 'mrp'
  },

  // STEP 4: DAILY PRODUCTION & REVIEW
  {
    tcode: 'ZMON',
    aliases: ['MD06', 'CO41', '4.1', 'COCKPIT'],
    subView: 'monday_review_cockpit',
    title: 'Monday MRP Exception Review, Plan Freeze & Action Cockpit',
    shortTitle: 'ZMON - Monday MRP Cockpit',
    sapMenuPath: 'Logistics > Production > Shop Floor Control > Information System > Monday Review Cockpit',
    module: 'SCM',
    programName: 'ZPP_MONDAY_COCKPIT',
    screenNumber: '0100',
    sapTableNames: ['ZPP_FREEZE', 'ZMM_ACTLOG', 'MDKP'],
    description: 'Cross-functional Monday morning review for freezing W1/W2 FG plans and assigning buyer shortage actions.',
    stepGroup: 'execution'
  },
  {
    tcode: 'MF50',
    aliases: ['CO01', 'COOIS', 'ZPLAN', 'MF51', '4.2', 'FFLOG001'],
    subView: 'daily_production_plan',
    title: 'Planning Table: Daily Shift Production Plan (FF/LOG/001) & Plan vs Actual',
    shortTitle: 'MF50 - Daily Shift Planning Table',
    sapMenuPath: 'Logistics > Production > Repetitive Manufacturing > Planning > Planning Table (Change)',
    module: 'PP',
    programName: 'SAPLMCP6',
    screenNumber: '0110',
    sapTableNames: ['SAFK', 'S025', 'AFKO', 'MSEG'],
    description: 'Shift-wise (Shift 1/2/3) 3-Day rolling production schedule (1 Day Firm + 2 Days Tentative) and MB51 actuals.',
    stepGroup: 'execution'
  },
  {
    tcode: 'VL10',
    aliases: ['VL10A', 'VL01N', 'ZDISP', '4.3', 'DISPATCH'],
    subView: 'daily_dispatch_plan',
    title: 'Daily Customer Dispatch Planning & Sales Value Tracker (FF/LOG/002)',
    shortTitle: 'VL10 - Daily Dispatch Plan',
    sapMenuPath: 'Logistics > Logistics Execution > Outbound Process > Goods Issue for Outbound Delivery > Collective Processing',
    module: 'SCM',
    programName: 'RVV50R10C',
    screenNumber: '1000',
    sapTableNames: ['LIKP', 'LIPS', 'MARD', 'PBED'],
    description: 'Auto-generates Daily Customer Dispatch Plan from MB52 FG Stock, MF50 Production Plan, Pallet Size Master, and Monthly PIR Balance.',
    stepGroup: 'execution'
  },
  {
    tcode: 'CO24',
    aliases: ['COMAC', 'COHV', 'ZSHORT', '4.4', 'MISSINGPARTS'],
    subView: 'part_shortage_root_cause',
    title: 'Missing Parts Information System & Buyer Escalation Log',
    shortTitle: 'CO24 - Missing Parts Info System',
    sapMenuPath: 'Logistics > Production > Shop Floor Control > Information System > Missing Parts Info System',
    module: 'PP',
    programName: 'PPCMP000',
    screenNumber: '1000',
    sapTableNames: ['RESB', 'MARD', 'EKKO', 'ZMM_COMMLOG'],
    description: 'Root-cause diagnostics for bottleneck RM/PM components, affected parent FGs, and buyer follow-up logs.',
    stepGroup: 'execution'
  },

  // STEP 5: REPORTS & AUDIT
  {
    tcode: 'ZCRIT',
    aliases: ['MC.9', 'MM60', '5.1', 'ONEPAGER'],
    subView: 'supply_chain_one_pager',
    title: 'Supply Chain Critical Material Shortages Executive One-Pager',
    shortTitle: 'ZCRIT - Critical Material One-Pager',
    sapMenuPath: 'Information Systems > Logistics > Purchasing > Critical Material Executive Summary',
    module: 'LIS',
    programName: 'ZMM_CRIT_ONEPAGER',
    screenNumber: '1000',
    sapTableNames: ['MARD', 'EKET', 'LFA1'],
    description: 'Executive escalation matrix of critical RM/PM shortages impacting assembly lines.',
    stepGroup: 'reports'
  },
  {
    tcode: 'ZLOSS',
    aliases: ['MCIS', 'MCP1', '5.2', 'LOSS'],
    subView: 'management_loss_report',
    title: 'Management Production Loss & Line Stoppage Root-Cause Report',
    shortTitle: 'ZLOSS - Production Loss Report',
    sapMenuPath: 'Information Systems > Logistics > Production > Management Production Loss Report',
    module: 'LIS',
    programName: 'ZPP_LOSS_REPORT',
    screenNumber: '1000',
    sapTableNames: ['AFRU', 'AFKO', 'S026'],
    description: 'Quantifies FG production loss units and shift downtime caused by material shortages or capacity bottlenecks.',
    stepGroup: 'reports'
  },
  {
    tcode: 'MC94',
    aliases: ['MCP3', 'MCSI', '5.3', 'DASHBOARD'],
    subView: 'performance_dashboard',
    title: 'Logistics Information System (LIS): Plant OEE & Plan Attainment Cockpit',
    shortTitle: 'MC94 - Plant Performance & OEE',
    sapMenuPath: 'Information Systems > Logistics > Production > Work Center > Plan/Actual Comparison',
    module: 'LIS',
    programName: 'SAPMMCP6',
    screenNumber: '0500',
    sapTableNames: ['S021', 'S022', 'MARD'],
    description: 'Executive KPIs across schedule adherence, vendor OTIF, inventory health, and line utilization.',
    stepGroup: 'reports'
  },
  {
    tcode: 'AUT10',
    aliases: ['CDHDR', 'SCU3', 'SM20', '5.4', 'AUDIT'],
    subView: 'audit_log',
    title: 'Evaluation of Change Documents (CDHDR / CDPOS): System Audit Trail',
    shortTitle: 'AUT10 - Change Document Audit Log',
    sapMenuPath: 'Tools > Administration > Monitor > Change Documents > Evaluation of Audit Trail',
    module: 'BC',
    programName: 'RSSCD100',
    screenNumber: '1000',
    sapTableNames: ['CDHDR', 'CDPOS', 'DBTABLOG'],
    description: 'Immutable change log of vendor delivery schedule revisions, user timestamps, and FG plan freezes.',
    stepGroup: 'reports'
  },
  {
    tcode: 'SE16N',
    aliases: ['SE16', 'SE11', 'SM30', 'SQVI', 'TABLE'],
    subView: 'sap_table_browser',
    title: 'General Table Display (SE16N): Live Niyojan 2.0 Transparent Tables',
    shortTitle: 'SE16N - General Table Display',
    sapMenuPath: 'Tools > Workbench > Overview > Data Browser (SE16N)',
    module: 'BC',
    programName: 'SAPLSE16N',
    screenNumber: '0100',
    sapTableNames: ['MARA', 'MARD', 'MAST', 'STPO', 'LFA1', 'CRHD', 'MSEG', 'PBED', 'EKET', 'CDHDR'],
    description: 'Inspect raw Niyojan 2.0 database tables (MARA, MARD, STPO, MSEG, LFA1, EKET, CRHD, CDHDR) with technical field headers.',
    stepGroup: 'basis'
  },
  {
    tcode: 'ZALRT',
    aliases: ['ALRT', 'ALERTS', 'THRESHOLD', '5.6'],
    subView: 'alert_management',
    title: 'Alert Management & Threshold Control Center: Stock Levels & Production Delays',
    shortTitle: 'ZALRT - Alert Management',
    sapMenuPath: 'Information Systems > Logistics > Monitoring > Alert Management & Threshold Rules',
    module: 'LIS',
    programName: 'ZPP_ALERT_MGMT',
    screenNumber: '1000',
    sapTableNames: ['MARD', 'AFKO', 'CRHD', 'ZALRT_RULES'],
    description: 'Configure thresholds for stock levels and production delays with real-time toast breach notifications.',
    stepGroup: 'reports'
  }
];

export function findTCodeBySubView(subView: SubViewTab): SAPTCodeDefinition {
  return (
    SAP_TCODE_REGISTRY.find((item) => item.subView === subView) ||
    SAP_TCODE_REGISTRY.find((item) => item.tcode === 'MF50')!
  );
}

/**
 * Resolves any user-typed OK-Code command string (e.g. "/nMD04", "/oMB52", "CS03", "se16n", "/n")
 */
export function resolveSAPCommand(rawCommand: string): {
  action: 'NAVIGATE' | 'RESET_TO_EASY_ACCESS' | 'EXIT_APP' | 'NOT_FOUND';
  definition?: SAPTCodeDefinition;
  normalizedCode: string;
  openInNewWindow?: boolean;
} {
  const trimmed = rawCommand.trim().toUpperCase();
  if (!trimmed) {
    return { action: 'NOT_FOUND', normalizedCode: '' };
  }

  if (trimmed === '/N' || trimmed === '/NSESSION_MANAGER' || trimmed === '/NSMEN') {
    const easyDef = SAP_TCODE_REGISTRY.find((d) => d.tcode === 'SESSION_MANAGER')!;
    return { action: 'RESET_TO_EASY_ACCESS', definition: easyDef, normalizedCode: 'SESSION_MANAGER' };
  }

  if (trimmed === '/NEND' || trimmed === '/NEX') {
    const easyDef = SAP_TCODE_REGISTRY.find((d) => d.tcode === 'SESSION_MANAGER')!;
    return { action: 'EXIT_APP', definition: easyDef, normalizedCode: trimmed };
  }

  let openInNewWindow = false;
  let cleanCode = trimmed;
  if (cleanCode.startsWith('/N')) {
    cleanCode = cleanCode.slice(2).trim();
  } else if (cleanCode.startsWith('/O')) {
    cleanCode = cleanCode.slice(2).trim();
    openInNewWindow = true;
  }

  const matched = SAP_TCODE_REGISTRY.find(
    (def) =>
      def.tcode.toUpperCase() === cleanCode ||
      def.aliases.some((alias) => alias.toUpperCase() === cleanCode)
  );

  if (matched) {
    return {
      action: 'NAVIGATE',
      definition: matched,
      normalizedCode: matched.tcode,
      openInNewWindow
    };
  }

  return {
    action: 'NOT_FOUND',
    normalizedCode: cleanCode
  };
}
