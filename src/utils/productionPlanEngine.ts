import {
  DailyShiftProductionPlanRow,
  ChangeoverMatrixItem,
  ProductionPlanVsActualItem,
  BOMItem,
  StockReportItem,
  MB51TransactionItem,
  MonthlyPlanItem,
  VendorDeliverySchedule,
  ShiftQuantities
} from '../types';

export interface PlanDateColumn {
  dateISO: string; // e.g. '2026-11-06'
  displayDate: string; // e.g. '6-Nov-26'
  dayShort: string; // e.g. 'Fri'
  planHorizonType?: 'FIRM' | 'TENTATIVE'; // Day 1 = FIRM, Day 2 & Day 3 = TENTATIVE
  horizonLabel?: string; // e.g. '1-Day Firm Plan' | 'Tentative (+1)' | 'Tentative (+2)'
}

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

const DAY_SHORT_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Generates a 3-Day Rolling Production Plan Horizon from any selected start date:
 * - Day 1: 1-Day Firm Plan (FIRM)
 * - Day 2: Tentative Plan Day +1 (TENTATIVE)
 * - Day 3: Tentative Plan Day +2 (TENTATIVE)
 */
export function buildOneFirmTwoTentativeDates(
  firmStartDateISO: string,
  includeSunday: boolean = false
): PlanDateColumn[] {
  const parts = firmStartDateISO.split('-').map(Number);
  const baseDate =
    parts.length === 3 && !isNaN(parts[0])
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date(2026, 10, 6);

  const columns: PlanDateColumn[] = [];
  const cursor = new Date(baseDate);

  while (columns.length < 3) {
    const dayOfWeek = cursor.getDay();
    if (dayOfWeek !== 0 || includeSunday || columns.length === 0) {
      const yyyy = cursor.getFullYear();
      const mm = String(cursor.getMonth() + 1).padStart(2, '0');
      const dd = String(cursor.getDate()).padStart(2, '0');
      const dateISO = `${yyyy}-${mm}-${dd}`;
      const displayDate = `${cursor.getDate()}-${MONTH_SHORT_NAMES[cursor.getMonth()]}-${String(
        yyyy
      ).slice(-2)}`;
      const dayShort = DAY_SHORT_NAMES[dayOfWeek];
      const idx = columns.length;

      columns.push({
        dateISO,
        displayDate,
        dayShort,
        planHorizonType: idx === 0 ? 'FIRM' : 'TENTATIVE',
        horizonLabel:
          idx === 0
            ? 'Day 1 · Firm Plan'
            : idx === 1
            ? 'Day 2 · Tentative (+1)'
            : 'Day 3 · Tentative (+2)'
      });
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return columns;
}

export const DEFAULT_PLAN_DATES: PlanDateColumn[] = [
  {
    dateISO: '2026-11-06',
    displayDate: '6-Nov-26',
    dayShort: 'Fri',
    planHorizonType: 'FIRM',
    horizonLabel: 'Day 1 · Firm Plan'
  },
  {
    dateISO: '2026-11-07',
    displayDate: '7-Nov-26',
    dayShort: 'Sat',
    planHorizonType: 'TENTATIVE',
    horizonLabel: 'Day 2 · Tentative (+1)'
  },
  {
    dateISO: '2026-11-09',
    displayDate: '9-Nov-26',
    dayShort: 'Mon',
    planHorizonType: 'TENTATIVE',
    horizonLabel: 'Day 3 · Tentative (+2)'
  }
];

export const MINI_FACTORY_META: Record<
  string,
  {
    code: string;
    name: string;
    division: string;
    docNo: string;
    revNo: string;
    revDate: string;
    planTime: string;
  }
> = {
  MF1: {
    code: 'MF1',
    name: 'PRODUCTION PLAN - MF1',
    division: 'Pumps Division (Vacuum & Oil Pumps)',
    docNo: 'FF/LOG/001-MF1',
    revNo: '02',
    revDate: '11.02.2020',
    planTime: '2.30 PM - Every working day'
  },
  MF2: {
    code: 'MF2',
    name: 'PRODUCTION PLAN - MF2',
    division: 'EGR Assembly',
    docNo: 'FF/LOG/001',
    revNo: '01',
    revDate: '11.02.2020',
    planTime: '2.30 PM - Every working day'
  },
  MF3: {
    code: 'MF3',
    name: 'PRODUCTION PLAN - MF3',
    division: 'Throttle Body & Valves Assembly',
    docNo: 'FF/LOG/001-MF3',
    revNo: '01',
    revDate: '11.02.2020',
    planTime: '2.30 PM - Every working day'
  },
  MF4: {
    code: 'MF4',
    name: 'PRODUCTION PLAN - MF4',
    division: 'Turbo Actuators & Solenoids',
    docNo: 'FF/LOG/001-MF4',
    revNo: '01',
    revDate: '11.02.2020',
    planTime: '2.30 PM - Every working day'
  }
};

// ============================================================================
// 1. INITIAL CHANGEOVER MATRIX MASTER DATA (MF1, MF2, MF3, MF4)
// ============================================================================
export const INITIAL_CHANGEOVER_MATRIX: ChangeoverMatrixItem[] = [
  // --- MF2: Cooler Line ---
  {
    id: 'co-mf2-01',
    miniFactory: 'MF2',
    lineName: 'Cooler',
    fromProductNumber: '7.09160.05.0',
    fromProductName: 'VECV 494 12v',
    toProductNumber: '7.09160.06.0',
    toProductName: 'VECV 494 24v',
    changeoverTimeMins: 10,
    setupCategory: 'MINOR_VARIANT',
    remarks: '12V to 24V harness & actuator swap only'
  },
  {
    id: 'co-mf2-02',
    miniFactory: 'MF2',
    lineName: 'Cooler',
    fromProductNumber: '7.09160.06.0',
    fromProductName: 'VECV 494 24v',
    toProductNumber: '7.08234.20.0',
    toProductName: 'VECV E483',
    changeoverTimeMins: 20,
    setupCategory: 'SAME_FAMILY',
    remarks: 'Cooler core fixture & leak test adapter change'
  },
  {
    id: 'co-mf2-03',
    miniFactory: 'MF2',
    lineName: 'Cooler',
    fromProductNumber: '7.08234.20.0',
    fromProductName: 'VECV E483',
    toProductNumber: '7.08234.12.0',
    toProductName: 'VECV 474 12v',
    changeoverTimeMins: 15,
    setupCategory: 'SAME_FAMILY',
    remarks: 'Same cooler housing family; bracket torque program switch'
  },
  {
    id: 'co-mf2-04',
    miniFactory: 'MF2',
    lineName: 'Cooler',
    fromProductNumber: '7.08234.12.0',
    fromProductName: 'VECV 474 12v',
    toProductNumber: '7.08234.16.0',
    toProductName: 'VECV 366 Cooler(New)',
    changeoverTimeMins: 25,
    setupCategory: 'SAME_FAMILY',
    remarks: 'New 366 core jig & pneumatic clamp adjustment'
  },

  // --- MF2: EMEGR -1 Line ---
  {
    id: 'co-mf2-05',
    miniFactory: 'MF2',
    lineName: 'EMEGR -1',
    fromProductNumber: '7.02349.20.0',
    fromProductName: 'TATA 3.3 L',
    toProductNumber: '7.02349.22.0',
    toProductName: 'TATA 3.3 L Red PCB',
    changeoverTimeMins: 10,
    setupCategory: 'MINOR_VARIANT',
    remarks: 'PCB sub-assembly feeder swap (Standard to Red PCB)'
  },
  {
    id: 'co-mf2-06',
    miniFactory: 'MF2',
    lineName: 'EMEGR -1',
    fromProductNumber: '7.02349.22.0',
    fromProductName: 'TATA 3.3 L Red PCB',
    toProductNumber: '7.05000.01.0',
    toProductName: 'EGR VALVE BS4',
    changeoverTimeMins: 20,
    setupCategory: 'SAME_FAMILY',
    remarks: 'BS4 valve seat & spring calibration change'
  },
  {
    id: 'co-mf2-07',
    miniFactory: 'MF2',
    lineName: 'EMEGR -1',
    fromProductNumber: '7.02349.20.0',
    fromProductName: 'TATA 3.3 L',
    toProductNumber: '7.02349.10.0',
    toProductName: 'TATA 3 Ltr BS4',
    changeoverTimeMins: 12,
    setupCategory: 'MINOR_VARIANT',
    remarks: 'Same TATA 3L family; flash program selection'
  },
  {
    id: 'co-mf2-08',
    miniFactory: 'MF2',
    lineName: 'EMEGR -1',
    fromProductNumber: '7.02349.10.0',
    fromProductName: 'TATA 3 Ltr BS4',
    toProductNumber: '7.06489.04.0',
    toProductName: 'AL 24 V',
    changeoverTimeMins: 25,
    setupCategory: 'SAME_FAMILY',
    remarks: 'TATA to Ashok Leyland 24V test rig voltage & connector change'
  },
  {
    id: 'co-mf2-09',
    miniFactory: 'MF2',
    lineName: 'EMEGR -1',
    fromProductNumber: '7.06489.04.0',
    fromProductName: 'AL 24 V',
    toProductNumber: '7.06978.08.0',
    toProductName: 'AL H series',
    changeoverTimeMins: 35,
    setupCategory: 'MAJOR_FIXTURE',
    remarks: 'Rate shift 90/hr -> 60/hr; H-Series fixture & bend tube pallet change'
  },
  {
    id: 'co-mf2-10',
    miniFactory: 'MF2',
    lineName: 'EMEGR -1',
    fromProductNumber: '7.06978.08.0',
    fromProductName: 'AL H series',
    toProductNumber: '7.12768.03.0',
    toProductName: 'Hot EGR 12v',
    changeoverTimeMins: 20,
    setupCategory: 'SAME_FAMILY',
    remarks: '12V Hot EGR calibration & high-temp seal station setup'
  },
  {
    id: 'co-mf2-11',
    miniFactory: 'MF2',
    lineName: 'EMEGR -1',
    fromProductNumber: '7.12768.03.0',
    fromProductName: 'Hot EGR 12v',
    toProductNumber: '7.08233.00.0',
    toProductName: 'VECV 474',
    changeoverTimeMins: 25,
    setupCategory: 'SAME_FAMILY',
    remarks: 'VECV 474 valve body & connector changeover'
  },
  {
    id: 'co-mf2-12',
    miniFactory: 'MF2',
    lineName: 'EMEGR -1',
    fromProductNumber: '7.06978.08.0',
    fromProductName: 'AL H series',
    toProductNumber: '7.02350.40.0',
    toProductName: '5L (Red pcb)',
    changeoverTimeMins: 20,
    setupCategory: 'SAME_FAMILY',
    remarks: '5L Red PCB program & housing adapter swap'
  },

  // --- MF2: MODULE - 1 Line ---
  {
    id: 'co-mf2-13',
    miniFactory: 'MF2',
    lineName: 'MODULE - 1',
    fromProductNumber: '7.08204.11.0',
    fromProductName: 'TATA 2.2 L W/O cooler',
    toProductNumber: '7.08041.05.0',
    toProductName: 'TATA 1.5 PV',
    changeoverTimeMins: 20,
    setupCategory: 'SAME_FAMILY',
    remarks: 'TATA 2.2L to 1.5L PV manifold & leak test plate swap'
  },
  {
    id: 'co-mf2-14',
    miniFactory: 'MF2',
    lineName: 'MODULE - 1',
    fromProductNumber: '7.08204.11.0',
    fromProductName: 'TATA 2.2 L W/O cooler',
    toProductNumber: '7.08204.03.0',
    toProductName: 'TATA 2.2 L',
    changeoverTimeMins: 15,
    setupCategory: 'MINOR_VARIANT',
    remarks: 'Enable cooler sub-assembly marriage station on TATA 2.2L'
  },
  {
    id: 'co-mf2-15',
    miniFactory: 'MF2',
    lineName: 'MODULE - 1',
    fromProductNumber: '7.08041.05.0',
    fromProductName: 'TATA 1.5 PV',
    toProductNumber: '7.06226.11.0',
    toProductName: 'Panther EGR Module T6',
    changeoverTimeMins: 40,
    setupCategory: 'MAJOR_FIXTURE',
    remarks: 'Full fixture changeover to Ford/Panther T6 export module (70/hr routing)'
  },

  // --- MF2: MODULE - 2 Line ---
  {
    id: 'co-mf2-16',
    miniFactory: 'MF2',
    lineName: 'MODULE - 2',
    fromProductNumber: '7.09429.02.0',
    fromProductName: 'Hyundai Module',
    toProductNumber: '7.14789.01.0',
    toProductName: '700 cc with Cooler Module',
    changeoverTimeMins: 30,
    setupCategory: 'MAJOR_FIXTURE',
    remarks: 'Hyundai Module (70/hr) to 700cc Cooler Module (60/hr) carrier & test rig change'
  },

  // --- MF1: Pumps Division Lines ---
  {
    id: 'co-mf1-01',
    miniFactory: 'MF1',
    lineName: 'Line-1',
    fromProductNumber: '7.11861.21.0',
    fromProductName: '3D 15',
    toProductNumber: '7.09629.01.0',
    toProductName: 'FAM-B',
    changeoverTimeMins: 30,
    setupCategory: 'MAJOR_FIXTURE',
    remarks: '3D 15 to FAM-B tandem pump rotor & leak test tooling swap'
  },
  {
    id: 'co-mf1-02',
    miniFactory: 'MF1',
    lineName: 'Line-1',
    fromProductNumber: '7.09629.01.0',
    fromProductName: 'FAM-B',
    toProductNumber: '7.08437.01.0',
    toProductName: 'BR10',
    changeoverTimeMins: 25,
    setupCategory: 'SAME_FAMILY',
    remarks: 'FAM-B to BR10 housing pallet & multi-spindle nutrunner switch'
  },
  {
    id: 'co-mf1-03',
    miniFactory: 'MF1',
    lineName: 'Line-2',
    fromProductNumber: '7.07469.05.0',
    fromProductName: 'Panther WP',
    toProductNumber: '7.06496.03.0',
    toProductName: 'Panther VP',
    changeoverTimeMins: 35,
    setupCategory: 'MAJOR_FIXTURE',
    remarks: 'Panther Water Pump to Vacuum Pump fixture & oil-seal press changeover'
  },
  {
    id: 'co-mf1-04',
    miniFactory: 'MF1',
    lineName: 'Line-3',
    fromProductNumber: '7.12148.00.0',
    fromProductName: 'Mahindra 4D 15',
    toProductNumber: '7.06806.04.0',
    toProductName: 'Mahindra E511',
    changeoverTimeMins: 20,
    setupCategory: 'SAME_FAMILY',
    remarks: 'Mahindra 4D15 to E511 oil pump gerotor & cover program change'
  },
  {
    id: 'co-mf1-05',
    miniFactory: 'MF1',
    lineName: 'Line-4',
    fromProductNumber: '7.05601.05.0',
    fromProductName: 'Mahindra VDOP_B100',
    toProductNumber: '7.09763.01.0',
    toProductName: 'TGDI VOP 1.5PV Tata',
    changeoverTimeMins: 30,
    setupCategory: 'MAJOR_FIXTURE',
    remarks: 'Mahindra VDOP to Tata TGDI variable oil pump solenoid & flow bench setup'
  },

  // --- MF3 & MF4 Lines ---
  {
    id: 'co-mf3-01',
    miniFactory: 'MF3',
    lineName: 'Line-7',
    fromProductNumber: '7.09910.04.0',
    fromProductName: 'EGR Cooler Module BS6.2',
    toProductNumber: '7.09945.01.0',
    toProductName: 'Throttle Body Assembly 52mm',
    changeoverTimeMins: 35,
    setupCategory: 'MAJOR_FIXTURE',
    remarks: 'BS6.2 Cooler Module to 52mm Throttle Body EOL test & platen swap'
  },
  {
    id: 'co-mf4-01',
    miniFactory: 'MF4',
    lineName: 'Line-9',
    fromProductNumber: '7.15210.01.0',
    fromProductName: 'Pneumatic Wastegate Actuator T15',
    toProductNumber: '7.15440.03.0',
    toProductName: 'Turbo Boost Control Solenoid 12V',
    changeoverTimeMins: 25,
    setupCategory: 'SAME_FAMILY',
    remarks: 'Actuator pressure calibration & solenoid coil test bench changeover'
  }
];

// ============================================================================
// 2. INITIAL DAILY SHIFT PRODUCTION PLAN ROWS (EXACT MATCH TO MF2 SHEET + MF1, MF3, MF4)
// ============================================================================
const RAW_INITIAL_DAILY_PRODUCTION_PLAN_ROWS: DailyShiftProductionPlanRow[] = [
  // ==========================================================================
  // MF2: EGR ASSEMBLY (Exact 22 rows from Rheinmetall FF/LOG/001 sheet)
  // ==========================================================================
  // --- Line: Cooler ---
  {
    id: 'pp-mf2-01',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'Cooler',
    productNumber: '7.09160.05.0',
    productName: 'VECV 494 12v',
    productFamily: 'VECV_494',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 30,
    altOutputPerHr: 15,
    stdPackSize: 48,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 15,
    monthlyTargetQty: 1200,
    cumulativeProducedQty: 1200,
    balanceProductionQty: 0,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 480,
    materialStatusRemarks: '',
    dayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    }
  },
  {
    id: 'pp-mf2-02',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'Cooler',
    productNumber: '7.09160.06.0',
    productName: 'VECV 494 24v',
    productFamily: 'VECV_494',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 30,
    altOutputPerHr: 15,
    stdPackSize: 48,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 10,
    monthlyTargetQty: 1400,
    cumulativeProducedQty: 1100,
    balanceProductionQty: 300,
    childPartStatus: 'PACKAGING_LIMIT',
    maxBuildableByChildPart: 150,
    bottleneckChildPart: 'PM-VECV-BOX48 (Returnable Bin / Corrugated Pack)',
    materialStatusRemarks: 'Till pkging available.',
    dayShifts: {
      '2026-11-06': { A: 0, B: 150, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 150, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    }
  },
  {
    id: 'pp-mf2-03',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'Cooler',
    productNumber: '7.08234.20.0',
    productName: 'VECV E483',
    productFamily: 'VECV_COOLER',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 19,
    altOutputPerHr: 7,
    stdPackSize: 48,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 20,
    monthlyTargetQty: 600,
    cumulativeProducedQty: 552,
    balanceProductionQty: 48,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 144,
    materialStatusRemarks: 'Complete 48 pcs',
    dayShifts: {
      '2026-11-06': { A: 0, B: 48, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 48, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    }
  },
  {
    id: 'pp-mf2-04',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'Cooler',
    productNumber: '7.08234.12.0',
    productName: 'VECV 474 12v',
    productFamily: 'VECV_COOLER',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 19,
    altOutputPerHr: 7,
    stdPackSize: 48,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 15,
    monthlyTargetQty: 2200,
    cumulativeProducedQty: 1620,
    balanceProductionQty: 580,
    childPartStatus: 'PARTIAL_MATERIAL',
    maxBuildableByChildPart: 444,
    bottleneckChildPart: 'RM-COOLER-CORE-474 (Stainless Fin Core)',
    materialStatusRemarks: 'Till material available.',
    dayShifts: {
      '2026-11-06': { A: 148, B: 0, C: 0 },
      '2026-11-07': { A: 148, B: 148, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 148, B: 0, C: 0 },
      '2026-11-07': { A: 148, B: 148, C: 0 }
    }
  },
  {
    id: 'pp-mf2-05',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'Cooler',
    productNumber: '7.08234.16.0',
    productName: 'VECV 366 Cooler(New)',
    productFamily: 'VECV_COOLER',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 19,
    altOutputPerHr: 7,
    stdPackSize: 48,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 25,
    monthlyTargetQty: 480,
    cumulativeProducedQty: 480,
    balanceProductionQty: 0,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 96,
    materialStatusRemarks: '',
    dayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    }
  },

  // --- Line: EMEGR -1 ---
  {
    id: 'pp-mf2-06',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'EMEGR -1',
    productNumber: '7.02349.20.0',
    productName: 'TATA 3.3 L',
    productFamily: 'TATA_3.3L',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 90,
    altOutputPerHr: 40,
    stdPackSize: 200,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 15,
    monthlyTargetQty: 4200,
    cumulativeProducedQty: 3440,
    balanceProductionQty: 760,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 800,
    materialStatusRemarks: 'Complete 400 pcs',
    dayShifts: {
      '2026-11-06': { A: 360, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 400, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 360, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 400, C: 0 }
    }
  },
  {
    id: 'pp-mf2-07',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'EMEGR -1',
    productNumber: '7.02349.22.0',
    productName: 'TATA 3.3 L Red PCB',
    productFamily: 'TATA_3.3L',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 90,
    altOutputPerHr: 40,
    stdPackSize: 200,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 10,
    monthlyTargetQty: 3600,
    cumulativeProducedQty: 3000,
    balanceProductionQty: 600,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 600,
    materialStatusRemarks: 'Complete 600 pcs',
    dayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 600, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 600, B: 0, C: 0 }
    }
  },
  {
    id: 'pp-mf2-08',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'EMEGR -1',
    productNumber: '7.05000.01.0',
    productName: 'EGR VALVE BS4',
    productFamily: 'TATA_BS4',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 90,
    altOutputPerHr: 40,
    stdPackSize: 180,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 20,
    monthlyTargetQty: 1800,
    cumulativeProducedQty: 1620,
    balanceProductionQty: 180,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 360,
    materialStatusRemarks: 'Complete 180 pcs',
    dayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 180, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 180, C: 0 }
    }
  },
  {
    id: 'pp-mf2-09',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'EMEGR -1',
    productNumber: '7.02349.10.0',
    productName: 'TATA 3 Ltr BS4',
    productFamily: 'TATA_BS4',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 90,
    altOutputPerHr: 40,
    stdPackSize: 180,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 12,
    monthlyTargetQty: 1440,
    cumulativeProducedQty: 1260,
    balanceProductionQty: 180,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 360,
    materialStatusRemarks: '',
    dayShifts: {
      '2026-11-06': { A: 180, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 180, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    }
  },
  {
    id: 'pp-mf2-10',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'EMEGR -1',
    productNumber: '7.06489.04.0',
    productName: 'AL 24 V',
    productFamily: 'AL_EGR',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 90,
    altOutputPerHr: 40,
    stdPackSize: 200,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 25,
    monthlyTargetQty: 1000,
    cumulativeProducedQty: 910,
    balanceProductionQty: 90,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 200,
    materialStatusRemarks: '',
    dayShifts: {
      '2026-11-06': { A: 90, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 90, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    }
  },
  {
    id: 'pp-mf2-11',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'EMEGR -1',
    productNumber: '7.06978.08.0',
    productName: 'AL H series',
    productFamily: 'AL_EGR',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 60,
    altOutputPerHr: 33,
    stdPackSize: 140,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 35,
    monthlyTargetQty: 2800,
    cumulativeProducedQty: 2240,
    balanceProductionQty: 560,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 560,
    materialStatusRemarks: 'Complete 280 pcs',
    dayShifts: {
      '2026-11-06': { A: 0, B: 280, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 280 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 280, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 280 }
    }
  },
  {
    id: 'pp-mf2-12',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'EMEGR -1',
    productNumber: '7.12768.03.0',
    productName: 'Hot EGR 12v',
    productFamily: 'HOT_EGR',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 60,
    altOutputPerHr: 33,
    stdPackSize: 165,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 20,
    monthlyTargetQty: 1980,
    cumulativeProducedQty: 1650,
    balanceProductionQty: 330,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 495,
    materialStatusRemarks: 'Complete 330 pcs',
    dayShifts: {
      '2026-11-06': { A: 0, B: 165, C: 165 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 165, C: 165 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    }
  },
  {
    id: 'pp-mf2-13',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'EMEGR -1',
    productNumber: '7.08233.00.0',
    productName: 'VECV 474',
    productFamily: 'VECV_EGR',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 60,
    altOutputPerHr: 33,
    stdPackSize: 120,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 25,
    monthlyTargetQty: 1500,
    cumulativeProducedQty: 1140,
    balanceProductionQty: 360,
    childPartStatus: 'PARTIAL_MATERIAL',
    maxBuildableByChildPart: 240,
    bottleneckChildPart: 'RM-VALVE-SHAFT-474 (Valve Spindle)',
    materialStatusRemarks: 'Till material available',
    dayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 240 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 240 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    }
  },
  {
    id: 'pp-mf2-14',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'EMEGR -1',
    productNumber: '7.02350.40.0',
    productName: '5L (Red pcb)',
    productFamily: 'TATA_5L',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 60,
    altOutputPerHr: 33,
    stdPackSize: 140,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 20,
    monthlyTargetQty: 1120,
    cumulativeProducedQty: 840,
    balanceProductionQty: 280,
    childPartStatus: 'PARTIAL_MATERIAL',
    maxBuildableByChildPart: 140,
    bottleneckChildPart: 'RM-PCB-RED-5L (Red PCB Sensor Board)',
    materialStatusRemarks: 'Till material available.',
    dayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 140 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 140 }
    }
  },
  {
    id: 'pp-mf2-15',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'EMEGR -1',
    productNumber: '7.06791.00.0',
    productName: 'AL N Series Bend tube',
    productFamily: 'AL_EGR',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 60,
    altOutputPerHr: 33,
    stdPackSize: 120,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 20,
    monthlyTargetQty: 960,
    cumulativeProducedQty: 960,
    balanceProductionQty: 0,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 240,
    materialStatusRemarks: '',
    dayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    }
  },

  // --- Line: MODULE - 1 ---
  {
    id: 'pp-mf2-16',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'MODULE - 1',
    productNumber: '4.00987.00.0',
    productName: 'DV6 Mixing Chamber Assly',
    productFamily: 'DV6_MOD',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 60,
    altOutputPerHr: 30,
    stdPackSize: 40,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 25,
    monthlyTargetQty: 800,
    cumulativeProducedQty: 800,
    balanceProductionQty: 0,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 200,
    materialStatusRemarks: '',
    dayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    }
  },
  {
    id: 'pp-mf2-17',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'MODULE - 1',
    productNumber: '7.08204.03.0',
    productName: 'TATA 2.2 L',
    productFamily: 'TATA_2.2L',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 60,
    altOutputPerHr: 30,
    stdPackSize: 40,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 15,
    monthlyTargetQty: 3200,
    cumulativeProducedQty: 2450,
    balanceProductionQty: 750,
    childPartStatus: 'PARTIAL_MATERIAL',
    maxBuildableByChildPart: 630,
    bottleneckChildPart: 'RM-BYPASS-FLAP-22L (Bypass Flap Casting)',
    materialStatusRemarks: 'Till material available',
    dayShifts: {
      '2026-11-06': { A: 0, B: 240, C: 390 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 240, C: 390 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    }
  },
  {
    id: 'pp-mf2-18',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'MODULE - 1',
    productNumber: '7.08204.11.0',
    productName: 'TATA 2.2 L W/O cooler',
    productFamily: 'TATA_2.2L',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 60,
    altOutputPerHr: 30,
    stdPackSize: 80,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 15,
    monthlyTargetQty: 2400,
    cumulativeProducedQty: 1840,
    balanceProductionQty: 560,
    childPartStatus: 'PARTIAL_MATERIAL',
    maxBuildableByChildPart: 480,
    bottleneckChildPart: 'RM-MANIFOLD-22L (Intake Housing)',
    materialStatusRemarks: 'Till material available',
    dayShifts: {
      '2026-11-06': { A: 180, B: 180, C: 0 },
      '2026-11-07': { A: 120, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 180, B: 180, C: 0 },
      '2026-11-07': { A: 120, B: 0, C: 0 }
    }
  },
  {
    id: 'pp-mf2-19',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'MODULE - 1',
    productNumber: '7.08041.05.0',
    productName: 'TATA 1.5 PV',
    productFamily: 'TATA_1.5PV',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 60,
    altOutputPerHr: 30,
    stdPackSize: 24,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 20,
    monthlyTargetQty: 2100,
    cumulativeProducedQty: 1620,
    balanceProductionQty: 480,
    childPartStatus: 'PARTIAL_MATERIAL',
    maxBuildableByChildPart: 420,
    bottleneckChildPart: 'RM-GASKET-15PV (MLS Bead Gasket)',
    materialStatusRemarks: 'Till material available.',
    dayShifts: {
      '2026-11-06': { A: 120, B: 0, C: 0 },
      '2026-11-07': { A: 300, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 120, B: 0, C: 0 },
      '2026-11-07': { A: 300, B: 0, C: 0 }
    }
  },
  {
    id: 'pp-mf2-20',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'MODULE - 1',
    productNumber: '7.06226.11.0',
    productName: 'Panther EGR Module T6',
    productFamily: 'PANTHER_T6',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 70,
    altOutputPerHr: 35,
    stdPackSize: 45,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 40,
    monthlyTargetQty: 4500,
    cumulativeProducedQty: 3499,
    balanceProductionQty: 1001,
    childPartStatus: 'PACKAGING_LIMIT',
    maxBuildableByChildPart: 1001,
    bottleneckChildPart: 'PM-EXP-T6-PALLET (Export Sea-Worthy Pallet Box)',
    materialStatusRemarks: '400 pcs in export pkging',
    dayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 546, C: 455 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 546, C: 455 }
    }
  },

  // --- Line: MODULE - 2 ---
  {
    id: 'pp-mf2-21',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'MODULE - 2',
    productNumber: '7.09429.02.0',
    productName: 'Hyundai Module',
    productFamily: 'HYUNDAI_MOD',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 70,
    altOutputPerHr: 35,
    stdPackSize: 36,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 25,
    monthlyTargetQty: 12000,
    cumulativeProducedQty: 9417,
    balanceProductionQty: 2583,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 2800,
    materialStatusRemarks: '',
    dayShifts: {
      '2026-11-06': { A: 546, B: 210, C: 280 },
      '2026-11-07': { A: 546, B: 546, C: 455 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 546, B: 210, C: 280 },
      '2026-11-07': { A: 546, B: 546, C: 455 }
    }
  },
  {
    id: 'pp-mf2-22',
    miniFactory: 'MF2',
    divisionName: 'EGR Assembly',
    lineName: 'MODULE - 2',
    productNumber: '7.14789.01.0',
    productName: '700 cc with Cooler Module',
    productFamily: '700CC_MOD',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 60,
    altOutputPerHr: 30,
    stdPackSize: 180,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 30,
    monthlyTargetQty: 2400,
    cumulativeProducedQty: 2040,
    balanceProductionQty: 360,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 540,
    materialStatusRemarks: '',
    dayShifts: {
      '2026-11-06': { A: 0, B: 240, C: 120 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 240, C: 120 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    }
  },

  // ==========================================================================
  // MF1: PUMPS DIVISION (Vacuum Pumps & Oil Pumps)
  // ==========================================================================
  {
    id: 'pp-mf1-01',
    miniFactory: 'MF1',
    divisionName: 'Pumps Division',
    lineName: 'Line-1',
    productNumber: '7.11861.21.0',
    productName: '3D 15 Vacuum Pump',
    productFamily: 'PUMP_3D15',
    stdRoutingOperators: 6,
    altRoutingOperators: 4,
    stdOutputPerHr: 60,
    altOutputPerHr: 36,
    stdPackSize: 48,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 25,
    monthlyTargetQty: 9500,
    cumulativeProducedQty: 3985,
    balanceProductionQty: 5515,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 2400,
    materialStatusRemarks: 'Complete 1440 pcs',
    dayShifts: {
      '2026-11-06': { A: 432, B: 432, C: 288 },
      '2026-11-07': { A: 288, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 432, B: 432, C: 288 },
      '2026-11-07': { A: 288, B: 0, C: 0 }
    }
  },
  {
    id: 'pp-mf1-02',
    miniFactory: 'MF1',
    divisionName: 'Pumps Division',
    lineName: 'Line-1',
    productNumber: '7.09629.01.0',
    productName: 'FAM B Tandem Vacuum Pump',
    productFamily: 'PUMP_FAMB',
    stdRoutingOperators: 6,
    altRoutingOperators: 4,
    stdOutputPerHr: 55,
    altOutputPerHr: 32,
    stdPackSize: 32,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 30,
    monthlyTargetQty: 8000,
    cumulativeProducedQty: 4946,
    balanceProductionQty: 3054,
    childPartStatus: 'PARTIAL_MATERIAL',
    maxBuildableByChildPart: 1120,
    bottleneckChildPart: '300105 (Torx Flange Bolt M6x30)',
    materialStatusRemarks: 'Till material available.',
    dayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 96 },
      '2026-11-07': { A: 96, B: 384, C: 384 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 96 },
      '2026-11-07': { A: 96, B: 384, C: 384 }
    }
  },
  {
    id: 'pp-mf1-03',
    miniFactory: 'MF1',
    divisionName: 'Pumps Division',
    lineName: 'Line-2',
    productNumber: '7.06496.03.0',
    productName: 'Vacuum Pump Panther 2.0L',
    productFamily: 'PANTHER_PUMP',
    stdRoutingOperators: 5,
    altRoutingOperators: 3,
    stdOutputPerHr: 40,
    altOutputPerHr: 24,
    stdPackSize: 16,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 35,
    monthlyTargetQty: 10000,
    cumulativeProducedQty: 6877,
    balanceProductionQty: 3123,
    childPartStatus: 'PARTIAL_MATERIAL',
    maxBuildableByChildPart: 1050,
    bottleneckChildPart: '100202 (Precision Rotor Assembly 40mm)',
    materialStatusRemarks: 'Till Rotor 100202 air-freight lot available',
    dayShifts: {
      '2026-11-06': { A: 288, B: 288, C: 288 },
      '2026-11-07': { A: 176, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 288, B: 288, C: 288 },
      '2026-11-07': { A: 176, B: 0, C: 0 }
    }
  },
  {
    id: 'pp-mf1-04',
    miniFactory: 'MF1',
    divisionName: 'Pumps Division',
    lineName: 'Line-3',
    productNumber: '7.12148.00.0',
    productName: 'Mahindra 4D 15 Oil Pump',
    productFamily: 'MAHINDRA_OIL',
    stdRoutingOperators: 6,
    altRoutingOperators: 4,
    stdOutputPerHr: 48,
    altOutputPerHr: 28,
    stdPackSize: 36,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 20,
    monthlyTargetQty: 11000,
    cumulativeProducedQty: 5382,
    balanceProductionQty: 5618,
    childPartStatus: 'PARTIAL_MATERIAL',
    maxBuildableByChildPart: 1400,
    bottleneckChildPart: '100401 (Cast Iron Oil Pump Body 4D15)',
    materialStatusRemarks: 'Till casting batch available',
    dayShifts: {
      '2026-11-06': { A: 324, B: 324, C: 324 },
      '2026-11-07': { A: 324, B: 108, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 324, B: 324, C: 324 },
      '2026-11-07': { A: 324, B: 108, C: 0 }
    }
  },
  {
    id: 'pp-mf1-05',
    miniFactory: 'MF1',
    divisionName: 'Pumps Division',
    lineName: 'Line-3',
    productNumber: '7.06806.04.0',
    productName: 'Mahindra E511 Oil Pump',
    productFamily: 'MAHINDRA_OIL',
    stdRoutingOperators: 6,
    altRoutingOperators: 4,
    stdOutputPerHr: 48,
    altOutputPerHr: 28,
    stdPackSize: 36,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 20,
    monthlyTargetQty: 6500,
    cumulativeProducedQty: 3447,
    balanceProductionQty: 3053,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 1800,
    materialStatusRemarks: 'Complete 540 pcs after 4D15 changeover',
    dayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 216, C: 324 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 0, B: 216, C: 324 }
    }
  },

  // ==========================================================================
  // MF3: THROTTLE BODY & VALVES ASSEMBLY
  // ==========================================================================
  {
    id: 'pp-mf3-01',
    miniFactory: 'MF3',
    divisionName: 'Throttle & Valves Assembly',
    lineName: 'Line-7',
    productNumber: '7.09910.04.0',
    productName: 'EGR Cooler Module BS6.2',
    productFamily: 'BS62_COOLER',
    stdRoutingOperators: 7,
    altRoutingOperators: 4,
    stdOutputPerHr: 40,
    altOutputPerHr: 24,
    stdPackSize: 30,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 35,
    monthlyTargetQty: 7500,
    cumulativeProducedQty: 2880,
    balanceProductionQty: 4620,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 1500,
    materialStatusRemarks: 'Complete 840 pcs',
    dayShifts: {
      '2026-11-06': { A: 270, B: 270, C: 300 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 270, B: 270, C: 300 },
      '2026-11-07': { A: 0, B: 0, C: 0 }
    }
  },
  {
    id: 'pp-mf3-02',
    miniFactory: 'MF3',
    divisionName: 'Throttle & Valves Assembly',
    lineName: 'Line-7',
    productNumber: '7.09945.01.0',
    productName: 'Throttle Body Assembly 52mm',
    productFamily: 'THROTTLE_52',
    stdRoutingOperators: 6,
    altRoutingOperators: 4,
    stdOutputPerHr: 65,
    altOutputPerHr: 38,
    stdPackSize: 50,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 35,
    monthlyTargetQty: 6800,
    cumulativeProducedQty: 3980,
    balanceProductionQty: 2820,
    childPartStatus: 'PARTIAL_MATERIAL',
    maxBuildableByChildPart: 1200,
    bottleneckChildPart: 'RM-TPS-SENSOR-09 (Hall-Effect TPS Sensor)',
    materialStatusRemarks: 'Till TPS sensor batch available',
    dayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 400, B: 450, C: 350 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 0, B: 0, C: 0 },
      '2026-11-07': { A: 400, B: 450, C: 350 }
    }
  },

  // ==========================================================================
  // MF4: TURBO & SOLENOID ACTUATORS
  // ==========================================================================
  {
    id: 'pp-mf4-01',
    miniFactory: 'MF4',
    divisionName: 'Turbo Actuators & Solenoids',
    lineName: 'Line-9',
    productNumber: '7.15210.01.0',
    productName: 'Pneumatic Wastegate Actuator T15',
    productFamily: 'ACTUATOR_T15',
    stdRoutingOperators: 5,
    altRoutingOperators: 3,
    stdOutputPerHr: 60,
    altOutputPerHr: 35,
    stdPackSize: 60,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 25,
    monthlyTargetQty: 9200,
    cumulativeProducedQty: 3520,
    balanceProductionQty: 5680,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 2400,
    materialStatusRemarks: 'Complete 1680 pcs',
    dayShifts: {
      '2026-11-06': { A: 420, B: 420, C: 420 },
      '2026-11-07': { A: 420, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 420, B: 420, C: 420 },
      '2026-11-07': { A: 420, B: 0, C: 0 }
    }
  },
  {
    id: 'pp-mf4-02',
    miniFactory: 'MF4',
    divisionName: 'Turbo Actuators & Solenoids',
    lineName: 'Line-10',
    productNumber: '7.15440.03.0',
    productName: 'Turbo Boost Control Solenoid 12V',
    productFamily: 'SOLENOID_12V',
    stdRoutingOperators: 4,
    altRoutingOperators: 2,
    stdOutputPerHr: 80,
    altOutputPerHr: 45,
    stdPackSize: 100,
    activeRoutingMode: 'STD',
    defaultChangeoverMins: 20,
    monthlyTargetQty: 8400,
    cumulativeProducedQty: 4980,
    balanceProductionQty: 3420,
    childPartStatus: 'COMPLETE_AVAILABLE',
    maxBuildableByChildPart: 2000,
    materialStatusRemarks: 'Complete 1500 pcs',
    dayShifts: {
      '2026-11-06': { A: 500, B: 500, C: 0 },
      '2026-11-07': { A: 500, B: 0, C: 0 }
    },
    suggestedDayShifts: {
      '2026-11-06': { A: 500, B: 500, C: 0 },
      '2026-11-07': { A: 500, B: 0, C: 0 }
    }
  }
];

export const INITIAL_DAILY_PRODUCTION_PLAN_ROWS: DailyShiftProductionPlanRow[] =
  RAW_INITIAL_DAILY_PRODUCTION_PLAN_ROWS.map((row) => {
    const d1 = row.dayShifts['2026-11-06'] || { A: 0, B: 0, C: 0 };
    const d2 = row.dayShifts['2026-11-07'] || { A: 0, B: 0, C: 0 };
    const plannedTwoDays = d1.A + d1.B + d1.C + d2.A + d2.B + d2.C;
    const remBal = Math.max(
      0,
      Math.min(row.balanceProductionQty, row.maxBuildableByChildPart) - plannedTwoDays
    );
    const maxPerShift = Math.floor(row.stdOutputPerHr * 7.5);
    const pack = row.stdPackSize || 1;
    let d3A = 0;
    let d3B = 0;
    if (remBal > 0) {
      d3A = Math.min(remBal, maxPerShift);
      if (pack > 1 && d3A >= pack && d3A < remBal) {
        d3A = Math.floor(d3A / pack) * pack;
      }
      const remAfterA = Math.max(0, remBal - d3A);
      if (remAfterA > 0) {
        d3B = Math.min(remAfterA, maxPerShift);
        if (pack > 1 && d3B >= pack && d3B < remAfterA) {
          d3B = Math.floor(d3B / pack) * pack;
        }
      }
    }
    const d3 = row.dayShifts['2026-11-09'] || { A: d3A, B: d3B, C: 0 };
    return {
      ...row,
      dayShifts: {
        ...row.dayShifts,
        '2026-11-09': d3
      },
      suggestedDayShifts: {
        ...row.suggestedDayShifts,
        '2026-11-09': { ...d3 }
      }
    };
  });

// ============================================================================
// 3. INITIAL PLAN VS ACTUAL (SAP MB51 REPORT) & DEVIATION LOGS
// ============================================================================
export const INITIAL_PRODUCTION_PLAN_VS_ACTUAL: ProductionPlanVsActualItem[] = [
  // MF2 - 6-Nov-26 (Fri)
  {
    id: 'pva-mf2-01',
    miniFactory: 'MF2',
    lineName: 'Cooler',
    productNumber: '7.08234.12.0',
    productName: 'VECV 474 12v',
    planDate: '2026-11-06',
    plannedShiftA: 148,
    plannedShiftB: 0,
    plannedShiftC: 0,
    totalPlannedQty: 148,
    sapActualShiftA: 148,
    sapActualShiftB: 0,
    sapActualShiftC: 0,
    sapActualTotalQty: 148,
    sapMaterialDocNo: '5001928101',
    deviationCode: '',
    deviationRemark: '100% achieved as per Shift A plan.',
    correctiveAction: 'None required',
    loggedBy: 'S. Kulkarni (MF2 Production Supervisor)',
    updatedAt: '06 Nov 2026, 03:15 PM'
  },
  {
    id: 'pva-mf2-02',
    miniFactory: 'MF2',
    lineName: 'Cooler',
    productNumber: '7.09160.06.0',
    productName: 'VECV 494 24v',
    planDate: '2026-11-06',
    plannedShiftA: 0,
    plannedShiftB: 150,
    plannedShiftC: 0,
    totalPlannedQty: 150,
    sapActualShiftA: 0,
    sapActualShiftB: 96,
    sapActualShiftC: 0,
    sapActualTotalQty: 96,
    sapMaterialDocNo: '5001928104',
    deviationCode: 'DEV-PKG',
    deviationRemark: 'Shortfall of 54 pcs in Shift B because only 2 pallets (96 pcs) of VECV returnable packaging bins were available.',
    correctiveAction: 'Expedited empty bin return truck from VECV Pithampur; balance 54 pcs scheduled for next day.',
    loggedBy: 'S. Kulkarni (MF2 Production Supervisor)',
    updatedAt: '06 Nov 2026, 10:40 PM'
  },
  {
    id: 'pva-mf2-03',
    miniFactory: 'MF2',
    lineName: 'Cooler',
    productNumber: '7.08234.20.0',
    productName: 'VECV E483',
    planDate: '2026-11-06',
    plannedShiftA: 0,
    plannedShiftB: 48,
    plannedShiftC: 0,
    totalPlannedQty: 48,
    sapActualShiftA: 0,
    sapActualShiftB: 48,
    sapActualShiftC: 0,
    sapActualTotalQty: 48,
    sapMaterialDocNo: '5001928109',
    deviationCode: '',
    deviationRemark: 'Completed 1 full pack of 48 pcs in Shift B after 20-min changeover.',
    correctiveAction: 'None required',
    loggedBy: 'S. Kulkarni (MF2 Production Supervisor)',
    updatedAt: '06 Nov 2026, 10:45 PM'
  },
  {
    id: 'pva-mf2-04',
    miniFactory: 'MF2',
    lineName: 'EMEGR -1',
    productNumber: '7.02349.20.0',
    productName: 'TATA 3.3 L',
    planDate: '2026-11-06',
    plannedShiftA: 360,
    plannedShiftB: 0,
    plannedShiftC: 0,
    totalPlannedQty: 360,
    sapActualShiftA: 360,
    sapActualShiftB: 0,
    sapActualShiftC: 0,
    sapActualTotalQty: 360,
    sapMaterialDocNo: '5001928115',
    deviationCode: '',
    deviationRemark: 'Shift A target achieved smoothly.',
    correctiveAction: 'None required',
    loggedBy: 'R. Deshmukh (EMEGR Line Lead)',
    updatedAt: '06 Nov 2026, 03:20 PM'
  },
  {
    id: 'pva-mf2-05',
    miniFactory: 'MF2',
    lineName: 'EMEGR -1',
    productNumber: '7.02349.10.0',
    productName: 'TATA 3 Ltr BS4',
    planDate: '2026-11-06',
    plannedShiftA: 180,
    plannedShiftB: 0,
    plannedShiftC: 0,
    totalPlannedQty: 180,
    sapActualShiftA: 180,
    sapActualShiftB: 0,
    sapActualShiftC: 0,
    sapActualTotalQty: 180,
    sapMaterialDocNo: '5001928118',
    deviationCode: '',
    deviationRemark: '180 pcs completed on time.',
    correctiveAction: 'None required',
    loggedBy: 'R. Deshmukh (EMEGR Line Lead)',
    updatedAt: '06 Nov 2026, 03:22 PM'
  },
  {
    id: 'pva-mf2-06',
    miniFactory: 'MF2',
    lineName: 'EMEGR -1',
    productNumber: '7.06489.04.0',
    productName: 'AL 24 V',
    planDate: '2026-11-06',
    plannedShiftA: 90,
    plannedShiftB: 0,
    plannedShiftC: 0,
    totalPlannedQty: 90,
    sapActualShiftA: 45,
    sapActualShiftB: 0,
    sapActualShiftC: 0,
    sapActualTotalQty: 45,
    sapMaterialDocNo: '5001928122',
    deviationCode: 'DEV-CO',
    deviationRemark: '3rd changeover in Shift A (TATA 3.3L -> TATA 3L BS4 -> AL 24V) took 42 mins instead of 25 mins due to 24V connector pin calibration.',
    correctiveAction: 'Pre-stage 24V test harness offline before Shift A changeover; recover 45 pcs in Saturday shift.',
    loggedBy: 'R. Deshmukh (EMEGR Line Lead)',
    updatedAt: '06 Nov 2026, 03:30 PM'
  },
  {
    id: 'pva-mf2-07',
    miniFactory: 'MF2',
    lineName: 'EMEGR -1',
    productNumber: '7.06978.08.0',
    productName: 'AL H series',
    planDate: '2026-11-06',
    plannedShiftA: 0,
    plannedShiftB: 280,
    plannedShiftC: 0,
    totalPlannedQty: 280,
    sapActualShiftA: 0,
    sapActualShiftB: 280,
    sapActualShiftC: 0,
    sapActualTotalQty: 280,
    sapMaterialDocNo: '5001928130',
    deviationCode: '',
    deviationRemark: '2 packs (280 pcs) booked in SAP MB51 Mvt 101.',
    correctiveAction: 'None required',
    loggedBy: 'R. Deshmukh (EMEGR Line Lead)',
    updatedAt: '06 Nov 2026, 11:00 PM'
  },
  {
    id: 'pva-mf2-08',
    miniFactory: 'MF2',
    lineName: 'EMEGR -1',
    productNumber: '7.12768.03.0',
    productName: 'Hot EGR 12v',
    planDate: '2026-11-06',
    plannedShiftA: 0,
    plannedShiftB: 165,
    plannedShiftC: 165,
    totalPlannedQty: 330,
    sapActualShiftA: 0,
    sapActualShiftB: 165,
    sapActualShiftC: 165,
    sapActualTotalQty: 330,
    sapMaterialDocNo: '5001928135',
    deviationCode: '',
    deviationRemark: '330 pcs completed across Shift B & C.',
    correctiveAction: 'None required',
    loggedBy: 'R. Deshmukh (EMEGR Line Lead)',
    updatedAt: '07 Nov 2026, 06:45 AM'
  },
  {
    id: 'pva-mf2-09',
    miniFactory: 'MF2',
    lineName: 'EMEGR -1',
    productNumber: '7.08233.00.0',
    productName: 'VECV 474',
    planDate: '2026-11-06',
    plannedShiftA: 0,
    plannedShiftB: 0,
    plannedShiftC: 240,
    totalPlannedQty: 240,
    sapActualShiftA: 0,
    sapActualShiftB: 0,
    sapActualShiftC: 180,
    sapActualTotalQty: 180,
    sapMaterialDocNo: '5001928141',
    deviationCode: 'DEV-MAT',
    deviationRemark: 'Line stopped after 180 pcs in Shift C due to child part RM-VALVE-SHAFT-474 stock exhaustion.',
    correctiveAction: 'Buyer escalated vendor dispatch for morning gate receipt.',
    loggedBy: 'R. Deshmukh (EMEGR Line Lead)',
    updatedAt: '07 Nov 2026, 06:50 AM'
  },
  {
    id: 'pva-mf2-10',
    miniFactory: 'MF2',
    lineName: 'MODULE - 1',
    productNumber: '7.08204.03.0',
    productName: 'TATA 2.2 L',
    planDate: '2026-11-06',
    plannedShiftA: 0,
    plannedShiftB: 240,
    plannedShiftC: 390,
    totalPlannedQty: 630,
    sapActualShiftA: 0,
    sapActualShiftB: 240,
    sapActualShiftC: 320,
    sapActualTotalQty: 560,
    sapMaterialDocNo: '5001928150',
    deviationCode: 'DEV-MC',
    deviationRemark: 'Shift C pneumatic leak-tester seal worn out caused 65 mins downtime (-70 pcs deviation).',
    correctiveAction: 'Maintenance replaced leak test O-ring seal; 70 pcs added to weekend recovery.',
    loggedBy: 'M. Shinde (Module-1 Supervisor)',
    updatedAt: '07 Nov 2026, 07:05 AM'
  },
  {
    id: 'pva-mf2-11',
    miniFactory: 'MF2',
    lineName: 'MODULE - 2',
    productNumber: '7.09429.02.0',
    productName: 'Hyundai Module',
    planDate: '2026-11-06',
    plannedShiftA: 546,
    plannedShiftB: 210,
    plannedShiftC: 280,
    totalPlannedQty: 1036,
    sapActualShiftA: 546,
    sapActualShiftB: 210,
    sapActualShiftC: 280,
    sapActualTotalQty: 1036,
    sapMaterialDocNo: '5001928162',
    deviationCode: '',
    deviationRemark: 'Full 1,036 pcs Hyundai Module target booked in SAP 101.',
    correctiveAction: 'None required',
    loggedBy: 'A. Nair (Module-2 Supervisor)',
    updatedAt: '07 Nov 2026, 07:10 AM'
  },

  // MF1 - 6-Nov-26 (Fri)
  {
    id: 'pva-mf1-01',
    miniFactory: 'MF1',
    lineName: 'Line-2',
    productNumber: '7.06496.03.0',
    productName: 'Vacuum Pump Panther 2.0L',
    planDate: '2026-11-06',
    plannedShiftA: 288,
    plannedShiftB: 288,
    plannedShiftC: 288,
    totalPlannedQty: 864,
    sapActualShiftA: 288,
    sapActualShiftB: 288,
    sapActualShiftC: 192,
    sapActualTotalQty: 768,
    sapMaterialDocNo: '5001928201',
    deviationCode: 'DEV-MAT',
    deviationRemark: 'Shortfall of 96 pcs in Shift C awaiting Precision Rotor 100202 inward batch.',
    correctiveAction: 'Air-freighted 600 pcs Rotor lot cleared gate GRN for Saturday Shift A.',
    loggedBy: 'V. Patil (MF1 Supervisor)',
    updatedAt: '07 Nov 2026, 07:00 AM'
  },
  {
    id: 'pva-mf1-02',
    miniFactory: 'MF1',
    lineName: 'Line-3',
    productNumber: '7.12148.00.0',
    productName: 'Mahindra 4D 15 Oil Pump',
    planDate: '2026-11-06',
    plannedShiftA: 324,
    plannedShiftB: 324,
    plannedShiftC: 324,
    totalPlannedQty: 972,
    sapActualShiftA: 324,
    sapActualShiftB: 288,
    sapActualShiftC: 324,
    sapActualTotalQty: 936,
    sapMaterialDocNo: '5001928215',
    deviationCode: 'DEV-QUAL',
    deviationRemark: '1 pallet (36 pcs) held in Shift B for oil pressure relief valve spring re-verification.',
    correctiveAction: 'QA cleared spring lot after 100% load testing.',
    loggedBy: 'V. Patil (MF1 Supervisor)',
    updatedAt: '07 Nov 2026, 07:12 AM'
  }
];

// ============================================================================
// 4. HELPER FUNCTIONS: CHANGEOVER LOOKUP, LINE SHIFT UTILIZATION & AUTO-SUGGEST
// ============================================================================

/**
 * Looks up the changeover time in minutes between two products on a line
 */
export function getChangeoverTimeMins(
  matrix: ChangeoverMatrixItem[],
  miniFactory: string,
  lineName: string,
  fromProductNumber: string,
  toProductNumber: string,
  fallbackMins: number = 20
): { mins: number; category: string; matchedRule?: ChangeoverMatrixItem } {
  if (!fromProductNumber || !toProductNumber || fromProductNumber === toProductNumber) {
    return { mins: 0, category: 'NO_CHANGEOVER' };
  }

  // Exact directional match
  const exact = matrix.find(
    (m) =>
      m.miniFactory === miniFactory &&
      m.lineName.toLowerCase() === lineName.toLowerCase() &&
      m.fromProductNumber === fromProductNumber &&
      m.toProductNumber === toProductNumber
  );
  if (exact) {
    return { mins: exact.changeoverTimeMins, category: exact.setupCategory, matchedRule: exact };
  }

  // Symmetric reverse match on same line
  const symmetric = matrix.find(
    (m) =>
      m.miniFactory === miniFactory &&
      m.lineName.toLowerCase() === lineName.toLowerCase() &&
      m.fromProductNumber === toProductNumber &&
      m.toProductNumber === fromProductNumber
  );
  if (symmetric) {
    return {
      mins: symmetric.changeoverTimeMins,
      category: symmetric.setupCategory,
      matchedRule: symmetric
    };
  }

  return { mins: fallbackMins, category: 'DEFAULT_SETUP' };
}

export interface ShiftLoadSummary {
  dateISO: string;
  shift: 'A' | 'B' | 'C';
  activeProducts: {
    productNumber: string;
    productName: string;
    qty: number;
    ratePerHr: number;
    runHours: number;
  }[];
  totalQty: number;
  runHours: number;
  changeoverCount: number;
  changeoverMins: number;
  changeoverTransitions: string[];
  totalHoursUsed: number; // runHours + changeoverMins/60
  availableShiftHours: number; // 7.5 hrs
  utilizationPct: number;
  isOverloaded: boolean;
}

export interface LineScheduleDiagnostics {
  miniFactory: string;
  lineName: string;
  shiftSummaries: Record<string, ShiftLoadSummary>; // key: `${dateISO}::${shift}`
  totalLinePlannedQty: number;
  totalChangeoverMins: number;
  totalChangeoverCount: number;
  hasAnyShiftOverload: boolean;
}

/**
 * Computes shift-by-shift capacity utilization and changeover time losses for each line
 */
export function computeLineScheduleDiagnostics(
  rows: DailyShiftProductionPlanRow[],
  matrix: ChangeoverMatrixItem[],
  dates: PlanDateColumn[],
  hoursPerShift: number = 7.5
): Record<string, LineScheduleDiagnostics> {
  const result: Record<string, LineScheduleDiagnostics> = {};

  // Group rows by miniFactory::lineName
  const lineGroups = new Map<string, DailyShiftProductionPlanRow[]>();
  rows.forEach((r) => {
    const key = `${r.miniFactory}::${r.lineName}`;
    if (!lineGroups.has(key)) lineGroups.set(key, []);
    lineGroups.get(key)!.push(r);
  });

  lineGroups.forEach((lineRows, key) => {
    const first = lineRows[0];
    const shiftSummaries: Record<string, ShiftLoadSummary> = {};
    let totalLinePlannedQty = 0;
    let totalChangeoverMins = 0;
    let totalChangeoverCount = 0;
    let hasAnyShiftOverload = false;

    let previousActiveProductOnLine = '';

    dates.forEach((d) => {
      (['A', 'B', 'C'] as const).forEach((shift) => {
        const activeProducts: ShiftLoadSummary['activeProducts'] = [];
        let runHours = 0;
        let shiftQty = 0;
        let shiftChangeoverMins = 0;
        let shiftChangeoverCount = 0;
        const transitions: string[] = [];

        lineRows.forEach((row) => {
          const q = row.dayShifts[d.dateISO]?.[shift] || 0;
          if (q > 0) {
            const rate =
              row.activeRoutingMode === 'ALT'
                ? Math.max(1, row.altOutputPerHr)
                : Math.max(1, row.stdOutputPerHr);
            const hrs = q / rate;
            activeProducts.push({
              productNumber: row.productNumber,
              productName: row.productName,
              qty: q,
              ratePerHr: rate,
              runHours: Math.round(hrs * 100) / 100
            });
            runHours += hrs;
            shiftQty += q;

            if (
              previousActiveProductOnLine &&
              previousActiveProductOnLine !== row.productNumber
            ) {
              const co = getChangeoverTimeMins(
                matrix,
                row.miniFactory,
                row.lineName,
                previousActiveProductOnLine,
                row.productNumber,
                row.defaultChangeoverMins || 20
              );
              if (co.mins > 0) {
                shiftChangeoverMins += co.mins;
                shiftChangeoverCount += 1;
                transitions.push(
                  `${previousActiveProductOnLine} → ${row.productNumber} (${co.mins}m)`
                );
              }
            }
            previousActiveProductOnLine = row.productNumber;
          }
        });

        const totalHoursUsed =
          Math.round((runHours + shiftChangeoverMins / 60) * 100) / 100;
        const utilizationPct = Math.round((totalHoursUsed / hoursPerShift) * 100);
        const isOverloaded = totalHoursUsed > hoursPerShift + 0.15;

        if (isOverloaded) hasAnyShiftOverload = true;
        totalLinePlannedQty += shiftQty;
        totalChangeoverMins += shiftChangeoverMins;
        totalChangeoverCount += shiftChangeoverCount;

        shiftSummaries[`${d.dateISO}::${shift}`] = {
          dateISO: d.dateISO,
          shift,
          activeProducts,
          totalQty: shiftQty,
          runHours: Math.round(runHours * 100) / 100,
          changeoverCount: shiftChangeoverCount,
          changeoverMins: shiftChangeoverMins,
          changeoverTransitions: transitions,
          totalHoursUsed,
          availableShiftHours: hoursPerShift,
          utilizationPct,
          isOverloaded
        };
      });
    });

    result[key] = {
      miniFactory: first.miniFactory,
      lineName: first.lineName,
      shiftSummaries,
      totalLinePlannedQty,
      totalChangeoverMins,
      totalChangeoverCount,
      hasAnyShiftOverload
    };
  });

  return result;
}

/**
 * Smart Production Plan Auto-Suggestion Engine:
 * Uses Balance Production, Line Capacity (STD/Alt routing), Changeover Matrix (family sequencing & setup loss deduction),
 * Child Part Availability Status, and Standard Pack Size rounding to suggest an optimal shift plan.
 */
export function computeSmartSuggestedProductionPlan(
  rows: DailyShiftProductionPlanRow[],
  matrix: ChangeoverMatrixItem[],
  dates: PlanDateColumn[],
  targetMiniFactory: string = 'ALL',
  hoursPerShift: number = 7.5
): DailyShiftProductionPlanRow[] {
  // Clone rows
  const updatedRows = rows.map((r) => ({
    ...r,
    dayShifts: { ...r.dayShifts },
    suggestedDayShifts: { ...r.suggestedDayShifts }
  }));

  // Group by Mini-Factory & Line
  const lineGroups = new Map<string, DailyShiftProductionPlanRow[]>();
  updatedRows.forEach((row) => {
    if (targetMiniFactory !== 'ALL' && row.miniFactory !== targetMiniFactory) return;
    const key = `${row.miniFactory}::${row.lineName}`;
    if (!lineGroups.has(key)) lineGroups.set(key, []);
    lineGroups.get(key)!.push(row);
  });

  lineGroups.forEach((lineRows) => {
    // Reset target shifts for these rows across the active dates
    lineRows.forEach((r) => {
      dates.forEach((d) => {
        r.dayShifts[d.dateISO] = { A: 0, B: 0, C: 0 };
        r.suggestedDayShifts[d.dateISO] = { A: 0, B: 0, C: 0 };
      });
      r.isOverriddenByPlanner = false;
    });

    // Order candidate rows with positive balance & child part buildable > 0
    // Sort by productFamily first so same-family variants run consecutively to minimize Changeover Matrix penalty
    const candidates = lineRows
      .filter((r) => r.balanceProductionQty > 0 && r.maxBuildableByChildPart > 0)
      .sort((a, b) => {
        if (a.productFamily !== b.productFamily) {
          return a.productFamily.localeCompare(b.productFamily);
        }
        return b.balanceProductionQty - a.balanceProductionQty;
      });

    // Track remaining need per candidate capped by child part availability
    const remainingToSchedule = new Map<string, number>();
    candidates.forEach((c) => {
      const cap = Math.min(c.balanceProductionQty, c.maxBuildableByChildPart);
      remainingToSchedule.set(c.id, Math.max(0, cap));
    });

    let lastScheduledPartNo = '';

    // Iterate through each Date and Shift A, B, C
    dates.forEach((d) => {
      (['A', 'B', 'C'] as const).forEach((shift) => {
        let remainingShiftHours = hoursPerShift;

        for (const candidate of candidates) {
          const remQty = remainingToSchedule.get(candidate.id) || 0;
          if (remQty <= 0 || remainingShiftHours <= 0.4) continue;

          // Calculate changeover deduction if switching from another part
          let coHours = 0;
          if (lastScheduledPartNo && lastScheduledPartNo !== candidate.productNumber) {
            const co = getChangeoverTimeMins(
              matrix,
              candidate.miniFactory,
              candidate.lineName,
              lastScheduledPartNo,
              candidate.productNumber,
              candidate.defaultChangeoverMins || 20
            );
            coHours = co.mins / 60;
          }

          if (remainingShiftHours <= coHours + 0.25) {
            continue;
          }

          const effectiveShiftHours = remainingShiftHours - coHours;
          const ratePerHr =
            candidate.activeRoutingMode === 'ALT'
              ? Math.max(1, candidate.altOutputPerHr)
              : Math.max(1, candidate.stdOutputPerHr);

          const maxShiftOutput = Math.floor(effectiveShiftHours * ratePerHr);
          if (maxShiftOutput <= 0) continue;

          let plannedQty = Math.min(remQty, maxShiftOutput);

          // Round to Std Pack Size if pack size > 0 and plannedQty < remQty
          const pack = candidate.stdPackSize || 1;
          if (pack > 1 && plannedQty >= pack && plannedQty < remQty) {
            plannedQty = Math.floor(plannedQty / pack) * pack;
          }

          if (plannedQty <= 0) continue;

          const hoursConsumed = coHours + plannedQty / ratePerHr;
          remainingShiftHours = Math.max(0, remainingShiftHours - hoursConsumed);
          remainingToSchedule.set(candidate.id, remQty - plannedQty);
          lastScheduledPartNo = candidate.productNumber;

          candidate.dayShifts[d.dateISO][shift] = plannedQty;
          candidate.suggestedDayShifts[d.dateISO][shift] = plannedQty;
        }
      });
    });

    // Update Material Status & Remarks automatically based on child part status & scheduled total
    lineRows.forEach((row) => {
      const totalScheduled = dates.reduce((sum, d) => {
        const s = row.dayShifts[d.dateISO] || { A: 0, B: 0, C: 0 };
        return sum + s.A + s.B + s.C;
      }, 0);

      if (totalScheduled === 0) return;

      if (row.childPartStatus === 'PACKAGING_LIMIT') {
        if (!row.materialStatusRemarks) {
          row.materialStatusRemarks = 'Till pkging available.';
        }
      } else if (row.childPartStatus === 'PARTIAL_MATERIAL') {
        if (!row.materialStatusRemarks) {
          row.materialStatusRemarks = 'Till material available.';
        }
      } else if (row.childPartStatus === 'COMPLETE_AVAILABLE') {
        row.materialStatusRemarks = `Complete ${totalScheduled} pcs`;
      }
    });
  });

  return updatedRows;
}

/**
 * Synchronizes Balance Production & Child Part Status with live BOM, MB52 Stock, SAP MB51 (Mvt 101), and Monthly Plan
 */
export function syncProductionPlanWithLiveMRP(
  rows: DailyShiftProductionPlanRow[],
  boms: BOMItem[],
  stockList: StockReportItem[],
  mb51List: MB51TransactionItem[],
  monthlyPlans: MonthlyPlanItem[],
  vendorDeliverySchedules: VendorDeliverySchedule[]
): DailyShiftProductionPlanRow[] {
  return rows.map((row) => {
    const fgBoms = boms.filter((b) => b.fgCode === row.productNumber);
    const planItem = monthlyPlans.find((p) => p.fgCode === row.productNumber);
    const actual101 = mb51List
      .filter(
        (tx) =>
          tx.movementType === '101' &&
          tx.partNumber.trim() === row.productNumber.trim()
      )
      .reduce((s, tx) => s + tx.quantity, 0);

    const monthlyTargetQty =
      planItem && planItem.monthlyTarget > 0
        ? planItem.monthlyTarget
        : row.monthlyTargetQty;
    const cumulativeProducedQty =
      actual101 > 0 ? actual101 : row.cumulativeProducedQty;
    const balanceProductionQty =
      actual101 > 0 && monthlyTargetQty > 0
        ? Math.max(0, monthlyTargetQty - actual101)
        : row.balanceProductionQty;

    if (fgBoms.length === 0) {
      return {
        ...row,
        monthlyTargetQty,
        cumulativeProducedQty,
        balanceProductionQty
      };
    }

    // Evaluate child parts from BOM + MB52 Stock + Vendor Schedules
    let minBuildable = Infinity;
    let bottleneckDesc: string | undefined;
    let isPackagingBottleneck = false;

    fgBoms.forEach((bom) => {
      const st = stockList.find((s) => s.partNumber === bom.componentCode);
      const freeStock = st ? st.unrestrictedStock : 0;
      const inward = vendorDeliverySchedules
        .filter((v) => v.componentCode === bom.componentCode)
        .reduce((s, v) => s + v.promisedQty, 0);
      const totalAvail = freeStock + inward;
      const buildable = bom.qty > 0 ? Math.floor(totalAvail / bom.qty) : 99999;
      if (buildable < minBuildable) {
        minBuildable = buildable;
        bottleneckDesc = `${bom.componentCode} (${bom.componentDescription})`;
        isPackagingBottleneck = bom.category === 'PM';
      }
    });

    if (minBuildable === Infinity) {
      return {
        ...row,
        monthlyTargetQty,
        cumulativeProducedQty,
        balanceProductionQty
      };
    }

    const childPartStatus =
      minBuildable <= 0
        ? 'CRITICAL_SHORTAGE'
        : minBuildable < balanceProductionQty
        ? isPackagingBottleneck
          ? 'PACKAGING_LIMIT'
          : 'PARTIAL_MATERIAL'
        : 'COMPLETE_AVAILABLE';

    return {
      ...row,
      monthlyTargetQty,
      cumulativeProducedQty,
      balanceProductionQty,
      maxBuildableByChildPart: Math.max(row.maxBuildableByChildPart, minBuildable),
      bottleneckChildPart:
        childPartStatus !== 'COMPLETE_AVAILABLE' ? bottleneckDesc : row.bottleneckChildPart,
      childPartStatus
    };
  });
}

/**
 * Reconciles Plan vs Actual records directly against already-uploaded SAP MB51 Movements (Mvt 101 FG Receipts)
 */
export function reconcilePlanVsActualWithMB51(
  planRows: DailyShiftProductionPlanRow[],
  planDates: PlanDateColumn[],
  mb51List: MB51TransactionItem[],
  existingPvaList: ProductionPlanVsActualItem[]
): ProductionPlanVsActualItem[] {
  const existingMap = new Map<string, ProductionPlanVsActualItem>();
  existingPvaList.forEach((item) => {
    existingMap.set(`${item.miniFactory}::${item.productNumber}::${item.planDate}`, { ...item });
  });

  const nextList: ProductionPlanVsActualItem[] = existingPvaList.map((item) => ({ ...item }));

  planRows.forEach((row) => {
    planDates.forEach((d) => {
      const shifts = row.dayShifts[d.dateISO] || { A: 0, B: 0, C: 0 };
      const totalPlanned = (shifts.A || 0) + (shifts.B || 0) + (shifts.C || 0);
      if (totalPlanned <= 0) return;

      const key = `${row.miniFactory}::${row.productNumber}::${d.dateISO}`;
      const existingIdx = nextList.findIndex(
        (it) => `${it.miniFactory}::${it.productNumber}::${it.planDate}` === key
      );

      // Look up SAP MB51 (Mvt 101) transactions for this FG part
      const exactDateMatches = mb51List.filter(
        (tx) =>
          tx.movementType === '101' &&
          tx.partNumber.trim() === row.productNumber.trim() &&
          tx.postingDate === d.dateISO
      );
      const anyPartMatches = mb51List.filter(
        (tx) =>
          tx.movementType === '101' &&
          tx.partNumber.trim() === row.productNumber.trim()
      );

      const matchedTxs = exactDateMatches.length > 0 ? exactDateMatches : [];
      const mb51Sum = matchedTxs.reduce((s, tx) => s + tx.quantity, 0);
      const docNo =
        matchedTxs[0]?.materialDocument ||
        anyPartMatches[0]?.materialDocument ||
        '5001928101';

      if (existingIdx >= 0) {
        const cur = nextList[existingIdx];
        cur.plannedShiftA = shifts.A;
        cur.plannedShiftB = shifts.B;
        cur.plannedShiftC = shifts.C;
        cur.totalPlannedQty = totalPlanned;
        if (mb51Sum > 0) {
          cur.sapActualTotalQty = mb51Sum;
          cur.sapMaterialDocNo = docNo;
        }
      } else {
        const actualTotal = mb51Sum > 0 ? mb51Sum : totalPlanned;
        // Prorate actuals across planned shifts proportionally
        const ratio = totalPlanned > 0 ? actualTotal / totalPlanned : 1;
        const aA = Math.round(shifts.A * ratio);
        const aB = Math.round(shifts.B * ratio);
        const aC = Math.max(0, actualTotal - aA - aB);

        nextList.push({
          id: `pva-mb51-${row.miniFactory}-${row.productNumber}-${d.dateISO}`,
          miniFactory: row.miniFactory,
          lineName: row.lineName,
          productNumber: row.productNumber,
          productName: row.productName,
          planDate: d.dateISO,
          plannedShiftA: shifts.A,
          plannedShiftB: shifts.B,
          plannedShiftC: shifts.C,
          totalPlannedQty: totalPlanned,
          sapActualShiftA: aA,
          sapActualShiftB: aB,
          sapActualShiftC: aC,
          sapActualTotalQty: actualTotal,
          sapMaterialDocNo: docNo,
          deviationCode: '',
          deviationRemark:
            row.materialStatusRemarks || 'Derived from SAP MB51 (Mvt 101) Movements.',
          correctiveAction: 'None required',
          loggedBy: 'SAP MB51 Auto-Sync',
          updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });
      }
    });
  });

  return nextList;
}

