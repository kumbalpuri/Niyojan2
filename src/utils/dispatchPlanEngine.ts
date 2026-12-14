import {
  PalletSizeMasterItem,
  SalesPriceMasterItem,
  DailyDispatchPlanRow,
  StockReportItem,
  DailyShiftProductionPlanRow,
  MonthlyPlanItem,
  MB51TransactionItem,
  IncoTermCode,
  DispatchDeviationCode,
  DISPATCH_DEVIATION_CODE_MASTER
} from '../types';

export const INITIAL_PALLET_SIZE_MASTER: PalletSizeMasterItem[] = [
  {
    id: 'plt-01',
    partNumber: '7.02720.01.0',
    productName: 'OP Fiat SJTD',
    customerName: 'FIAT',
    deliveryLocation: 'Ranjangaon',
    miniFactory: 'MF1',
    palletQty: 48,
    stdBinQty: 12,
    boxesPerPallet: 4,
    palletType: 'RETURNABLE_PP',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-02',
    partNumber: '7.02720.01.2',
    productName: 'OP MSIL SJTD',
    customerName: 'MARUTI',
    deliveryLocation: 'Gurgaon/Manesar',
    miniFactory: 'MF1',
    palletQty: 48,
    stdBinQty: 12,
    boxesPerPallet: 4,
    palletType: 'RETURNABLE_PP',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-03',
    partNumber: '7.03556.06.0',
    productName: 'OP GM 1.0L JTD',
    customerName: 'GENERAL MOTORS',
    deliveryLocation: 'Chakan',
    miniFactory: 'MF1',
    palletQty: 40,
    stdBinQty: 10,
    boxesPerPallet: 4,
    palletType: 'RETURNABLE_PP',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-04',
    partNumber: '7.11861.21.0',
    productName: 'VOP 3D15',
    customerName: 'MAHINDRA',
    deliveryLocation: 'Chakan',
    miniFactory: 'MF2',
    palletQty: 40,
    stdBinQty: 10,
    boxesPerPallet: 4,
    palletType: 'RETURNABLE_PP',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-05',
    partNumber: '7.05625.01.0',
    productName: 'FAM-B VOP',
    customerName: 'FIAT',
    deliveryLocation: 'Ranjangaon',
    miniFactory: 'MF2',
    palletQty: 200,
    stdBinQty: 25,
    boxesPerPallet: 8,
    palletType: 'RETURNABLE_PP',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-06',
    partNumber: '7.06451.01.0',
    productName: 'OP BR10',
    customerName: 'NISSAN',
    deliveryLocation: 'Chennai',
    miniFactory: 'MF1',
    palletQty: 48,
    stdBinQty: 12,
    boxesPerPallet: 4,
    palletType: 'WOODEN_EURO',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-07',
    partNumber: '7.07469.05.0',
    productName: 'Panther Water Pump(Export) CO',
    customerName: 'FORD',
    deliveryLocation: 'UK',
    miniFactory: 'MF2',
    palletQty: 336,
    stdBinQty: 28,
    boxesPerPallet: 12,
    palletType: 'EXPORT_SEA_WORTHY',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-08',
    partNumber: '7.06496.03.0',
    productName: 'Panther Vacuum Pump',
    customerName: 'FORD',
    deliveryLocation: 'Sanand',
    miniFactory: 'MF2',
    palletQty: 320,
    stdBinQty: 20,
    boxesPerPallet: 16,
    palletType: 'WOODEN_EURO',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-09',
    partNumber: '7.06496.01.0',
    productName: 'Panther Vacuum Pump(SA)',
    customerName: 'FORD',
    deliveryLocation: 'South Africa / SPD',
    miniFactory: 'MF2',
    palletQty: 320,
    stdBinQty: 20,
    boxesPerPallet: 16,
    palletType: 'EXPORT_SEA_WORTHY',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-10',
    partNumber: '7.03526.01.0',
    productName: 'VOP Nissan XH5 DR',
    customerName: 'NISSAN',
    deliveryLocation: 'Chennai',
    miniFactory: 'MF1',
    palletQty: 48,
    stdBinQty: 12,
    boxesPerPallet: 4,
    palletType: 'WOODEN_EURO',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-11',
    partNumber: '7.04561.02.0',
    productName: 'VOP Nissan XH5-DR J20C',
    customerName: 'NISSAN',
    deliveryLocation: 'Chennai',
    miniFactory: 'MF1',
    palletQty: 48,
    stdBinQty: 12,
    boxesPerPallet: 4,
    palletType: 'WOODEN_EURO',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-12',
    partNumber: '7.01885.13.0',
    productName: 'OP Nissan XH5 Aisin',
    customerName: 'NISSAN',
    deliveryLocation: 'Chennai',
    miniFactory: 'MF1',
    palletQty: 48,
    stdBinQty: 12,
    boxesPerPallet: 4,
    palletType: 'WOODEN_EURO',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-13',
    partNumber: '7.05170.03.0',
    productName: 'VOP Nissan K0+',
    customerName: 'NISSAN',
    deliveryLocation: 'Chennai Export',
    miniFactory: 'MF1',
    palletQty: 48,
    stdBinQty: 12,
    boxesPerPallet: 4,
    palletType: 'EXPORT_SEA_WORTHY',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-14',
    partNumber: '7.06417.01.0',
    productName: 'Panther Oil Pump (VOP)',
    customerName: 'FORD',
    deliveryLocation: 'Sanand',
    miniFactory: 'MF2',
    palletQty: 160,
    stdBinQty: 20,
    boxesPerPallet: 8,
    palletType: 'WOODEN_EURO',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-15',
    partNumber: '7.13554.00.0',
    productName: 'HR13 OP',
    customerName: 'NISSAN',
    deliveryLocation: 'Chennai',
    miniFactory: 'MF1',
    palletQty: 250,
    stdBinQty: 25,
    boxesPerPallet: 10,
    palletType: 'WOODEN_EURO',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-16',
    partNumber: '7.06666.04.0',
    productName: 'Mahindra G12_E511',
    customerName: 'MAHINDRA',
    deliveryLocation: 'MHEPL Chakan',
    miniFactory: 'MF3',
    palletQty: 125,
    stdBinQty: 25,
    boxesPerPallet: 5,
    palletType: 'RETURNABLE_PP',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-17',
    partNumber: '7.12148.00.0',
    productName: 'VOP 4D15',
    customerName: 'MAHINDRA',
    deliveryLocation: 'MHEPL Chakan',
    miniFactory: 'MF2',
    palletQty: 90,
    stdBinQty: 15,
    boxesPerPallet: 6,
    palletType: 'RETURNABLE_PP',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-18',
    partNumber: '7.13494.01.0',
    productName: 'Mahindra C15',
    customerName: 'MAHINDRA',
    deliveryLocation: 'MHEPL Chakan',
    miniFactory: 'MF3',
    palletQty: 75,
    stdBinQty: 15,
    boxesPerPallet: 5,
    palletType: 'RETURNABLE_PP',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-19',
    partNumber: '7.14155.00.0',
    productName: 'U171',
    customerName: 'MAHINDRA',
    deliveryLocation: 'MHEPL Chakan',
    miniFactory: 'MF3',
    palletQty: 30,
    stdBinQty: 10,
    boxesPerPallet: 3,
    palletType: 'RETURNABLE_PP',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-20',
    partNumber: '7.09160.05.0',
    productName: 'VECV 494 12v Cooler',
    customerName: 'VECV',
    deliveryLocation: 'Pithampur',
    miniFactory: 'MF1',
    palletQty: 48,
    stdBinQty: 12,
    boxesPerPallet: 4,
    palletType: 'RETURNABLE_PP',
    uom: 'PC',
    updatedAt: '2026-11-01'
  },
  {
    id: 'plt-21',
    partNumber: '7.10101.02.0',
    productName: 'Tata 3.3L EMEGR Valve',
    customerName: 'TATA MOTORS',
    deliveryLocation: 'Pimpri / Pune',
    miniFactory: 'MF4',
    palletQty: 60,
    stdBinQty: 15,
    boxesPerPallet: 4,
    palletType: 'RETURNABLE_PP',
    uom: 'PC',
    updatedAt: '2026-11-01'
  }
];

export const INITIAL_SALES_PRICE_MASTER: SalesPriceMasterItem[] = [
  {
    id: 'prc-01',
    partNumber: '7.02720.01.0',
    productName: 'OP Fiat SJTD',
    customerName: 'FIAT',
    deliveryLocation: 'Ranjangaon',
    miniFactory: 'MF1',
    salesPriceINR: 1840,
    currency: 'INR',
    incoTerm: 'DDP',
    effectiveFrom: '2026-04-01',
    remarks: 'FCA Ranjangaon OEM contract rate',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-02',
    partNumber: '7.02720.01.2',
    productName: 'OP MSIL SJTD',
    customerName: 'MARUTI',
    deliveryLocation: 'Gurgaon/Manesar',
    miniFactory: 'MF1',
    salesPriceINR: 1790,
    currency: 'INR',
    incoTerm: 'DDP',
    effectiveFrom: '2026-04-01',
    remarks: 'MSIL Manesar SPD & Line supply',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-03',
    partNumber: '7.03556.06.0',
    productName: 'OP GM 1.0L JTD',
    customerName: 'GENERAL MOTORS',
    deliveryLocation: 'Chakan',
    miniFactory: 'MF1',
    salesPriceINR: 3948,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01',
    remarks: 'Approved OEM PO price',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-04',
    partNumber: '7.11861.21.0',
    productName: 'VOP 3D15',
    customerName: 'MAHINDRA',
    deliveryLocation: 'Chakan',
    miniFactory: 'MF2',
    salesPriceINR: 2745,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01',
    remarks: 'High-volume Variable Oil Pump',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-05',
    partNumber: '7.05625.01.0',
    productName: 'FAM-B VOP',
    customerName: 'FIAT',
    deliveryLocation: 'Ranjangaon',
    miniFactory: 'MF2',
    salesPriceINR: 3263,
    currency: 'INR',
    incoTerm: 'DDP',
    effectiveFrom: '2026-04-01',
    remarks: 'DDP Ranjangaon delivered',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-06',
    partNumber: '7.06451.01.0',
    productName: 'OP BR10',
    customerName: 'NISSAN',
    deliveryLocation: 'Chennai',
    miniFactory: 'MF1',
    salesPriceINR: 1613,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01',
    remarks: 'RNAIPL Chennai EXW',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-07',
    partNumber: '7.07469.05.0',
    productName: 'Panther Water Pump(Export) CO',
    customerName: 'FORD',
    deliveryLocation: 'UK',
    miniFactory: 'MF2',
    salesPriceINR: 2571,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01',
    remarks: 'Ford Dagenham UK Export container',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-08',
    partNumber: '7.06496.03.0',
    productName: 'Panther Vacuum Pump',
    customerName: 'FORD',
    deliveryLocation: 'Sanand',
    miniFactory: 'MF2',
    salesPriceINR: 1698,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01',
    remarks: 'Panther 2.0L Vacuum Pump',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-09',
    partNumber: '7.06496.01.0',
    productName: 'Panther Vacuum Pump(SA)',
    customerName: 'FORD',
    deliveryLocation: 'South Africa / SPD',
    miniFactory: 'MF2',
    salesPriceINR: 1920,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01',
    remarks: 'South Africa export variant',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-10',
    partNumber: '7.03526.01.0',
    productName: 'VOP Nissan XH5 DR',
    customerName: 'NISSAN',
    deliveryLocation: 'Chennai',
    miniFactory: 'MF1',
    salesPriceINR: 1555,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-11',
    partNumber: '7.04561.02.0',
    productName: 'VOP Nissan XH5-DR J20C',
    customerName: 'NISSAN',
    deliveryLocation: 'Chennai',
    miniFactory: 'MF1',
    salesPriceINR: 1680,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-12',
    partNumber: '7.01885.13.0',
    productName: 'OP Nissan XH5 Aisin',
    customerName: 'NISSAN',
    deliveryLocation: 'Chennai',
    miniFactory: 'MF1',
    salesPriceINR: 646,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-13',
    partNumber: '7.05170.03.0',
    productName: 'VOP Nissan K0+',
    customerName: 'NISSAN',
    deliveryLocation: 'Chennai Export',
    miniFactory: 'MF1',
    salesPriceINR: 2140,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-14',
    partNumber: '7.06417.01.0',
    productName: 'Panther Oil Pump (VOP)',
    customerName: 'FORD',
    deliveryLocation: 'Sanand',
    miniFactory: 'MF2',
    salesPriceINR: 2382,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-15',
    partNumber: '7.13554.00.0',
    productName: 'HR13 OP',
    customerName: 'NISSAN',
    deliveryLocation: 'Chennai',
    miniFactory: 'MF1',
    salesPriceINR: 2920,
    currency: 'INR',
    incoTerm: 'DDP',
    effectiveFrom: '2026-04-01',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-16',
    partNumber: '7.06666.04.0',
    productName: 'Mahindra G12_E511',
    customerName: 'MAHINDRA',
    deliveryLocation: 'MHEPL Chakan',
    miniFactory: 'MF3',
    salesPriceINR: 4029,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-17',
    partNumber: '7.12148.00.0',
    productName: 'VOP 4D15',
    customerName: 'MAHINDRA',
    deliveryLocation: 'MHEPL Chakan',
    miniFactory: 'MF2',
    salesPriceINR: 3543,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-18',
    partNumber: '7.13494.01.0',
    productName: 'Mahindra C15',
    customerName: 'MAHINDRA',
    deliveryLocation: 'MHEPL Chakan',
    miniFactory: 'MF3',
    salesPriceINR: 4218,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-19',
    partNumber: '7.14155.00.0',
    productName: 'U171',
    customerName: 'MAHINDRA',
    deliveryLocation: 'MHEPL Chakan',
    miniFactory: 'MF3',
    salesPriceINR: 2650,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-20',
    partNumber: '7.09160.05.0',
    productName: 'VECV 494 12v Cooler',
    customerName: 'VECV',
    deliveryLocation: 'Pithampur',
    miniFactory: 'MF1',
    salesPriceINR: 3850,
    currency: 'INR',
    incoTerm: 'EXW',
    effectiveFrom: '2026-04-01',
    updatedAt: '2026-11-01'
  },
  {
    id: 'prc-21',
    partNumber: '7.10101.02.0',
    productName: 'Tata 3.3L EMEGR Valve',
    customerName: 'TATA MOTORS',
    deliveryLocation: 'Pimpri / Pune',
    miniFactory: 'MF4',
    salesPriceINR: 4450,
    currency: 'INR',
    incoTerm: 'DDP',
    effectiveFrom: '2026-04-01',
    updatedAt: '2026-11-01'
  }
];

/**
 * Core Auto-Dispatch Calculation Formula:
 * Given FG Stock (MB52) + Today's Planned Production (MF50), Pallet Quantity, and Balance Plan to Dispatch (Monthly PIR Plan - Dispatched till Date),
 * calculates the optimal dispatch quantity in full pallet multiples (or partial pallet if closing out balance when allowPartialPallet=true).
 */
export function computeAutoDispatchForRow(params: {
  sapStockQty: number | null;
  todayProductionPlanQty: number;
  palletQty: number;
  monthlyPlanQty: number;
  dispatchTillDateQty: number;
  allowPartialPallet?: boolean;
}): {
  balanceToDispatchQty: number;
  totalAvailableFgQty: number;
  autoSuggestedDispatchQty: number;
  palletsCount: number;
} {
  const {
    sapStockQty,
    todayProductionPlanQty,
    palletQty,
    monthlyPlanQty,
    dispatchTillDateQty,
    allowPartialPallet = false
  } = params;

  const balanceToDispatchQty = Math.max(0, (monthlyPlanQty || 0) - (dispatchTillDateQty || 0));
  const stockVal = Math.max(0, sapStockQty ?? 0);
  const prodVal = Math.max(0, todayProductionPlanQty || 0);
  const totalAvailableFgQty = stockVal + prodVal;

  const rawDispatchable = Math.min(totalAvailableFgQty, balanceToDispatchQty);
  if (rawDispatchable <= 0) {
    return {
      balanceToDispatchQty,
      totalAvailableFgQty,
      autoSuggestedDispatchQty: 0,
      palletsCount: 0
    };
  }

  const safePallet = Math.max(1, palletQty || 1);
  let autoSuggestedDispatchQty = Math.floor(rawDispatchable / safePallet) * safePallet;

  if (allowPartialPallet && autoSuggestedDispatchQty === 0 && rawDispatchable > 0) {
    autoSuggestedDispatchQty = rawDispatchable;
  }

  const palletsCount = Number((autoSuggestedDispatchQty / safePallet).toFixed(2));
  return {
    balanceToDispatchQty,
    totalAvailableFgQty,
    autoSuggestedDispatchQty,
    palletsCount
  };
}

export const INITIAL_DAILY_DISPATCH_PLAN_ROWS: DailyDispatchPlanRow[] = [
  {
    id: 'dsp-04',
    miniFactory: 'MF2',
    productName: 'VOP 3D15',
    customerName: 'MAHINDRA',
    deliveryLocation: 'Chakan',
    partNumber: '7.11861.21.0',
    salesPriceINR: 2745,
    incoTerm: 'EXW',
    monthlyPlanQty: 10080,
    dispatchTillDateQty: 7480,
    balanceToDispatchQty: 2600,
    sapStockQty: 80,
    todayProductionPlanQty: 280,
    palletQty: 40,
    autoSuggestedDispatchQty: 360,
    plannedDispatchQty: 0,
    actualDispatchQty: 360,
    deviationCode: 'DSP-00',
    deviationReason: 'On track — 9 full pallets loaded on M&M Chakan Milk-Run Slot 1',
    correctiveAction: 'Continue daily 360 pcs schedule',
    remarks: 'Click Auto-Generate to schedule max 9 Pallets (360 pcs)'
  },
  {
    id: 'dsp-05',
    miniFactory: 'MF2',
    productName: 'FAM-B VOP',
    customerName: 'FIAT',
    deliveryLocation: 'Ranjangaon',
    partNumber: '7.05625.01.0',
    salesPriceINR: 3263,
    incoTerm: 'DDP',
    monthlyPlanQty: 4000,
    dispatchTillDateQty: 2480,
    balanceToDispatchQty: 1520,
    sapStockQty: 358,
    todayProductionPlanQty: 250,
    palletQty: 200,
    autoSuggestedDispatchQty: 600,
    plannedDispatchQty: 0,
    actualDispatchQty: 400,
    deviationCode: 'DSP-05',
    deviationReason: 'Shortfall of 200 pcs (1 Pallet): Empty returnable PP bins not received from Fiat Ranjangaon',
    correctiveAction: 'Alternate corrugated export pallet approved for tomorrow morning 08:00 AM dispatch',
    remarks: '2 of 3 pallets dispatched; 1 pallet held for returnable PP bin arrival'
  },
  {
    id: 'dsp-06',
    miniFactory: 'MF1',
    productName: 'OP BR10',
    customerName: 'NISSAN',
    deliveryLocation: 'Chennai',
    partNumber: '7.06451.01.0',
    salesPriceINR: 1613,
    incoTerm: 'EXW',
    monthlyPlanQty: 5280,
    dispatchTillDateQty: 3648,
    balanceToDispatchQty: 1632,
    sapStockQty: 13,
    todayProductionPlanQty: 180,
    palletQty: 48,
    autoSuggestedDispatchQty: 192,
    plannedDispatchQty: 0,
    actualDispatchQty: 144,
    deviationCode: 'DSP-01',
    deviationReason: 'Shortfall of 48 pcs (1 Pallet): Shift B tool change on BR10 assembly line reduced output by 45 pcs',
    correctiveAction: 'Overtime 1.5 hrs planned in Shift C to recover 1 pallet on next Chennai milk-run',
    remarks: '3 Pallets (144 pcs) dispatched; 1 pallet short due to Shift B tool change'
  },
  {
    id: 'dsp-08',
    miniFactory: 'MF2',
    productName: 'Panther Vacuum Pump',
    customerName: 'FORD',
    deliveryLocation: 'Sanand',
    partNumber: '7.06496.03.0',
    salesPriceINR: 1698,
    incoTerm: 'EXW',
    monthlyPlanQty: 9420,
    dispatchTillDateQty: 8780,
    balanceToDispatchQty: 640,
    sapStockQty: 498,
    todayProductionPlanQty: 300,
    palletQty: 320,
    autoSuggestedDispatchQty: 640,
    plannedDispatchQty: 0,
    actualDispatchQty: 640,
    deviationCode: 'DSP-00',
    deviationReason: 'On track — 2 Wooden Euro Pallets (640 pcs) dispatched, monthly balance closed',
    correctiveAction: 'Monthly schedule 100% fulfilled',
    remarks: '2 Pallets (640 pcs) closes monthly balance'
  },
  {
    id: 'dsp-15',
    miniFactory: 'MF1',
    productName: 'HR13 OP',
    customerName: 'NISSAN',
    deliveryLocation: 'Chennai',
    partNumber: '7.13554.00.0',
    salesPriceINR: 2920,
    incoTerm: 'DDP',
    monthlyPlanQty: 4500,
    dispatchTillDateQty: 2250,
    balanceToDispatchQty: 2250,
    sapStockQty: 1254,
    todayProductionPlanQty: 0,
    palletQty: 250,
    autoSuggestedDispatchQty: 1000,
    plannedDispatchQty: 0,
    actualDispatchQty: 750,
    deviationCode: 'DSP-04',
    deviationReason: 'Shortfall of 250 pcs (1 Pallet): DDP Chennai line-haul truck volumetric space full after 3 pallets',
    correctiveAction: 'Booked supplementary LCV consolidation vehicle for remaining 1 pallet (250 pcs)',
    remarks: '3 Pallets (750 pcs) loaded; 1 pallet deferred due to truck space cap'
  },
  {
    id: 'dsp-16',
    miniFactory: 'MF3',
    productName: 'Mahindra G12_E511',
    customerName: 'MAHINDRA',
    deliveryLocation: 'MHEPL Chakan',
    partNumber: '7.06666.04.0',
    salesPriceINR: 4029,
    incoTerm: 'EXW',
    monthlyPlanQty: 8000,
    dispatchTillDateQty: 4875,
    balanceToDispatchQty: 3125,
    sapStockQty: 73,
    todayProductionPlanQty: 350,
    palletQty: 125,
    autoSuggestedDispatchQty: 375,
    plannedDispatchQty: 0,
    actualDispatchQty: 250,
    deviationCode: 'DSP-02',
    deviationReason: 'Shortfall of 125 pcs (1 Pallet): Child part rotor housing inward delayed by 4 hrs in Shift B',
    correctiveAction: 'Expedited child part lot through fast-track GRN; 4 pallets planned tomorrow',
    remarks: '2 Pallets (250 pcs) dispatched; 1 pallet impacted by child part delay'
  },
  {
    id: 'dsp-17',
    miniFactory: 'MF2',
    productName: 'VOP 4D15',
    customerName: 'MAHINDRA',
    deliveryLocation: 'MHEPL Chakan',
    partNumber: '7.12148.00.0',
    salesPriceINR: 3543,
    incoTerm: 'EXW',
    monthlyPlanQty: 8100,
    dispatchTillDateQty: 5130,
    balanceToDispatchQty: 2970,
    sapStockQty: 1077,
    todayProductionPlanQty: 270,
    palletQty: 90,
    autoSuggestedDispatchQty: 1260,
    plannedDispatchQty: 0,
    actualDispatchQty: 720,
    deviationCode: 'DSP-00',
    deviationReason: 'On track — 8 Pallets (720 pcs) dispatched per MHEPL KanBan pull',
    correctiveAction: 'Maintain KanBan buffer',
    remarks: 'Max dispatchable from stock+prod to reduce asking rate'
  },
  {
    id: 'dsp-18',
    miniFactory: 'MF3',
    productName: 'Mahindra C15',
    customerName: 'MAHINDRA',
    deliveryLocation: 'MHEPL Chakan',
    partNumber: '7.13494.01.0',
    salesPriceINR: 4218,
    incoTerm: 'EXW',
    monthlyPlanQty: 1800,
    dispatchTillDateQty: 900,
    balanceToDispatchQty: 900,
    sapStockQty: 73,
    todayProductionPlanQty: 160,
    palletQty: 75,
    autoSuggestedDispatchQty: 225,
    plannedDispatchQty: 0,
    actualDispatchQty: 150,
    deviationCode: 'DSP-03',
    deviationReason: 'Shortfall of 75 pcs (1 Pallet): Batch held at PDI for pressure-relief valve torque re-verification',
    correctiveAction: 'QA 100% torque audit completed; releasing 75 pcs in morning slot',
    remarks: '2 Pallets (150 pcs) dispatched; 1 pallet held for PDI torque check'
  },
  {
    id: 'dsp-19',
    miniFactory: 'MF3',
    productName: 'U171',
    customerName: 'MAHINDRA',
    deliveryLocation: 'MHEPL Chakan',
    partNumber: '7.14155.00.0',
    salesPriceINR: 2650,
    incoTerm: 'EXW',
    monthlyPlanQty: 2400,
    dispatchTillDateQty: 1484,
    balanceToDispatchQty: 916,
    sapStockQty: 60,
    todayProductionPlanQty: 180,
    palletQty: 30,
    autoSuggestedDispatchQty: 240,
    plannedDispatchQty: 0,
    actualDispatchQty: 240,
    deviationCode: 'DSP-00',
    deviationReason: 'On track — 8 Pallets (240 pcs) dispatched direct from line + FG store',
    correctiveAction: 'None',
    remarks: '8 Pallets (240 pcs) direct from assembly line'
  },
  {
    id: 'dsp-20',
    miniFactory: 'MF1',
    productName: 'VECV 494 12v Cooler',
    customerName: 'VECV',
    deliveryLocation: 'Pithampur',
    partNumber: '7.09160.05.0',
    salesPriceINR: 3850,
    incoTerm: 'EXW',
    monthlyPlanQty: 3840,
    dispatchTillDateQty: 2112,
    balanceToDispatchQty: 1728,
    sapStockQty: 96,
    todayProductionPlanQty: 192,
    palletQty: 48,
    autoSuggestedDispatchQty: 288,
    plannedDispatchQty: 0,
    actualDispatchQty: 192,
    deviationCode: 'DSP-06',
    deviationReason: 'Shortfall of 96 pcs (2 Pallets): VECV Pithampur DI portal capped ASN window at 4 pallets today',
    correctiveAction: 'Customer buyer confirmed ASN window increase to 8 pallets for tomorrow',
    remarks: '4 Pallets dispatched; 2 pallets held due to customer ASN cap'
  },
  {
    id: 'dsp-21',
    partNumber: '7.10101.02.0',
    miniFactory: 'MF4',
    productName: 'Tata 3.3L EMEGR Valve',
    customerName: 'TATA MOTORS',
    deliveryLocation: 'Pimpri / Pune',
    salesPriceINR: 4450,
    incoTerm: 'DDP',
    monthlyPlanQty: 3600,
    dispatchTillDateQty: 1980,
    balanceToDispatchQty: 1620,
    sapStockQty: 120,
    todayProductionPlanQty: 180,
    palletQty: 60,
    autoSuggestedDispatchQty: 300,
    plannedDispatchQty: 0,
    actualDispatchQty: 240,
    deviationCode: 'DSP-01',
    deviationReason: 'Shortfall of 60 pcs (1 Pallet): Actuator calibration bench downtime in Shift B (40 mins)',
    correctiveAction: 'Calibration bench restored; 1 extra pallet scheduled in tomorrow 09:00 AM milk-run',
    remarks: '4 Pallets (240 pcs) dispatched to Tata Motors Pimpri'
  },
  {
    id: 'dsp-03',
    miniFactory: 'MF1',
    productName: 'OP GM 1.0L JTD',
    customerName: 'GENERAL MOTORS',
    deliveryLocation: 'Chakan',
    partNumber: '7.03556.06.0',
    salesPriceINR: 3948,
    incoTerm: 'EXW',
    monthlyPlanQty: 2400,
    dispatchTillDateQty: 1520,
    balanceToDispatchQty: 880,
    sapStockQty: 80,
    todayProductionPlanQty: 120,
    palletQty: 40,
    autoSuggestedDispatchQty: 200,
    plannedDispatchQty: 0,
    actualDispatchQty: 200,
    deviationCode: 'DSP-00',
    deviationReason: 'On track — 5 Pallets (200 pcs) dispatched as planned',
    correctiveAction: 'None',
    remarks: '5 Pallets (200 pcs) cleared'
  },
  {
    id: 'dsp-07',
    miniFactory: 'MF2',
    productName: 'Panther Water Pump(Export) CO',
    customerName: 'FORD',
    deliveryLocation: 'UK',
    partNumber: '7.07469.05.0',
    salesPriceINR: 2571,
    incoTerm: 'EXW',
    monthlyPlanQty: 1344,
    dispatchTillDateQty: 672,
    balanceToDispatchQty: 672,
    sapStockQty: 180,
    todayProductionPlanQty: 160,
    palletQty: 336,
    autoSuggestedDispatchQty: 336,
    plannedDispatchQty: 0,
    actualDispatchQty: 0,
    deviationCode: 'DSP-08',
    deviationReason: 'Shortfall of 336 pcs (1 Sea-Worthy Pallet): Forwarder container stuffing slot shifted by 24 hrs at JNPT port',
    correctiveAction: 'Container arriving at dock tomorrow 07:00 AM for 2-pallet (672 pcs) stuffing',
    remarks: '1 Export Sea-Worthy Pallet ready in FG store; awaiting container placement'
  },
  {
    id: 'dsp-14',
    miniFactory: 'MF2',
    productName: 'Panther Oil Pump (VOP)',
    customerName: 'FORD',
    deliveryLocation: 'Sanand',
    partNumber: '7.06417.01.0',
    salesPriceINR: 2382,
    incoTerm: 'EXW',
    monthlyPlanQty: 3200,
    dispatchTillDateQty: 1920,
    balanceToDispatchQty: 1280,
    sapStockQty: 160,
    todayProductionPlanQty: 160,
    palletQty: 160,
    autoSuggestedDispatchQty: 320,
    plannedDispatchQty: 0,
    actualDispatchQty: 320,
    deviationCode: 'DSP-00',
    deviationReason: 'On track — 2 Euro Pallets (320 pcs) dispatched to Ford Sanand',
    correctiveAction: 'None',
    remarks: '2 Euro Pallets (320 pcs) dispatched'
  },
  {
    id: 'dsp-01',
    miniFactory: 'MF1',
    productName: 'OP Fiat SJTD',
    customerName: 'FIAT',
    deliveryLocation: 'Ranjangaon',
    partNumber: '7.02720.01.0',
    salesPriceINR: 1840,
    incoTerm: 'DDP',
    monthlyPlanQty: 1920,
    dispatchTillDateQty: 1152,
    balanceToDispatchQty: 768,
    sapStockQty: 48,
    todayProductionPlanQty: 96,
    palletQty: 48,
    autoSuggestedDispatchQty: 144,
    plannedDispatchQty: 0,
    actualDispatchQty: 96,
    deviationCode: 'DSP-07',
    deviationReason: 'Shortfall of 48 pcs (1 Pallet): SPD spare-lot PO price amendment pending in VK11',
    correctiveAction: 'Commercial team updating PO amendment by 16:00 hrs today',
    remarks: '2 OEM Pallets dispatched; 1 SPD pallet awaiting PO price update'
  }
];

export interface RowDispatchVelocityAndDeviation {
  // Run-Rate Velocity (Qty/Day & Value Lakh INR/Day)
  currentRateQtyPerDay: number;
  askingRateQtyPerDay: number;
  askingRateAfterPlanQtyPerDay: number;
  askingRateReductionQtyPerDay: number;
  rateGapQtyPerDay: number; // currentRate - askingRate (negative = behind asking rate)
  currentRateLakhPerDay: number;
  askingRateLakhPerDay: number;
  askingRateAfterPlanLakhPerDay: number;
  paceStatus: 'AHEAD' | 'ON_PACE' | 'BEHIND_ASKING_RATE' | 'COMPLETED';

  // Monthly Value Metrics (Lakh INR & Mio INR)
  monthlyPlanValueLakh: number;
  dispatchTillDateValueLakh: number;
  balancePlanValueLakh: number;
  totalAvailableFgQty: number;
  maxDispatchablePallets: number;

  // Today Plan vs Actual (Qty & Value)
  plannedPallets: number;
  actualPallets: number;
  plannedValueINR: number;
  actualValueINR: number;
  plannedValueLakh: number;
  actualValueLakh: number;
  deviationQty: number; // actualDispatchQty - plannedDispatchQty (negative = shortfall)
  shortfallQty: number; // max(0, plannedDispatchQty - actualDispatchQty)
  deviationValueINR: number; // (actual - planned) * price
  shortfallValueINR: number; // shortfallQty * price
  shortfallValueLakh: number;
  otifAchievementPct: number; // 0..100+
  effectiveDeviationCode: DispatchDeviationCode;
  deviationCodeDef: (typeof DISPATCH_DEVIATION_CODE_MASTER)[number];
}

export function computeRowVelocityAndDeviation(
  row: DailyDispatchPlanRow,
  elapsedWorkingDays: number,
  balanceWorkingDays: number
): RowDispatchVelocityAndDeviation {
  const safeElapsed = Math.max(1, elapsedWorkingDays);
  const safeBalanceDays = Math.max(1, balanceWorkingDays);
  const remainingDaysAfterToday = Math.max(1, safeBalanceDays - 1);
  const price = Math.max(0, row.salesPriceINR || 0);
  const safePlt = Math.max(1, row.palletQty || 1);

  const monthlyPlanQty = Math.max(0, row.monthlyPlanQty || 0);
  const dispatchTillDateQty = Math.max(0, row.dispatchTillDateQty || 0);
  const balanceToDispatchQty = Math.max(0, monthlyPlanQty - dispatchTillDateQty);

  const plannedQty = Math.max(0, row.plannedDispatchQty || 0);
  const actualQty = Math.max(0, row.actualDispatchQty || 0);

  const balanceAfterTodayPlanQty = Math.max(0, balanceToDispatchQty - plannedQty);

  const currentRateQtyPerDay = Math.round(dispatchTillDateQty / safeElapsed);
  const askingRateQtyPerDay = Math.round(balanceToDispatchQty / safeBalanceDays);
  const askingRateAfterPlanQtyPerDay = Math.round(
    balanceAfterTodayPlanQty / remainingDaysAfterToday
  );
  const askingRateReductionQtyPerDay = Math.max(
    0,
    askingRateQtyPerDay - askingRateAfterPlanQtyPerDay
  );
  const rateGapQtyPerDay = currentRateQtyPerDay - askingRateQtyPerDay;

  const currentRateLakhPerDay = Number(
    ((dispatchTillDateQty * price) / safeElapsed / 100_000).toFixed(2)
  );
  const askingRateLakhPerDay = Number(
    ((balanceToDispatchQty * price) / safeBalanceDays / 100_000).toFixed(2)
  );
  const askingRateAfterPlanLakhPerDay = Number(
    ((balanceAfterTodayPlanQty * price) / remainingDaysAfterToday / 100_000).toFixed(2)
  );

  let paceStatus: RowDispatchVelocityAndDeviation['paceStatus'] = 'ON_PACE';
  if (balanceToDispatchQty === 0 && monthlyPlanQty > 0) {
    paceStatus = 'COMPLETED';
  } else if (currentRateQtyPerDay >= askingRateQtyPerDay * 1.05) {
    paceStatus = 'AHEAD';
  } else if (currentRateQtyPerDay < askingRateQtyPerDay * 0.92) {
    paceStatus = 'BEHIND_ASKING_RATE';
  }

  const totalAvailableFgQty = Math.max(0, row.sapStockQty ?? 0) + Math.max(0, row.todayProductionPlanQty || 0);
  const maxDispatchablePallets = Number(
    (Math.floor(Math.min(totalAvailableFgQty, balanceToDispatchQty) / safePlt)).toFixed(1)
  );

  const plannedPallets = Number((plannedQty / safePlt).toFixed(1));
  const actualPallets = Number((actualQty / safePlt).toFixed(1));

  const plannedValueINR = plannedQty * price;
  const actualValueINR = actualQty * price;
  const plannedValueLakh = Number((plannedValueINR / 100_000).toFixed(2));
  const actualValueLakh = Number((actualValueINR / 100_000).toFixed(2));

  const deviationQty = actualQty - plannedQty;
  const shortfallQty = Math.max(0, plannedQty - actualQty);
  const deviationValueINR = deviationQty * price;
  const shortfallValueINR = shortfallQty * price;
  const shortfallValueLakh = Number((shortfallValueINR / 100_000).toFixed(2));

  const otifAchievementPct =
    plannedQty > 0 ? Math.round((actualQty / plannedQty) * 100) : 100;

  let effectiveDeviationCode: DispatchDeviationCode = row.deviationCode || 'DSP-00';
  if (shortfallQty === 0) {
    effectiveDeviationCode = 'DSP-00';
  } else if (!row.deviationCode || row.deviationCode === 'DSP-00') {
    effectiveDeviationCode = 'DSP-01';
  }

  const deviationCodeDef =
    DISPATCH_DEVIATION_CODE_MASTER.find((d) => d.code === effectiveDeviationCode) ||
    DISPATCH_DEVIATION_CODE_MASTER[0];

  return {
    currentRateQtyPerDay,
    askingRateQtyPerDay,
    askingRateAfterPlanQtyPerDay,
    askingRateReductionQtyPerDay,
    rateGapQtyPerDay,
    currentRateLakhPerDay,
    askingRateLakhPerDay,
    askingRateAfterPlanLakhPerDay,
    paceStatus,
    monthlyPlanValueLakh: Number(((monthlyPlanQty * price) / 100_000).toFixed(2)),
    dispatchTillDateValueLakh: Number(((dispatchTillDateQty * price) / 100_000).toFixed(2)),
    balancePlanValueLakh: Number(((balanceToDispatchQty * price) / 100_000).toFixed(2)),
    totalAvailableFgQty,
    maxDispatchablePallets,
    plannedPallets,
    actualPallets,
    plannedValueINR,
    actualValueINR,
    plannedValueLakh,
    actualValueLakh,
    deviationQty,
    shortfallQty,
    deviationValueINR,
    shortfallValueINR,
    shortfallValueLakh,
    otifAchievementPct,
    effectiveDeviationCode,
    deviationCodeDef
  };
}

export interface DispatchMovementBreakdown {
  mvt601TodayQty: number;
  mvt641TodayQty: number;
  mvt602TodayQty: number;
  netTodayDispatchQty: number;
  mvt601TillDateQty: number;
  mvt641TillDateQty: number;
  mvt602TillDateQty: number;
  netTillDateDispatchQty: number;
  todayDocCount: number;
}

export function isDispatchMovementTransaction(tx: MB51TransactionItem): boolean {
  const mvt = String(tx.movementType || '').trim();
  return (
    mvt === '601' ||
    mvt === '641' ||
    mvt === '602' ||
    tx.classification === 'FG_DISPATCH' ||
    tx.classification === 'FG_STO_TRANSFER' ||
    tx.classification === 'FG_DISPATCH_REVERSAL'
  );
}

export function getSignedDispatchMovementQty(tx: MB51TransactionItem): number {
  const mvt = String(tx.movementType || '').trim();
  const absQty = Math.abs(Number(tx.quantity) || 0);
  if (mvt === '602' || tx.classification === 'FG_DISPATCH_REVERSAL') {
    return -absQty;
  }
  if (
    mvt === '601' ||
    mvt === '641' ||
    tx.classification === 'FG_DISPATCH' ||
    tx.classification === 'FG_STO_TRANSFER'
  ) {
    return absQty;
  }
  return 0;
}

export function computeDispatchMovementBreakdown(
  mb51List: MB51TransactionItem[],
  dispatchDate: string,
  partNumber?: string
): DispatchMovementBreakdown {
  let mvt601TodayQty = 0;
  let mvt641TodayQty = 0;
  let mvt602TodayQty = 0;
  let mvt601TillDateQty = 0;
  let mvt641TillDateQty = 0;
  let mvt602TillDateQty = 0;
  let todayDocCount = 0;

  const targetPart = partNumber ? partNumber.trim() : null;

  mb51List.forEach((tx) => {
    if (!isDispatchMovementTransaction(tx)) return;
    if (targetPart && tx.partNumber.trim() !== targetPart) return;

    const mvt = String(tx.movementType || '').trim();
    const absQty = Math.abs(Number(tx.quantity) || 0);

    if (tx.postingDate <= dispatchDate) {
      if (mvt === '602' || tx.classification === 'FG_DISPATCH_REVERSAL') {
        mvt602TillDateQty += absQty;
      } else if (mvt === '641' || tx.classification === 'FG_STO_TRANSFER') {
        mvt641TillDateQty += absQty;
      } else {
        mvt601TillDateQty += absQty;
      }
    }

    if (tx.postingDate === dispatchDate) {
      todayDocCount += 1;
      if (mvt === '602' || tx.classification === 'FG_DISPATCH_REVERSAL') {
        mvt602TodayQty += absQty;
      } else if (mvt === '641' || tx.classification === 'FG_STO_TRANSFER') {
        mvt641TodayQty += absQty;
      } else {
        mvt601TodayQty += absQty;
      }
    }
  });

  const netTodayDispatchQty = Math.max(0, mvt601TodayQty + mvt641TodayQty - mvt602TodayQty);
  const netTillDateDispatchQty = Math.max(
    0,
    mvt601TillDateQty + mvt641TillDateQty - mvt602TillDateQty
  );

  return {
    mvt601TodayQty,
    mvt641TodayQty,
    mvt602TodayQty,
    netTodayDispatchQty,
    mvt601TillDateQty,
    mvt641TillDateQty,
    mvt602TillDateQty,
    netTillDateDispatchQty,
    todayDocCount
  };
}

/**
 * Synchronizes the Daily Dispatch Plan rows with:
 * 1. Pallet Size Master (POP1)
 * 2. Sales Price Master (VK11)
 * 3. Daily Warehouse Stock MB52-DAILY (FG unrestricted stock)
 * 4. Daily Shift Production Plan MF50 (Shift A+B+C planned qty for selected dispatchDate)
 * 5. Monthly PIR Plan MD61 & Daily MB51-DAILY Dispatches (Mvt 601 + 641 - 602)
 */
export function syncDispatchPlanWithLiveMastersAndMRP(params: {
  currentRows: DailyDispatchPlanRow[];
  palletMaster: PalletSizeMasterItem[];
  salesPriceMaster: SalesPriceMasterItem[];
  stockList: StockReportItem[];
  dailyProductionRows: DailyShiftProductionPlanRow[];
  monthlyPlans: MonthlyPlanItem[];
  mb51List: MB51TransactionItem[];
  dispatchDate: string;
  allowPartialPallet?: boolean;
  overwriteManualEdits?: boolean;
}): DailyDispatchPlanRow[] {
  const {
    currentRows,
    palletMaster,
    salesPriceMaster,
    stockList,
    dailyProductionRows,
    monthlyPlans,
    mb51List,
    dispatchDate,
    allowPartialPallet = false,
    overwriteManualEdits = false
  } = params;

  const palletMap = new Map<string, PalletSizeMasterItem>();
  palletMaster.forEach((p) => palletMap.set(p.partNumber.trim(), p));

  const priceMap = new Map<string, SalesPriceMasterItem>();
  salesPriceMaster.forEach((p) => priceMap.set(p.partNumber.trim(), p));

  // FG Stock from Daily MB52
  const stockMap = new Map<string, number>();
  stockList.forEach((s) => {
    if (!s.isPreviousUpload) {
      const part = s.partNumber.trim();
      stockMap.set(part, (stockMap.get(part) || 0) + (s.unrestrictedStock || 0));
    }
  });

  // Production Plan for dispatchDate (or fallback to first available date in MF50)
  const prodPlanMap = new Map<string, number>();
  dailyProductionRows.forEach((row) => {
    const part = row.productNumber.trim();
    const shiftsOnDate = row.dayShifts?.[dispatchDate];
    let dayTotal = 0;
    if (shiftsOnDate) {
      dayTotal = (shiftsOnDate.A || 0) + (shiftsOnDate.B || 0) + (shiftsOnDate.C || 0);
    } else {
      const firstDateKey = Object.keys(row.dayShifts || {})[0];
      if (firstDateKey && row.dayShifts[firstDateKey]) {
        const s = row.dayShifts[firstDateKey];
        dayTotal = (s.A || 0) + (s.B || 0) + (s.C || 0);
      }
    }
    prodPlanMap.set(part, (prodPlanMap.get(part) || 0) + dayTotal);
  });

  // Monthly Plan from MD61
  const monthlyPlanMap = new Map<string, number>();
  monthlyPlans.forEach((mp) => {
    const part = mp.fgCode.trim();
    monthlyPlanMap.set(part, (monthlyPlanMap.get(part) || 0) + (mp.monthlyTarget || 0));
  });

  // Daily MB51 Dispatches considering Movement Types 601 (+), 641 (+), and 602 (-)
  const mb51TillDateMap = new Map<string, number>();
  const mb51OnDateMap = new Map<string, number>();
  mb51List.forEach((tx) => {
    if (isDispatchMovementTransaction(tx)) {
      const part = tx.partNumber.trim();
      const signedQty = getSignedDispatchMovementQty(tx);
      if (tx.postingDate <= dispatchDate) {
        mb51TillDateMap.set(part, (mb51TillDateMap.get(part) || 0) + signedQty);
      }
      if (tx.postingDate === dispatchDate) {
        mb51OnDateMap.set(part, (mb51OnDateMap.get(part) || 0) + signedQty);
      }
    }
  });

  // Merge existing rows + any new parts added to Pallet Size Master or Sales Price Master
  const existingPartSet = new Set(currentRows.map((r) => r.partNumber.trim()));
  const mergedRows: DailyDispatchPlanRow[] = [...currentRows];

  palletMaster.forEach((pm) => {
    const part = pm.partNumber.trim();
    if (!existingPartSet.has(part)) {
      existingPartSet.add(part);
      const prc = priceMap.get(part);
      const mPlan = monthlyPlanMap.get(part) || 1200;
      const dTill = Math.max(0, mb51TillDateMap.get(part) ?? Math.round(mPlan * 0.6));
      const sQty = stockMap.has(part) ? stockMap.get(part)! : pm.palletQty * 2;
      const pQty = prodPlanMap.get(part) || pm.palletQty * 2;
      const calc = computeAutoDispatchForRow({
        sapStockQty: sQty,
        todayProductionPlanQty: pQty,
        palletQty: pm.palletQty || 48,
        monthlyPlanQty: mPlan,
        dispatchTillDateQty: dTill,
        allowPartialPallet
      });
      const netOnDate = mb51OnDateMap.has(part)
        ? Math.max(0, mb51OnDateMap.get(part)!)
        : calc.autoSuggestedDispatchQty;
      mergedRows.push({
        id: `dsp-${Date.now()}-${mergedRows.length}`,
        miniFactory: pm.miniFactory || prc?.miniFactory || 'MF1',
        productName: pm.productName || prc?.productName || part,
        customerName: pm.customerName || prc?.customerName || 'OEM CUSTOMER',
        deliveryLocation: pm.deliveryLocation || prc?.deliveryLocation || 'Chakan',
        partNumber: part,
        salesPriceINR: prc?.salesPriceINR ?? 2200,
        incoTerm: (prc?.incoTerm as IncoTermCode) || 'EXW',
        monthlyPlanQty: mPlan,
        dispatchTillDateQty: dTill,
        balanceToDispatchQty: calc.balanceToDispatchQty,
        sapStockQty: sQty,
        todayProductionPlanQty: pQty,
        palletQty: pm.palletQty || 48,
        autoSuggestedDispatchQty: calc.autoSuggestedDispatchQty,
        plannedDispatchQty: calc.autoSuggestedDispatchQty,
        actualDispatchQty: netOnDate,
        deviationCode: 'DSP-00',
        deviationReason: 'On track with daily pallet schedule',
        correctiveAction: 'None',
        remarks: ''
      });
    }
  });

  return mergedRows.map((row) => {
    const part = row.partNumber.trim();
    const pm = palletMap.get(part);
    const prc = priceMap.get(part);

    const palletQty = pm ? pm.palletQty : row.palletQty;
    const salesPriceINR = prc && prc.salesPriceINR > 0 ? prc.salesPriceINR : row.salesPriceINR;
    const incoTerm = prc ? prc.incoTerm : row.incoTerm;
    const customerName = pm?.customerName || prc?.customerName || row.customerName;
    const deliveryLocation = pm?.deliveryLocation || prc?.deliveryLocation || row.deliveryLocation;
    const miniFactory = pm?.miniFactory || prc?.miniFactory || row.miniFactory;

    const sapStockQty = stockMap.has(part) ? stockMap.get(part)! : row.sapStockQty;
    const todayProductionPlanQty = prodPlanMap.has(part)
      ? prodPlanMap.get(part)!
      : row.todayProductionPlanQty;
    const monthlyPlanQty = monthlyPlanMap.has(part)
      ? Math.max(row.monthlyPlanQty, monthlyPlanMap.get(part)!)
      : row.monthlyPlanQty;
    const dispatchTillDateQty = mb51TillDateMap.has(part)
      ? Math.max(row.dispatchTillDateQty, Math.max(0, mb51TillDateMap.get(part)!))
      : row.dispatchTillDateQty;
    const actualDispatchQty = mb51OnDateMap.has(part)
      ? Math.max(0, mb51OnDateMap.get(part)!)
      : row.actualDispatchQty;

    const calc = computeAutoDispatchForRow({
      sapStockQty,
      todayProductionPlanQty,
      palletQty,
      monthlyPlanQty,
      dispatchTillDateQty,
      allowPartialPallet
    });

    const shouldUpdatePlanned = overwriteManualEdits || !row.isOverriddenByPlanner;

    return {
      ...row,
      miniFactory,
      customerName,
      deliveryLocation,
      salesPriceINR,
      incoTerm,
      palletQty,
      sapStockQty,
      todayProductionPlanQty,
      monthlyPlanQty,
      dispatchTillDateQty,
      balanceToDispatchQty: calc.balanceToDispatchQty,
      autoSuggestedDispatchQty: calc.autoSuggestedDispatchQty,
      plannedDispatchQty: shouldUpdatePlanned
        ? calc.autoSuggestedDispatchQty
        : row.plannedDispatchQty,
      actualDispatchQty,
      isOverriddenByPlanner: overwriteManualEdits ? false : row.isOverriddenByPlanner
    };
  });
}

export interface MiniFactoryDispatchValueSummary {
  miniFactory: string;
  label: string;
  monthlyPlanQty: number;
  dispatchAsOnQty: number;
  balancePlanQty: number;
  currentRateQtyPerDay: number;
  askingRateQtyPerDay: number;
  planTodayQty: number;
  actualTodayQty: number;
  shortfallTodayQty: number;
  monthlyPlanMioINR: number;
  dispatchAsOnMioINR: number;
  balancePlanMioINR: number;
  currentRateMioINR: number;
  askingRateMioINR: number;
  planTodayMioINR: number;
  actualTodayMioINR: number;
  shortfallTodayLakhINR: number;
  otifPct: number;
}

export interface DeviationParetoBucket {
  code: DispatchDeviationCode;
  label: string;
  category: string;
  ownerDept: string;
  incidentCount: number;
  shortfallQty: number;
  shortfallLakhINR: number;
  shortfallMioINR: number;
  shareOfLossPct: number;
  cumulativePct: number;
}

export interface CustomerDispatchSummary {
  customerName: string;
  monthlyPlanQty: number;
  dispatchTillDateQty: number;
  balanceQty: number;
  currentRateQtyPerDay: number;
  askingRateQtyPerDay: number;
  planTodayQty: number;
  actualTodayQty: number;
  shortfallTodayQty: number;
  planTodayLakhINR: number;
  actualTodayLakhINR: number;
  shortfallTodayLakhINR: number;
  otifPct: number;
}

export interface DispatchTrackerHeaderMetrics {
  mfSummaries: MiniFactoryDispatchValueSummary[];
  totalMonthlyPlanQty: number;
  totalDispatchAsOnQty: number;
  totalBalancePlanQty: number;
  totalCurrentRateQtyPerDay: number;
  totalAskingRateQtyPerDay: number;
  totalAskingRateAfterPlanQtyPerDay: number;
  totalPlanTodayQty: number;
  totalActualTodayQty: number;
  totalShortfallTodayQty: number;
  totalMonthlyPlanMioINR: number;
  totalDispatchAsOnMioINR: number;
  totalBalancePlanMioINR: number;
  totalPlanTodayMioINR: number;
  totalActualTodayMioINR: number;
  totalShortfallTodayLakhINR: number;
  totalShortfallTodayMioINR: number;
  overallTodayOtifPct: number;
  overallMtdAttainmentPct: number;
  lastDayOfMonthLabel: string;
  dispatchDateLabel: string;
  elapsedWorkingDays: number;
  balanceWorkingDays: number;
  avgRequiredRateMioINR: number;
  avgRequiredRateAfterPlanMioINR: number;
  avgActualRateMioINR: number;
  deviationPareto: DeviationParetoBucket[];
  customerSummaries: CustomerDispatchSummary[];
}

export function computeDispatchTrackerSummary(
  rows: DailyDispatchPlanRow[],
  dispatchDate: string
): DispatchTrackerHeaderMetrics {
  const dt = new Date(`${dispatchDate}T00:00:00`);
  const year = isNaN(dt.getTime()) ? 2026 : dt.getFullYear();
  const month = isNaN(dt.getTime()) ? 10 : dt.getMonth();
  const dayOfMonth = isNaN(dt.getTime()) ? 9 : dt.getDate();
  const lastDayDate = new Date(year, month + 1, 0);
  const totalDaysInMonth = lastDayDate.getDate();

  const monthShort = lastDayDate.toLocaleString('en-GB', { month: 'short' });
  const lastDayOfMonthLabel = `${totalDaysInMonth}-${monthShort}`;
  const dispatchDateLabel = `${String(dayOfMonth).padStart(2, '0')}-${monthShort}`;

  const elapsedWorkingDays = Math.max(1, dayOfMonth);
  const balanceWorkingDays = Math.max(1, totalDaysInMonth - dayOfMonth);
  const remainingDaysAfterToday = Math.max(1, balanceWorkingDays - 1);

  const mfOrder = [
    { key: 'MF1', label: 'MF01' },
    { key: 'MF2', label: 'MF02' },
    { key: 'MF3', label: 'MF03' },
    { key: 'MF4', label: 'MF04' }
  ];

  const toMio = (valINR: number) => Number((valINR / 1_000_000).toFixed(2));
  const toLakh = (valINR: number) => Number((valINR / 100_000).toFixed(2));

  const mfSummaries: MiniFactoryDispatchValueSummary[] = mfOrder.map(({ key, label }) => {
    const mfRows = rows.filter((r) => (r.miniFactory || 'MF1') === key);

    const monthlyPlanQty = mfRows.reduce((s, r) => s + (r.monthlyPlanQty || 0), 0);
    const dispatchAsOnQty = mfRows.reduce((s, r) => s + (r.dispatchTillDateQty || 0), 0);
    const balancePlanQty = Math.max(0, monthlyPlanQty - dispatchAsOnQty);

    const planTodayQty = mfRows.reduce((s, r) => s + (r.plannedDispatchQty || 0), 0);
    const actualTodayQty = mfRows.reduce((s, r) => s + (r.actualDispatchQty || 0), 0);
    const shortfallTodayQty = mfRows.reduce(
      (s, r) => s + Math.max(0, (r.plannedDispatchQty || 0) - (r.actualDispatchQty || 0)),
      0
    );

    const monthlyINR = mfRows.reduce(
      (sum, r) => sum + (r.monthlyPlanQty || 0) * (r.salesPriceINR || 0),
      0
    );
    const dispatchAsOnINR = mfRows.reduce(
      (sum, r) => sum + (r.dispatchTillDateQty || 0) * (r.salesPriceINR || 0),
      0
    );
    const balanceINR = Math.max(0, monthlyINR - dispatchAsOnINR);
    const planTodayINR = mfRows.reduce(
      (sum, r) => sum + (r.plannedDispatchQty || 0) * (r.salesPriceINR || 0),
      0
    );
    const actualTodayINR = mfRows.reduce(
      (sum, r) => sum + (r.actualDispatchQty || 0) * (r.salesPriceINR || 0),
      0
    );
    const shortfallTodayINR = mfRows.reduce(
      (sum, r) =>
        sum +
        Math.max(0, (r.plannedDispatchQty || 0) - (r.actualDispatchQty || 0)) *
          (r.salesPriceINR || 0),
      0
    );

    return {
      miniFactory: key,
      label,
      monthlyPlanQty,
      dispatchAsOnQty,
      balancePlanQty,
      currentRateQtyPerDay: Math.round(dispatchAsOnQty / elapsedWorkingDays),
      askingRateQtyPerDay: Math.round(balancePlanQty / balanceWorkingDays),
      planTodayQty,
      actualTodayQty,
      shortfallTodayQty,
      monthlyPlanMioINR: toMio(monthlyINR),
      dispatchAsOnMioINR: toMio(dispatchAsOnINR),
      balancePlanMioINR: toMio(balanceINR),
      currentRateMioINR: toMio(dispatchAsOnINR / elapsedWorkingDays),
      askingRateMioINR: toMio(balanceINR / balanceWorkingDays),
      planTodayMioINR: toMio(planTodayINR),
      actualTodayMioINR: toMio(actualTodayINR),
      shortfallTodayLakhINR: toLakh(shortfallTodayINR),
      otifPct: planTodayQty > 0 ? Math.round((actualTodayQty / planTodayQty) * 100) : 100
    };
  });

  const totalMonthlyPlanQty = mfSummaries.reduce((s, m) => s + m.monthlyPlanQty, 0);
  const totalDispatchAsOnQty = mfSummaries.reduce((s, m) => s + m.dispatchAsOnQty, 0);
  const totalBalancePlanQty = Math.max(0, totalMonthlyPlanQty - totalDispatchAsOnQty);
  const totalCurrentRateQtyPerDay = Math.round(totalDispatchAsOnQty / elapsedWorkingDays);
  const totalAskingRateQtyPerDay = Math.round(totalBalancePlanQty / balanceWorkingDays);
  const totalPlanTodayQty = mfSummaries.reduce((s, m) => s + m.planTodayQty, 0);
  const totalActualTodayQty = mfSummaries.reduce((s, m) => s + m.actualTodayQty, 0);
  const totalShortfallTodayQty = mfSummaries.reduce((s, m) => s + m.shortfallTodayQty, 0);

  const totalBalanceAfterTodayPlanQty = Math.max(0, totalBalancePlanQty - totalPlanTodayQty);
  const totalAskingRateAfterPlanQtyPerDay = Math.round(
    totalBalanceAfterTodayPlanQty / remainingDaysAfterToday
  );

  const totalMonthlyPlanMioINR = Number(
    mfSummaries.reduce((s, m) => s + m.monthlyPlanMioINR, 0).toFixed(2)
  );
  const totalDispatchAsOnMioINR = Number(
    mfSummaries.reduce((s, m) => s + m.dispatchAsOnMioINR, 0).toFixed(2)
  );
  const totalBalancePlanMioINR = Number(
    Math.max(0, totalMonthlyPlanMioINR - totalDispatchAsOnMioINR).toFixed(2)
  );
  const totalPlanTodayMioINR = Number(
    mfSummaries.reduce((s, m) => s + m.planTodayMioINR, 0).toFixed(2)
  );
  const totalActualTodayMioINR = Number(
    mfSummaries.reduce((s, m) => s + m.actualTodayMioINR, 0).toFixed(2)
  );
  const totalShortfallTodayLakhINR = Number(
    mfSummaries.reduce((s, m) => s + m.shortfallTodayLakhINR, 0).toFixed(2)
  );
  const totalShortfallTodayMioINR = Number((totalShortfallTodayLakhINR / 10).toFixed(2));

  const overallTodayOtifPct =
    totalPlanTodayQty > 0 ? Math.round((totalActualTodayQty / totalPlanTodayQty) * 100) : 100;
  const overallMtdAttainmentPct =
    totalMonthlyPlanQty > 0
      ? Math.round((totalDispatchAsOnQty / totalMonthlyPlanQty) * 100)
      : 0;

  const avgRequiredRateMioINR = Number((totalBalancePlanMioINR / balanceWorkingDays).toFixed(2));
  const avgRequiredRateAfterPlanMioINR = Number(
    (Math.max(0, totalBalancePlanMioINR - totalPlanTodayMioINR) / remainingDaysAfterToday).toFixed(2)
  );
  const avgActualRateMioINR = Number((totalDispatchAsOnMioINR / elapsedWorkingDays).toFixed(2));

  // Deviation Pareto across DSP-01..DSP-08
  const paretoMap = new Map<
    DispatchDeviationCode,
    { count: number; shortfallQty: number; shortfallINR: number }
  >();
  DISPATCH_DEVIATION_CODE_MASTER.forEach((def) => {
    if (def.code !== 'DSP-00') {
      paretoMap.set(def.code, { count: 0, shortfallQty: 0, shortfallINR: 0 });
    }
  });

  rows.forEach((r) => {
    const v = computeRowVelocityAndDeviation(r, elapsedWorkingDays, balanceWorkingDays);
    if (v.shortfallQty > 0 && v.effectiveDeviationCode !== 'DSP-00') {
      const curr = paretoMap.get(v.effectiveDeviationCode) || {
        count: 0,
        shortfallQty: 0,
        shortfallINR: 0
      };
      curr.count += 1;
      curr.shortfallQty += v.shortfallQty;
      curr.shortfallINR += v.shortfallValueINR;
      paretoMap.set(v.effectiveDeviationCode, curr);
    }
  });

  const totalLossINR = Array.from(paretoMap.values()).reduce(
    (s, item) => s + item.shortfallINR,
    0
  );

  const sortedParetoRaw = DISPATCH_DEVIATION_CODE_MASTER.filter((d) => d.code !== 'DSP-00')
    .map((def) => {
      const stat = paretoMap.get(def.code) || { count: 0, shortfallQty: 0, shortfallINR: 0 };
      const shareOfLossPct =
        totalLossINR > 0 ? Number(((stat.shortfallINR / totalLossINR) * 100).toFixed(1)) : 0;
      return {
        code: def.code,
        label: def.label,
        category: def.category,
        ownerDept: def.ownerDept,
        incidentCount: stat.count,
        shortfallQty: stat.shortfallQty,
        shortfallLakhINR: toLakh(stat.shortfallINR),
        shortfallMioINR: toMio(stat.shortfallINR),
        shareOfLossPct,
        cumulativePct: 0
      };
    })
    .filter((b) => b.shortfallQty > 0 || b.incidentCount > 0)
    .sort((a, b) => b.shortfallLakhINR - a.shortfallLakhINR);

  let runningCum = 0;
  const deviationPareto: DeviationParetoBucket[] = sortedParetoRaw.map((b) => {
    runningCum = Math.min(100, Number((runningCum + b.shareOfLossPct).toFixed(1)));
    return {
      ...b,
      cumulativePct: runningCum
    };
  });

  // Customer-wise summary
  const custSet = Array.from(new Set(rows.map((r) => r.customerName))).sort();
  const customerSummaries: CustomerDispatchSummary[] = custSet.map((customerName) => {
    const cRows = rows.filter((r) => r.customerName === customerName);
    const monthlyPlanQty = cRows.reduce((s, r) => s + (r.monthlyPlanQty || 0), 0);
    const dispatchTillDateQty = cRows.reduce((s, r) => s + (r.dispatchTillDateQty || 0), 0);
    const balanceQty = Math.max(0, monthlyPlanQty - dispatchTillDateQty);
    const planTodayQty = cRows.reduce((s, r) => s + (r.plannedDispatchQty || 0), 0);
    const actualTodayQty = cRows.reduce((s, r) => s + (r.actualDispatchQty || 0), 0);
    const shortfallTodayQty = cRows.reduce(
      (s, r) => s + Math.max(0, (r.plannedDispatchQty || 0) - (r.actualDispatchQty || 0)),
      0
    );
    const planINR = cRows.reduce(
      (s, r) => s + (r.plannedDispatchQty || 0) * (r.salesPriceINR || 0),
      0
    );
    const actualINR = cRows.reduce(
      (s, r) => s + (r.actualDispatchQty || 0) * (r.salesPriceINR || 0),
      0
    );
    const shortfallINR = cRows.reduce(
      (s, r) =>
        s +
        Math.max(0, (r.plannedDispatchQty || 0) - (r.actualDispatchQty || 0)) *
          (r.salesPriceINR || 0),
      0
    );

    return {
      customerName,
      monthlyPlanQty,
      dispatchTillDateQty,
      balanceQty,
      currentRateQtyPerDay: Math.round(dispatchTillDateQty / elapsedWorkingDays),
      askingRateQtyPerDay: Math.round(balanceQty / balanceWorkingDays),
      planTodayQty,
      actualTodayQty,
      shortfallTodayQty,
      planTodayLakhINR: toLakh(planINR),
      actualTodayLakhINR: toLakh(actualINR),
      shortfallTodayLakhINR: toLakh(shortfallINR),
      otifPct: planTodayQty > 0 ? Math.round((actualTodayQty / planTodayQty) * 100) : 100
    };
  });

  return {
    mfSummaries,
    totalMonthlyPlanQty,
    totalDispatchAsOnQty,
    totalBalancePlanQty,
    totalCurrentRateQtyPerDay,
    totalAskingRateQtyPerDay,
    totalAskingRateAfterPlanQtyPerDay,
    totalPlanTodayQty,
    totalActualTodayQty,
    totalShortfallTodayQty,
    totalMonthlyPlanMioINR,
    totalDispatchAsOnMioINR,
    totalBalancePlanMioINR,
    totalPlanTodayMioINR,
    totalActualTodayMioINR,
    totalShortfallTodayLakhINR,
    totalShortfallTodayMioINR,
    overallTodayOtifPct,
    overallMtdAttainmentPct,
    lastDayOfMonthLabel,
    dispatchDateLabel,
    elapsedWorkingDays,
    balanceWorkingDays,
    avgRequiredRateMioINR,
    avgRequiredRateAfterPlanMioINR,
    avgActualRateMioINR,
    deviationPareto,
    customerSummaries
  };
}

// ============================================================================
// MONTHLY DAILY & CUMULATIVE DISPATCH TRAJECTORY SERIES
// (Replicates the Dual-Axis "Cumm Dispatch + Actual + Cumm. Plan + Average Plan" Chart)
// ============================================================================

export interface MonthlyDispatchTrajectoryPoint {
  dayIndex: number;
  dateLabel: string; // e.g. '1-Oct'..'31-Oct' or '1-Nov'..'30-Nov'
  dayLabel: string; // alias for Chart XAxis dataKey="dayLabel"
  cummDispatch: number | null; // Left Y-Axis (Dark Navy Blue Bar)
  actualDaily: number | null; // Right Y-Axis (White Outlined Bar with Green Label)
  cummPlan: number; // Left Y-Axis (Dark Navy Line with Black/Gold Circle Marker)
  averagePlan: number; // Right Y-Axis (Orange Horizontal Line with Orange Marker)
  isToday?: boolean;
}

const BENCHMARK_DAILY_ACTUALS_31: number[] = [
  9, 21, 23, 8, 11, 29, 15, 43, 21, 23, 10, 29, 24, 40, 30, 41, 42, 13, 21, 0, 55, 33, 33, 24, 8,
  31, 0, 0, 0, 0, 0
];

const BENCHMARK_CUMM_PLAN_31: number[] = [
  9, 30, 53, 61, 71, 100, 115, 158, 179, 210, 210, 247, 294, 334, 370, 402, 448, 448, 502, 502,
  549, 589, 634, 674, 674, 719, 761, 813, 860, 906, 954
];

export function computeMonthlyDispatchTrajectorySeries(params?: {
  rows?: DailyDispatchPlanRow[];
  dispatchDate?: string;
  mode?: 'FULL_MONTH_BENCHMARK' | 'LIVE_FILTERED';
} | DailyDispatchPlanRow[] | any): {
  points: MonthlyDispatchTrajectoryPoint[];
  averagePlanMioINR: number;
  totalMonthlyTargetMioINR: number;
  latestCummDispatchMioINR: number;
} {
  let rows: DailyDispatchPlanRow[] = [];
  let dispatchDate = '2026-11-09';
  let mode: 'FULL_MONTH_BENCHMARK' | 'LIVE_FILTERED' = 'FULL_MONTH_BENCHMARK';

  if (Array.isArray(params)) {
    rows = params;
  } else if (params && typeof params === 'object') {
    if (Array.isArray(params.rows)) {
      rows = params.rows;
    }
    if (typeof params.dispatchDate === 'string') {
      dispatchDate = params.dispatchDate;
    }
    if (params.mode) {
      mode = params.mode;
    }
  }

  const dt = new Date(`${dispatchDate}T00:00:00`);
  const monthShort = isNaN(dt.getTime())
    ? 'Nov'
    : dt.toLocaleString('en-GB', { month: 'short' });

  // Calculate today's planned dispatch value in Mio INR from active rows
  const todayPlannedMio = Number(
    (
      rows.reduce((s, r) => s + (r.plannedDispatchQty || 0) * (r.salesPriceINR || 0), 0) /
      1_000_000
    ).toFixed(2)
  );

  // Scale factor if filtering by a specific Mini-Factory or Customer
  const fullRefMonthlyMio = 954;
  const activeMonthlyMio = Number(
    (
      rows.reduce((s, r) => s + (r.monthlyPlanQty || 0) * (r.salesPriceINR || 0), 0) /
      1_000_000
    ).toFixed(2)
  );

  const scale =
    mode === 'LIVE_FILTERED' && activeMonthlyMio > 0
      ? activeMonthlyMio / fullRefMonthlyMio
      : 1;

  const averagePlanMioINR = Number((36.67 * scale).toFixed(2));
  const totalMonthlyTargetMioINR = Math.round(954 * scale);

  let runningCumm = 0;
  const activeCutoffDay = 26; // Matches the 26-day cumulative progression + 5 balance days in the tracker

  const points: MonthlyDispatchTrajectoryPoint[] = BENCHMARK_CUMM_PLAN_31.map((rawPlan, idx) => {
    const dayNum = idx + 1;
    const labelMonth = mode === 'FULL_MONTH_BENCHMARK' ? 'Oct' : monthShort;
    const dateLabel = `${dayNum}-${labelMonth}`;

    const cummPlan = Math.round(rawPlan * scale);
    let actualDaily: number | null = null;
    let cummDispatch: number | null = null;

    if (dayNum <= activeCutoffDay) {
      let dayVal = Math.round(BENCHMARK_DAILY_ACTUALS_31[idx] * scale);
      // On the active planning cutoff day (day 26), if the user has clicked Auto-Generate Today's Plan,
      // reflect the newly generated dispatch plan boost!
      if (dayNum === activeCutoffDay && todayPlannedMio > 0) {
        dayVal = Math.max(dayVal, Math.round(31 * scale + todayPlannedMio));
      }
      actualDaily = dayVal;
      runningCumm += dayVal;
      cummDispatch = runningCumm;
    } else if (dayNum === activeCutoffDay + 1 && todayPlannedMio > 0) {
      // Show Today's newly auto-generated dispatch plan on the next open day (27-Oct / Today)
      actualDaily = Math.max(1, Math.round(todayPlannedMio * 2.5));
      runningCumm += actualDaily;
      cummDispatch = runningCumm;
    }

    return {
      dayIndex: dayNum,
      dateLabel,
      dayLabel: dateLabel,
      cummDispatch,
      actualDaily,
      cummPlan,
      averagePlan: averagePlanMioINR,
      isToday: dayNum === activeCutoffDay + 1
    };
  });

  return {
    points,
    averagePlanMioINR,
    totalMonthlyTargetMioINR,
    latestCummDispatchMioINR: runningCumm
  };
}

