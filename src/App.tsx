import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FlaskConical,
  Sliders,
  ShieldCheck,
  RotateCcw,
  X,
  Save,
  AlertTriangle
} from 'lucide-react';
import {
  MRPSimulationModal,
  MRPSimulationParameters
} from './components/WeeklyMRP/MRPSimulationModal';
import {
  BOMItem,
  VendorBuyerItem,
  WeekDefinition,
  MonthlyPlanItem,
  MB51TransactionItem,
  StockReportItem,
  VendorDeliverySchedule,
  MondayReviewActionItem,
  FGPlanFreezeItem,
  VendorDeliveryScheduleChangeLog,
  UserRole,
  LineCapacityMasterItem,
  LineCapacityStudyConfig,
  PartCommunicationLogEntry,
  DailyShiftProductionPlanRow,
  ChangeoverMatrixItem,
  ProductionPlanVsActualItem,
  PalletSizeMasterItem,
  SalesPriceMasterItem,
  DailyDispatchPlanRow
} from './types';
import {
  INITIAL_BOM_MASTER,
  INITIAL_VENDOR_BUYER_MASTER,
  INITIAL_WEEK_DEFINITIONS,
  INITIAL_MONTHLY_PLANS,
  INITIAL_MB51_TRANSACTIONS,
  INITIAL_STOCK_REPORT,
  INITIAL_DAILY_MB51_TRANSACTIONS,
  INITIAL_DAILY_STOCK_REPORT,
  INITIAL_VENDOR_DELIVERY_SCHEDULES,
  INITIAL_MONDAY_REVIEW_ACTIONS,
  INITIAL_PLAN_FREEZE_ITEMS,
  INITIAL_DELIVERY_CHANGE_LOGS,
  INITIAL_LINE_CAPACITY_MASTER,
  INITIAL_LINE_CAPACITY_CONFIG,
  INITIAL_PART_COMMUNICATION_LOGS
} from './data/sapInitialData';
import {
  INITIAL_DAILY_PRODUCTION_PLAN_ROWS,
  INITIAL_CHANGEOVER_MATRIX,
  INITIAL_PRODUCTION_PLAN_VS_ACTUAL
} from './utils/productionPlanEngine';
import {
  INITIAL_PALLET_SIZE_MASTER,
  INITIAL_SALES_PRICE_MASTER,
  INITIAL_DAILY_DISPATCH_PLAN_ROWS
} from './utils/dispatchPlanEngine';
import { normalizeToISODate } from './utils/mb52LockEngine';
import { computeLineCapacityStudy } from './utils/lineCapacityEngine';
import { computeUpcomingCapacityForecast } from './utils/capacityForecastEngine';

// Layout Components
import { Header } from './components/Header';
import { Sidebar, SubViewTab } from './components/Sidebar';
import { PageHelpModal } from './components/PageHelpModal';
import {
  GlobalFilterBar,
  GlobalMaterialCategoryFilter,
  LineFilterOption,
  VendorFilterOption
} from './components/GlobalFilterBar';
import { UniversalTableSortManager } from './components/UniversalTableSortManager';

// Master Data Components
import { BOMMasterManager } from './components/MasterData/BOMMasterManager';
import { VendorBuyerManager } from './components/MasterData/VendorBuyerManager';
import { LineCapacityMasterManager } from './components/MasterData/LineCapacityMasterManager';
import { PalletSizeMasterManager } from './components/MasterData/PalletSizeMasterManager';
import { SalesPriceMasterManager } from './components/MasterData/SalesPriceMasterManager';

// Monthly Upload Components
import { WeekDefinitionManager } from './components/MonthlyUpload/WeekDefinitionManager';
import { MonthlyPlanManager } from './components/MonthlyUpload/MonthlyPlanManager';

// Monday Upload Components
import { MB51ReportManager } from './components/MondayUpload/MB51ReportManager';
import { StockReportManager } from './components/MondayUpload/StockReportManager';

// Weekly MRP & Supply Views
import { MondayReviewCockpit } from './components/WeeklyMRP/MondayReviewCockpit';
import { OperationalLineCapacityView } from './components/WeeklyMRP/OperationalLineCapacityView';
import { PartShortageRootCauseAnalysisView } from './components/Analytics/PartShortageRootCauseAnalysisView';
import { SupplyChainCriticalMaterialOnePager } from './components/Analytics/SupplyChainCriticalMaterialOnePager';
import { MaterialTrendExplorerModal } from './components/Analytics/MaterialTrendExplorerModal';
import { ManagementProductionLossReport } from './components/Analytics/ManagementProductionLossReport';
import {
  AlertManagementPanel,
  AlertToastContainer,
  evaluateAlertThresholds,
  DEFAULT_ALERT_THRESHOLD_CONFIG,
  AlertThresholdConfig,
  AlertBreachEvent
} from './components/Alerts/AlertManagementPanel';
import { PerformanceDashboard } from './components/Analytics/PerformanceDashboard';
import { VendorScheduleManager } from './components/WeeklyMRP/VendorScheduleManager';
import { WeeklyFGSupplyView } from './components/WeeklyMRP/WeeklyFGSupplyView';
import { WeeklyRMSupplyView } from './components/WeeklyMRP/WeeklyRMSupplyView';
import { AuditLogView } from './components/WeeklyMRP/AuditLogView';
import { DailyProductionPlanWorkspace } from './components/WeeklyMRP/DailyProductionPlanWorkspace';
import { DailyDispatchPlanWorkspace } from './components/WeeklyMRP/DailyDispatchPlanWorkspace';
import { computeRMWeeklyRequirements } from './utils/weeklyMrpEngine';
import { findTCodeBySubView, resolveSAPCommand } from './data/sapTCodeRegistry';
import { SAPEasyAccessWorkspace } from './components/SAP/SAPEasyAccessWorkspace';
import { SAPSE16NTableBrowser } from './components/SAP/SAPSE16NTableBrowser';
import { SAPStatusBar, SAPStatusMessage } from './components/SAP/SAPStatusBar';
import {
  NiyojanLogonScreen,
  NIYOJAN_USER_ACCOUNTS
} from './components/SAP/NiyojanLogonScreen';

interface MRPSimulationSnapshot {
  boms: BOMItem[];
  vendorBuyers: VendorBuyerItem[];
  weeks: WeekDefinition[];
  monthlyPlans: MonthlyPlanItem[];
  mb51List: MB51TransactionItem[];
  stockList: StockReportItem[];
  openingStockDate: string;
  dailyStockList: StockReportItem[];
  dailyMb51List: MB51TransactionItem[];
  dailyOpeningStockDate: string;
  vendorDeliverySchedules: VendorDeliverySchedule[];
  mondayReviewActions: MondayReviewActionItem[];
  planFreezeList: FGPlanFreezeItem[];
  deliveryScheduleChangeLogs: VendorDeliveryScheduleChangeLog[];
  partCommunicationLogs: PartCommunicationLogEntry[];
  lineCapacityMaster: LineCapacityMasterItem[];
  lineCapacityConfig: LineCapacityStudyConfig;
  dailyProductionPlanRows: DailyShiftProductionPlanRow[];
  changeoverMatrix: ChangeoverMatrixItem[];
  planVsActualList: ProductionPlanVsActualItem[];
  palletSizeMaster: PalletSizeMasterItem[];
  salesPriceMaster: SalesPriceMasterItem[];
  dailyDispatchPlanRows: DailyDispatchPlanRow[];
}

export default function App() {
  // Navigation State (Auto-Collapsible Left Panel enabled by default)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    const saved = localStorage.getItem('niyojan_sidebar_collapsed');
    return saved !== null ? saved === 'true' : true;
  });
  const [isSidebarAutoCollapse, setIsSidebarAutoCollapse] = useState(() => {
    const saved = localStorage.getItem('niyojan_sidebar_auto_collapse');
    return saved !== null ? saved === 'true' : true;
  });
  const [activeSubView, setActiveSubView] = useState<SubViewTab>(() => {
    const saved = localStorage.getItem('sap_active_subview_v2');
    return (saved as SubViewTab) || 'daily_production_plan';
  });

  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    const saved = localStorage.getItem('sap_current_role');
    return (saved as UserRole) || 'demand_planner';
  });

  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    const saved = sessionStorage.getItem('niyojan_logged_in');
    return saved === 'true';
  });

  const loggedInUserAccount = useMemo(() => {
    return (
      NIYOJAN_USER_ACCOUNTS.find((u) => u.role === currentRole) || NIYOJAN_USER_ACCOUNTS[0]
    );
  }, [currentRole]);

  const [selectedMonth, setSelectedMonth] = useState<string>('2026-08');
  const [isHelpModalOpen, setIsHelpModalOpen] = useState<boolean>(false);

  // Persistent Global Filter Bar State
  const [selectedLineFilter, setSelectedLineFilter] = useState<string>('ALL');
  const [selectedVendorFilter, setSelectedVendorFilter] = useState<string>('ALL');
  const [selectedCategoryFilter, setSelectedCategoryFilter] =
    useState<GlobalMaterialCategoryFilter>('ALL');

  // Dark Mode State
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('niyojan_dark_mode');
    if (saved !== null) {
      return saved === 'true';
    }
    return false;
  });

  useEffect(() => {
    localStorage.setItem('niyojan_dark_mode', String(isDarkMode));
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => !prev);
  };

  // Core Data State (Persisted in localStorage)
  const [boms, setBoms] = useState<BOMItem[]>(() => {
    const saved = localStorage.getItem('sap_boms');
    return saved ? JSON.parse(saved) : INITIAL_BOM_MASTER;
  });

  const [vendorBuyers, setVendorBuyers] = useState<VendorBuyerItem[]>(() => {
    const saved = localStorage.getItem('sap_vendor_buyers');
    return saved ? JSON.parse(saved) : INITIAL_VENDOR_BUYER_MASTER;
  });

  const [weeks, setWeeks] = useState<WeekDefinition[]>(() => {
    const saved = localStorage.getItem('sap_weeks');
    return saved ? JSON.parse(saved) : INITIAL_WEEK_DEFINITIONS;
  });

  const [monthlyPlans, setMonthlyPlans] = useState<MonthlyPlanItem[]>(() => {
    const saved = localStorage.getItem('sap_monthly_plans');
    return saved ? JSON.parse(saved) : INITIAL_MONTHLY_PLANS;
  });

  const [mb51List, setMb51List] = useState<MB51TransactionItem[]>(() => {
    const saved = localStorage.getItem('sap_mb51');
    if (!saved) return INITIAL_MB51_TRANSACTIONS;
    try {
      let parsed: MB51TransactionItem[] = JSON.parse(saved);
      const hasNovFgReceipts = parsed.some((tx) => tx.id === 'mb51-pva-01');
      if (!hasNovFgReceipts) {
        const additional = INITIAL_MB51_TRANSACTIONS.filter((tx) =>
          tx.id.startsWith('mb51-pva-')
        );
        parsed = [...parsed, ...additional];
      }
      const hasHistTrends = parsed.some((tx) => tx.id === 'mb51-hist-01');
      if (!hasHistTrends) {
        const historical = INITIAL_MB51_TRANSACTIONS.filter((tx) =>
          tx.id.startsWith('mb51-hist-')
        );
        parsed = [...parsed, ...historical];
      }
      return parsed;
    } catch {
      return INITIAL_MB51_TRANSACTIONS;
    }
  });

  const [stockList, setStockList] = useState<StockReportItem[]>(() => {
    const saved = localStorage.getItem('sap_stock');
    if (!saved) return INITIAL_STOCK_REPORT;
    try {
      const parsed: StockReportItem[] = JSON.parse(saved);
      const allLegacyAug01 =
        parsed.length > 0 &&
        parsed.every(
          (it) =>
            it.id.startsWith('st-') &&
            (normalizeToISODate(it.stockDate || it.uploadDate) === '2026-08-01' ||
              !it.stockDate)
        );
      return parsed.map((item) => {
        const rawDate = item.stockDate || item.uploadDate || item.lastUpdated;
        const normalized = allLegacyAug01
          ? '2026-08-08'
          : normalizeToISODate(rawDate) || '2026-08-08';
        return {
          ...item,
          stockDate: allLegacyAug01
            ? '2026-08-08'
            : item.stockDate
            ? normalizeToISODate(item.stockDate)
            : normalized,
          uploadDate: allLegacyAug01
            ? '2026-08-08'
            : item.uploadDate
            ? normalizeToISODate(item.uploadDate)
            : normalized,
          lastUpdated: item.lastUpdated || normalized
        };
      });
    } catch {
      return INITIAL_STOCK_REPORT;
    }
  });

  const [openingStockDate, setOpeningStockDate] = useState<string>(() => {
    const saved = localStorage.getItem('sap_opening_stock_date');
    if (!saved || saved === '2026-08-01') return '2026-08-08';
    return saved;
  });

  const handleUpdateOpeningStockDate = (newDate: string) => {
    const normalized = normalizeToISODate(newDate) || newDate;
    setOpeningStockDate(normalized);
    const targetMonth = normalized.slice(0, 7);
    setStockList((prev) =>
      prev.map((item) => {
        const itemDate = normalizeToISODate(item.stockDate || item.uploadDate || item.lastUpdated);
        if (!itemDate || itemDate.startsWith(targetMonth)) {
          return {
            ...item,
            stockDate: normalized,
            uploadDate: normalized,
            lastUpdated: normalized
          };
        }
        return item;
      })
    );
  };

  // Separate Daily Production & Dispatch MB52 Stock and MB51 Material Document Streams
  const [dailyStockList, setDailyStockList] = useState<StockReportItem[]>(() => {
    const saved = localStorage.getItem('niyojan_daily_stock_v1');
    if (!saved) return INITIAL_DAILY_STOCK_REPORT;
    try {
      const parsed: StockReportItem[] = JSON.parse(saved);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_DAILY_STOCK_REPORT;
    } catch {
      return INITIAL_DAILY_STOCK_REPORT;
    }
  });

  const [dailyMb51List, setDailyMb51List] = useState<MB51TransactionItem[]>(() => {
    const saved = localStorage.getItem('niyojan_daily_mb51_v1');
    if (!saved) return INITIAL_DAILY_MB51_TRANSACTIONS;
    try {
      const parsed: MB51TransactionItem[] = JSON.parse(saved);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_DAILY_MB51_TRANSACTIONS;
    } catch {
      return INITIAL_DAILY_MB51_TRANSACTIONS;
    }
  });

  const [dailyOpeningStockDate, setDailyOpeningStockDate] = useState<string>(() => {
    const saved = localStorage.getItem('niyojan_daily_opening_stock_date');
    return saved || '2026-11-09';
  });

  const [vendorDeliverySchedules, setVendorDeliverySchedules] = useState<VendorDeliverySchedule[]>(
    () => {
      const saved = localStorage.getItem('sap_vendor_delivery_schedules');
      return saved ? JSON.parse(saved) : INITIAL_VENDOR_DELIVERY_SCHEDULES;
    }
  );

  const [mondayReviewActions, setMondayReviewActions] = useState<MondayReviewActionItem[]>(() => {
    const saved = localStorage.getItem('sap_monday_review_actions');
    return saved ? JSON.parse(saved) : INITIAL_MONDAY_REVIEW_ACTIONS;
  });

  const [planFreezeList, setPlanFreezeList] = useState<FGPlanFreezeItem[]>(() => {
    const saved = localStorage.getItem('sap_plan_freeze');
    return saved ? JSON.parse(saved) : INITIAL_PLAN_FREEZE_ITEMS;
  });

  const [deliveryScheduleChangeLogs, setDeliveryScheduleChangeLogs] = useState<
    VendorDeliveryScheduleChangeLog[]
  >(() => {
    const saved = localStorage.getItem('sap_delivery_change_logs');
    if (!saved) return INITIAL_DELIVERY_CHANGE_LOGS;
    try {
      const parsed: VendorDeliveryScheduleChangeLog[] = JSON.parse(saved);
      const hasMultiRevisions = parsed.some((item) => item.id === 'log-hist-001a');
      return hasMultiRevisions ? parsed : INITIAL_DELIVERY_CHANGE_LOGS;
    } catch {
      return INITIAL_DELIVERY_CHANGE_LOGS;
    }
  });

  const [partCommunicationLogs, setPartCommunicationLogs] = useState<PartCommunicationLogEntry[]>(
    () => {
      const saved = localStorage.getItem('sap_part_communication_logs');
      if (!saved) return INITIAL_PART_COMMUNICATION_LOGS;
      try {
        const parsed: PartCommunicationLogEntry[] = JSON.parse(saved);
        return parsed.length > 0 ? parsed : INITIAL_PART_COMMUNICATION_LOGS;
      } catch {
        return INITIAL_PART_COMMUNICATION_LOGS;
      }
    }
  );

  const [lineCapacityMaster, setLineCapacityMaster] = useState<LineCapacityMasterItem[]>(() => {
    const saved = localStorage.getItem('sap_line_capacity_master');
    if (!saved) return INITIAL_LINE_CAPACITY_MASTER;
    try {
      const parsed: LineCapacityMasterItem[] = JSON.parse(saved);
      const hasMF4 = parsed.some((item) => item.miniFactory === 'MF4');
      if (!hasMF4) {
        return INITIAL_LINE_CAPACITY_MASTER;
      }
      return parsed;
    } catch {
      return INITIAL_LINE_CAPACITY_MASTER;
    }
  });

  const [lineCapacityConfig, setLineCapacityConfig] = useState<LineCapacityStudyConfig>(() => {
    const saved = localStorage.getItem('sap_line_capacity_config');
    if (!saved) return INITIAL_LINE_CAPACITY_CONFIG;
    try {
      const parsed = JSON.parse(saved);
      return {
        ...INITIAL_LINE_CAPACITY_CONFIG,
        ...parsed,
        selectedMiniFactory:
          parsed.selectedMiniFactory || INITIAL_LINE_CAPACITY_CONFIG.selectedMiniFactory,
        lineSundayWorking:
          parsed.lineSundayWorking || INITIAL_LINE_CAPACITY_CONFIG.lineSundayWorking || {}
      };
    } catch {
      return INITIAL_LINE_CAPACITY_CONFIG;
    }
  });

  const [isCapacityModalOpen, setIsCapacityModalOpen] = useState(false);
  const [capacityModalSelectedLine, setCapacityModalSelectedLine] = useState<string | null>(null);
  const [shortageAnalysisModalPart, setShortageAnalysisModalPart] = useState<string | null>(null);

  const [globalSearchTerm, setGlobalSearchTerm] = useState('');

  // Daily Shift Production Plan, Changeover Matrix & Plan vs Actual State
  const [dailyProductionPlanRows, setDailyProductionPlanRows] = useState<
    DailyShiftProductionPlanRow[]
  >(() => {
    const saved = localStorage.getItem('sap_daily_production_plan_rows');
    if (!saved) return INITIAL_DAILY_PRODUCTION_PLAN_ROWS;
    try {
      const parsed: DailyShiftProductionPlanRow[] = JSON.parse(saved);
      const hasThreeDayHorizon =
        Array.isArray(parsed) &&
        parsed.length > 0 &&
        parsed[0]?.dayShifts &&
        '2026-11-09' in parsed[0].dayShifts;
      return hasThreeDayHorizon ? parsed : INITIAL_DAILY_PRODUCTION_PLAN_ROWS;
    } catch {
      return INITIAL_DAILY_PRODUCTION_PLAN_ROWS;
    }
  });

  const [changeoverMatrix, setChangeoverMatrix] = useState<ChangeoverMatrixItem[]>(() => {
    const saved = localStorage.getItem('sap_changeover_matrix');
    if (!saved) return INITIAL_CHANGEOVER_MATRIX;
    try {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_CHANGEOVER_MATRIX;
    } catch {
      return INITIAL_CHANGEOVER_MATRIX;
    }
  });

  const [planVsActualList, setPlanVsActualList] = useState<ProductionPlanVsActualItem[]>(() => {
    const saved = localStorage.getItem('sap_plan_vs_actual_list');
    if (!saved) return INITIAL_PRODUCTION_PLAN_VS_ACTUAL;
    try {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) && parsed.length > 0
        ? parsed
        : INITIAL_PRODUCTION_PLAN_VS_ACTUAL;
    } catch {
      return INITIAL_PRODUCTION_PLAN_VS_ACTUAL;
    }
  });

  // Pallet Size Master (POP1), Sales Price Master (VK11), and Daily Dispatch Plan (VL10)
  const [palletSizeMaster, setPalletSizeMaster] = useState<PalletSizeMasterItem[]>(() => {
    const saved = localStorage.getItem('niyojan_pallet_size_master_v1');
    if (!saved) return INITIAL_PALLET_SIZE_MASTER;
    try {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_PALLET_SIZE_MASTER;
    } catch {
      return INITIAL_PALLET_SIZE_MASTER;
    }
  });

  const [salesPriceMaster, setSalesPriceMaster] = useState<SalesPriceMasterItem[]>(() => {
    const saved = localStorage.getItem('niyojan_sales_price_master_v2');
    if (!saved) return INITIAL_SALES_PRICE_MASTER;
    try {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_SALES_PRICE_MASTER;
    } catch {
      return INITIAL_SALES_PRICE_MASTER;
    }
  });

  const [dailyDispatchPlanRows, setDailyDispatchPlanRows] = useState<DailyDispatchPlanRow[]>(() => {
    const saved = localStorage.getItem('niyojan_daily_dispatch_plan_rows_v3');
    if (!saved) return INITIAL_DAILY_DISPATCH_PLAN_ROWS;
    try {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.deviationCode
        ? parsed
        : INITIAL_DAILY_DISPATCH_PLAN_ROWS;
    } catch {
      return INITIAL_DAILY_DISPATCH_PLAN_ROWS;
    }
  });

  // ============================================================================
  // MRP SIMULATION (WHAT-IF SANDBOX) STATE & MASTER SNAPSHOT
  // ============================================================================
  const [isSimulationMode, setIsSimulationMode] = useState<boolean>(false);
  const [isSimulationModalOpen, setIsSimulationModalOpen] = useState<boolean>(false);
  const [simulationParameters, setSimulationParameters] = useState<MRPSimulationParameters>({
    demandMultiplierPct: 0,
    supplierDelayDays: 0,
    efficiencyOverride: null,
    includeSundaySimulation: null,
    scrapBufferPct: 0,
    targetLine: 'ALL'
  });
  const masterSnapshotRef = useRef<MRPSimulationSnapshot | null>(null);

  // Safeguard: Intercept window.localStorage.setItem while in Simulation Mode to prevent child component writes
  useEffect(() => {
    if (!isSimulationMode) return;
    const originalSetItem = window.localStorage.setItem.bind(window.localStorage);
    const protectedKeys = new Set([
      'sap_boms',
      'sap_vendor_buyers',
      'sap_weeks',
      'sap_monthly_plans',
      'sap_mb51',
      'sap_stock',
      'sap_opening_stock_date',
      'niyojan_daily_stock_v1',
      'niyojan_daily_mb51_v1',
      'niyojan_daily_opening_stock_date',
      'sap_vendor_delivery_schedules',
      'sap_monday_review_actions',
      'sap_plan_freeze',
      'sap_delivery_change_logs',
      'sap_part_communication_logs',
      'sap_line_capacity_master',
      'sap_line_capacity_config',
      'sap_daily_production_plan_rows',
      'sap_changeover_matrix',
      'sap_plan_vs_actual_list',
      'niyojan_pallet_size_master_v1',
      'niyojan_sales_price_master_v2',
      'niyojan_daily_dispatch_plan_rows_v3',
      'sap_daily_production_plan_release_v2',
      'niyojan_daily_dispatch_plan_release_v2',
      'sap_deviation_change_logs_v1'
    ]);

    window.localStorage.setItem = (key: string, value: string) => {
      if (protectedKeys.has(key) || key.startsWith('sap_mgmt_decisions_')) {
        // Protected in Simulation Mode — memory only
        return;
      }
      originalSetItem(key, value);
    };

    return () => {
      window.localStorage.setItem = originalSetItem;
    };
  }, [isSimulationMode]);

  // LocalStorage sync effects (Suspended during Simulation Mode to protect Master records)
  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('niyojan_pallet_size_master_v1', JSON.stringify(palletSizeMaster));
  }, [palletSizeMaster, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('niyojan_sales_price_master_v2', JSON.stringify(salesPriceMaster));
  }, [salesPriceMaster, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem(
      'niyojan_daily_dispatch_plan_rows_v3',
      JSON.stringify(dailyDispatchPlanRows)
    );
  }, [dailyDispatchPlanRows, isSimulationMode]);

  useEffect(() => {
    localStorage.setItem('niyojan_sidebar_collapsed', String(isSidebarCollapsed));
  }, [isSidebarCollapsed]);

  useEffect(() => {
    localStorage.setItem('niyojan_sidebar_auto_collapse', String(isSidebarAutoCollapse));
  }, [isSidebarAutoCollapse]);

  useEffect(() => {
    localStorage.setItem('sap_active_subview_v2', activeSubView);
  }, [activeSubView]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem(
      'sap_daily_production_plan_rows',
      JSON.stringify(dailyProductionPlanRows)
    );
  }, [dailyProductionPlanRows, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('sap_changeover_matrix', JSON.stringify(changeoverMatrix));
  }, [changeoverMatrix, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('sap_plan_vs_actual_list', JSON.stringify(planVsActualList));
  }, [planVsActualList, isSimulationMode]);

  useEffect(() => {
    localStorage.setItem('sap_current_role', currentRole);
  }, [currentRole]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('sap_boms', JSON.stringify(boms));
  }, [boms, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('sap_vendor_buyers', JSON.stringify(vendorBuyers));
  }, [vendorBuyers, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('sap_weeks', JSON.stringify(weeks));
  }, [weeks, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('sap_monthly_plans', JSON.stringify(monthlyPlans));
  }, [monthlyPlans, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('sap_mb51', JSON.stringify(mb51List));
  }, [mb51List, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('sap_stock', JSON.stringify(stockList));
  }, [stockList, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('sap_opening_stock_date', openingStockDate);
  }, [openingStockDate, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('niyojan_daily_stock_v1', JSON.stringify(dailyStockList));
  }, [dailyStockList, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('niyojan_daily_mb51_v1', JSON.stringify(dailyMb51List));
  }, [dailyMb51List, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('niyojan_daily_opening_stock_date', dailyOpeningStockDate);
  }, [dailyOpeningStockDate, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('sap_vendor_delivery_schedules', JSON.stringify(vendorDeliverySchedules));
  }, [vendorDeliverySchedules, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('sap_monday_review_actions', JSON.stringify(mondayReviewActions));
  }, [mondayReviewActions, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('sap_plan_freeze', JSON.stringify(planFreezeList));
  }, [planFreezeList, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('sap_delivery_change_logs', JSON.stringify(deliveryScheduleChangeLogs));
  }, [deliveryScheduleChangeLogs, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('sap_part_communication_logs', JSON.stringify(partCommunicationLogs));
  }, [partCommunicationLogs, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('sap_line_capacity_master', JSON.stringify(lineCapacityMaster));
  }, [lineCapacityMaster, isSimulationMode]);

  useEffect(() => {
    if (isSimulationMode) return;
    localStorage.setItem('sap_line_capacity_config', JSON.stringify(lineCapacityConfig));
  }, [lineCapacityConfig, isSimulationMode]);

  // ============================================================================
  // GLOBAL PERSISTENT FILTER BAR ENGINE (Production Line, Vendor, Category)
  // ============================================================================

  // 1. Build distinct Production Line options & Vendor options
  const lineFilterOptions = useMemo<LineFilterOption[]>(() => {
    const map = new Map<string, LineFilterOption>();
    lineCapacityMaster.forEach((item) => {
      const lineKey = item.line.trim();
      if (lineKey && !map.has(lineKey)) {
        map.set(lineKey, {
          value: lineKey,
          label: `${lineKey} (${item.miniFactory})`,
          miniFactory: item.miniFactory
        });
      }
    });
    dailyProductionPlanRows.forEach((row) => {
      const lineKey = row.lineName.trim();
      if (lineKey && !map.has(lineKey)) {
        map.set(lineKey, {
          value: lineKey,
          label: `${lineKey} (${row.miniFactory})`,
          miniFactory: row.miniFactory
        });
      }
    });
    boms.forEach((bom) => {
      if (bom.line) {
        const lineKey = bom.line.trim();
        if (lineKey && !map.has(lineKey)) {
          map.set(lineKey, {
            value: lineKey,
            label: bom.miniFactory ? `${lineKey} (${bom.miniFactory})` : lineKey,
            miniFactory: bom.miniFactory
          });
        }
      }
    });
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [lineCapacityMaster, dailyProductionPlanRows, boms]);

  const vendorFilterOptions = useMemo<VendorFilterOption[]>(() => {
    const map = new Map<string, VendorFilterOption>();
    vendorBuyers.forEach((vb) => {
      if (vb.vendorCode && !map.has(vb.vendorCode)) {
        map.set(vb.vendorCode, {
          code: vb.vendorCode,
          name: vb.vendorName,
          category: vb.category
        });
      }
    });
    vendorDeliverySchedules.forEach((vs) => {
      if (vs.vendorCode && !map.has(vs.vendorCode)) {
        map.set(vs.vendorCode, {
          code: vs.vendorCode,
          name: vs.vendorName,
          category: 'RM'
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code));
  }, [vendorBuyers, vendorDeliverySchedules]);

  // 2. Build relational lookup maps between Production Lines, FGs, Components, and Vendors
  const globalFilterData = useMemo(() => {
    // Map FG -> Set of Production Lines
    const fgToLines = new Map<string, Set<string>>();
    const addFgLine = (fg: string, line?: string) => {
      if (!fg || !line) return;
      const trimmedFg = fg.trim();
      const trimmedLine = line.trim();
      if (!fgToLines.has(trimmedFg)) fgToLines.set(trimmedFg, new Set());
      fgToLines.get(trimmedFg)!.add(trimmedLine);
    };

    lineCapacityMaster.forEach((item) => {
      addFgLine(item.fgPartNumber, item.line);
      if (item.displayLine) addFgLine(item.fgPartNumber, item.displayLine);
    });
    dailyProductionPlanRows.forEach((row) => {
      addFgLine(row.productNumber, row.lineName);
    });
    boms.forEach((bom) => {
      if (bom.line) addFgLine(bom.fgCode, bom.line);
    });
    planVsActualList.forEach((item) => {
      addFgLine(item.fgPartNumber, item.lineName);
    });

    // Map Component -> Category ('RM' | 'PM')
    const compToCategory = new Map<string, 'RM' | 'PM'>();
    boms.forEach((bom) => {
      compToCategory.set(bom.componentCode.trim(), bom.category);
    });
    vendorBuyers.forEach((vb) => {
      vb.suppliedComponents.forEach((comp) => {
        if (!compToCategory.has(comp.trim())) {
          compToCategory.set(comp.trim(), vb.category);
        }
      });
    });
    stockList.forEach((s) => {
      if (s.materialType === 'RM' || s.materialType === 'PM') {
        if (!compToCategory.has(s.partNumber.trim())) {
          compToCategory.set(s.partNumber.trim(), s.materialType);
        }
      }
    });

    // Map Component -> Set of Vendors
    const compToVendors = new Map<string, Set<string>>();
    const addCompVendor = (comp: string, vendorCode?: string) => {
      if (!comp || !vendorCode) return;
      const c = comp.trim();
      const v = vendorCode.trim();
      if (!compToVendors.has(c)) compToVendors.set(c, new Set());
      compToVendors.get(c)!.add(v);
    };
    vendorBuyers.forEach((vb) => {
      vb.suppliedComponents.forEach((comp) => addCompVendor(comp, vb.vendorCode));
    });
    vendorDeliverySchedules.forEach((vs) => {
      addCompVendor(vs.componentCode, vs.vendorCode);
    });

    // Map FG -> Set of Components & Component -> Set of Parent FGs
    const fgToComps = new Map<string, Set<string>>();
    const compToFgs = new Map<string, Set<string>>();
    boms.forEach((bom) => {
      const fg = bom.fgCode.trim();
      const comp = bom.componentCode.trim();
      if (!fgToComps.has(fg)) fgToComps.set(fg, new Set());
      fgToComps.get(fg)!.add(comp);

      if (!compToFgs.has(comp)) compToFgs.set(comp, new Set());
      compToFgs.get(comp)!.add(fg);
    });

    // Helper: Does an FG match selectedLineFilter?
    const fgMatchesLine = (fgCode: string, explicitLine?: string): boolean => {
      if (selectedLineFilter === 'ALL') return true;
      if (explicitLine && explicitLine.trim() === selectedLineFilter) return true;
      const lines = fgToLines.get(fgCode.trim());
      return Boolean(lines && lines.has(selectedLineFilter));
    };

    // Helper: Does a Component match selectedLineFilter?
    const compMatchesLine = (compCode: string, explicitLine?: string): boolean => {
      if (selectedLineFilter === 'ALL') return true;
      if (explicitLine && explicitLine.trim() === selectedLineFilter) return true;
      const parentFgs = compToFgs.get(compCode.trim());
      if (!parentFgs) return false;
      for (const fg of parentFgs) {
        if (fgMatchesLine(fg)) return true;
      }
      return false;
    };

    // Helper: Does a Component match selectedVendorFilter?
    const compMatchesVendor = (compCode: string, explicitVendorCode?: string): boolean => {
      if (selectedVendorFilter === 'ALL') return true;
      if (explicitVendorCode && explicitVendorCode.trim() === selectedVendorFilter) return true;
      const vendors = compToVendors.get(compCode.trim());
      return Boolean(vendors && vendors.has(selectedVendorFilter));
    };

    // Helper: Does an FG match selectedVendorFilter?
    const fgMatchesVendor = (fgCode: string, bottleneckPart?: string): boolean => {
      if (selectedVendorFilter === 'ALL') return true;
      if (bottleneckPart && compMatchesVendor(bottleneckPart)) return true;
      const comps = fgToComps.get(fgCode.trim());
      if (!comps || comps.size === 0) return false;
      for (const comp of comps) {
        if (compMatchesVendor(comp)) return true;
      }
      return false;
    };

    // Helper: Does a Component match selectedCategoryFilter?
    const compMatchesCategory = (compCode: string, explicitCategory?: 'RM' | 'PM'): boolean => {
      if (selectedCategoryFilter === 'ALL' || selectedCategoryFilter === 'FG') return true;
      const cat = explicitCategory || compToCategory.get(compCode.trim()) || 'RM';
      return cat === selectedCategoryFilter;
    };

    // Helper: Does an FG match selectedCategoryFilter?
    const fgMatchesCategory = (fgCode: string): boolean => {
      if (selectedCategoryFilter === 'ALL' || selectedCategoryFilter === 'FG') return true;
      const comps = fgToComps.get(fgCode.trim());
      if (!comps || comps.size === 0) return true;
      for (const comp of comps) {
        if (compMatchesCategory(comp)) return true;
      }
      return false;
    };

    // Filtered BOMs
    const filteredBoms = boms.filter(
      (b) =>
        fgMatchesLine(b.fgCode, b.line) &&
        compMatchesVendor(b.componentCode) &&
        compMatchesCategory(b.componentCode, b.category)
    );

    // Filtered Vendor Buyers
    const filteredVendorBuyers = vendorBuyers.filter((vb) => {
      if (selectedVendorFilter !== 'ALL' && vb.vendorCode !== selectedVendorFilter) return false;
      if (
        selectedCategoryFilter !== 'ALL' &&
        selectedCategoryFilter !== 'FG' &&
        vb.category !== selectedCategoryFilter
      ) {
        return false;
      }
      if (selectedLineFilter !== 'ALL') {
        return vb.suppliedComponents.some((c) => compMatchesLine(c));
      }
      return true;
    });

    // Filtered Monthly Plans
    const filteredMonthlyPlans = monthlyPlans.filter(
      (mp) =>
        fgMatchesLine(mp.fgCode) &&
        fgMatchesVendor(mp.fgCode) &&
        fgMatchesCategory(mp.fgCode)
    );

    // Filtered Vendor Delivery Schedules
    const filteredVendorDeliverySchedules = vendorDeliverySchedules.filter(
      (vs) =>
        compMatchesLine(vs.componentCode) &&
        compMatchesVendor(vs.componentCode, vs.vendorCode) &&
        compMatchesCategory(vs.componentCode)
    );

    // Filtered Stock List
    const filteredStockList = stockList.filter((item) => {
      if (selectedCategoryFilter !== 'ALL' && item.materialType !== selectedCategoryFilter) {
        return false;
      }
      if (item.materialType === 'FG') {
        return fgMatchesLine(item.partNumber) && fgMatchesVendor(item.partNumber);
      }
      return (
        compMatchesLine(item.partNumber) &&
        compMatchesVendor(item.partNumber) &&
        compMatchesCategory(item.partNumber, item.materialType)
      );
    });

    // Filtered Monday MB51 List
    const filterMb51Helper = (list: MB51TransactionItem[]) =>
      list.filter((tx) => {
        const isFg =
          tx.partNumber.trim().startsWith('7') ||
          tx.classification === 'FG_PRODUCTION_RECEIPT' ||
          tx.classification === 'FG_DISPATCH' ||
          tx.classification === 'FG_STO_TRANSFER' ||
          tx.classification === 'FG_DISPATCH_REVERSAL' ||
          tx.movementType === '601' ||
          tx.movementType === '641' ||
          tx.movementType === '602';
        if (selectedCategoryFilter === 'FG' && !isFg) return false;
        if ((selectedCategoryFilter === 'RM' || selectedCategoryFilter === 'PM') && isFg) {
          return false;
        }
        if (isFg) {
          return fgMatchesLine(tx.partNumber) && fgMatchesVendor(tx.partNumber);
        }
        return (
          compMatchesLine(tx.partNumber) &&
          compMatchesVendor(tx.partNumber) &&
          compMatchesCategory(tx.partNumber)
        );
      });

    const filteredMb51List = filterMb51Helper(mb51List);

    // Filtered Daily Stock List (MB52-DAILY for Daily Prod & Dispatch)
    const filteredDailyStockList = dailyStockList.filter((item) => {
      if (selectedCategoryFilter !== 'ALL' && item.materialType !== selectedCategoryFilter) {
        return false;
      }
      if (item.materialType === 'FG') {
        return fgMatchesLine(item.partNumber) && fgMatchesVendor(item.partNumber);
      }
      return (
        compMatchesLine(item.partNumber) &&
        compMatchesVendor(item.partNumber) &&
        compMatchesCategory(item.partNumber, item.materialType)
      );
    });

    // Filtered Daily MB51 List (MB51-DAILY for Daily Prod & Dispatch: 101/131 & 601/641/602)
    const filteredDailyMb51List = filterMb51Helper(dailyMb51List);

    // Filtered Line Capacity Master
    const filteredLineCapacityMaster = lineCapacityMaster.filter(
      (lc) =>
        fgMatchesLine(lc.fgPartNumber, lc.line) &&
        fgMatchesVendor(lc.fgPartNumber) &&
        fgMatchesCategory(lc.fgPartNumber)
    );

    // Filtered Daily Production Plan Rows
    const filteredDailyProductionPlanRows = dailyProductionPlanRows.filter(
      (row) =>
        fgMatchesLine(row.productNumber, row.lineName) &&
        fgMatchesVendor(row.productNumber, row.bottleneckChildPart) &&
        fgMatchesCategory(row.productNumber)
    );

    // Filtered Changeover Matrix
    const filteredChangeoverMatrix = changeoverMatrix.filter((cm) =>
      selectedLineFilter === 'ALL' ? true : cm.lineName.trim() === selectedLineFilter
    );

    // Filtered Plan vs Actual List
    const filteredPlanVsActualList = planVsActualList.filter(
      (pva) =>
        fgMatchesLine(pva.fgPartNumber, pva.lineName) &&
        fgMatchesVendor(pva.fgPartNumber) &&
        fgMatchesCategory(pva.fgPartNumber)
    );

    // Distinct counts for filter scope display
    const matchingFGs = new Set<string>();
    filteredMonthlyPlans.forEach((mp) => matchingFGs.add(mp.fgCode));
    filteredDailyProductionPlanRows.forEach((r) => matchingFGs.add(r.productNumber));
    filteredLineCapacityMaster.forEach((lc) => matchingFGs.add(lc.fgPartNumber));

    const matchingComps = new Set<string>();
    filteredBoms.forEach((b) => matchingComps.add(b.componentCode));
    filteredVendorDeliverySchedules.forEach((v) => matchingComps.add(v.componentCode));

    return {
      filteredBoms,
      filteredVendorBuyers,
      filteredMonthlyPlans,
      filteredVendorDeliverySchedules,
      filteredStockList,
      filteredMb51List,
      filteredDailyStockList,
      filteredDailyMb51List,
      filteredLineCapacityMaster,
      filteredDailyProductionPlanRows,
      filteredChangeoverMatrix,
      filteredPlanVsActualList,
      matchingFGCount: matchingFGs.size,
      matchingComponentCount: matchingComps.size
    };
  }, [
    boms,
    vendorBuyers,
    monthlyPlans,
    vendorDeliverySchedules,
    stockList,
    mb51List,
    dailyStockList,
    dailyMb51List,
    lineCapacityMaster,
    dailyProductionPlanRows,
    changeoverMatrix,
    planVsActualList,
    selectedLineFilter,
    selectedVendorFilter,
    selectedCategoryFilter
  ]);

  const hasActiveGlobalFilters =
    selectedLineFilter !== 'ALL' ||
    selectedVendorFilter !== 'ALL' ||
    selectedCategoryFilter !== 'ALL';

  // Safe merge updater so edits made while a global filter is active preserve unfiltered records
  const createSafeMergedUpdater = <T extends { id: string }>(
    setFullState: React.Dispatch<React.SetStateAction<T[]>>,
    currentFilteredSubset: T[]
  ) => {
    return (updatedSubset: T[]) => {
      if (!hasActiveGlobalFilters) {
        setFullState(updatedSubset);
        return;
      }
      setFullState((prevFull) => {
        const subsetIds = new Set(currentFilteredSubset.map((item) => item.id));
        const updatedMap = new Map(updatedSubset.map((item) => [item.id, item]));
        const nextFull = prevFull
          .map((item) => {
            if (subsetIds.has(item.id)) {
              return updatedMap.get(item.id) ?? null;
            }
            return item;
          })
          .filter((item): item is T => item !== null);

        updatedSubset.forEach((item) => {
          if (!subsetIds.has(item.id)) {
            nextFull.push(item);
          }
        });
        return nextFull;
      });
    };
  };

  // Compute Line Capacity Study across Mini-Factories synced with active global filters
  const lineCapacityStudy = useMemo(() => {
    return computeLineCapacityStudy(
      globalFilterData.filteredLineCapacityMaster,
      lineCapacityConfig,
      {
        selectedMonth,
        monthlyPlans: globalFilterData.filteredMonthlyPlans,
        weeks,
        mb51List: globalFilterData.filteredMb51List,
        boms: globalFilterData.filteredBoms,
        stockList: globalFilterData.filteredStockList,
        vendorDeliverySchedules: globalFilterData.filteredVendorDeliverySchedules
      }
    );
  }, [
    globalFilterData,
    lineCapacityConfig,
    selectedMonth,
    weeks
  ]);

  // Ahead-of-time Capacity Forecast for upcoming weeks across Mini-Factories
  const capacityForecast = useMemo(() => {
    return computeUpcomingCapacityForecast(
      globalFilterData.filteredMonthlyPlans,
      weeks,
      globalFilterData.filteredLineCapacityMaster,
      lineCapacityConfig,
      selectedMonth,
      'w-2026-08-02'
    );
  }, [globalFilterData, weeks, lineCapacityConfig, selectedMonth]);

  const handleOpenCapacityModal = (lineCode?: string, miniFactory?: string) => {
    if (miniFactory) {
      setLineCapacityConfig((prev) => ({
        ...prev,
        selectedMiniFactory: miniFactory
      }));
    }
    setCapacityModalSelectedLine(lineCode || null);
    setIsCapacityModalOpen(true);
  };

  // Compute Critical RM Shortages Count for Badges
  const rmSummaries = computeRMWeeklyRequirements(
    selectedMonth,
    globalFilterData.filteredMonthlyPlans,
    weeks,
    globalFilterData.filteredBoms,
    globalFilterData.filteredVendorBuyers,
    globalFilterData.filteredMb51List,
    globalFilterData.filteredStockList,
    openingStockDate,
    globalFilterData.filteredVendorDeliverySchedules
  );
  const criticalShortagesCount = rmSummaries.filter((s) => s.overallStatus === 'SHORTAGE').length;

  // ============================================================================
  // MRP SIMULATION (WHAT-IF SANDBOX) ACTION HANDLERS & METRICS
  // ============================================================================

  const handleToggleSimulationMode = () => {
    if (!isSimulationMode) {
      // Capture full master snapshot before entering simulation
      const snapshot: MRPSimulationSnapshot = {
        boms: JSON.parse(JSON.stringify(boms)),
        vendorBuyers: JSON.parse(JSON.stringify(vendorBuyers)),
        weeks: JSON.parse(JSON.stringify(weeks)),
        monthlyPlans: JSON.parse(JSON.stringify(monthlyPlans)),
        mb51List: JSON.parse(JSON.stringify(mb51List)),
        stockList: JSON.parse(JSON.stringify(stockList)),
        openingStockDate,
        dailyStockList: JSON.parse(JSON.stringify(dailyStockList)),
        dailyMb51List: JSON.parse(JSON.stringify(dailyMb51List)),
        dailyOpeningStockDate,
        vendorDeliverySchedules: JSON.parse(JSON.stringify(vendorDeliverySchedules)),
        mondayReviewActions: JSON.parse(JSON.stringify(mondayReviewActions)),
        planFreezeList: JSON.parse(JSON.stringify(planFreezeList)),
        deliveryScheduleChangeLogs: JSON.parse(JSON.stringify(deliveryScheduleChangeLogs)),
        partCommunicationLogs: JSON.parse(JSON.stringify(partCommunicationLogs)),
        lineCapacityMaster: JSON.parse(JSON.stringify(lineCapacityMaster)),
        lineCapacityConfig: JSON.parse(JSON.stringify(lineCapacityConfig)),
        dailyProductionPlanRows: JSON.parse(JSON.stringify(dailyProductionPlanRows)),
        changeoverMatrix: JSON.parse(JSON.stringify(changeoverMatrix)),
        planVsActualList: JSON.parse(JSON.stringify(planVsActualList)),
        palletSizeMaster: JSON.parse(JSON.stringify(palletSizeMaster)),
        salesPriceMaster: JSON.parse(JSON.stringify(salesPriceMaster)),
        dailyDispatchPlanRows: JSON.parse(JSON.stringify(dailyDispatchPlanRows))
      };
      masterSnapshotRef.current = snapshot;
      setIsSimulationMode(true);
      setSapStatusMessage({
        type: 'I',
        text: 'MRP Simulation Mode Activated: What-If sandbox active in memory. Master data in localStorage is protected and untouched.',
        msgNo: 'SIM01',
        timestamp: new Date().toLocaleTimeString()
      });
    } else {
      // Exiting Simulation Mode: restore master baseline state
      if (masterSnapshotRef.current) {
        const s = masterSnapshotRef.current;
        setBoms(s.boms);
        setVendorBuyers(s.vendorBuyers);
        setWeeks(s.weeks);
        setMonthlyPlans(s.monthlyPlans);
        setMb51List(s.mb51List);
        setStockList(s.stockList);
        setOpeningStockDate(s.openingStockDate);
        setDailyStockList(s.dailyStockList);
        setDailyMb51List(s.dailyMb51List);
        setDailyOpeningStockDate(s.dailyOpeningStockDate);
        setVendorDeliverySchedules(s.vendorDeliverySchedules);
        setMondayReviewActions(s.mondayReviewActions);
        setPlanFreezeList(s.planFreezeList);
        setDeliveryScheduleChangeLogs(s.deliveryScheduleChangeLogs);
        setPartCommunicationLogs(s.partCommunicationLogs);
        setLineCapacityMaster(s.lineCapacityMaster);
        setLineCapacityConfig(s.lineCapacityConfig);
        setDailyProductionPlanRows(s.dailyProductionPlanRows);
        setChangeoverMatrix(s.changeoverMatrix);
        setPlanVsActualList(s.planVsActualList);
        setPalletSizeMaster(s.palletSizeMaster);
        setSalesPriceMaster(s.salesPriceMaster);
        setDailyDispatchPlanRows(s.dailyDispatchPlanRows);
        masterSnapshotRef.current = null;
      }
      setIsSimulationMode(false);
      setSimulationParameters({
        demandMultiplierPct: 0,
        supplierDelayDays: 0,
        efficiencyOverride: null,
        includeSundaySimulation: null,
        scrapBufferPct: 0,
        targetLine: 'ALL'
      });
      setSapStatusMessage({
        type: 'S',
        text: 'Simulation Mode Exited: Pristine Master ERP state restored from localStorage.',
        msgNo: 'SIM02',
        timestamp: new Date().toLocaleTimeString()
      });
    }
  };

  const handleResetSimulation = () => {
    if (masterSnapshotRef.current) {
      const s = masterSnapshotRef.current;
      setBoms(JSON.parse(JSON.stringify(s.boms)));
      setVendorBuyers(JSON.parse(JSON.stringify(s.vendorBuyers)));
      setWeeks(JSON.parse(JSON.stringify(s.weeks)));
      setMonthlyPlans(JSON.parse(JSON.stringify(s.monthlyPlans)));
      setMb51List(JSON.parse(JSON.stringify(s.mb51List)));
      setStockList(JSON.parse(JSON.stringify(s.stockList)));
      setOpeningStockDate(s.openingStockDate);
      setDailyStockList(JSON.parse(JSON.stringify(s.dailyStockList)));
      setDailyMb51List(JSON.parse(JSON.stringify(s.dailyMb51List)));
      setDailyOpeningStockDate(s.dailyOpeningStockDate);
      setVendorDeliverySchedules(JSON.parse(JSON.stringify(s.vendorDeliverySchedules)));
      setMondayReviewActions(JSON.parse(JSON.stringify(s.mondayReviewActions)));
      setPlanFreezeList(JSON.parse(JSON.stringify(s.planFreezeList)));
      setDeliveryScheduleChangeLogs(JSON.parse(JSON.stringify(s.deliveryScheduleChangeLogs)));
      setPartCommunicationLogs(JSON.parse(JSON.stringify(s.partCommunicationLogs)));
      setLineCapacityMaster(JSON.parse(JSON.stringify(s.lineCapacityMaster)));
      setLineCapacityConfig(JSON.parse(JSON.stringify(s.lineCapacityConfig)));
      setDailyProductionPlanRows(JSON.parse(JSON.stringify(s.dailyProductionPlanRows)));
      setChangeoverMatrix(JSON.parse(JSON.stringify(s.changeoverMatrix)));
      setPlanVsActualList(JSON.parse(JSON.stringify(s.planVsActualList)));
      setPalletSizeMaster(JSON.parse(JSON.stringify(s.palletSizeMaster)));
      setSalesPriceMaster(JSON.parse(JSON.stringify(s.salesPriceMaster)));
      setDailyDispatchPlanRows(JSON.parse(JSON.stringify(s.dailyDispatchPlanRows)));
    }
    setSimulationParameters({
      demandMultiplierPct: 0,
      supplierDelayDays: 0,
      efficiencyOverride: null,
      includeSundaySimulation: null,
      scrapBufferPct: 0,
      targetLine: 'ALL'
    });
    setSapStatusMessage({
      type: 'I',
      text: 'Simulation parameters discarded: Reverted to Master Baseline in memory.',
      msgNo: 'SIM03',
      timestamp: new Date().toLocaleTimeString()
    });
  };

  const handleApplySimulationParameters = (newParams: MRPSimulationParameters) => {
    if (!masterSnapshotRef.current) return;
    const base = masterSnapshotRef.current;
    setSimulationParameters(newParams);

    // 1. Demand multiplier on monthlyPlans
    if (newParams.demandMultiplierPct !== 0) {
      const factor = Math.max(0, 1 + newParams.demandMultiplierPct / 100);
      const modifiedMonthly = base.monthlyPlans.map((mp) => {
        if (newParams.targetLine !== 'ALL') {
          const belongsToLine = base.lineCapacityMaster.some(
            (l) => l.partNo === mp.fgCode && l.line === newParams.targetLine
          );
          if (!belongsToLine) return mp;
        }
        const scaledBreakdown: Record<string, number> = {};
        Object.entries(mp.weeklyBreakdown || {}).forEach(([wkId, qty]) => {
          scaledBreakdown[wkId] = Math.max(0, Math.round(Number(qty) * factor));
        });
        return {
          ...mp,
          monthlyTarget: Math.max(0, Math.round(mp.monthlyTarget * factor)),
          weeklyBreakdown: scaledBreakdown
        };
      });
      setMonthlyPlans(modifiedMonthly);
    } else {
      setMonthlyPlans(base.monthlyPlans);
    }

    // 2. Supplier delivery schedule delay
    if (newParams.supplierDelayDays !== 0) {
      const shiftMs = newParams.supplierDelayDays * 24 * 60 * 60 * 1000;
      const modifiedSchedules = base.vendorDeliverySchedules.map((s) => {
        try {
          const curDate = new Date(`${s.expectedDeliveryDate}T00:00:00`);
          if (!isNaN(curDate.getTime())) {
            const newDate = new Date(curDate.getTime() + shiftMs);
            const y = newDate.getFullYear();
            const m = String(newDate.getMonth() + 1).padStart(2, '0');
            const d = String(newDate.getDate()).padStart(2, '0');
            return {
              ...s,
              expectedDeliveryDate: `${y}-${m}-${d}`
            };
          }
        } catch {
          // fallback
        }
        return s;
      });
      setVendorDeliverySchedules(modifiedSchedules);
    } else {
      setVendorDeliverySchedules(base.vendorDeliverySchedules);
    }

    // 3. Line capacity efficiency override & Sunday working simulation
    let modifiedConfig = { ...base.lineCapacityConfig };
    let modifiedMaster = base.lineCapacityMaster;

    if (newParams.efficiencyOverride !== null) {
      modifiedConfig.defaultEfficiency = newParams.efficiencyOverride;
      modifiedMaster = base.lineCapacityMaster.map((l) => ({
        ...l,
        efficiency: newParams.efficiencyOverride!
      }));
    }

    if (newParams.includeSundaySimulation !== null) {
      modifiedConfig.includeSundaySimulation = newParams.includeSundaySimulation;
    }

    setLineCapacityConfig(modifiedConfig);
    setLineCapacityMaster(modifiedMaster);

    // 4. Component scrap buffer on BOMs (scales usage multiplier qty)
    if (newParams.scrapBufferPct !== 0) {
      const scrapFactor = 1 + newParams.scrapBufferPct / 100;
      const modifiedBoms = base.boms.map((b) => ({
        ...b,
        qty: Number((b.qty * scrapFactor).toFixed(4))
      }));
      setBoms(modifiedBoms);
    } else {
      setBoms(base.boms);
    }

    setSapStatusMessage({
      type: 'S',
      text: `Simulation Parameters Applied: Demand ${newParams.demandMultiplierPct >= 0 ? '+' : ''}${newParams.demandMultiplierPct}%, Supplier Delay ${newParams.supplierDelayDays >= 0 ? '+' : ''}${newParams.supplierDelayDays}d. Memory only.`,
      msgNo: 'SIM04',
      timestamp: new Date().toLocaleTimeString()
    });
  };

  const handleCommitSimulationToMaster = () => {
    localStorage.setItem('sap_boms', JSON.stringify(boms));
    localStorage.setItem('sap_vendor_buyers', JSON.stringify(vendorBuyers));
    localStorage.setItem('sap_weeks', JSON.stringify(weeks));
    localStorage.setItem('sap_monthly_plans', JSON.stringify(monthlyPlans));
    localStorage.setItem('sap_mb51', JSON.stringify(mb51List));
    localStorage.setItem('sap_stock', JSON.stringify(stockList));
    localStorage.setItem('sap_opening_stock_date', openingStockDate);
    localStorage.setItem('niyojan_daily_stock_v1', JSON.stringify(dailyStockList));
    localStorage.setItem('niyojan_daily_mb51_v1', JSON.stringify(dailyMb51List));
    localStorage.setItem('niyojan_daily_opening_stock_date', dailyOpeningStockDate);
    localStorage.setItem('sap_vendor_delivery_schedules', JSON.stringify(vendorDeliverySchedules));
    localStorage.setItem('sap_monday_review_actions', JSON.stringify(mondayReviewActions));
    localStorage.setItem('sap_plan_freeze', JSON.stringify(planFreezeList));
    localStorage.setItem('sap_delivery_change_logs', JSON.stringify(deliveryScheduleChangeLogs));
    localStorage.setItem('sap_part_communication_logs', JSON.stringify(partCommunicationLogs));
    localStorage.setItem('sap_line_capacity_master', JSON.stringify(lineCapacityMaster));
    localStorage.setItem('sap_line_capacity_config', JSON.stringify(lineCapacityConfig));
    localStorage.setItem('sap_daily_production_plan_rows', JSON.stringify(dailyProductionPlanRows));
    localStorage.setItem('sap_changeover_matrix', JSON.stringify(changeoverMatrix));
    localStorage.setItem('sap_plan_vs_actual_list', JSON.stringify(planVsActualList));
    localStorage.setItem('niyojan_pallet_size_master_v1', JSON.stringify(palletSizeMaster));
    localStorage.setItem('niyojan_sales_price_master_v2', JSON.stringify(salesPriceMaster));
    localStorage.setItem('niyojan_daily_dispatch_plan_rows_v3', JSON.stringify(dailyDispatchPlanRows));

    masterSnapshotRef.current = null;
    setIsSimulationMode(false);
    setSimulationParameters({
      demandMultiplierPct: 0,
      supplierDelayDays: 0,
      efficiencyOverride: null,
      includeSundaySimulation: null,
      scrapBufferPct: 0,
      targetLine: 'ALL'
    });
    setSapStatusMessage({
      type: 'S',
      text: 'Simulated parameters permanently committed to ERP Master in localStorage.',
      msgNo: 'SIM05',
      timestamp: new Date().toLocaleTimeString()
    });
  };

  const simulationModificationsCount = useMemo(() => {
    let count = 0;
    if (simulationParameters.demandMultiplierPct !== 0) count++;
    if (simulationParameters.supplierDelayDays !== 0) count++;
    if (simulationParameters.efficiencyOverride !== null) count++;
    if (simulationParameters.includeSundaySimulation !== null) count++;
    if (simulationParameters.scrapBufferPct !== 0) count++;
    return count;
  }, [simulationParameters]);

  const baselineMetrics = useMemo(() => {
    const sourceMonthly = masterSnapshotRef.current ? masterSnapshotRef.current.monthlyPlans : monthlyPlans;
    const totalPIR = sourceMonthly.reduce((sum, item) => sum + (item.monthlyTarget || 0), 0);
    return {
      totalPIRQty: totalPIR,
      shortageCount: criticalShortagesCount,
      overloadLinesCount: lineCapacityStudy.redAlertLines.length
    };
  }, [monthlyPlans, criticalShortagesCount, lineCapacityStudy.redAlertLines.length]);

  const simulatedMetrics = useMemo(() => {
    const totalPIR = monthlyPlans.reduce((sum, item) => sum + (item.monthlyTarget || 0), 0);
    return {
      totalPIRQty: totalPIR,
      shortageCount: criticalShortagesCount,
      overloadLinesCount: lineCapacityStudy.redAlertLines.length
    };
  }, [monthlyPlans, criticalShortagesCount, lineCapacityStudy.redAlertLines.length]);

  const handleResetData = () => {
    if (
      window.confirm(
        'Reset all Master Data, Monthly Plans, Week Definitions, MB51 Transactions, Stock balances, Delivery Schedules and Action items to initial state?'
      )
    ) {
      setBoms(INITIAL_BOM_MASTER);
      setVendorBuyers(INITIAL_VENDOR_BUYER_MASTER);
      setWeeks(INITIAL_WEEK_DEFINITIONS);
      setMonthlyPlans(INITIAL_MONTHLY_PLANS);
      setMb51List(INITIAL_MB51_TRANSACTIONS);
      setStockList(INITIAL_STOCK_REPORT);
      setDailyMb51List(INITIAL_DAILY_MB51_TRANSACTIONS);
      setDailyStockList(INITIAL_DAILY_STOCK_REPORT);
      setVendorDeliverySchedules(INITIAL_VENDOR_DELIVERY_SCHEDULES);
      setMondayReviewActions(INITIAL_MONDAY_REVIEW_ACTIONS);
      setPlanFreezeList(INITIAL_PLAN_FREEZE_ITEMS);
      setDeliveryScheduleChangeLogs(INITIAL_DELIVERY_CHANGE_LOGS);
      setPartCommunicationLogs(INITIAL_PART_COMMUNICATION_LOGS);
      setLineCapacityMaster(INITIAL_LINE_CAPACITY_MASTER);
      setLineCapacityConfig(INITIAL_LINE_CAPACITY_CONFIG);
      setDailyProductionPlanRows(INITIAL_DAILY_PRODUCTION_PLAN_ROWS);
      setChangeoverMatrix(INITIAL_CHANGEOVER_MATRIX);
      setPlanVsActualList(INITIAL_PRODUCTION_PLAN_VS_ACTUAL);
      setPalletSizeMaster(INITIAL_PALLET_SIZE_MASTER);
      setSalesPriceMaster(INITIAL_SALES_PRICE_MASTER);
      setDailyDispatchPlanRows(INITIAL_DAILY_DISPATCH_PLAN_ROWS);
      localStorage.clear();
      window.location.reload();
    }
  };

  // SAP GUI T-Code History, Favorites & Status Bar State
  const [sapFavorites, setSapFavorites] = useState<string[]>(() => {
    const saved = localStorage.getItem('sap_favorites_v1');
    return saved
      ? JSON.parse(saved)
      : ['MF50', 'MD04', 'MD07', 'MB52', 'MB51', 'CS03', 'CM01', 'SE16N'];
  });

  const [recentTCodes, setRecentTCodes] = useState<string[]>(() => {
    const saved = localStorage.getItem('sap_recent_tcodes_v1');
    return saved
      ? JSON.parse(saved)
      : ['MF50', 'MD07', 'MB52', 'CS03', 'CM01', 'ME38', 'SE16N'];
  });

  const [navigationHistory, setNavigationHistory] = useState<SubViewTab[]>([
    'sap_easy_access',
    'daily_production_plan'
  ]);

  const activeTCodeDef = useMemo(() => findTCodeBySubView(activeSubView), [activeSubView]);

  const [sapStatusMessage, setSapStatusMessage] = useState<SAPStatusMessage>(() => ({
    type: 'S',
    text: `Transaction ${findTCodeBySubView(activeSubView).tcode} (${findTCodeBySubView(activeSubView).shortTitle}) initialized in Plant 1000 / Client 800.`,
    msgNo: '61001',
    timestamp: new Date().toLocaleTimeString()
  }));

  useEffect(() => {
    localStorage.setItem('sap_favorites_v1', JSON.stringify(sapFavorites));
  }, [sapFavorites]);

  useEffect(() => {
    localStorage.setItem('sap_recent_tcodes_v1', JSON.stringify(recentTCodes));
  }, [recentTCodes]);

  const handleToggleFavorite = (tcode: string) => {
    setSapFavorites((prev) => {
      const exists = prev.includes(tcode);
      const next = exists ? prev.filter((c) => c !== tcode) : [...prev, tcode];
      setSapStatusMessage({
        type: 'S',
        text: exists
          ? `Transaction ${tcode} removed from Niyojan 2.0 Favorites.`
          : `Transaction ${tcode} added to Niyojan 2.0 Favorites folder.`,
        msgNo: '00342',
        timestamp: new Date().toLocaleTimeString()
      });
      return next;
    });
  };

  const handleNavigateSubView = (nextSubView: SubViewTab, customMsg?: string) => {
    const def = findTCodeBySubView(nextSubView);
    setActiveSubView(nextSubView);
    setNavigationHistory((prev) => [...prev.slice(-15), nextSubView]);
    if (def.tcode !== 'SESSION_MANAGER') {
      setRecentTCodes((prev) => [def.tcode, ...prev.filter((c) => c !== def.tcode)].slice(0, 8));
    }
    setSapStatusMessage({
      type: 'S',
      text:
        customMsg ||
        `Transaction ${def.tcode} executed — Program ${def.programName} (Dynpro ${def.screenNumber}) active in Plant 1000.`,
      msgNo: '00001',
      timestamp: new Date().toLocaleTimeString()
    });
  };

  const handleExecuteTCodeCommand = (rawCommand: string) => {
    const result = resolveSAPCommand(rawCommand);
    if (result.action === 'NOT_FOUND' || !result.definition) {
      setSapStatusMessage({
        type: 'E',
        text: `Transaction ${result.normalizedCode || rawCommand} does not exist in Table TSTC (Use F4 to browse valid T-Codes).`,
        msgNo: '00343',
        timestamp: new Date().toLocaleTimeString()
      });
      return;
    }

    if (result.action === 'EXIT_APP') {
      handleLogout();
      return;
    }

    if (result.action === 'RESET_TO_EASY_ACCESS') {
      handleNavigateSubView(
        'sap_easy_access',
        `Returned to Niyojan 2.0 Easy Access Menu (SESSION_MANAGER) in Client 800.`
      );
      return;
    }

    handleNavigateSubView(
      result.definition.subView,
      `Transaction ${result.definition.tcode} (${result.definition.shortTitle}) started — ${globalFilterData.matchingFGCount} FERT / ${globalFilterData.matchingComponentCount} ROH-VERP in scope.`
    );
  };

  const handleNavigateBack = () => {
    if (navigationHistory.length > 1) {
      const nextHist = [...navigationHistory];
      nextHist.pop();
      const prevView = nextHist[nextHist.length - 1] || 'sap_easy_access';
      setNavigationHistory(nextHist);
      setActiveSubView(prevView);
      const def = findTCodeBySubView(prevView);
      setSapStatusMessage({
        type: 'I',
        text: `Navigated back (F3) to [${def.tcode}] ${def.shortTitle}.`,
        msgNo: '00104',
        timestamp: new Date().toLocaleTimeString()
      });
    } else {
      handleNavigateSubView('sap_easy_access', 'Returned to Niyojan 2.0 Easy Access Menu (F3).');
    }
  };

  const handleNavigateExit = () => {
    handleNavigateSubView('sap_easy_access', 'Exited transaction (Shift+F3) to Niyojan 2.0 Easy Access.');
  };

  const getActiveViewTitle = () => {
    return `${activeTCodeDef.tcode} · ${activeTCodeDef.title}`;
  };

  const handleSelectRole = (role: UserRole) => {
    setCurrentRole(role);
    const acc = NIYOJAN_USER_ACCOUNTS.find((u) => u.role === role);
    setSapStatusMessage({
      type: 'I',
      text: `Niyojan 2.0 User Profile (USR02) active: ${acc?.userId || role.toUpperCase()} (${acc?.displayName || role}) in Plant 1000.`,
      msgNo: '01205',
      timestamp: new Date().toLocaleTimeString()
    });
    if (
      role === 'management' &&
      activeSubView !== 'management_loss_report' &&
      activeSubView !== 'performance_dashboard' &&
      activeSubView !== 'supply_chain_one_pager'
    ) {
      handleNavigateSubView('supply_chain_one_pager');
    }
  };

  const handleLoginSuccess = (acc: (typeof NIYOJAN_USER_ACCOUNTS)[number]) => {
    setCurrentRole(acc.role);
    setIsLoggedIn(true);
    sessionStorage.setItem('niyojan_logged_in', 'true');
    handleExecuteTCodeCommand(acc.defaultTCode);
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    sessionStorage.removeItem('niyojan_logged_in');
  };

  const handleResetGlobalFilters = () => {
    setSelectedLineFilter('ALL');
    setSelectedVendorFilter('ALL');
    setSelectedCategoryFilter('ALL');
    setSapStatusMessage({
      type: 'S',
      text: 'Selection screen variant reset to /DEFAULT (WERKS = 1000, ARBPL = *, LIFNR = *, MTART = *).',
      msgNo: '61012',
      timestamp: new Date().toLocaleTimeString()
    });
  };

  const handleToggleSidebarManual = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      if (!next) {
        setIsSidebarAutoCollapse(false);
      }
      return next;
    });
  };

  const handleToggleAutoCollapse = () => {
    setIsSidebarAutoCollapse((prev) => {
      const next = !prev;
      if (next) {
        setIsSidebarCollapsed(true);
      } else {
        setIsSidebarCollapsed(false);
      }
      return next;
    });
  };

  const [isCompactMode, setIsCompactMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('niyojan_compact_mode');
    return saved !== null ? saved === 'true' : true;
  });

  useEffect(() => {
    const targets = [
      document.documentElement,
      document.body,
      document.getElementById('root')
    ].filter(Boolean) as HTMLElement[];

    targets.forEach((el) => {
      if (isCompactMode) {
        el.classList.add('niyojan-compact-tables', 'density-compact');
        el.classList.remove('niyojan-comfortable-tables', 'density-comfortable');
        el.setAttribute('data-density', 'compact');
      } else {
        el.classList.add('niyojan-comfortable-tables', 'density-comfortable');
        el.classList.remove('niyojan-compact-tables', 'density-compact');
        el.setAttribute('data-density', 'comfortable');
      }
    });
  }, [isCompactMode]);

  const handleToggleCompactMode = () => {
    setIsCompactMode((prev) => {
      const next = !prev;
      localStorage.setItem('niyojan_compact_mode', String(next));
      return next;
    });
  };

  // --- MATERIAL TREND EXPLORER MODAL (MB51 Monthly Inflow vs Outflow) ---
  const [trendExplorerState, setTrendExplorerState] = useState<{
    isOpen: boolean;
    partNumber: string | null;
  }>({
    isOpen: false,
    partNumber: null
  });

  const handleOpenMaterialTrendExplorer = (partNumber?: string) => {
    setTrendExplorerState({
      isOpen: true,
      partNumber: partNumber || null
    });
  };

  const combinedMb51ForTrendExplorer = useMemo(() => {
    const seen = new Set<string>();
    const combined: MB51TransactionItem[] = [];
    [...globalFilterData.filteredMb51List, ...globalFilterData.filteredDailyMb51List].forEach(
      (tx) => {
        const dedupeKey = `${tx.materialDocument}|${tx.postingDate}|${tx.movementType}|${tx.partNumber}`;
        if (!seen.has(dedupeKey)) {
          seen.add(dedupeKey);
          combined.push(tx);
        }
      }
    );
    return combined;
  }, [globalFilterData.filteredMb51List, globalFilterData.filteredDailyMb51List]);

  const combinedStockForTrendExplorer = useMemo(() => {
    const seen = new Set<string>();
    const combined: StockReportItem[] = [];
    [...globalFilterData.filteredStockList, ...globalFilterData.filteredDailyStockList].forEach(
      (st) => {
        if (st.isPreviousUpload) return;
        const key = `${st.partNumber}|${st.storageLocation}`;
        if (!seen.has(key)) {
          seen.add(key);
          combined.push(st);
        }
      }
    );
    return combined;
  }, [globalFilterData.filteredStockList, globalFilterData.filteredDailyStockList]);

  // --- ALERT MANAGEMENT THRESHOLDS & TOAST NOTIFICATION ENGINE ---
  const [alertConfig, setAlertConfig] = useState<AlertThresholdConfig>(() => {
    try {
      const saved = localStorage.getItem('niyojan_alert_threshold_config_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...DEFAULT_ALERT_THRESHOLD_CONFIG,
          ...parsed,
          customRules: Array.isArray(parsed.customRules)
            ? parsed.customRules
            : DEFAULT_ALERT_THRESHOLD_CONFIG.customRules
        };
      }
    } catch {
      // ignore parse errors
    }
    return DEFAULT_ALERT_THRESHOLD_CONFIG;
  });

  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  const [activeToasts, setActiveToasts] = useState<AlertBreachEvent[]>([]);
  const previousBreachSignatureRef = useRef<string>('');

  const handleUpdateAlertConfig = (nextConfig: AlertThresholdConfig) => {
    setAlertConfig(nextConfig);
    try {
      localStorage.setItem('niyojan_alert_threshold_config_v1', JSON.stringify(nextConfig));
    } catch {
      // ignore storage errors
    }
  };

  const alertBreaches = useMemo(() => {
    return evaluateAlertThresholds(alertConfig, {
      selectedMonth,
      weeks,
      monthlyPlans: globalFilterData.filteredMonthlyPlans,
      boms: globalFilterData.filteredBoms,
      vendorBuyers: globalFilterData.filteredVendorBuyers,
      mb51List: globalFilterData.filteredMb51List,
      stockList: globalFilterData.filteredStockList,
      vendorDeliverySchedules: globalFilterData.filteredVendorDeliverySchedules,
      planVsActualList: globalFilterData.filteredPlanVsActualList,
      dailyProductionPlanRows: globalFilterData.filteredDailyProductionPlanRows,
      lineCapacityStudy,
      openingStockDate
    });
  }, [
    alertConfig,
    selectedMonth,
    weeks,
    globalFilterData.filteredMonthlyPlans,
    globalFilterData.filteredBoms,
    globalFilterData.filteredVendorBuyers,
    globalFilterData.filteredMb51List,
    globalFilterData.filteredStockList,
    globalFilterData.filteredVendorDeliverySchedules,
    globalFilterData.filteredPlanVsActualList,
    globalFilterData.filteredDailyProductionPlanRows,
    lineCapacityStudy,
    openingStockDate
  ]);

  // Automatically trigger toast notifications when thresholds are breached or modified
  useEffect(() => {
    if (!isLoggedIn || !alertConfig.autoToastOnBreach) return;

    const filteredForToast = alertBreaches.filter((b) =>
      alertConfig.showCriticalOnlyToasts ? b.severity === 'CRITICAL' : true
    );

    const signature = filteredForToast
      .map((b) => `${b.id}:${Math.round(b.actualValue)}:${b.thresholdValue}`)
      .join('|');

    if (signature && signature !== previousBreachSignatureRef.current) {
      previousBreachSignatureRef.current = signature;
      setActiveToasts(filteredForToast.slice(0, 5));
    } else if (!signature) {
      previousBreachSignatureRef.current = '';
    }
  }, [alertBreaches, alertConfig.autoToastOnBreach, alertConfig.showCriticalOnlyToasts, isLoggedIn]);

  // Auto-dismiss toasts after 9 seconds so they don't permanently block the workspace
  useEffect(() => {
    if (activeToasts.length === 0) return;
    const timer = window.setTimeout(() => {
      setActiveToasts((prev) => prev.slice(1));
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [activeToasts]);

  const handleTriggerManualToast = (singleBreach?: AlertBreachEvent) => {
    const nowStamp = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
    if (singleBreach) {
      const updated = { ...singleBreach, detectedAt: nowStamp };
      setActiveToasts((prev) => [updated, ...prev.filter((t) => t.id !== updated.id)].slice(0, 5));
      return;
    }
    const batch = (alertBreaches.length > 0
      ? alertBreaches.slice(0, 4)
      : [
          {
            id: `test-toast-${Date.now()}`,
            ruleId: 'test-rule',
            category: 'STOCK_LEVEL' as const,
            severity: 'CRITICAL' as const,
            title: 'Threshold Verification Toast',
            targetCode: '100201',
            targetDescription: 'Die-Cast Aluminum Housing (Panther)',
            metricLabel: 'Projected Weekly Deficit',
            actualValue: 9100,
            thresholdValue: alertConfig.maxWeeklyDeficitUnits,
            unit: 'PC',
            operator: '>' as const,
            formattedComparison: `Deficit -9,100 PC > Max -${alertConfig.maxWeeklyDeficitUnits.toLocaleString()} PC`,
            recommendedAction: 'Expedite open POs or adjust safety buffer threshold.',
            targetSubView: 'supply_chain_one_pager' as SubViewTab,
            detectedAt: nowStamp
          }
        ]
    ).map((ev) => ({ ...ev, detectedAt: nowStamp }));
    setActiveToasts(batch);
  };

  const handleResetAlertConfig = () => {
    handleUpdateAlertConfig(DEFAULT_ALERT_THRESHOLD_CONFIG);
  };

  const handleDismissToast = (id: string) => {
    setActiveToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const handleDismissAllToasts = () => {
    setActiveToasts([]);
  };

  if (!isLoggedIn) {
    return (
      <NiyojanLogonScreen
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  return (
    <div
      data-density={isCompactMode ? 'compact' : 'comfortable'}
      className={`flex flex-col h-screen bg-[#e3eaf2] dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans overflow-hidden transition-colors duration-200 ${
        isCompactMode
          ? 'niyojan-compact-tables density-compact'
          : 'niyojan-comfortable-tables density-comfortable'
      }`}
    >
      <UniversalTableSortManager />
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* 1. Niyojan 2.0 Easy Access Auto-Collapsible Hierarchical Tree Sidebar */}
        <Sidebar
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={handleToggleSidebarManual}
          isAutoCollapse={isSidebarAutoCollapse}
          onToggleAutoCollapse={handleToggleAutoCollapse}
          currentRole={currentRole}
          onSelectRole={handleSelectRole}
          activeSubView={activeSubView}
          onSelectSubView={(tab) => handleNavigateSubView(tab)}
          criticalShortagesCount={criticalShortagesCount}
          capacityCrunchLinesCount={lineCapacityStudy.redAlertLines.length}
          alertBreachesCount={alertBreaches.length}
          onResetData={handleResetData}
          isDarkMode={isDarkMode}
          onToggleDarkMode={toggleDarkMode}
          favorites={sapFavorites}
          onToggleFavorite={handleToggleFavorite}
          loggedInUserId={loggedInUserAccount.userId}
          onLogout={handleLogout}
        />

        {/* 2. Main Niyojan 2.0 Session Viewport */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Niyojan 2.0 Multi-Tier Header (Menu Bar + Standard Toolbar + OK-Code + Title Bar) */}
          <Header
            currentRole={currentRole}
            setCurrentRole={handleSelectRole}
            selectedMonth={selectedMonth}
            setSelectedMonth={setSelectedMonth}
            isSidebarCollapsed={isSidebarCollapsed}
            onToggleSidebar={handleToggleSidebarManual}
            onResetData={handleResetData}
            criticalShortageCount={criticalShortagesCount}
            activeViewTitle={getActiveViewTitle()}
            globalSearchTerm={globalSearchTerm}
            setGlobalSearchTerm={setGlobalSearchTerm}
            redAlertLinesCount={lineCapacityStudy.redAlertLines.length}
            redAlertLinesText={lineCapacityStudy.redAlertLines
              .map((l) => `${l.displayLine}: ${l.perDayShift.toFixed(1)}`)
              .join(', ')}
            lineCapacityStudy={lineCapacityStudy}
            lineCapacityConfig={lineCapacityConfig}
            onUpdateLineCapacityConfig={setLineCapacityConfig}
            onOpenCapacityModal={handleOpenCapacityModal}
            onNavigateToOperationalCapacity={() => handleNavigateSubView('operational_line_capacity')}
            capacityForecast={capacityForecast}
            onNavigateToCockpitWeek={() => {
              handleNavigateSubView('monday_review_cockpit');
            }}
            onOpenHelp={() => setIsHelpModalOpen(true)}
            activeTCodeDef={activeTCodeDef}
            onExecuteTCodeCommand={handleExecuteTCodeCommand}
            onNavigateBack={handleNavigateBack}
            onNavigateExit={handleNavigateExit}
            onSelectSubView={(tab) => handleNavigateSubView(tab)}
            recentTCodes={recentTCodes}
            favorites={sapFavorites}
            onToggleFavorite={handleToggleFavorite}
            loggedInUserId={loggedInUserAccount.userId}
            onLogout={handleLogout}
          />

          {/* Persistent SAP Selection Screen Bar (WERKS = 1000, ARBPL, LIFNR, MTART) & Simulation Mode Toggle */}
          <GlobalFilterBar
            selectedLine={selectedLineFilter}
            onSelectLine={setSelectedLineFilter}
            lineOptions={lineFilterOptions}
            selectedVendor={selectedVendorFilter}
            onSelectVendor={setSelectedVendorFilter}
            vendorOptions={vendorFilterOptions}
            selectedCategory={selectedCategoryFilter}
            onSelectCategory={setSelectedCategoryFilter}
            onResetFilters={handleResetGlobalFilters}
            matchingFGCount={globalFilterData.matchingFGCount}
            matchingComponentCount={globalFilterData.matchingComponentCount}
            isSimulationMode={isSimulationMode}
            onToggleSimulationMode={handleToggleSimulationMode}
            onOpenSimulationModal={() => setIsSimulationModalOpen(true)}
            simulationModificationsCount={simulationModificationsCount}
            onResetSimulation={handleResetSimulation}
            isCompactMode={isCompactMode}
            onToggleCompactMode={handleToggleCompactMode}
            alertBreachCount={alertBreaches.length}
            onOpenAlertManagement={() => setIsAlertModalOpen(true)}
            onOpenMaterialTrendExplorer={() => handleOpenMaterialTrendExplorer()}
          />

          {/* Sticky Simulation Mode Active Banner */}
          {isSimulationMode && (
            <div className="bg-gradient-to-r from-amber-600 via-amber-700 to-amber-800 text-white px-2.5 py-1 shadow-xs border-b border-amber-900 flex flex-wrap items-center justify-between gap-2 text-[11px] z-15 select-none shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 font-extrabold font-mono uppercase bg-amber-950/70 px-1.5 py-0.5 rounded border border-amber-400/50 text-amber-200">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-300 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                  </span>
                  <FlaskConical className="w-3 h-3 text-amber-300" />
                  <span>SIMULATION ON</span>
                </div>

                <span className="hidden xl:inline text-amber-100">
                  Memory-only sandbox (localStorage untouched)
                </span>

                {/* Active Parameters Chips */}
                <div className="flex flex-wrap items-center gap-1">
                  {simulationParameters.demandMultiplierPct !== 0 && (
                    <span className="px-1.5 py-0.2 rounded bg-amber-900/80 text-[10px] font-mono font-bold text-amber-100 border border-amber-400/40">
                      Demand: {simulationParameters.demandMultiplierPct > 0 ? `+${simulationParameters.demandMultiplierPct}%` : `${simulationParameters.demandMultiplierPct}%`}
                    </span>
                  )}
                  {simulationParameters.supplierDelayDays !== 0 && (
                    <span className="px-1.5 py-0.2 rounded bg-amber-900/80 text-[10px] font-mono font-bold text-amber-100 border border-amber-400/40">
                      Delay: {simulationParameters.supplierDelayDays > 0 ? `+${simulationParameters.supplierDelayDays}d` : `${simulationParameters.supplierDelayDays}d`}
                    </span>
                  )}
                  {simulationParameters.efficiencyOverride !== null && (
                    <span className="px-1.5 py-0.2 rounded bg-amber-900/80 text-[10px] font-mono font-bold text-amber-100 border border-amber-400/40">
                      OEE: {Math.round(simulationParameters.efficiencyOverride * 100)}%
                    </span>
                  )}
                  {simulationParameters.includeSundaySimulation && (
                    <span className="px-1.5 py-0.2 rounded bg-emerald-900/80 text-[10px] font-mono font-bold text-emerald-100 border border-emerald-400/40">
                      +Sunday
                    </span>
                  )}
                  {simulationParameters.scrapBufferPct !== 0 && (
                    <span className="px-1.5 py-0.2 rounded bg-amber-900/80 text-[10px] font-mono font-bold text-amber-100 border border-amber-400/40">
                      Scrap: +{simulationParameters.scrapBufferPct}%
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIsSimulationModalOpen(true)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-extrabold bg-white hover:bg-amber-50 text-amber-900 cursor-pointer shadow-2xs transition"
                >
                  <Sliders className="w-3 h-3 text-amber-700" />
                  <span>Sparklines &amp; Params</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetSimulation}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-800 hover:bg-amber-900 text-white cursor-pointer transition border border-amber-600/60"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span className="hidden sm:inline">Reset</span>
                </button>

                {currentRole === 'demand_planner' && (
                  <button
                    type="button"
                    onClick={handleCommitSimulationToMaster}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-slate-900 hover:bg-slate-800 text-white cursor-pointer transition"
                  >
                    <Save className="w-3 h-3" />
                    <span className="hidden sm:inline">Commit</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleToggleSimulationMode}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-950 hover:bg-black text-amber-100 cursor-pointer transition border border-amber-700"
                >
                  <X className="w-3 h-3" />
                  <span>Exit</span>
                </button>
              </div>
            </div>
          )}

          {/* Scrollable SAP Dynpro Work Area */}
          <main
            id="sap-dynpro-main"
            data-hide-tcode-headers="true"
            className="flex-1 overflow-y-auto p-1 sm:p-1.5 bg-[#e3eaf2] dark:bg-slate-950 transition-colors duration-200"
          >
            <div className="w-full space-y-1.5 max-w-[100vw]">
              {/* 0.0: SAP Easy Access Start Screen (SESSION_MANAGER) */}
              {activeSubView === 'sap_easy_access' && (
                <SAPEasyAccessWorkspace
                  onExecuteTCode={(_tcode, subView) => handleNavigateSubView(subView)}
                  favorites={sapFavorites}
                  onToggleFavorite={handleToggleFavorite}
                  recentTCodes={recentTCodes}
                  counts={{
                    bomCount: globalFilterData.filteredBoms.length,
                    vendorCount: globalFilterData.filteredVendorBuyers.length,
                    workCenterCount: globalFilterData.filteredLineCapacityMaster.length,
                    stockCount: globalFilterData.filteredStockList.length,
                    mb51Count: globalFilterData.filteredMb51List.length,
                    shortageCount: criticalShortagesCount,
                    overloadLinesCount: lineCapacityStudy.redAlertLines.length,
                    dailyPlanCount: globalFilterData.filteredDailyProductionPlanRows.length,
                    auditCount: deliveryScheduleChangeLogs.length
                  }}
                  selectedMonth={selectedMonth}
                />
              )}

              {/* 5.5: SAP General Table Display (SE16N) */}
              {activeSubView === 'sap_table_browser' && (
                <SAPSE16NTableBrowser
                  boms={globalFilterData.filteredBoms}
                  vendorBuyers={globalFilterData.filteredVendorBuyers}
                  lineCapacityMaster={globalFilterData.filteredLineCapacityMaster}
                  stockList={globalFilterData.filteredStockList}
                  mb51List={globalFilterData.filteredMb51List}
                  monthlyPlans={globalFilterData.filteredMonthlyPlans}
                  vendorDeliverySchedules={globalFilterData.filteredVendorDeliverySchedules}
                  dailyProductionPlanRows={globalFilterData.filteredDailyProductionPlanRows}
                  deliveryScheduleChangeLogs={deliveryScheduleChangeLogs}
                />
              )}
            {/* 4.2 & 1.4: Daily Shift Production Plan (FF/LOG/001), Changeover Matrix & SAP Plan vs Actual */}
            {(activeSubView === 'daily_production_plan' ||
              activeSubView === 'master_changeover_matrix') && (
              <DailyProductionPlanWorkspace
                key={activeSubView}
                planRows={globalFilterData.filteredDailyProductionPlanRows}
                onUpdatePlanRows={createSafeMergedUpdater(
                  setDailyProductionPlanRows,
                  globalFilterData.filteredDailyProductionPlanRows
                )}
                changeoverMatrix={globalFilterData.filteredChangeoverMatrix}
                onUpdateChangeoverMatrix={createSafeMergedUpdater(
                  setChangeoverMatrix,
                  globalFilterData.filteredChangeoverMatrix
                )}
                planVsActualList={globalFilterData.filteredPlanVsActualList}
                onUpdatePlanVsActualList={createSafeMergedUpdater(
                  setPlanVsActualList,
                  globalFilterData.filteredPlanVsActualList
                )}
                boms={globalFilterData.filteredBoms}
                stockList={globalFilterData.filteredDailyStockList}
                mb51List={globalFilterData.filteredDailyMb51List}
                monthlyPlans={globalFilterData.filteredMonthlyPlans}
                vendorDeliverySchedules={globalFilterData.filteredVendorDeliverySchedules}
                onResetProductionPlanData={() => {
                  setDailyProductionPlanRows(INITIAL_DAILY_PRODUCTION_PLAN_ROWS);
                  setChangeoverMatrix(INITIAL_CHANGEOVER_MATRIX);
                  setPlanVsActualList(INITIAL_PRODUCTION_PLAN_VS_ACTUAL);
                }}
                initialActiveTab={
                  activeSubView === 'master_changeover_matrix'
                    ? 'changeover_master'
                    : 'production_plan'
                }
                globalSearchTerm={globalSearchTerm}
                onOpenHelp={() => setIsHelpModalOpen(true)}
                currentRole={currentRole}
                onSelectRole={handleSelectRole}
                onOpenDailyStockUpload={() => handleNavigateSubView('daily_stock_report')}
                onOpenDailyMb51Upload={() => handleNavigateSubView('daily_mb51_report')}
              />
            )}

            {/* 4.3: Daily Dispatch Plan & Tracker (VL10) */}
            {activeSubView === 'daily_dispatch_plan' && (
              <DailyDispatchPlanWorkspace
                dispatchRows={dailyDispatchPlanRows}
                onUpdateDispatchRows={setDailyDispatchPlanRows}
                palletMaster={palletSizeMaster}
                onUpdatePalletMaster={setPalletSizeMaster}
                salesPriceMaster={salesPriceMaster}
                onUpdateSalesPriceMaster={setSalesPriceMaster}
                stockList={globalFilterData.filteredDailyStockList}
                dailyProductionRows={globalFilterData.filteredDailyProductionPlanRows}
                monthlyPlans={globalFilterData.filteredMonthlyPlans}
                mb51List={globalFilterData.filteredDailyMb51List}
                onResetDispatchData={() => {
                  setDailyDispatchPlanRows(INITIAL_DAILY_DISPATCH_PLAN_ROWS);
                  setPalletSizeMaster(INITIAL_PALLET_SIZE_MASTER);
                  setSalesPriceMaster(INITIAL_SALES_PRICE_MASTER);
                }}
                initialActiveTab="dispatch_planning"
                globalSearchTerm={globalSearchTerm}
                onOpenHelp={() => setIsHelpModalOpen(true)}
                currentRole={currentRole}
                onSelectRole={handleSelectRole}
                onOpenDailyStockUpload={() => handleNavigateSubView('daily_stock_report')}
                onOpenDailyMb51Upload={() => handleNavigateSubView('daily_mb51_report')}
              />
            )}

            {/* 4.1: Monday Review Cockpit */}
            {activeSubView === 'monday_review_cockpit' && (
              <MondayReviewCockpit
                monthlyPlans={globalFilterData.filteredMonthlyPlans}
                weeks={weeks}
                boms={globalFilterData.filteredBoms}
                vendorBuyers={globalFilterData.filteredVendorBuyers}
                mb51List={globalFilterData.filteredMb51List}
                stockList={globalFilterData.filteredStockList}
                vendorDeliverySchedules={globalFilterData.filteredVendorDeliverySchedules}
                onUpdateVendorDeliverySchedules={createSafeMergedUpdater(
                  setVendorDeliverySchedules,
                  globalFilterData.filteredVendorDeliverySchedules
                )}
                mondayReviewActions={mondayReviewActions}
                onUpdateMondayReviewActions={setMondayReviewActions}
                planFreezeList={planFreezeList}
                onUpdatePlanFreezeList={setPlanFreezeList}
                deliveryScheduleChangeLogs={deliveryScheduleChangeLogs}
                onUpdateDeliveryScheduleChangeLogs={setDeliveryScheduleChangeLogs}
                selectedMonth={selectedMonth}
                onSelectMonth={setSelectedMonth}
                currentRole={currentRole}
                onSelectRole={setCurrentRole}
                isSidebarCollapsed={isSidebarCollapsed}
                onToggleSidebar={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                openingStockDate={openingStockDate}
                lineCapacityStudy={lineCapacityStudy}
                lineCapacityConfig={lineCapacityConfig}
                onUpdateLineCapacityConfig={setLineCapacityConfig}
                onOpenCapacityModal={handleOpenCapacityModal}
              />
            )}

            {/* 3.4: Line Capacity & Shift Study */}
            {activeSubView === 'operational_line_capacity' && (
              <OperationalLineCapacityView
                study={lineCapacityStudy}
                config={lineCapacityConfig}
                onUpdateConfig={setLineCapacityConfig}
                items={globalFilterData.filteredLineCapacityMaster}
                onUpdateItems={createSafeMergedUpdater(
                  setLineCapacityMaster,
                  globalFilterData.filteredLineCapacityMaster
                )}
                onNavigateToCockpit={() => setActiveSubView('monday_review_cockpit')}
                onNavigateToMasterCapacity={() => setActiveSubView('master_line_capacity')}
                onOpenPartShortageAnalysis={(partNo) => setShortageAnalysisModalPart(partNo)}
                globalSearchTerm={globalSearchTerm}
              />
            )}

            {/* 4.3: Part Shortage Root-Cause */}
            {activeSubView === 'part_shortage_root_cause' && (
              <PartShortageRootCauseAnalysisView
                boms={globalFilterData.filteredBoms}
                vendorBuyers={globalFilterData.filteredVendorBuyers}
                stockList={globalFilterData.filteredStockList}
                mb51List={globalFilterData.filteredMb51List}
                vendorDeliverySchedules={globalFilterData.filteredVendorDeliverySchedules}
                onUpdateVendorDeliverySchedules={createSafeMergedUpdater(
                  setVendorDeliverySchedules,
                  globalFilterData.filteredVendorDeliverySchedules
                )}
                deliveryScheduleChangeLogs={deliveryScheduleChangeLogs}
                onUpdateDeliveryScheduleChangeLogs={setDeliveryScheduleChangeLogs}
                mondayReviewActions={mondayReviewActions}
                partCommunicationLogs={partCommunicationLogs}
                onUpdatePartCommunicationLogs={setPartCommunicationLogs}
                lineCapacityMaster={globalFilterData.filteredLineCapacityMaster}
                monthlyPlans={globalFilterData.filteredMonthlyPlans}
                weeks={weeks}
                selectedMonth={selectedMonth}
                openingStockDate={openingStockDate}
                globalSearchTerm={globalSearchTerm}
              />
            )}

            {/* 5.1: Critical Material Shortages Report */}
            {activeSubView === 'supply_chain_one_pager' && (
              <SupplyChainCriticalMaterialOnePager
                selectedMonth={selectedMonth}
                setSelectedMonth={setSelectedMonth}
                weeks={weeks}
                monthlyPlans={globalFilterData.filteredMonthlyPlans}
                boms={globalFilterData.filteredBoms}
                vendorBuyers={globalFilterData.filteredVendorBuyers}
                mb51List={globalFilterData.filteredMb51List}
                stockList={globalFilterData.filteredStockList}
                vendorDeliverySchedules={globalFilterData.filteredVendorDeliverySchedules}
                onUpdateVendorDeliverySchedules={createSafeMergedUpdater(
                  setVendorDeliverySchedules,
                  globalFilterData.filteredVendorDeliverySchedules
                )}
                planFreezeList={planFreezeList}
                openingStockDate={openingStockDate}
                onNavigateToCockpit={() => {
                  setActiveSubView('monday_review_cockpit');
                }}
                onNavigateToVendorSchedule={() => {
                  setActiveSubView('update_delivery_schedule');
                }}
                lineCapacityStudy={lineCapacityStudy}
                onOpenCapacityModal={handleOpenCapacityModal}
                onOpenMaterialTrendExplorer={handleOpenMaterialTrendExplorer}
              />
            )}

            {/* 5.2: Executive Management Critical Items & Production Loss Matrix */}
            {activeSubView === 'management_loss_report' && (
              <ManagementProductionLossReport
                selectedMonth={selectedMonth}
                setSelectedMonth={setSelectedMonth}
                weeks={weeks}
                monthlyPlans={globalFilterData.filteredMonthlyPlans}
                boms={globalFilterData.filteredBoms}
                vendorBuyers={globalFilterData.filteredVendorBuyers}
                mb51List={globalFilterData.filteredMb51List}
                stockList={globalFilterData.filteredStockList}
                vendorDeliverySchedules={globalFilterData.filteredVendorDeliverySchedules}
                planFreezeList={planFreezeList}
                onNavigateToCockpit={() => {
                  setActiveSubView('monday_review_cockpit');
                }}
                onNavigateToVendorSchedule={() => {
                  setActiveSubView('update_delivery_schedule');
                }}
              />
            )}

            {/* 5.3: Executive Performance Dashboard */}
            {activeSubView === 'performance_dashboard' && (
              <PerformanceDashboard
                monthlyPlans={globalFilterData.filteredMonthlyPlans}
                weeks={weeks}
                boms={globalFilterData.filteredBoms}
                vendorBuyers={globalFilterData.filteredVendorBuyers}
                mb51List={globalFilterData.filteredMb51List}
                stockList={globalFilterData.filteredStockList}
                vendorDeliverySchedules={globalFilterData.filteredVendorDeliverySchedules}
                selectedMonth={selectedMonth}
                onSelectMonth={setSelectedMonth}
                currentRole={currentRole}
                onNavigateToCockpit={() => setActiveSubView('monday_review_cockpit')}
                onNavigateToRMSupply={() => setActiveSubView('weekly_rm_matrix')}
              />
            )}

            {/* 3.3: Vendor Delivery Schedule */}
            {activeSubView === 'update_delivery_schedule' && (
              <VendorScheduleManager
                monthlyPlans={globalFilterData.filteredMonthlyPlans}
                weeks={weeks}
                boms={globalFilterData.filteredBoms}
                vendorBuyers={globalFilterData.filteredVendorBuyers}
                mb51List={globalFilterData.filteredMb51List}
                stockList={globalFilterData.filteredStockList}
                vendorDeliverySchedules={globalFilterData.filteredVendorDeliverySchedules}
                onUpdateVendorDeliverySchedules={createSafeMergedUpdater(
                  setVendorDeliverySchedules,
                  globalFilterData.filteredVendorDeliverySchedules
                )}
                deliveryScheduleChangeLogs={deliveryScheduleChangeLogs}
                onUpdateDeliveryScheduleChangeLogs={setDeliveryScheduleChangeLogs}
                selectedMonth={selectedMonth}
                onSelectMonth={setSelectedMonth}
                currentRole={currentRole}
                onSelectRole={setCurrentRole}
                openingStockDate={openingStockDate}
                globalSearchTerm={globalSearchTerm}
              />
            )}

            {/* 3.2: Weekly RM/PM MRP & Shortages */}
            {activeSubView === 'weekly_rm_matrix' && (
              <WeeklyRMSupplyView
                monthlyPlans={globalFilterData.filteredMonthlyPlans}
                weeks={weeks}
                boms={globalFilterData.filteredBoms}
                vendorBuyers={globalFilterData.filteredVendorBuyers}
                mb51List={globalFilterData.filteredMb51List}
                stockList={globalFilterData.filteredStockList}
                vendorDeliverySchedules={globalFilterData.filteredVendorDeliverySchedules}
                selectedMonth={selectedMonth}
                onSelectMonth={setSelectedMonth}
                openingStockDate={openingStockDate}
                onUpdateOpeningStockDate={handleUpdateOpeningStockDate}
                globalSearchTerm={globalSearchTerm}
                onOpenMaterialTrendExplorer={handleOpenMaterialTrendExplorer}
              />
            )}

            {/* 3.1: Weekly FG Supply Matrix */}
            {activeSubView === 'weekly_fg_matrix' && (
              <WeeklyFGSupplyView
                monthlyPlans={globalFilterData.filteredMonthlyPlans}
                weeks={weeks}
                mb51List={globalFilterData.filteredMb51List}
                stockList={globalFilterData.filteredStockList}
                selectedMonth={selectedMonth}
                onSelectMonth={setSelectedMonth}
                openingStockDate={openingStockDate}
                globalSearchTerm={globalSearchTerm}
              />
            )}

            {/* 2.1: Define Week Calendar */}
            {activeSubView === 'monthly_define_weeks' && (
              <WeekDefinitionManager
                weeks={weeks}
                onUpdateWeeks={setWeeks}
                selectedMonth={selectedMonth}
                onSelectMonth={setSelectedMonth}
                canEdit={currentRole === 'demand_planner'}
              />
            )}

            {/* 2.2: Monthly Plan & Prorating */}
            {activeSubView === 'monthly_plan_upload' && (
              <MonthlyPlanManager
                monthlyPlans={globalFilterData.filteredMonthlyPlans}
                onUpdateMonthlyPlans={createSafeMergedUpdater(
                  setMonthlyPlans,
                  globalFilterData.filteredMonthlyPlans
                )}
                weeks={weeks}
                boms={globalFilterData.filteredBoms}
                selectedMonth={selectedMonth}
                onSelectMonth={setSelectedMonth}
                canEdit={currentRole === 'demand_planner'}
              />
            )}

            {/* 2.4: Monday MRP Cockpit MB51 Movements (MB51) */}
            {activeSubView === 'monday_mb51_report' && (
              <MB51ReportManager
                mb51List={globalFilterData.filteredMb51List}
                onUpdateMB51={createSafeMergedUpdater(
                  setMb51List,
                  globalFilterData.filteredMb51List
                )}
                weeks={weeks}
                selectedMonth={selectedMonth}
                stockList={globalFilterData.filteredStockList}
                openingStockDate={openingStockDate}
                canEdit={currentRole === 'demand_planner'}
                datasetStream="MONDAY_MRP"
                mondayCount={globalFilterData.filteredMb51List.length}
                dailyCount={globalFilterData.filteredDailyMb51List.length}
                onSwitchDatasetStream={(stream) =>
                  handleNavigateSubView(
                    stream === 'MONDAY_MRP' ? 'monday_mb51_report' : 'daily_mb51_report'
                  )
                }
                onExplorePartTrend={handleOpenMaterialTrendExplorer}
              />
            )}

            {/* 2.6: Daily Production & Dispatch MB51 Movements (MB51D: 101/131 & 601/641/602) */}
            {activeSubView === 'daily_mb51_report' && (
              <MB51ReportManager
                mb51List={globalFilterData.filteredDailyMb51List}
                onUpdateMB51={createSafeMergedUpdater(
                  setDailyMb51List,
                  globalFilterData.filteredDailyMb51List
                )}
                weeks={weeks}
                selectedMonth={selectedMonth}
                stockList={globalFilterData.filteredDailyStockList}
                openingStockDate={dailyOpeningStockDate}
                canEdit={currentRole === 'demand_planner'}
                datasetStream="DAILY_PROD_DISPATCH"
                mondayCount={globalFilterData.filteredMb51List.length}
                dailyCount={globalFilterData.filteredDailyMb51List.length}
                onSwitchDatasetStream={(stream) =>
                  handleNavigateSubView(
                    stream === 'MONDAY_MRP' ? 'monday_mb51_report' : 'daily_mb51_report'
                  )
                }
                onExplorePartTrend={handleOpenMaterialTrendExplorer}
              />
            )}

            {/* 2.3: Monday MRP Cockpit Stock Report (MB52) */}
            {activeSubView === 'monday_stock_report' && (
              <StockReportManager
                stockList={globalFilterData.filteredStockList}
                onUpdateStock={createSafeMergedUpdater(
                  setStockList,
                  globalFilterData.filteredStockList
                )}
                openingStockDate={openingStockDate}
                onUpdateOpeningStockDate={handleUpdateOpeningStockDate}
                globalSearchTerm={globalSearchTerm}
                canEdit={currentRole === 'demand_planner'}
                datasetStream="MONDAY_MRP"
                mondayCount={globalFilterData.filteredStockList.length}
                dailyCount={globalFilterData.filteredDailyStockList.length}
                onSwitchDatasetStream={(stream) =>
                  handleNavigateSubView(
                    stream === 'MONDAY_MRP' ? 'monday_stock_report' : 'daily_stock_report'
                  )
                }
              />
            )}

            {/* 2.5: Daily Production & Dispatch Stock Report (MB52D) */}
            {activeSubView === 'daily_stock_report' && (
              <StockReportManager
                stockList={globalFilterData.filteredDailyStockList}
                onUpdateStock={createSafeMergedUpdater(
                  setDailyStockList,
                  globalFilterData.filteredDailyStockList
                )}
                openingStockDate={dailyOpeningStockDate}
                onUpdateOpeningStockDate={setDailyOpeningStockDate}
                globalSearchTerm={globalSearchTerm}
                canEdit={currentRole === 'demand_planner'}
                datasetStream="DAILY_PROD_DISPATCH"
                mondayCount={globalFilterData.filteredStockList.length}
                dailyCount={globalFilterData.filteredDailyStockList.length}
                onSwitchDatasetStream={(stream) =>
                  handleNavigateSubView(
                    stream === 'MONDAY_MRP' ? 'monday_stock_report' : 'daily_stock_report'
                  )
                }
              />
            )}

            {/* 1.1: BOM Master */}
            {activeSubView === 'master_bom' && (
              <BOMMasterManager
                boms={globalFilterData.filteredBoms}
                onUpdateBoms={createSafeMergedUpdater(setBoms, globalFilterData.filteredBoms)}
                canEdit={currentRole === 'demand_planner'}
              />
            )}

            {/* 1.2: Vendor & Buyer Master */}
            {activeSubView === 'master_vendor_buyer' && (
              <VendorBuyerManager
                vendorBuyers={globalFilterData.filteredVendorBuyers}
                onUpdateVendorBuyers={createSafeMergedUpdater(
                  setVendorBuyers,
                  globalFilterData.filteredVendorBuyers
                )}
                canEdit={currentRole === 'demand_planner'}
              />
            )}

            {/* 1.3: Line Capacity Master */}
            {activeSubView === 'master_line_capacity' && (
              <LineCapacityMasterManager
                items={globalFilterData.filteredLineCapacityMaster}
                onUpdateItems={createSafeMergedUpdater(
                  setLineCapacityMaster,
                  globalFilterData.filteredLineCapacityMaster
                )}
                config={lineCapacityConfig}
                onUpdateConfig={setLineCapacityConfig}
                onResetToDefault={() => {
                  setLineCapacityMaster(INITIAL_LINE_CAPACITY_MASTER);
                  setLineCapacityConfig(INITIAL_LINE_CAPACITY_CONFIG);
                }}
                onOpenOperationalCapacity={() => setActiveSubView('operational_line_capacity')}
                globalSearchTerm={globalSearchTerm}
                canEdit={currentRole === 'demand_planner'}
              />
            )}

            {/* 1.5: Pallet Size Master (POP1) */}
            {activeSubView === 'master_pallet_size' && (
              <PalletSizeMasterManager
                items={palletSizeMaster}
                onUpdateItems={setPalletSizeMaster}
                onResetToDefault={() => setPalletSizeMaster(INITIAL_PALLET_SIZE_MASTER)}
                globalSearchTerm={globalSearchTerm}
                canEdit={currentRole === 'demand_planner'}
              />
            )}

            {/* 1.6: Sales Price Master (VK11) */}
            {activeSubView === 'master_sales_price' && (
              <SalesPriceMasterManager
                items={salesPriceMaster}
                onUpdateItems={setSalesPriceMaster}
                onResetToDefault={() => setSalesPriceMaster(INITIAL_SALES_PRICE_MASTER)}
                globalSearchTerm={globalSearchTerm}
                canEdit={currentRole === 'demand_planner'}
              />
            )}

            {/* 5.4: System Audit Log */}
            {activeSubView === 'audit_log' && (
              <AuditLogView
                deliveryScheduleChangeLogs={deliveryScheduleChangeLogs}
                planFreezeList={planFreezeList}
              />
            )}

            {/* 5.6: Alert Management & Threshold Notification Rules (ZALRT) */}
            {activeSubView === 'alert_management' && (
              <AlertManagementPanel
                config={alertConfig}
                onUpdateConfig={handleUpdateAlertConfig}
                onResetDefaultConfig={handleResetAlertConfig}
                breaches={alertBreaches}
                onTriggerTestToast={handleTriggerManualToast}
                onNavigateToView={(tab) => handleNavigateSubView(tab)}
              />
            )}
          </div>
        </main>
        </div>
      </div>

      {/* Pinned Bottom SAP GUI Status Bar */}
      <SAPStatusBar
        statusMessage={sapStatusMessage}
        activeTCodeDef={activeTCodeDef}
        criticalShortageCount={criticalShortagesCount}
        overloadLinesCount={lineCapacityStudy.redAlertLines.length}
        onJumpToShortages={() => handleNavigateSubView('weekly_rm_matrix')}
        onJumpToCapacity={() => handleNavigateSubView('operational_line_capacity')}
      />

      {/* Global Interactive Pop-up Modal for Operational Line Capacity Constraint & Shift Crunch Study */}
      {isCapacityModalOpen && (
        <OperationalLineCapacityView
          study={lineCapacityStudy}
          config={lineCapacityConfig}
          onUpdateConfig={setLineCapacityConfig}
          items={globalFilterData.filteredLineCapacityMaster}
          onUpdateItems={createSafeMergedUpdater(
            setLineCapacityMaster,
            globalFilterData.filteredLineCapacityMaster
          )}
          initialSelectedLine={capacityModalSelectedLine}
          isModal={true}
          onCloseModal={() => setIsCapacityModalOpen(false)}
          onOpenFullScreen={() => {
            setIsCapacityModalOpen(false);
            setActiveSubView('operational_line_capacity');
          }}
          onNavigateToCockpit={() => {
            setIsCapacityModalOpen(false);
            setActiveSubView('monday_review_cockpit');
          }}
          onNavigateToMasterCapacity={() => {
            setIsCapacityModalOpen(false);
            setActiveSubView('master_line_capacity');
          }}
          onOpenPartShortageAnalysis={(partNo) => {
            setShortageAnalysisModalPart(partNo);
          }}
          globalSearchTerm={globalSearchTerm}
        />
      )}

      {/* Global Interactive Pop-up Modal for Part Material Shortage Root-Cause & Communication Log */}
      {shortageAnalysisModalPart && (
        <PartShortageRootCauseAnalysisView
          boms={globalFilterData.filteredBoms}
          vendorBuyers={globalFilterData.filteredVendorBuyers}
          stockList={globalFilterData.filteredStockList}
          mb51List={globalFilterData.filteredMb51List}
          vendorDeliverySchedules={globalFilterData.filteredVendorDeliverySchedules}
          onUpdateVendorDeliverySchedules={createSafeMergedUpdater(
            setVendorDeliverySchedules,
            globalFilterData.filteredVendorDeliverySchedules
          )}
          deliveryScheduleChangeLogs={deliveryScheduleChangeLogs}
          onUpdateDeliveryScheduleChangeLogs={setDeliveryScheduleChangeLogs}
          mondayReviewActions={mondayReviewActions}
          partCommunicationLogs={partCommunicationLogs}
          onUpdatePartCommunicationLogs={setPartCommunicationLogs}
          lineCapacityMaster={globalFilterData.filteredLineCapacityMaster}
          monthlyPlans={globalFilterData.filteredMonthlyPlans}
          weeks={weeks}
          selectedMonth={selectedMonth}
          openingStockDate={openingStockDate}
          initialPartNumber={shortageAnalysisModalPart}
          isModal={true}
          onCloseModal={() => setShortageAnalysisModalPart(null)}
          globalSearchTerm={globalSearchTerm}
        />
      )}

      {/* Global Tabular Step-by-Step Help Modal */}
      <PageHelpModal
        isOpen={isHelpModalOpen}
        onClose={() => setIsHelpModalOpen(false)}
        activeSubView={activeSubView}
      />

      {/* MRP What-If Simulation Sandbox Modal */}
      <MRPSimulationModal
        isOpen={isSimulationModalOpen}
        onClose={() => setIsSimulationModalOpen(false)}
        activeParameters={simulationParameters}
        onApplyParameters={handleApplySimulationParameters}
        onResetToMaster={handleResetSimulation}
        onCommitToMaster={handleCommitSimulationToMaster}
        lineOptions={lineFilterOptions}
        baselineMetrics={baselineMetrics}
        simulatedMetrics={simulatedMetrics}
        userRole={currentRole}
        boms={masterSnapshotRef.current ? masterSnapshotRef.current.boms : globalFilterData.filteredBoms}
        stockList={masterSnapshotRef.current ? masterSnapshotRef.current.stockList : globalFilterData.filteredStockList}
        monthlyPlans={masterSnapshotRef.current ? masterSnapshotRef.current.monthlyPlans : globalFilterData.filteredMonthlyPlans}
        vendorDeliverySchedules={masterSnapshotRef.current ? masterSnapshotRef.current.vendorDeliverySchedules : globalFilterData.filteredVendorDeliverySchedules}
        lineCapacityMaster={masterSnapshotRef.current ? masterSnapshotRef.current.lineCapacityMaster : globalFilterData.filteredLineCapacityMaster}
      />

      {/* Global Interactive Alert Management Modal */}
      {isAlertModalOpen && (
        <AlertManagementPanel
          config={alertConfig}
          onUpdateConfig={handleUpdateAlertConfig}
          onResetDefaultConfig={handleResetAlertConfig}
          breaches={alertBreaches}
          onTriggerTestToast={handleTriggerManualToast}
          onNavigateToView={(tab) => handleNavigateSubView(tab)}
          isModal={true}
          onCloseModal={() => setIsAlertModalOpen(false)}
        />
      )}

      {/* Floating Toast Notification Stack for Stock Level & Production Delay Breaches */}
      <AlertToastContainer
        toasts={activeToasts}
        onDismissToast={handleDismissToast}
        onDismissAll={handleDismissAllToasts}
        onOpenAlertPanel={() => setIsAlertModalOpen(true)}
        onNavigateToView={(subView) => handleNavigateSubView(subView)}
      />

      {/* Material Trend Explorer Modal (MB51 Historical Monthly Inflow vs Outflow) */}
      <MaterialTrendExplorerModal
        isOpen={trendExplorerState.isOpen}
        onClose={() => setTrendExplorerState({ isOpen: false, partNumber: null })}
        mb51Transactions={combinedMb51ForTrendExplorer}
        boms={globalFilterData.filteredBoms}
        stockList={combinedStockForTrendExplorer}
        initialPartNumber={trendExplorerState.partNumber}
      />
    </div>
  );
}
