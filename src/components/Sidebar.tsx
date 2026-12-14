import React, { useState } from 'react';
import { UserRole, USER_ROLES } from '../types';
import {
  ChevronLeft,
  ChevronRight,
  Folder,
  FolderOpen,
  Star,
  Terminal,
  RotateCcw,
  Moon,
  Sun,
  Database,
  Home,
  Pin,
  PinOff,
  LogOut
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export type SubViewTab =
  | 'sap_easy_access'
  | 'sap_table_browser'
  | 'daily_production_plan'
  | 'daily_dispatch_plan'
  | 'supply_chain_one_pager'
  | 'monday_review_cockpit'
  | 'operational_line_capacity'
  | 'part_shortage_root_cause'
  | 'management_loss_report'
  | 'performance_dashboard'
  | 'update_delivery_schedule'
  | 'weekly_fg_matrix'
  | 'weekly_rm_matrix'
  | 'monthly_define_weeks'
  | 'monthly_plan_upload'
  | 'monday_mb51_report'
  | 'monday_stock_report'
  | 'daily_mb51_report'
  | 'daily_stock_report'
  | 'master_bom'
  | 'master_vendor_buyer'
  | 'master_line_capacity'
  | 'master_changeover_matrix'
  | 'master_pallet_size'
  | 'master_sales_price'
  | 'audit_log'
  | 'alert_management';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isAutoCollapse?: boolean;
  onToggleAutoCollapse?: () => void;
  currentRole: UserRole;
  onSelectRole: (role: UserRole) => void;
  activeSubView: SubViewTab;
  onSelectSubView: (tab: SubViewTab) => void;
  criticalShortagesCount: number;
  capacityCrunchLinesCount?: number;
  alertBreachesCount?: number;
  onResetData: () => void;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
  favorites?: string[];
  onToggleFavorite?: (tcode: string) => void;
  loggedInUserId?: string;
  onLogout?: () => void;
}

interface TreeItem {
  tcode: string;
  subView: SubViewTab;
  label: string;
  badgeCount?: number;
  badgeType?: 'ERROR' | 'WARN';
}

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed,
  onToggleCollapse,
  isAutoCollapse = true,
  onToggleAutoCollapse,
  currentRole,
  onSelectRole,
  activeSubView,
  onSelectSubView,
  criticalShortagesCount,
  capacityCrunchLinesCount = 0,
  alertBreachesCount = 0,
  onResetData,
  isDarkMode = false,
  onToggleDarkMode,
  favorites = ['MF50', 'MD04', 'MD07', 'MB52', 'MB52D', 'MB51D', 'CS03', 'SE16N', 'ZALRT'],
  onToggleFavorite,
  loggedInUserId = 'D_PLANNER',
  onLogout
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [showTechnicalNames, setShowTechnicalNames] = useState(true);
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    favorites: true,
    step1_masters: true,
    step2_uploads: true,
    step3_mrp: true,
    step4_execution: true,
    step5_reports: true
  });

  // Effective collapsed state: if Auto-Collapse is enabled, sidebar expands on hover and collapses on mouse leave
  const effectiveCollapsed = isAutoCollapse ? !isHovered && isCollapsed : isCollapsed;

  const toggleFolder = (folderKey: string) => {
    setExpandedFolders((prev) => ({
      ...prev,
      [folderKey]: !prev[folderKey]
    }));
  };

  const expandOrCollapseAll = (expand: boolean) => {
    setExpandedFolders({
      favorites: expand,
      step1_masters: expand,
      step2_uploads: expand,
      step3_mrp: expand,
      step4_execution: expand,
      step5_reports: expand
    });
  };

  const handleSelectNode = (subView: SubViewTab) => {
    onSelectSubView(subView);
    // Automatically collapse the panel after selecting a transaction when in auto-collapse mode
    if (isAutoCollapse) {
      setIsHovered(false);
    }
  };

  const allTreeItems: Record<string, TreeItem[]> = {
    step1_masters: [
      { tcode: 'CS03', subView: 'master_bom', label: '1.1 Material BOM Master' },
      { tcode: 'XK03', subView: 'master_vendor_buyer', label: '1.2 Vendor & Buyer Master' },
      { tcode: 'CR03', subView: 'master_line_capacity', label: '1.3 Work Center Capacity' },
      { tcode: 'CA03', subView: 'master_changeover_matrix', label: '1.4 Routing & Changeover' },
      { tcode: 'POP1', subView: 'master_pallet_size', label: '1.5 Pallet Size Master' },
      { tcode: 'VK11', subView: 'master_sales_price', label: '1.6 Sales Price Master' }
    ],
    step2_uploads: [
      { tcode: 'SCAL', subView: 'monthly_define_weeks', label: '2.1 Factory Calendar Weeks' },
      { tcode: 'MD61', subView: 'monthly_plan_upload', label: '2.2 Monthly PIR Plan' },
      { tcode: 'MB52', subView: 'monday_stock_report', label: '2.3 Monday MRP Stock (MB52)' },
      { tcode: 'MB51', subView: 'monday_mb51_report', label: '2.4 Monday MRP Docs (MB51)' },
      { tcode: 'MB52D', subView: 'daily_stock_report', label: '2.5 Daily Prod/Disp Stock (MB52)' },
      { tcode: 'MB51D', subView: 'daily_mb51_report', label: '2.6 Daily Prod/Disp Docs (MB51)' }
    ],
    step3_mrp: [
      { tcode: 'MD04', subView: 'weekly_fg_matrix', label: '3.1 Stock/Reqmts List (FG)' },
      {
        tcode: 'MD07',
        subView: 'weekly_rm_matrix',
        label: '3.2 RM/PM MRP & Shortages',
        badgeCount: criticalShortagesCount,
        badgeType: 'ERROR'
      },
      { tcode: 'ME38', subView: 'update_delivery_schedule', label: '3.3 Vendor Schedule Lines' },
      {
        tcode: 'CM01',
        subView: 'operational_line_capacity',
        label: '3.4 Work Center Cap. Load',
        badgeCount: capacityCrunchLinesCount,
        badgeType: 'WARN'
      }
    ],
    step4_execution: [
      { tcode: 'ZMON', subView: 'monday_review_cockpit', label: '4.1 Monday MRP Cockpit' },
      { tcode: 'MF50', subView: 'daily_production_plan', label: '4.2 Daily Shift Plan Table' },
      { tcode: 'VL10', subView: 'daily_dispatch_plan', label: '4.3 Daily Dispatch Plan' },
      {
        tcode: 'CO24',
        subView: 'part_shortage_root_cause',
        label: '4.4 Missing Parts Root-Cause'
      }
    ],
    step5_reports: [
      {
        tcode: 'ZCRIT',
        subView: 'supply_chain_one_pager',
        label: '5.1 Critical Shortages 1-Pager'
      },
      { tcode: 'ZLOSS', subView: 'management_loss_report', label: '5.2 Production Loss Report' },
      { tcode: 'MC94', subView: 'performance_dashboard', label: '5.3 Plant Performance (LIS)' },
      { tcode: 'AUT10', subView: 'audit_log', label: '5.4 Change Doc Audit Log' },
      { tcode: 'SE16N', subView: 'sap_table_browser', label: '5.5 Data Browser (SE16N)' },
      {
        tcode: 'ZALRT',
        subView: 'alert_management',
        label: '5.6 Alert Management',
        badgeCount: alertBreachesCount,
        badgeType: 'ERROR'
      }
    ]
  };

  const flatItems = Object.values(allTreeItems).flat();
  const favoriteItems = flatItems.filter((item) => favorites.includes(item.tcode));

  const renderTreeLeaf = (item: TreeItem, isLast: boolean, buttonId?: string) => {
    const isActive = activeSubView === item.subView;
    const isFav = favorites.includes(item.tcode);

    return (
      <div
        key={`${item.tcode}-${item.subView}`}
        className={`group flex items-center justify-between pr-1.5 text-xs transition-colors ${
          isActive
            ? 'bg-[#1d446e] text-white font-semibold'
            : 'text-slate-800 dark:text-slate-200 hover:bg-[#dce6f2] dark:hover:bg-slate-800'
        }`}
      >
        <button
          id={buttonId}
          type="button"
          onClick={() => handleSelectNode(item.subView)}
          className="flex-1 flex items-center gap-1.5 py-1 pl-2 text-left min-w-0 cursor-pointer"
          title={`[${item.tcode}] ${item.label}`}
        >
          {!effectiveCollapsed && (
            <span
              className={`font-mono text-[10px] shrink-0 ${
                isActive ? 'text-blue-200' : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {isLast ? '└─' : '├─'}
            </span>
          )}
          <Terminal
            className={`w-3 h-3 shrink-0 ${
              isActive ? 'text-amber-300' : 'text-[#1d446e] dark:text-blue-400'
            }`}
          />
          {effectiveCollapsed ? (
            <span className="font-mono font-bold text-[10px] truncate">{item.tcode}</span>
          ) : (
            <span className="truncate">
              {showTechnicalNames && (
                <span
                  className={`font-mono font-bold mr-1.5 ${
                    isActive ? 'text-amber-200' : 'text-[#1d446e] dark:text-blue-300'
                  }`}
                >
                  {item.tcode}
                </span>
              )}
              <span>{item.label}</span>
            </span>
          )}
        </button>

        {!effectiveCollapsed && (
          <div className="flex items-center gap-1 shrink-0">
            {item.badgeCount !== undefined && item.badgeCount > 0 && (
              <span
                className={`px-1 py-0.2 text-[10px] font-mono font-bold ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : item.badgeType === 'ERROR'
                    ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                    : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                }`}
              >
                {item.badgeCount}
              </span>
            )}
            {onToggleFavorite && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(item.tcode);
                }}
                className="opacity-0 group-hover:opacity-100 p-0.5 cursor-pointer"
                title={isFav ? 'Remove from Favorites' : 'Add to Niyojan 2.0 Favorites'}
              >
                <Star
                  className={`w-3 h-3 ${
                    isFav
                      ? 'text-amber-400 fill-amber-400 opacity-100'
                      : isActive
                      ? 'text-white/70'
                      : 'text-slate-400'
                  }`}
                />
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderFolderHeader = (folderKey: string, title: string) => {
    const isOpen = expandedFolders[folderKey];
    return (
      <button
        type="button"
        onClick={() => toggleFolder(folderKey)}
        className="w-full flex items-center gap-1.5 px-2 py-1 text-xs font-bold text-[#142d4c] dark:text-slate-200 bg-[#e4ecf5] dark:bg-slate-800/90 hover:bg-[#d2dfee] dark:hover:bg-slate-800 border-y border-[#b0bac5] dark:border-slate-700 cursor-pointer text-left"
      >
        <span className="font-mono text-[10px] w-3.5 h-3.5 inline-flex items-center justify-center border border-[#7b91ab] bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 leading-none">
          {isOpen ? '-' : '+'}
        </span>
        {isOpen ? (
          <FolderOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 fill-amber-200/70" />
        ) : (
          <Folder className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 fill-amber-200/70" />
        )}
        <span className="truncate">{title}</span>
      </button>
    );
  };

  return (
    <aside
      onMouseEnter={() => {
        if (isAutoCollapse) setIsHovered(true);
      }}
      onMouseLeave={() => {
        if (isAutoCollapse) setIsHovered(false);
      }}
      className={`bg-[#eef3f8] dark:bg-slate-950 text-slate-800 dark:text-slate-200 border-r-2 border-[#8da0b8] dark:border-slate-800 transition-all duration-150 flex flex-col shrink-0 z-30 select-none ${
        effectiveCollapsed ? 'w-14' : 'w-68 shadow-xl'
      }`}
    >
      {/* Top Niyojan 2.0 Easy Access Tree Header */}
      <div className="px-2 py-2 bg-[#d5e0ed] dark:bg-slate-900 border-b border-[#8da0b8] dark:border-slate-800 flex items-center justify-between gap-1">
        {effectiveCollapsed ? (
          <BrandLogo variant="icon" size="sm" showAppName={false} />
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <BrandLogo variant="icon" size="sm" showAppName={false} />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#142d4c] dark:text-white truncate">
                Niyojan 2.0
              </div>
              <div className="text-[10px] font-mono text-slate-600 dark:text-slate-400 truncate">
                Easy Access · Plant 1000
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center gap-1 shrink-0">
          {!effectiveCollapsed && onToggleAutoCollapse && (
            <button
              type="button"
              onClick={onToggleAutoCollapse}
              className={`p-1 border text-xs cursor-pointer ${
                isAutoCollapse
                  ? 'bg-[#1d446e] text-white border-[#0d1d30]'
                  : 'bg-[#eef3f8] dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-[#7b91ab] dark:border-slate-700'
              }`}
              title={
                isAutoCollapse
                  ? 'Auto-Collapse ON (Hover to expand, leaves to collapse). Click to Pin open.'
                  : 'Panel Pinned. Click to enable Auto-Collapse.'
              }
            >
              {isAutoCollapse ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
            </button>
          )}

          <button
            onClick={onToggleCollapse}
            className="p-1 bg-[#eef3f8] dark:bg-slate-800 border border-[#7b91ab] dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white transition-colors shrink-0 cursor-pointer"
            title={effectiveCollapsed ? 'Expand Navigation Tree (Ctrl+F1)' : 'Collapse Tree (Ctrl+F1)'}
          >
            {effectiveCollapsed ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronLeft className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Common Role Switcher (Centralized in Left-Hand Panel for All Pages) */}
      {effectiveCollapsed ? (
        <div className="px-1.5 py-1.5 bg-[#dce6f2] dark:bg-slate-900 border-b border-[#8da0b8] dark:border-slate-800 flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={() => {
              const idx = USER_ROLES.findIndex((r) => r.id === currentRole);
              const next = USER_ROLES[(idx + 1) % USER_ROLES.length];
              onSelectRole(next.id);
            }}
            className="w-full py-1 px-1 rounded bg-[#1d446e] text-white text-[9px] font-mono font-extrabold text-center truncate cursor-pointer hover:bg-[#142d4c] transition shadow-2xs"
            title={`Active Role: ${
              USER_ROLES.find((r) => r.id === currentRole)?.label || currentRole
            } — Click to cycle role or hover sidebar to select`}
          >
            {USER_ROLES.find((r) => r.id === currentRole)?.shortLabel || 'ROLE'}
          </button>
        </div>
      ) : (
        <div className="px-2 py-1.5 bg-[#dce6f2] dark:bg-slate-900 border-b border-[#8da0b8] dark:border-slate-800 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#142d4c] dark:text-slate-300">
            <span className="font-extrabold uppercase tracking-tight">Active Role (Common):</span>
            <span className="px-1.5 py-0.2 rounded-xs bg-[#1d446e] text-white font-bold text-[9px]">
              {currentRole === 'demand_planner' ? 'EDIT ALL' : 'ROLE RBAC'}
            </span>
          </div>
          <select
            aria-label="Global Active Role Switcher"
            value={currentRole}
            onChange={(e) => onSelectRole(e.target.value as UserRole)}
            className="w-full bg-white dark:bg-slate-950 border border-[#7b91ab] dark:border-slate-700 text-xs text-[#142d4c] dark:text-slate-100 px-2 py-1 font-mono font-bold rounded-xs focus:outline-none cursor-pointer shadow-2xs"
          >
            {USER_ROLES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label} ({r.shortLabel})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Tree Control Toolbar (Easy Access Home, Expand/Collapse All, Technical Names) */}
      {!effectiveCollapsed && (
        <div className="px-2 py-1 bg-[#e4ecf5] dark:bg-slate-900 border-b border-[#9eb0c7] dark:border-slate-800 space-y-1">
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={() => handleSelectNode('sap_easy_access')}
              className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold border cursor-pointer ${
                activeSubView === 'sap_easy_access'
                  ? 'bg-[#1d446e] text-white border-[#0d1d30]'
                  : 'bg-white dark:bg-slate-800 text-[#142d4c] dark:text-slate-200 border-[#7b91ab] dark:border-slate-700 hover:bg-[#dce6f2]'
              }`}
              title="Open Niyojan 2.0 Easy Access Start Screen (/n)"
            >
              <Home className="w-3 h-3" />
              <span>Easy Access</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectNode('sap_table_browser')}
              className={`inline-flex items-center justify-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold border cursor-pointer ${
                activeSubView === 'sap_table_browser'
                  ? 'bg-[#1d446e] text-white border-[#0d1d30]'
                  : 'bg-white dark:bg-slate-800 text-[#142d4c] dark:text-slate-200 border-[#7b91ab] dark:border-slate-700 hover:bg-[#dce6f2]'
              }`}
              title="Open Niyojan 2.0 General Table Display (SE16N)"
            >
              <Database className="w-3 h-3" />
              <span>SE16N</span>
            </button>
          </div>

          <div className="flex items-center justify-between text-[10px]">
            <label className="inline-flex items-center gap-1 cursor-pointer text-slate-700 dark:text-slate-300 font-medium">
              <input
                type="checkbox"
                checked={showTechnicalNames}
                onChange={(e) => setShowTechnicalNames(e.target.checked)}
                className="accent-[#1d446e]"
              />
              <span>Technical Names (T-Code)</span>
            </label>
            <div className="flex items-center gap-1 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => expandOrCollapseAll(true)}
                className="px-1 border border-[#8da0b8] bg-white dark:bg-slate-800 hover:bg-[#dce6f2] cursor-pointer"
                title="Expand all tree folders"
              >
                [+]
              </button>
              <button
                type="button"
                onClick={() => expandOrCollapseAll(false)}
                className="px-1 border border-[#8da0b8] bg-white dark:bg-slate-800 hover:bg-[#dce6f2] cursor-pointer"
                title="Collapse all tree folders"
              >
                [-]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Niyojan 2.0 Easy Access Folder Tree */}
      <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-950 divide-y divide-[#e2e8f0] dark:divide-slate-900">
        {/* FAVORITES FOLDER */}
        {!effectiveCollapsed && (
          <div>
            {renderFolderHeader('favorites', `Favorites (${favoriteItems.length})`)}
            {expandedFolders.favorites && (
              <div className="py-0.5 bg-[#f8fafc] dark:bg-slate-900/40">
                {favoriteItems.map((item, idx) =>
                  renderTreeLeaf(item, idx === favoriteItems.length - 1)
                )}
              </div>
            )}
          </div>
        )}

        {/* 1. MASTER DATA SETUP */}
        <div>
          {!effectiveCollapsed && renderFolderHeader('step1_masters', '1. Master Data (PP-BD / MM)')}
          {(effectiveCollapsed || expandedFolders.step1_masters) && (
            <div className="py-0.5">
              {allTreeItems.step1_masters.map((item, idx) =>
                renderTreeLeaf(
                  item,
                  idx === allTreeItems.step1_masters.length - 1,
                  item.subView === 'master_line_capacity'
                    ? 'sidebar-btn-master-line-capacity'
                    : item.subView === 'master_changeover_matrix'
                    ? 'sidebar-btn-master-changeover-matrix'
                    : undefined
                )
              )}
            </div>
          )}
        </div>

        {/* 2. PLAN & UPLOADS */}
        <div>
          {!effectiveCollapsed && renderFolderHeader('step2_uploads', '2. Demand & Inventory (MM-IM)')}
          {(effectiveCollapsed || expandedFolders.step2_uploads) && (
            <div className="py-0.5">
              {allTreeItems.step2_uploads.map((item, idx) =>
                renderTreeLeaf(item, idx === allTreeItems.step2_uploads.length - 1)
              )}
            </div>
          )}
        </div>

        {/* 3. WEEKLY MRP & SUPPLY */}
        <div>
          {!effectiveCollapsed && renderFolderHeader('step3_mrp', '3. MRP & Schedules (PP-MRP)')}
          {(effectiveCollapsed || expandedFolders.step3_mrp) && (
            <div className="py-0.5">
              {renderTreeLeaf(allTreeItems.step3_mrp[0], false)}
              {renderTreeLeaf(allTreeItems.step3_mrp[1], false)}
              {renderTreeLeaf(allTreeItems.step3_mrp[2], false)}
              {renderTreeLeaf(
                allTreeItems.step3_mrp[3],
                true,
                'sidebar-btn-operational-line-capacity'
              )}
            </div>
          )}
        </div>

        {/* 4. DAILY PRODUCTION & DISPATCH */}
        <div>
          {!effectiveCollapsed && renderFolderHeader('step4_execution', '4. Shop Floor & Dispatch (LE)')}
          {(effectiveCollapsed || expandedFolders.step4_execution) && (
            <div className="py-0.5">
              {allTreeItems.step4_execution.map((item, idx) =>
                renderTreeLeaf(
                  item,
                  idx === allTreeItems.step4_execution.length - 1,
                  item.subView === 'daily_production_plan'
                    ? 'sidebar-btn-daily-production-plan'
                    : item.subView === 'daily_dispatch_plan'
                    ? 'sidebar-btn-daily-dispatch-plan'
                    : item.subView === 'part_shortage_root_cause'
                    ? 'sidebar-btn-part-shortage-root-cause'
                    : undefined
                )
              )}
            </div>
          )}
        </div>

        {/* 5. REPORTS & AUDIT */}
        <div>
          {!effectiveCollapsed && renderFolderHeader('step5_reports', '5. Info System & Basis (LIS)')}
          {(effectiveCollapsed || expandedFolders.step5_reports) && (
            <div className="py-0.5">
              {allTreeItems.step5_reports.map((item, idx) =>
                renderTreeLeaf(
                  item,
                  idx === allTreeItems.step5_reports.length - 1,
                  item.subView === 'supply_chain_one_pager'
                    ? 'sidebar-btn-supply-chain-one-pager'
                    : item.subView === 'management_loss_report'
                    ? 'sidebar-btn-management-loss-report'
                    : item.subView === 'performance_dashboard'
                    ? 'sidebar-btn-performance-dashboard'
                    : item.subView === 'alert_management'
                    ? 'sidebar-btn-alert-management'
                    : undefined
                )
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom User Profile & System Controls */}
      <div className="p-2 bg-[#d5e0ed] dark:bg-slate-900 border-t border-[#8da0b8] dark:border-slate-800 space-y-1.5">
        {!effectiveCollapsed && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-700 dark:text-slate-300 px-0.5">
              <span>USER: <strong>{loggedInUserId}</strong></span>
              <span className="px-1 bg-[#1d446e] text-white font-bold">
                {currentRole === 'demand_planner' ? 'ALL MASTERS' : 'ROLE VIEW'}
              </span>
            </div>
            <select
              value={currentRole}
              onChange={(e) => onSelectRole(e.target.value as UserRole)}
              className="w-full bg-white dark:bg-slate-950 border border-[#7b91ab] dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 px-2 py-1 font-mono font-semibold focus:outline-none"
            >
              {USER_ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  USR02: {r.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex items-center gap-1">
          {onToggleDarkMode && (
            <button
              onClick={onToggleDarkMode}
              className="flex-1 flex items-center justify-center gap-1 px-1.5 py-1 text-[10px] font-mono font-semibold bg-[#eef3f8] dark:bg-slate-800 border border-[#7b91ab] dark:border-slate-700 text-[#142d4c] dark:text-slate-200 hover:bg-white cursor-pointer"
              title="Switch Niyojan 2.0 Theme (Light / Dark)"
            >
              {isDarkMode ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
              {!effectiveCollapsed && <span>{isDarkMode ? 'Dark' : 'Light'}</span>}
            </button>
          )}

          <button
            onClick={onResetData}
            className="flex items-center justify-center gap-1 px-1.5 py-1 text-[10px] font-mono font-semibold bg-[#eef3f8] dark:bg-slate-800 border border-[#7b91ab] dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
            title="Reset Client 800 Demo Master & Transaction Data"
          >
            <RotateCcw className="w-3 h-3" />
            {!effectiveCollapsed && <span>Reset</span>}
          </button>

          {onLogout && (
            <button
              onClick={onLogout}
              className="flex items-center justify-center gap-1 px-2 py-1 text-[10px] font-mono font-bold bg-rose-700 hover:bg-rose-800 border border-rose-950 text-white cursor-pointer"
              title="Log Off to Niyojan 2.0 Logon Screen"
            >
              <LogOut className="w-3 h-3" />
              {!effectiveCollapsed && <span>Log Off</span>}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
