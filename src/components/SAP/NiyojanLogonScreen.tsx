import React, { useState } from 'react';
import { UserRole } from '../../types';
import { Lock, User, KeyRound, Globe, Building2, CheckCircle2, ShieldCheck, ArrowRight } from 'lucide-react';
import { BrandLogo } from '../BrandLogo';

export interface NiyojanUserAccount {
  userId: string;
  displayName: string;
  role: UserRole;
  department: string;
  defaultTCode: string;
  permissionsSummary: string;
}

export const NIYOJAN_USER_ACCOUNTS: NiyojanUserAccount[] = [
  {
    userId: 'D_PLANNER',
    displayName: 'Demand Planner (Master & Plan Owner)',
    role: 'demand_planner',
    department: 'PP-MP / Master Data & Demand Planning',
    defaultTCode: 'MF50',
    permissionsSummary: 'Full Create/Edit on ALL Masters (CS03, XK03, CR03, CA03), Monthly Plan (SCAL, MD61), Stock/MB51 Uploads & Daily Shift Plan Save/Release/Revise'
  },
  {
    userId: 'SUP_PLANNER',
    displayName: 'Supply Planner / Buyer (MM-PUR)',
    role: 'supply_planner',
    department: 'MM-PUR / Material & Vendor Scheduling',
    defaultTCode: 'MD07',
    permissionsSummary: 'Edit Vendor Delivery Schedules (ME38) & PO Promises (ZMON/CO24); View-Only on Masters & Released Daily Shift Plan + 1-Page Shopfloor PDF'
  },
  {
    userId: 'PROD_MGR',
    displayName: 'Production & Shop Floor Manager (PP-SFC)',
    role: 'production',
    department: 'PP-SFC / Shop Floor Execution',
    defaultTCode: 'MF50',
    permissionsSummary: 'View-Only on Released Daily Shift Plan (MF50) + 1-Page Shopfloor Notice Board PDF, Log MB51 Deviation Codes, Toggle Sunday Working (CM01)'
  },
  {
    userId: 'PLANT_MGMT',
    displayName: 'Plant Head / Executive Management',
    role: 'management',
    department: 'EXEC / Plant Operations & Strategy',
    defaultTCode: 'ZLOSS',
    permissionsSummary: 'Executive Mitigation Decisions (ZLOSS), KPI Dashboards (MC94, ZCRIT, AUT10); View-Only on Masters & Released Daily Shift Plan'
  }
];

interface NiyojanLogonScreenProps {
  onLoginSuccess: (account: NiyojanUserAccount, client: string, language: string) => void;
}

export const NiyojanLogonScreen: React.FC<NiyojanLogonScreenProps> = ({ onLoginSuccess }) => {
  const [client, setClient] = useState('800');
  const [userId, setUserId] = useState('D_PLANNER');
  const [password, setPassword] = useState('********');
  const [language, setLanguage] = useState('EN');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedAccount =
    NIYOJAN_USER_ACCOUNTS.find((u) => u.userId.toUpperCase() === userId.trim().toUpperCase()) ||
    NIYOJAN_USER_ACCOUNTS[0];

  const handleSelectPreset = (acc: NiyojanUserAccount) => {
    setUserId(acc.userId);
    setPassword('********');
    setErrorMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const matched = NIYOJAN_USER_ACCOUNTS.find(
      (u) => u.userId.toUpperCase() === userId.trim().toUpperCase()
    );
    if (!matched) {
      setErrorMsg('User ID not found in Client 800. Select one of the authorized Niyojan 2.0 user IDs below.');
      return;
    }
    if (!password.trim()) {
      setErrorMsg('Please enter password (any non-empty password works for demo accounts).');
      return;
    }
    onLoginSuccess(matched, client || '800', language || 'EN');
  };

  return (
    <div className="min-h-screen w-full bg-[#DCE3EC] flex flex-col justify-between font-sans select-none text-slate-900">
      {/* Top Niyojan 2.0 System Window Bar */}
      <div className="h-8 bg-[#1E2B3C] text-white px-3 flex items-center justify-between border-b border-slate-700 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px]">
            NIYOJAN 2.0
          </span>
          <span className="font-semibold tracking-wide">
            Niyojan 2.0 Logon · Production System [PRD-800] · Plant 1000
          </span>
        </div>
        <div className="flex items-center gap-4 text-[11px] text-slate-300 font-mono">
          <span>Server: IN-PUN-PRD01</span>
          <span>SysID: NY2</span>
          <span>Client: {client}</span>
        </div>
      </div>

      {/* Main Centered Logon Dialog Window */}
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-4xl bg-[#F2F5F8] border-2 border-[#8FA3B8] shadow-xl rounded-sm overflow-hidden">
          {/* Window Header */}
          <div className="bg-gradient-to-r from-[#1E3A5F] via-[#274974] to-[#1E3A5F] text-white px-4 py-2.5 flex items-center justify-between border-b border-[#152944]">
            <div className="flex items-center gap-2.5">
              <BrandLogo className="w-6 h-6 rounded-sm bg-white p-0.5 shrink-0" />
              <div>
                <h1 className="text-sm font-bold tracking-wide flex items-center gap-2">
                  <span>Niyojan 2.0 Logon</span>
                  <span className="text-[10px] font-mono bg-sky-400/20 border border-sky-300/40 text-sky-200 px-1.5 py-0.5 rounded">
                    Release 780 · Plant 1000
                  </span>
                </h1>
              </div>
            </div>
            <span className="text-[11px] font-mono text-slate-200">
              System: NY2 (Production Planning &amp; MRP Cockpit)
            </span>
          </div>

          {/* Sub-toolbar */}
          <div className="bg-[#E4EBF2] px-4 py-1.5 border-b border-[#BDCAD8] flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSubmit}
                className="flex items-center gap-1.5 px-3 py-1 bg-[#1E3A5F] hover:bg-[#162C49] text-white font-bold rounded-sm shadow-xs transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                <span>Log On (Enter / F8)</span>
              </button>
              <span className="text-slate-400">|</span>
              <span className="text-[11px] text-slate-600 font-medium">
                Select a Role / User ID on the right or type credentials below
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-600">T-Code: S000</span>
          </div>

          {/* Dialog Body: Left Credential Form + Right Role Directory */}
          <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-[#C5D1DE]">
            {/* Left Column: Classic Logon Fields */}
            <form onSubmit={handleSubmit} className="md:col-span-5 p-5 space-y-3.5 bg-[#F8FAFC]">
              <div className="text-xs font-bold uppercase tracking-wider text-[#1E3A5F] border-b border-slate-300 pb-1.5 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>System Logon Credentials</span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="grid grid-cols-3 items-center gap-2">
                  <label className="font-semibold text-slate-700 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-slate-500" />
                    <span>Client</span>
                  </label>
                  <input
                    type="text"
                    maxLength={3}
                    value={client}
                    onChange={(e) => setClient(e.target.value)}
                    className="col-span-2 px-2 py-1 bg-white border border-[#8FA3B8] focus:border-[#1E3A5F] rounded-xs font-mono font-bold text-slate-900 outline-none w-20"
                  />
                </div>

                <div className="grid grid-cols-3 items-center gap-2">
                  <label className="font-semibold text-slate-700 flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-slate-500" />
                    <span>User</span>
                  </label>
                  <input
                    type="text"
                    value={userId}
                    onChange={(e) => {
                      setUserId(e.target.value.toUpperCase());
                      setErrorMsg(null);
                    }}
                    placeholder="D_PLANNER"
                    className="col-span-2 px-2.5 py-1 bg-[#FFFDE7] border border-[#8FA3B8] focus:border-[#1E3A5F] rounded-xs font-mono font-bold text-slate-900 outline-none uppercase"
                  />
                </div>

                <div className="grid grid-cols-3 items-center gap-2">
                  <label className="font-semibold text-slate-700 flex items-center gap-1">
                    <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                    <span>Password</span>
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMsg(null);
                    }}
                    className="col-span-2 px-2.5 py-1 bg-white border border-[#8FA3B8] focus:border-[#1E3A5F] rounded-xs font-mono text-slate-900 outline-none"
                  />
                </div>

                <div className="grid grid-cols-3 items-center gap-2">
                  <label className="font-semibold text-slate-700 flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5 text-slate-500" />
                    <span>Logon Language</span>
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    value={language}
                    onChange={(e) => setLanguage(e.target.value.toUpperCase())}
                    className="col-span-2 px-2 py-1 bg-white border border-[#8FA3B8] focus:border-[#1E3A5F] rounded-xs font-mono uppercase text-slate-900 outline-none w-16"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="p-2 bg-rose-50 border border-rose-300 text-rose-800 text-[11px] rounded-xs font-medium">
                  {errorMsg}
                </div>
              )}

              {/* Active Selection Authorization Summary */}
              <div className="p-2.5 bg-[#EBF2F9] border border-[#B8CCE0] rounded-xs space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#1E3A5F] flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
                    Profile: {selectedAccount.userId}
                  </span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 bg-white border border-slate-300 rounded text-slate-700">
                    Start: {selectedAccount.defaultTCode}
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-slate-800">
                  {selectedAccount.displayName}
                </p>
                <p className="text-[10px] text-slate-600 leading-snug">
                  {selectedAccount.permissionsSummary}
                </p>
              </div>

              <button
                type="submit"
                className="w-full py-2 px-4 bg-[#1E3A5F] hover:bg-[#152944] text-white font-bold text-xs rounded-xs shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Continue to Niyojan 2.0 Cockpit</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>

            {/* Right Column: Quick Role / User Selector Table */}
            <div className="md:col-span-7 p-5 bg-white flex flex-col justify-between">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#1E3A5F] border-b border-slate-300 pb-1.5 mb-2.5 flex items-center justify-between">
                  <span>Authorized Plant 1000 User Accounts (Click to Select)</span>
                  <span className="text-[10px] font-mono text-slate-500">RBAC Enforced</span>
                </div>

                <div className="border border-[#B8C7D6] rounded-xs overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#DFE7F0] text-[#1E3A5F] border-b border-[#B8C7D6] text-[11px]">
                        <th className="py-1.5 px-2.5 font-bold">User ID</th>
                        <th className="py-1.5 px-2.5 font-bold">Role &amp; Responsibility</th>
                        <th className="py-1.5 px-2.5 font-bold">Master Data</th>
                        <th className="py-1.5 px-2.5 font-bold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {NIYOJAN_USER_ACCOUNTS.map((acc) => {
                        const isSelected = acc.userId === selectedAccount.userId;
                        const isMasterOwner = acc.role === 'demand_planner';
                        return (
                          <tr
                            key={acc.userId}
                            onClick={() => handleSelectPreset(acc)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-[#FFF8DC] font-semibold'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-2 px-2.5 font-mono font-bold text-[#1E3A5F] whitespace-nowrap">
                              {acc.userId}
                            </td>
                            <td className="py-2 px-2.5">
                              <div className="font-bold text-slate-900 text-[11px]">
                                {acc.displayName}
                              </div>
                              <div className="text-[10px] text-slate-600 line-clamp-2">
                                {acc.permissionsSummary}
                              </div>
                            </td>
                            <td className="py-2 px-2.5 whitespace-nowrap">
                              {isMasterOwner ? (
                                <span className="inline-block px-1.5 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-xs">
                                  Create / Edit All
                                </span>
                              ) : (
                                <span className="inline-block px-1.5 py-0.5 text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-300 rounded-xs">
                                  Display Only
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onLoginSuccess(acc, client || '800', language || 'EN');
                                }}
                                className="px-2 py-1 bg-[#1E3A5F] hover:bg-[#152944] text-white text-[10px] font-bold rounded-xs cursor-pointer"
                              >
                                Quick Logon
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  Note: Only <strong>D_PLANNER</strong> (Demand Planner) can create/modify Master Data &amp; release Daily Shift Plans.
                </span>
                <span className="font-mono text-[10px]">Niyojan GUI 2.0</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Status Bar */}
      <div className="h-7 bg-[#E4EBF2] border-t border-[#B8C7D6] px-4 flex items-center justify-between text-[11px] text-slate-700 font-mono">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
          <span>Ready · Select User ID and press Enter or Quick Logon</span>
        </div>
        <div>INS · NY2 (800) · IN-PUN-PRD01</div>
      </div>
    </div>
  );
};
