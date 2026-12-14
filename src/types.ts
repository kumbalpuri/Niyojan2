/**
 * Core Data Models for Weekly MRP & Supply Engine
 * Aligned with SAP ERP Data Flow:
 * - Master Data: BOM Master, Vendor & Buyer Relationship
 * - Monthly Upload: Define Week No. (Calendar Buckets), Monthly FG Plan (Auto-divided by days in week)
 * - Monday Upload: SAP MB51 (101 FG Receipts [prefix 7], 101 RM/PM Receipts [prefix non-7], 601 FG Dispatches), Stock Report (MB52)
 */

export type UserRole =
  | 'demand_planner'
  | 'supply_planner'
  | 'production'
  | 'management';

export interface UserRoleDefinition {
  id: UserRole;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  badgeBg: string;
}

export const USER_ROLES: UserRoleDefinition[] = [
  {
    id: 'demand_planner',
    label: 'Demand Planner',
    shortLabel: 'Demand',
    description: 'Configure monthly week calendars, upload monthly customer FG plans & review weekly prorated requirements.',
    color: 'blue',
    badgeBg: 'bg-blue-600 text-white'
  },
  {
    id: 'supply_planner',
    label: 'Supply / Buyer',
    shortLabel: 'Buyer',
    description: 'Maintain vendor-buyer mappings, review RM/PM gross requirements against stock, and track MB51 inward receipts.',
    color: 'amber',
    badgeBg: 'bg-amber-600 text-white'
  },
  {
    id: 'production',
    label: 'Production & Shop Floor',
    shortLabel: 'Production',
    description: 'Monitor weekly FG plan vs actual 101 production receipts and track finished goods dispatches.',
    color: 'emerald',
    badgeBg: 'bg-emerald-600 text-white'
  },
  {
    id: 'management',
    label: 'Plant Management',
    shortLabel: 'Management',
    description: 'Executive visibility into FG fulfillment, RM shortages by Buyer, and end-to-end supply chain health.',
    color: 'purple',
    badgeBg: 'bg-purple-600 text-white'
  }
];

// ============================================================================
// 1. MASTER DATA
// ============================================================================

// 1.1 BOM Master: Maps Parent FG (starts with 7) to RM/PM Components (starts with other)
export interface BOMItem {
  id: string;
  fgCode: string; // Starts with 7 (e.g., 7.06496.03.0 or 7001001)
  fgDescription: string;
  componentCode: string; // Starts other than 7 (e.g., RM-CASTING-VP01, 100201, PM-BOX-01)
  componentDescription: string;
  qty: number; // Usage multiplier per unit of FG
  uom: string; // PC, KG, LTR, MTR, SET
  category: 'RM' | 'PM'; // Raw Material or Packaging Material
  miniFactory?: string;
  line?: string;
}

// 1.2 Vendor and Buyer Relationship Master
export interface VendorBuyerItem {
  id: string;
  vendorCode: string; // e.g., V-1001
  vendorName: string; // e.g., Sundaram Fasteners Ltd
  buyerName: string; // e.g., Rajesh Kumar (Buyer - Castings & Hardware)
  buyerEmail?: string;
  buyerPhone?: string;
  category: 'RM' | 'PM';
  suppliedComponents: string[]; // List of componentCodes supplied
  leadTimeDays: number;
  city?: string;
  gstNo?: string;
}

// ============================================================================
// 2. MONTHLY UPLOAD DATA
// ============================================================================

// 2.1 Define Week No. (Week definitions for a month or entire year)
export interface WeekDefinition {
  id: string;
  month: string; // YYYY-MM e.g. "2026-08"
  weekNo: number; // 1, 2, 3, 4, 5...
  weekLabel: string; // e.g. "Week 1 (01-09 Aug)"
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  daysCount: number; // Number of days in that week bucket (e.g. 9 days)
  holidayDays?: number; // Optional holiday/off days
  workingDays?: number; // Optional working days (e.g. 8 days)
}

// 2.2 Monthly Plan (Uploaded monthly, auto-divided across defined weeks by days count)
export interface MonthlyPlanItem {
  id: string;
  fgCode: string; // Starts with 7
  fgDescription: string;
  customerName?: string;
  month: string; // YYYY-MM
  monthlyTarget: number; // Total monthly target
  uom: string;
  weeklyBreakdown: Record<string, number>; // weekId -> prorated target quantity
  customNotes?: string;
}

// ============================================================================
// 3. MONDAY UPLOAD DATA
// ============================================================================

// 3.0 Dual Dataset Stream: Separate MB52 & MB51 for Monday MRP Cockpit vs. Daily Production & Dispatch
export type InventoryDatasetStream = 'MONDAY_MRP' | 'DAILY_PROD_DISPATCH';

// 3.1 MB51 Material Document Movement Report
export type MB51Classification =
  | 'FG_PRODUCTION_RECEIPT' // Mvt 101, Part starting with 7
  | 'RMPM_RECEIPT'          // Mvt 101, Part starting other than 7
  | 'FG_DISPATCH'           // Mvt 601, Customer Delivery Goods Issue (+)
  | 'FG_STO_TRANSFER'       // Mvt 641, Stock Transfer Order / Stock-in-Transit GI (+)
  | 'FG_DISPATCH_REVERSAL'  // Mvt 602, Reversal / Cancellation of Delivery GI (-)
  | 'OTHER';

export interface MB51TransactionItem {
  id: string;
  materialDocument: string; // Material Doc e.g. 5000192841
  postingDate: string; // YYYY-MM-DD
  movementType: string; // "101" | "601" | "641" | "602" | other
  partNumber: string; // Part number
  materialDescription: string;
  quantity: number;
  uom: string;
  storageLocation: string; // SLOC e.g. SL01, 1001, FG01
  plant?: string;
  vendorOrCustomer?: string;
  poOrOrderNumber?: string;
  classification: MB51Classification; // Automatically computed from mvt + part prefix
  weekId?: string; // Mapped week from postingDate
  isReadOnly?: boolean; // Set to true if postingDate is before MB52 upload baseline
  datasetStream?: InventoryDatasetStream;
}

// 3.2 Stock Report (SAP MB52 / Unrestricted On-Hand Stock)
export interface StockReportItem {
  id: string;
  partNumber: string;
  materialDescription: string;
  materialType: 'FG' | 'RM' | 'PM'; // startsWith('7') ? 'FG' : 'RM'/'PM'
  unrestrictedStock: number;
  inQualityInsp: number;
  blocked: number;
  storageLocation: string;
  uom: string;
  safetyStock: number;
  plant: string;
  lastUpdated?: string;
  stockDate?: string; // Opening stock date (YYYY-MM-DD)
  uploadDate?: string; // Date MB52 upload was performed (YYYY-MM-DD)
  isReadOnly?: boolean; // Set to true if superseded or locked prior to upload
  isPreviousUpload?: boolean; // True if this record was zeroed by a subsequent upload
}

// ============================================================================
// 4. WEEKLY MRP & SUPPLY CONSOLIDATED CALCULATIONS
// ============================================================================

// 4.1 FG Weekly Supply Summary
export interface FGWeeklyCoverageSummary {
  fgCode: string;
  fgDescription: string;
  customerName?: string;
  startingStock: number;
  monthlyPlanTarget: number;
  weeks: {
    weekId: string;
    weekNo: number;
    weekLabel: string;
    daysCount: number;
    planTarget: number;
    actualProductionReceipt: number; // Sum of MB51 Mvt 101 (starts with 7)
    variance: number; // actual - plan
    actualDispatch: number; // Sum of MB51 Mvt 601
    closingStock: number;
  }[];
  totalActualProduction: number;
  totalActualDispatch: number;
  overallAchievementRate: number; // %
}

// 4.2 RM/PM Weekly Requirement & Shortage Summary
export interface RMWeeklyRequirementSummary {
  componentCode: string;
  componentDescription: string;
  category: 'RM' | 'PM';
  uom: string;
  buyerName: string;
  vendorName: string;
  vendorCode: string;
  leadTimeDays: number;
  currentStock: number;
  stockUploadDate?: string; // Effective MB52 stock upload date (YYYY-MM-DD)
  safetyStock: number;
  usedInFGs: { fgCode: string; fgDescription: string; usagePerFG: number }[];
  weeks: {
    weekId: string;
    weekNo: number;
    weekLabel: string;
    startDate?: string;
    endDate?: string;
    effectiveStartDate?: string;
    totalDaysCount?: number;
    activeDaysCount?: number;
    fullWeekGrossRequirement?: number; // Unprorated full week gross requirement
    prorationFactor?: number; // Ratio of active days from MB52 upload date to total days in week
    isElapsedBeforeMb52?: boolean;
    grossRequirement: number; // Sum of (FG Plan * BOM Qty) calculated from MB52 upload date
    expectedDeliveryQty: number; // Sum of expected deliveries from VendorDeliverySchedule (POs)
    actualInwardReceipt: number; // Kept for compatibility; mirrors expectedDeliveryQty
    scheduledPOs?: VendorDeliverySchedule[];
    projectedStock: number;
    deficit: number; // If projectedStock < safetyStock or < 0
    status: 'OK' | 'WARNING' | 'SHORTAGE';
    currentStock?: number;
    safetyStock?: number;
  }[];
  totalGrossRequirement: number;
  totalExpectedReceipt: number;
  totalInwardReceived: number;
  nextExpectedDeliveryDate?: string;
  nextExpectedPoNumber?: string;
  overallStatus: 'OK' | 'WARNING' | 'SHORTAGE';
  maxShortageQty: number;
}

// ============================================================================
// 5. MONDAY REVIEW COCKPIT & SEAMLESS PRODUCTION ENGINE
// ============================================================================

// 5.1 Vendor Inward Delivery Commitment / PO Schedule
export type DeliveryCommitmentStatus =
  | 'CONFIRMED_ON_TRACK'
  | 'IN_TRANSIT'
  | 'PARTIAL_PROMISE'
  | 'DELAYED_AT_RISK'
  | 'CANCELLED'
  | 'CRITICAL_NO_PO';

export interface VendorDeliverySchedule {
  id: string;
  poNumber: string;
  componentCode: string;
  vendorCode: string;
  vendorName: string;
  buyerName: string;
  expectedDeliveryDate: string; // YYYY-MM-DD
  weekId: string;
  promisedQty: number;
  carrierOrTracking?: string;
  deliveryStatus: DeliveryCommitmentStatus;
  notes?: string;
  isReadOnly?: boolean; // Set to true if delivery date is prior to MB52 upload baseline
}

// 5.1.1 Vendor Delivery Schedule Change Audit Log
export interface VendorDeliveryScheduleChangeLog {
  id: string;
  scheduleId: string;
  poNumber: string;
  componentCode: string;
  componentDescription?: string;
  vendorName: string;
  changedBy: string; // Supply planner / buyer name
  changedAt: string; // ISO / Formatted Timestamp
  fieldChanged: string; // e.g. "Expected Delivery Date", "Promised Quantity", "Delivery Status"
  oldValue: string | number;
  newValue: string | number;
  reasonForChange: string; // Mandatory explanation
}

// 5.1.2 Centralized Audit Log Entry
export interface AuditLogEntry {
  id: string;
  timestamp: string; // ISO / Formatted Timestamp
  userRole: UserRole;
  userName: string;
  changeType: 'DELIVERY_SCHEDULE' | 'FG_PLAN' | 'OTHER';
  description: string;
  referenceId: string; // PO Number or FG Code
  reason?: string;
}

// 5.1.2 FG Plan Freeze Record
export type PlanFreezeStatus = 'DRAFT' | 'REVIEWED' | 'FROZEN';

export interface FGPlanFreezeItem {
  fgCode: string;
  month: string;
  weekId: string;
  status: PlanFreezeStatus;
  frozenAt?: string;
  frozenBy?: string;
  freezeNotes?: string;
}

// 5.2 Monday Review Action Log & Escalation Item
export type MondayReviewStatus =
  | 'PENDING_DISCUSSION'
  | 'AMICABLE_SOLUTION_AGREED'
  | 'ESCALATED_LEVEL_1'
  | 'ESCALATED_LEVEL_2'
  | 'ESCALATED_LEVEL_3'
  | 'RESOLVED';

export type MondayReviewIssueType =
  | 'RM_SHORTAGE'
  | 'BACKLOG_RECOVERY'
  | 'VENDOR_DELAY'
  | 'CAPACITY_LINE_SPEED'
  | 'QUALITY_HOLD';

export interface MondayReviewActionItem {
  id: string;
  month: string; // YYYY-MM
  weekId: string; // e.g. w-2026-08-02
  fgCode: string;
  fgDescription: string;
  componentCode?: string;
  componentDescription?: string;
  issueType: MondayReviewIssueType;
  description: string;
  impactSummary: string; // e.g. "Prevents assembly of 711 Panther Vacuum Pumps"
  status: MondayReviewStatus;
  resolutionNotes: string; // e.g. "Vendor agreed to dispatch 500 pcs via air express on Tuesday"
  agreedAction: string;
  assignedOwner: string; // e.g. "Rajesh Kumar (Buyer)"
  targetResolutionDate: string; // YYYY-MM-DD
  escalatedTo?: string; // e.g. "Plant Head / SCM VP"
  createdAt: string;
  updatedAt: string;
}

// 5.2.1 Week-wise Detail for Exploded BOM Component
export interface ExplodedBOMWeekDetail {
  weekId: string;
  weekNo: number;
  weekLabel: string;
  startDate?: string;
  endDate?: string;
  daysCount?: number;
  workingDays?: number;
  fgGrossTarget?: number;
  isPrior: boolean;
  isCurrent: boolean;
  isFuture: boolean;
  grossRequired: number;
  scheduledInward: number;
  projectedClosing: number;
  deficit: number;
  status: 'ADEQUATE' | 'INADEQUATE' | 'CRITICAL_NO_DELIVERY' | 'EXCESS';
  currentStock: number;
  safetyStock: number;
}

// 5.3 Exploded BOM Component Details in FG Dropdown
export interface ExplodedBOMComponentSummary {
  id: string;
  componentCode: string;
  componentDescription: string;
  category: 'RM' | 'PM';
  uom: string;
  bomQty: number; // Usage multiplier per 1 unit of FG
  currentStock: number; // On-hand unrestricted from MB52
  safetyStock: number;
  unrestrictedStock?: number;
  inQualityInsp?: number;
  
  // Common shared parts & stock reservation
  isCommonPart: boolean;
  sharedInFGsCount: number;
  sharedInFGs: { fgCode: string; fgDescription: string; usagePerFG: number }[];
  totalPhysicalStock: number;
  reservedStock: number; // Total reserved across all frozen FGs
  reservedByFGs: { fgCode: string; fgDescription: string; reservedQty: number; isThisFG: boolean }[];
  unreservedAvailableStock: number; // Available stock for allocation

  totalRequiredForWeekWithBacklog: number; // (Week Plan + Backlog) * bomQty
  stockDeficit: number; // currentStock - totalRequired (negative if deficit)
  isCriticalShortage: boolean; // true if currentStock < totalRequired
  stockCoverageFgUnits: number; // Math.floor(currentStock / bomQty) -> how many FGs can build with stock alone
  vendorCode: string;
  vendorName: string;
  buyerName: string;
  leadTimeDays: number;
  deliverySchedules: VendorDeliverySchedule[];
  totalScheduledInward: number;
  projectedStockWithDeliveries: number; // currentStock + totalScheduledInward
  projectedDeficitWithDeliveries: number; // (currentStock + inward) - totalRequired
  projectedCoverageFgUnits: number; // Math.floor((currentStock + inward) / bomQty)
  scheduleHealth: 'ADEQUATE' | 'INADEQUATE' | 'CRITICAL_NO_DELIVERY' | 'EXCESS';
  productionImpactSummary: string; // Human readable impact on line
  weekDetails: ExplodedBOMWeekDetail[]; // W1, W2, W3, W4 forward schedule

  // Forward & Next Week Horizon Risk Tracking
  nextWeekNo?: number;
  nextWeekGrossReq?: number;
  nextWeekInward?: number;
  nextWeekClosingStock?: number;
  nextWeekDeficit?: number;
  hasNextWeekRisk?: boolean;
  hasForwardRisk?: boolean;

  // Opening Stock Effective Date
  stockDate?: string; // Effective opening stock date (YYYY-MM-DD) from MB52
  uploadDate?: string; // Upload date in MB52
}

// 5.3.1 Previous Month Performance & Weekwise Breakdown for FG
export interface PreviousMonthPerformance {
  month: string;
  target: number;
  actual: number;
  achievementRate: number;
  backlogCarriedOver: number;
}

export interface FGWeekDetailSummary {
  weekId: string;
  weekNo: number;
  weekLabel: string;
  isPrior: boolean;
  isCurrent: boolean;
  isFuture: boolean;
  planTarget: number;
  actualProd: number;
  backlog: number;
  grossTarget: number; // For current week = plan + prior backlog; For future = plan
  stockBuildable: number;
  deliveriesBuildable: number;
  gap: number;
  rmStatus: 'CLEAR' | 'CRITICAL' | 'INADEQUATE';
}

// 5.4 Unified FG Production Cockpit Item for Monday Review
export interface FGWeekProductionCockpitItem {
  fgCode: string;
  fgDescription: string;
  customerName?: string;
  miniFactory: string;
  line: string;
  monthlyTarget: number;
  selectedWeek: WeekDefinition;
  
  // Freeze & Review Status
  freezeStatus: PlanFreezeStatus;
  frozenAt?: string;
  frozenBy?: string;
  freezeNotes?: string;

  // Previous Month Performance
  previousMonthPerf: PreviousMonthPerformance;

  // Prior Backlog
  priorBacklog: number; // Sum of max(0, planTarget - actual101Prod) for all prior weeks in month
  priorWeeksBreakdown: {
    weekNo: number;
    weekLabel: string;
    planTarget: number;
    actualProd: number;
    backlog: number;
  }[];
  currentWeekPlanTarget: number;
  totalWeekGrossTarget: number; // currentWeekPlanTarget + priorBacklog
  currentWeekActualProd: number; // MB51 101 receipts so far this week
  currentWeekRemainingToBuild: number; // max(0, totalWeekGrossTarget - currentWeekActualProd)
  
  // Week-wise full monthly horizon (W1, W2, W3, W4)
  allWeeksDetail: FGWeekDetailSummary[];

  explodedBOM: ExplodedBOMComponentSummary[];
  criticalComponentsCount: number;
  inadequateScheduleCount: number;
  nextWeekCriticalCount?: number;
  hasNextWeekRisk?: boolean;
  nextWeekBottleneckDesc?: string;
  nextWeekNo?: number;
  maxBuildableFGWithStock: number; // Bottleneck limit of FG build with stock only
  maxBuildableFGWithDeliveries: number; // Bottleneck limit of FG build with scheduled inward
  bottleneckComponentCode: string;
  bottleneckComponentDesc: string;
  fgHealthStatus: 'CRITICAL_SHORTAGE' | 'INADEQUATE_SCHEDULE' | 'SCHEDULE_ON_TRACK' | 'CLEAR_SEAMLESS';
  hasActiveEscalations: boolean;
  mondayReviewActions: MondayReviewActionItem[];

  // Production Run-Rate & Velocity Metrics
  currentDailyRate: number; // Actual units/day achieved in prior period
  askingDailyRate: number; // Required units/day to achieve current week gross target
  monthlyAskingDailyRate: number; // Required units/day to complete remaining monthly target
  ratePaceGap: number; // weekly askingDailyRate - currentDailyRate (positive means shortfall)
}

// ============================================================================
// 6. BOM COMPONENT DAILY PRODUCTION & ARRIVAL GANTT SIMULATION
// ============================================================================
export type BOMGanttDayStatus = 'SAFE' | 'WARNING' | 'CRITICAL_STOPPAGE' | 'FROZEN';

export interface BOMGanttDayDelivery {
  scheduleId?: string;
  poNumber: string;
  vendorName: string;
  vendorCode?: string;
  buyerName?: string;
  qty: number;
  deliveryStatus: DeliveryCommitmentStatus;
  notes?: string;
}

export interface BOMGanttDaySimulation {
  date: string; // YYYY-MM-DD
  dayLabel: string; // e.g. "08 Sep"
  dayOfWeek: string; // "Mon", "Tue", "Wed", etc.
  dayIndex: number; // 0..N
  isWorkingDay: boolean;
  dailyFgPlan: number;
  dailyReq: number;
  openingStock: number; // Opening stock available at start of day (e.g. from MB52 upload)
  startingStock: number; // Starting stock before inward
  inwardDeliveries: BOMGanttDayDelivery[];
  totalInwardToday: number;
  stockAfterInward: number;
  endingStock: number;
  deficitToday: number;
  isStockout: boolean;
  status: BOMGanttDayStatus;
  productionCapacityPct: number; // 0 to 100%
  supportedFgUnitsToday: number;
  isFrozen?: boolean; // Whether calculation on this date is frozen (prior to MB52 upload baseline)
  isEffectiveStockDate?: boolean; // True if this date is the effective date of the MB52 upload
}

export interface BOMGanttCriticalPathInfo {
  isCriticalPath: boolean;
  slackDays: number; // e.g. -2 for 2-day delay, 0 for zero float bottleneck, +3 for safe buffer
  criticalDays: string[]; // ISO date strings of critical path blocker/starvation days
  gatingDeliveryDates: string[]; // ISO date strings of deliveries that gate the production run
  impactOnFinalDelivery: string; // Plain-English dependency impact
  delayInFgDays: number; // Days final FG delivery is delayed due to this component
  recommendedExpediteDate?: string;
  criticalChainSummary: string;
}

export interface BOMGanttTimelineResult {
  componentCode: string;
  componentDescription: string;
  fgCode: string;
  fgDescription: string;
  uom: string;
  bomQty: number;
  initialStock: number;
  safetyStock: number;
  totalPeriodRequirement: number;
  totalInwardScheduled: number;
  days: BOMGanttDaySimulation[];
  isFeasible: boolean; // True if no critical stockout occurs on any day
  firstStockoutDate?: string;
  stockoutDaysCount: number;
  criticalPath?: BOMGanttCriticalPathInfo;
  arrivalEvaluation: {
    primaryArrivalDate?: string;
    primaryArrivalQty?: number;
    arrivalStatus: 'ON_TIME_SAFE' | 'ARRIVES_AFTER_STOCKOUT' | 'INSUFFICIENT_QTY' | 'NO_SCHEDULE';
    message: string;
    stockoutDate?: string;
    daysDelayed?: number;
  };
}

// ============================================================================
// 7. EXECUTIVE MANAGEMENT CRITICAL ITEMS & PRODUCTION LOSS REPORT
// ============================================================================
export interface ImpactedFGProgram {
  fgCode: string;
  fgDescription: string;
  customerName: string;
  line: string;
  miniFactory: string;
  bomUsageQty: number;
  uom: string;
  unitPriceINR: number;
  weekGrossTarget: number; // Plan + Prior Backlog
  maxBuildableWithStock: number;
  maxBuildableWithDeliveries: number;
  productionLossUnits: number; // GrossTarget - MaxBuildableWithDeliveries
  financialLossINR: number; // productionLossUnits * unitPriceINR
  stoppageDayEstimate: string; // e.g., "Day 3 (Wed, 10 Aug) - Shift B"
  stoppageHoursAtRisk: number;
  stockoutDeficitForThisFG: number;
}

export interface ManagementCriticalLossItem {
  id: string;
  componentCode: string;
  componentDescription: string;
  category: 'RM' | 'PM';
  categorySubtype: string;
  uom: string;
  storageLocation: string;
  
  // Stock Equation
  currentPhysicalStock: number;
  reservedStock: number;
  availableFreeStock: number;
  scheduledDeliveriesQty: number;
  totalAvailableSupply: number;
  totalGrossRequiredQty: number;
  netDeficitQty: number;
  safetyStock: number;
  coverageDays: number;
  
  // Procurement & Vendor Details
  vendorCode: string;
  vendorName: string;
  vendorCity?: string;
  buyerName: string;
  buyerEmail?: string;
  buyerPhone?: string;
  leadTimeDays: number;
  activeDeliverySchedules: {
    id: string;
    poNumber: string;
    expectedDeliveryDate: string;
    promisedQty: number;
    deliveryStatus: DeliveryCommitmentStatus;
    carrierOrTracking?: string;
  }[];
  deliveryStatusRating: 'NO_PO_ISSUED' | 'DELAYED_AT_RISK' | 'INSUFFICIENT_PROMISE' | 'CONFIRMED_ON_TRACK';

  // Impacted FGs & Loss Aggregates
  impactedFGs: ImpactedFGProgram[];
  totalProductionLossFGUnits: number; // Bottleneck loss across consuming FGs
  totalFinancialLossINR: number; // Total revenue / value at risk in INR
  worstStoppageDay: string;
  totalShiftsAtRisk: number;
  criticalityLevel: 'SEVEREST_IMMEDIATE_STOPPAGE' | 'HIGH_PRODUCTION_LOSS' | 'MODERATE_RISK';
  
  // Root Cause & Diagnostics
  rootCauseCategory: 'VENDOR_TOOLING_BREAKDOWN' | 'RAW_MATERIAL_SUPPLY_DELAY' | 'CUSTOMS_IMPORT_HOLD' | 'PURCHASING_PO_DELAY' | 'QUALITY_REJECTION_BATCH';
  rootCauseDescription: string;
  
  // Management Action & Mitigation
  recommendedActions: {
    actionType: 'EXPEDITE_AIR_FREIGHT' | 'ACTIVATE_SECOND_SOURCE' | 'DIVERT_STOCK_FROM_OTHER_LINE' | 'RESCHEDULE_LINE_VARIANTS' | 'OVERTIME_WEEKEND_RECOVERY';
    title: string;
    description: string;
    costINR: number;
    potentialUnitsRecovered: number;
    financialValueSavedINR: number;
    feasibility: 'HIGH' | 'MEDIUM' | 'REQUIRES_EXECUTIVE_APPROVAL';
  }[];
  
  // Current Action Status & Decision
  decisionStatus: 'PENDING_EXECUTIVE_DECISION' | 'EXPEDITE_APPROVED' | 'STOCK_REALLOCATED' | 'SECOND_SOURCE_ACTIVATED' | 'LINE_RESCHEDULED';
  managementNotes?: string;
  actionOwner?: string;
  targetResolutionDate?: string;
}

// ============================================================================
// 7. LINE CAPACITY MASTER & OPERATIONAL CAPACITY CRUNCH STUDY (ALL MINI-FACTORIES)
// ============================================================================
export interface LineCapacityMasterItem {
  id: string;
  miniFactory: string; // e.g., 'MF1', 'MF2', 'MF3'
  line: string; // e.g., 'Line-1', 'Line-2', 'Line-3', 'Line-4'
  partNo: string; // e.g., '7.11861.21.0'
  description: string; // e.g., '3D 15'
  maxOutputPerHr: number; // Max Output / Hr (e.g., 60, 55, 72, 40, 48)
  efficiency?: number; // Efficiency (defaults to 0.8 / 80%, editable in master or simulation)
  balanceQty: number; // Baseline balance quantity (auto-synced with Monday Cockpit plan & MB51 actuals when available)
}

export type CapacityUtilizationLevel = 'LOW' | 'MEDIUM' | 'CRITICAL';

export interface LineCapacityStudyConfig {
  defaultEfficiency: number; // Fallback 0.8 (80%) if a row has no master efficiency
  includeSundaySimulation: boolean; // Legacy fallback
  lineSundayWorking?: Record<string, boolean>; // Planner per-line Sunday working toggle keyed by "MF1::Line-1"
  selectedMiniFactory: string; // 'ALL' | 'MF1' | 'MF2' | 'MF3' | 'MF4' | ...
  hoursPerShift: number; // 7.5 hours per shift
  maxShiftsPerDay: number; // 3.0 shifts per day (Red alert if > 3)
  balanceDays?: number; // Strictly computed from Today -> Rest of Working Days
}

export interface ComputedPartCapacityRow extends LineCapacityMasterItem {
  effectiveEfficiency: number;
  effectiveOutputPerHr: number; // Output / Hr * Efficiency
  computedBalanceQty: number; // Dynamically synced from Monday Cockpit (Actual - Gross Target) or baseline
  planGrossTarget?: number;
  actualProduced101?: number;
  lateMaterialDelayDays?: number; // Working days lost in week due to late RM/PM arrival
  bottleneckComponent?: string;
  bottleneckComponentCode?: string;
  hasCockpitShortage?: boolean;
  requiredHours: number; // computedBalanceQty / effectiveOutputPerHr
  requiredHoursSigned: number;
  requiredShifts: number; // requiredHours / 7.5
  requiredShiftsSigned: number;
  requiredDays: number; // requiredShifts / 3
  requiredDaysSigned: number;
}

export interface ComputedLineCapacitySummary {
  miniFactory: string; // e.g., 'MF1', 'MF2', 'MF3', 'MF4'
  line: string; // e.g., 'Line-1'
  displayLine: string; // e.g., 'Line1'
  lineEfficiency: number; // Master efficiency of this line (e.g. 0.80, 0.85, 0.78)
  requiredHours: number;
  totalRequiredHours: number;
  requiredShifts: number; // Cumulative shifts for this line
  requiredShiftSigned: number; // Alias for cumulative shifts for this line
  requiredShiftsSigned: number; // Alias for cumulative shifts for this line
  includeSundayWorking: boolean; // Planner per-line Sunday working toggle state
  standardWorkingDays: number; // Strictly calculated working days excluding Sunday
  withSundayWorkingDays: number; // Working days including Sunday for this line
  sundaysCount: number; // Number of Sundays available in period
  balanceWorkingDays: number; // Effective working days for this line (standard or +Sunday)
  effectiveBalanceDays: number; // Alias for balanceWorkingDays
  effectiveAvailableDaysAfterMaterialDelay: number; // Balance days minus late material delay
  perDayShift: number; // |requiredShifts| / balanceWorkingDays (for this line)
  perDayShiftStandard: number; // |requiredShifts| / standardWorkingDays
  perDayShiftWithSunday: number; // |requiredShifts| / withSundayWorkingDays
  utilizationLevel: CapacityUtilizationLevel; // 'LOW' (<2.0) | 'MEDIUM' (2.0..3.0) | 'CRITICAL' (>3.0)
  utilizationPct: number; // (perDayShift / 3.0) * 100
  isRedAlert: boolean; // true if perDayShift > 3.0
  partsCount: number;
  partCount: number;
  rows: ComputedPartCapacityRow[];
}

// ============================================================================
// 8. PART MATERIAL SHORTAGE ROOT-CAUSE, SCHEDULE REVISION & COMMUNICATION LOG
// ============================================================================
export interface PartCommunicationLogEntry {
  id: string;
  partNumber: string; // RM/PM Component Code or FG Code
  partDescription: string;
  relatedFgCode?: string;
  vendorName: string;
  buyerName: string;
  timestamp: string;
  channel: 'EMAIL' | 'SUPPLIER_CALL' | 'MONDAY_COCKPIT' | 'ESCALATION' | 'SHOP_FLOOR_ALERT';
  author: string;
  subject: string;
  message: string;
  rootCauseCategory?: string;
  correctiveAction?: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'ESCALATED';
}

// ============================================================================
// 9. DAILY SHIFT PRODUCTION PLAN (FF/LOG/001), CHANGEOVER MATRIX & PLAN VS ACTUAL
// ============================================================================

export type SetupChangeoverCategory = 'MINOR_VARIANT' | 'SAME_FAMILY' | 'MAJOR_FIXTURE';

export interface ChangeoverMatrixItem {
  id: string;
  miniFactory: string; // 'MF1' | 'MF2' | 'MF3' | 'MF4'
  lineName: string; // e.g. 'Cooler', 'EMEGR -1', 'MODULE - 1', 'MODULE - 2', 'Line-1'
  fromProductNumber: string; // Specific part number or 'ANY'
  fromProductName: string;
  toProductNumber: string;
  toProductName: string;
  changeoverTimeMins: number; // Setup/changeover duration in minutes
  setupCategory: SetupChangeoverCategory;
  remarks?: string;
}

export type ChildPartAvailabilityStatus =
  | 'COMPLETE_AVAILABLE'
  | 'PARTIAL_MATERIAL'
  | 'PACKAGING_LIMIT'
  | 'CRITICAL_SHORTAGE';

export interface ShiftQuantities {
  A: number;
  B: number;
  C: number;
}

export interface DailyShiftProductionPlanRow {
  id: string;
  miniFactory: string; // 'MF1' | 'MF2' | 'MF3' | 'MF4'
  divisionName: string; // e.g. 'EGR Assembly', 'Pumps Division'
  lineName: string; // e.g. 'Cooler', 'EMEGR -1', 'MODULE - 1', 'MODULE - 2'
  productNumber: string; // e.g. '7.09160.05.0'
  productName: string; // e.g. 'VECV 494 12v'
  productFamily: string; // e.g. 'VECV_494', 'TATA_3.3L'
  stdRoutingOperators: number; // e.g. 7
  altRoutingOperators: number; // e.g. 4
  stdOutputPerHr: number; // STD rout. per hr (e.g. 30, 19, 90, 60, 70)
  altOutputPerHr: number; // Alt. rout. per hr (e.g. 15, 7, 40, 33, 30, 35)
  stdPackSize: number; // Std Pack size (e.g. 48, 200, 180, 140, 165, 40, 80, 24, 45, 36)
  activeRoutingMode: 'STD' | 'ALT';
  defaultChangeoverMins: number;

  // Balance Production & Child Part Status
  monthlyTargetQty: number;
  cumulativeProducedQty: number;
  balanceProductionQty: number; // Remaining balance to produce
  childPartStatus: ChildPartAvailabilityStatus;
  maxBuildableByChildPart: number; // Max units supported by child parts/packaging
  bottleneckChildPart?: string;
  materialStatusRemarks: string; // e.g. "Till pkging available.", "Complete 400 pcs", "Till material available."

  // Multi-Day Shift Plan (Date ISO -> Shift A, B, C)
  dayShifts: Record<string, ShiftQuantities>;
  suggestedDayShifts: Record<string, ShiftQuantities>;
  isOverriddenByPlanner?: boolean;
  overrideNotes?: string;
}

export type ProductionDeviationCode =
  | ''
  | 'DEV-MAT'
  | 'DEV-PKG'
  | 'DEV-CO'
  | 'DEV-MC'
  | 'DEV-QUAL'
  | 'DEV-MAN'
  | 'DEV-POW'
  | 'DEV-PLAN';

export interface ProductionDeviationCodeDef {
  code: ProductionDeviationCode;
  label: string;
  category: string;
  description: string;
}

export const PRODUCTION_DEVIATION_CODES: ProductionDeviationCodeDef[] = [
  {
    code: 'DEV-MAT',
    label: 'DEV-MAT: Child Part / RM Shortage',
    category: 'Material',
    description: 'Line stopped or short-run due to child part / raw material stockout'
  },
  {
    code: 'DEV-PKG',
    label: 'DEV-PKG: Packaging / Bin Shortage',
    category: 'Packaging',
    description: 'Standard / export packaging boxes, trays, or VCI bags unavailable'
  },
  {
    code: 'DEV-CO',
    label: 'DEV-CO: Excess Changeover / Setup Time',
    category: 'Changeover',
    description: 'Model/fixture changeover exceeded standard matrix minutes'
  },
  {
    code: 'DEV-MC',
    label: 'DEV-MC: Machine / Tooling Breakdown',
    category: 'Equipment',
    description: 'Unplanned assembly station, leak tester, or torque spindle downtime'
  },
  {
    code: 'DEV-QUAL',
    label: 'DEV-QUAL: Quality Hold / First-Off Delay',
    category: 'Quality',
    description: 'Batch held by QA for dimensional, PCB, or pressure leak verification'
  },
  {
    code: 'DEV-MAN',
    label: 'DEV-MAN: Operator Absenteeism / Alt Routing',
    category: 'Manpower',
    description: 'Forced to run on Alternate Routing (4 operators) instead of Standard Routing (7)'
  },
  {
    code: 'DEV-POW',
    label: 'DEV-POW: Power / Air Utility Interruption',
    category: 'Utility',
    description: 'Plant pneumatic pressure drop or power fluctuation'
  },
  {
    code: 'DEV-PLAN',
    label: 'DEV-PLAN: Customer Pull-In / Priority Override',
    category: 'Planning',
    description: 'Planner switched line priority for urgent OEM dispatch pull-in'
  }
];

export interface ProductionPlanVsActualItem {
  id: string;
  miniFactory: string;
  lineName: string;
  productNumber: string;
  productName: string;
  planDate: string; // e.g. '2026-11-06'
  plannedShiftA: number;
  plannedShiftB: number;
  plannedShiftC: number;
  totalPlannedQty: number;
  sapActualShiftA: number;
  sapActualShiftB: number;
  sapActualShiftC: number;
  sapActualTotalQty: number; // Synced from SAP MB51 (Mvt 101) or uploaded SAP report
  sapMaterialDocNo?: string;
  deviationCode: ProductionDeviationCode;
  deviationRemark: string;
  correctiveAction?: string;
  loggedBy?: string;
  updatedAt?: string;
}

// ============================================================================
// 10. PALLET SIZE MASTER, SALES PRICE MASTER & DAILY DISPATCH PLAN (VL10)
// ============================================================================

export type IncoTermCode = 'EXW' | 'DDP' | 'CIF' | 'FCA' | 'FOB';

export type DispatchDeviationCode =
  | 'DSP-00' // On Track / 100% OTIF
  | 'DSP-01' // Production Shortfall (MF50 Shift Target Miss)
  | 'DSP-02' // Child Part RM/PM or Packaging Shortage
  | 'DSP-03' // Pre-Dispatch Quality / PDI Hold
  | 'DSP-04' // Logistics / Milk-Run Truck Placement Delay
  | 'DSP-05' // Returnable PP Bin / Pallet Non-Availability
  | 'DSP-06' // Customer Schedule Hold / ASN Quota Cap
  | 'DSP-07' // Commercial PO Price / Billing Block (VK11)
  | 'DSP-08'; // Export Container / Customs Cut-Off Rescheduled

export interface DispatchDeviationCodeDefinition {
  code: DispatchDeviationCode;
  label: string;
  category: 'On Track' | 'Production' | 'Material' | 'Quality' | 'Logistics' | 'Packaging' | 'Customer' | 'Commercial';
  description: string;
  ownerDept: string;
}

export const DISPATCH_DEVIATION_CODE_MASTER: DispatchDeviationCodeDefinition[] = [
  {
    code: 'DSP-00',
    label: 'On Track (100% OTIF)',
    category: 'On Track',
    description: 'Dispatch executed as per daily plan with zero shortfall',
    ownerDept: 'Logistics / PPC'
  },
  {
    code: 'DSP-01',
    label: 'Shopfloor Production Shortfall',
    category: 'Production',
    description: 'Assembly line output lower than MF50 shift target (downtime / changeover loss)',
    ownerDept: 'Production (MF1–MF4)'
  },
  {
    code: 'DSP-02',
    label: 'Child Part RM/PM Shortage',
    category: 'Material',
    description: 'Critical child component or corrugated box shortage restricted FG build',
    ownerDept: 'Supply Planning / Purchase'
  },
  {
    code: 'DSP-03',
    label: 'PDI Quality Hold / Containment',
    category: 'Quality',
    description: 'Lot held for Pre-Dispatch Inspection (PDI) or GP-12 containment firewall check',
    ownerDept: 'Quality Assurance (QA)'
  },
  {
    code: 'DSP-04',
    label: 'Transporter / Milk-Run Truck Delay',
    category: 'Logistics',
    description: 'Dedicated milk-run vehicle delayed at gate or insufficient truck volumetric capacity',
    ownerDept: 'Outbound Logistics'
  },
  {
    code: 'DSP-05',
    label: 'Returnable Bin / Pallet Shortage',
    category: 'Packaging',
    description: 'Empty returnable PP bins or pallets not returned from OEM customer plant',
    ownerDept: 'Sales Logistics / Customer'
  },
  {
    code: 'DSP-06',
    label: 'Customer ASN / Schedule Pullback',
    category: 'Customer',
    description: 'OEM customer portal ASN window capped or schedule deferred to next day',
    ownerDept: 'Demand Planner / Marketing'
  },
  {
    code: 'DSP-07',
    label: 'PO Price / Commercial Billing Block',
    category: 'Commercial',
    description: 'Customer PO price amendment pending in VK11 / invoice generation blocked',
    ownerDept: 'Commercial / Finance'
  },
  {
    code: 'DSP-08',
    label: 'Export Vessel / Container Cut-Off',
    category: 'Logistics',
    description: 'Export sea-worthy container stuffing rescheduled for next vessel cut-off',
    ownerDept: 'EXIM / Logistics'
  }
];

export interface PalletSizeMasterItem {
  id: string;
  partNumber: string; // FG Part # e.g. '7.11861.21.0'
  productName: string; // e.g. 'VOP 3D15'
  customerName: string; // e.g. 'MAHINDRA'
  deliveryLocation: string; // e.g. 'Chakan', 'Ranjangaon', 'Sanand', 'Chennai'
  miniFactory: string; // 'MF1' | 'MF2' | 'MF3' | 'MF4'
  palletQty: number; // Plt Qty (pcs per full pallet, e.g. 40, 200, 48, 320, 90)
  stdBinQty: number; // Standard bin/box quantity (e.g. 10, 20, 12, 15)
  boxesPerPallet: number; // palletQty / stdBinQty
  palletType: 'RETURNABLE_PP' | 'WOODEN_EURO' | 'EXPORT_SEA_WORTHY' | 'CORRUGATED_PALLET';
  uom: string; // 'PC'
  updatedAt?: string;
}

export interface SalesPriceMasterItem {
  id: string;
  partNumber: string; // FG Part # e.g. '7.11861.21.0'
  productName: string; // e.g. 'VOP 3D15'
  customerName: string; // e.g. 'MAHINDRA'
  deliveryLocation: string; // e.g. 'Chakan'
  miniFactory: string; // 'MF1' | 'MF2' | 'MF3' | 'MF4'
  salesPriceINR: number; // Unit Sales Price in INR (e.g. 2745, 3263, 1698, 3543)
  currency: 'INR' | 'EUR' | 'USD';
  incoTerm: IncoTermCode; // e.g. 'EXW', 'DDP'
  effectiveFrom: string; // YYYY-MM-DD
  remarks?: string;
  updatedAt?: string;
}

export interface DailyDispatchPlanRow {
  id: string;
  miniFactory: string; // 'MF1' | 'MF2' | 'MF3' | 'MF4'
  productName: string; // e.g. 'VOP 3D15'
  customerName: string; // e.g. 'MAHINDRA'
  deliveryLocation: string; // e.g. 'Chakan'
  partNumber: string; // e.g. '7.11861.21.0'
  salesPriceINR: number; // From Sales Price Master
  incoTerm: IncoTermCode; // From Sales Price Master ('EXW' | 'DDP' | ...)
  monthlyPlanQty: number; // Monthly PIR Plan (from MD61)
  dispatchTillDateQty: number; // Dispatched till date (from MB51 Mvt 601)
  balanceToDispatchQty: number; // max(0, monthlyPlanQty - dispatchTillDateQty)
  sapStockQty: number | null; // Current FG Unrestricted Stock in MB52
  todayProductionPlanQty: number; // Planned production on selected date from MF50 (Shift A+B+C)
  palletQty: number; // From Pallet Size Master (Plt Qty)
  autoSuggestedDispatchQty: number; // Auto-generated dispatch qty for the date
  plannedDispatchQty: number; // Planner's active dispatch plan for the date (overwritable by Demand Planner)
  actualDispatchQty: number; // Actual MB51 601 dispatch on that date
  deviationCode?: DispatchDeviationCode; // Structured deviation reason code (DSP-00..DSP-08)
  deviationReason?: string; // Detailed reason for Plan vs Actual or Asking Rate deviation
  correctiveAction?: string; // Recovery / expedite action plan
  remarks: string; // Planner remark / comment column
  isOverriddenByPlanner?: boolean;
}




