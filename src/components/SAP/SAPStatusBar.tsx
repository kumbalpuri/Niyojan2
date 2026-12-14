import React, { useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Server, ShieldAlert, Info } from 'lucide-react';
import { SAPTCodeDefinition } from '../../data/sapTCodeRegistry';

export interface SAPStatusMessage {
  type: 'S' | 'W' | 'E' | 'I';
  text: string;
  msgNo: string;
  timestamp: string;
}

interface SAPStatusBarProps {
  statusMessage: SAPStatusMessage;
  activeTCodeDef: SAPTCodeDefinition;
  criticalShortageCount: number;
  overloadLinesCount: number;
  onJumpToShortages: () => void;
  onJumpToCapacity: () => void;
}

export const SAPStatusBar: React.FC<SAPStatusBarProps> = ({
  statusMessage,
  activeTCodeDef,
  criticalShortageCount,
  overloadLinesCount,
  onJumpToShortages,
  onJumpToCapacity
}) => {
  const [showMsgPopup, setShowMsgPopup] = useState(false);
  const [infoFieldMode, setInfoFieldMode] = useState<'TCODE' | 'PROGRAM' | 'SYSTEM' | 'CLIENT'>('TCODE');
  const [insertMode, setInsertMode] = useState<'INS' | 'OVR'>('INS');

  const renderMessageIcon = () => {
    switch (statusMessage.type) {
      case 'E':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-rose-700 text-white font-mono font-bold text-[10px]">
            <XCircle className="w-3 h-3" />
            <span>E</span>
          </span>
        );
      case 'W':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-600 text-white font-mono font-bold text-[10px]">
            <AlertTriangle className="w-3 h-3" />
            <span>W</span>
          </span>
        );
      case 'I':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-blue-700 text-white font-mono font-bold text-[10px]">
            <Info className="w-3 h-3" />
            <span>I</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-700 text-white font-mono font-bold text-[10px]">
            <CheckCircle2 className="w-3 h-3" />
            <span>S</span>
          </span>
        );
    }
  };

  const cycleInfoMode = () => {
    const order: ('TCODE' | 'PROGRAM' | 'SYSTEM' | 'CLIENT')[] = [
      'TCODE',
      'PROGRAM',
      'SYSTEM',
      'CLIENT'
    ];
    const nextIdx = (order.indexOf(infoFieldMode) + 1) % order.length;
    setInfoFieldMode(order[nextIdx]);
  };

  const getInfoFieldText = () => {
    switch (infoFieldMode) {
      case 'TCODE':
        return `${activeTCodeDef.tcode} (${activeTCodeDef.module})`;
      case 'PROGRAM':
        return `${activeTCodeDef.programName} [${activeTCodeDef.screenNumber}]`;
      case 'SYSTEM':
        return 'PRD (1) 800';
      case 'CLIENT':
        return 'Plant 1000 · Chakan';
    }
  };

  return (
    <footer className="h-7 bg-[#d5e0ed] dark:bg-slate-900 border-t border-[#7b91ab] dark:border-slate-700 px-2 flex items-center justify-between text-[11px] select-none shrink-0 z-40 relative">
      {/* Left: Niyojan 2.0 Status Message Area */}
      <button
        type="button"
        onClick={() => setShowMsgPopup((prev) => !prev)}
        className="flex items-center gap-2 min-w-0 flex-1 text-left pr-3 hover:underline cursor-pointer truncate"
        title="Click to open Niyojan 2.0 Performance Assistant (Message Long Text)"
      >
        {renderMessageIcon()}
        <span className="font-mono text-slate-900 dark:text-slate-100 truncate">
          {statusMessage.text}
        </span>
        <span className="hidden md:inline font-mono text-slate-500 dark:text-slate-400 shrink-0">
          (Msg no. {statusMessage.msgNo})
        </span>
      </button>

      {/* Right: Niyojan 2.0 Inset System Status Boxes */}
      <div className="flex items-center h-full divide-x divide-[#8da0b8] dark:divide-slate-700 border-l border-[#8da0b8] dark:border-slate-700 font-mono text-[11px] text-[#142d4c] dark:text-slate-200 shrink-0">
        {/* Live MRP Exception Traffic Light */}
        {criticalShortageCount > 0 && (
          <button
            type="button"
            onClick={onJumpToShortages}
            className="px-2.5 h-full flex items-center gap-1 bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-200 font-bold hover:bg-rose-200 cursor-pointer"
            title="Click to open MD07 / CO24 Missing Parts MRP Evaluation"
          >
            <ShieldAlert className="w-3 h-3 text-rose-600" />
            <span>@0A@ {criticalShortageCount} Shortages</span>
          </button>
        )}

        {/* Live Capacity Traffic Light */}
        {overloadLinesCount > 0 && (
          <button
            type="button"
            onClick={onJumpToCapacity}
            className="hidden sm:flex px-2.5 h-full items-center gap-1 bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 font-bold hover:bg-amber-200 cursor-pointer"
            title="Click to open CM01 Work Center Capacity Load"
          >
            <span>@09@ {overloadLinesCount} Lines &gt;3Sh</span>
          </button>
        )}

        {/* System / Client */}
        <div
          className="hidden lg:flex px-2.5 h-full items-center gap-1 bg-[#e4ecf5] dark:bg-slate-800"
          title="Niyojan 2.0 Production System PRD · Session 1 · Client 800"
        >
          <Server className="w-3 h-3 text-blue-700 dark:text-blue-400" />
          <span>PRD(1)/800</span>
        </div>

        {/* Host Server */}
        <div
          className="hidden xl:flex px-2.5 h-full items-center bg-[#e4ecf5] dark:bg-slate-800"
          title="Application Server: niyojan01 (Plant 1000)"
        >
          <span>niyojan01</span>
        </div>

        {/* Cycleable Info Field (T-Code / Program / Screen) */}
        <button
          type="button"
          onClick={cycleInfoMode}
          className="px-2.5 h-full flex items-center gap-1 bg-[#eef3f8] dark:bg-slate-800 hover:bg-[#dce6f2] font-bold cursor-pointer"
          title="Click to toggle between T-Code, Program Name, System ID, and Plant"
        >
          <span>{getInfoFieldText()}</span>
        </button>

        {/* INS / OVR Mode */}
        <button
          type="button"
          onClick={() => setInsertMode((m) => (m === 'INS' ? 'OVR' : 'INS'))}
          className="hidden sm:flex px-2 h-full items-center bg-[#e4ecf5] dark:bg-slate-800 hover:bg-[#dce6f2] cursor-pointer"
          title="Toggle Insert / Overwrite Mode"
        >
          <span>{insertMode}</span>
        </button>
      </div>

      {/* Niyojan 2.0 Performance Assistant Message Diagnostic Popup */}
      {showMsgPopup && (
        <div className="absolute bottom-8 left-2 w-[460px] max-w-[95vw] bg-[#f4f7fb] dark:bg-slate-900 border-2 border-[#1d446e] shadow-xl z-50 text-xs">
          <div className="px-3 py-1.5 bg-[#1d446e] text-white font-bold flex items-center justify-between">
            <span>Niyojan 2.0 Performance Assistant — Message no. {statusMessage.msgNo}</span>
            <button
              type="button"
              onClick={() => setShowMsgPopup(false)}
              className="font-mono font-bold px-1.5 hover:bg-white/20 cursor-pointer"
            >
              [X]
            </button>
          </div>
          <div className="p-3 space-y-2 text-slate-800 dark:text-slate-200">
            <div className="font-bold text-[#142d4c] dark:text-blue-300">
              Diagnosis ({statusMessage.type}):
            </div>
            <p className="font-mono text-[11px] bg-white dark:bg-slate-950 p-2 border border-[#b0bac5] dark:border-slate-700">
              {statusMessage.text}
            </p>
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono pt-1 border-t border-[#cbd5e1] dark:border-slate-700">
              <div>
                <span className="text-slate-500">Transaction:</span>{' '}
                <span className="font-bold">{activeTCodeDef.tcode}</span>
              </div>
              <div>
                <span className="text-slate-500">Program:</span>{' '}
                <span className="font-bold">{activeTCodeDef.programName}</span>
              </div>
              <div>
                <span className="text-slate-500">Screen (Dynpro):</span>{' '}
                <span className="font-bold">{activeTCodeDef.screenNumber}</span>
              </div>
              <div>
                <span className="text-slate-500">Timestamp:</span>{' '}
                <span className="font-bold">{statusMessage.timestamp}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};
