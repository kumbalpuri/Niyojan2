import React, { useRef, useState } from 'react';
import { FileSpreadsheet, Upload, Download, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { ParsedSpreadsheetResult, parseSpreadsheetFile } from '../../utils/excelTemplateEngine';

interface ExcelUploadDropzoneProps {
  onParsedFile: (result: ParsedSpreadsheetResult) => void;
  onDownloadTemplate: () => void;
  templateLabel?: string;
  selectedFileName?: string | null;
  parsedRowCount?: number | null;
  onClearFile?: () => void;
  accentColor?: 'blue' | 'amber' | 'emerald' | 'teal' | 'indigo';
}

const ACCENT_CLASSES: Record<
  NonNullable<ExcelUploadDropzoneProps['accentColor']>,
  {
    borderDrag: string;
    bgDrag: string;
    icon: string;
    btn: string;
  }
> = {
  blue: {
    borderDrag: 'border-blue-500',
    bgDrag: 'bg-blue-50 dark:bg-blue-950/30',
    icon: 'text-blue-600 dark:text-blue-400',
    btn: 'bg-blue-600 hover:bg-blue-700 text-white'
  },
  amber: {
    borderDrag: 'border-amber-500',
    bgDrag: 'bg-amber-50 dark:bg-amber-950/30',
    icon: 'text-amber-600 dark:text-amber-400',
    btn: 'bg-amber-600 hover:bg-amber-700 text-white'
  },
  emerald: {
    borderDrag: 'border-emerald-500',
    bgDrag: 'bg-emerald-50 dark:bg-emerald-950/30',
    icon: 'text-emerald-600 dark:text-emerald-400',
    btn: 'bg-emerald-600 hover:bg-emerald-700 text-white'
  },
  teal: {
    borderDrag: 'border-teal-500',
    bgDrag: 'bg-teal-50 dark:bg-teal-950/30',
    icon: 'text-teal-600 dark:text-teal-400',
    btn: 'bg-teal-600 hover:bg-teal-700 text-white'
  },
  indigo: {
    borderDrag: 'border-indigo-500',
    bgDrag: 'bg-indigo-50 dark:bg-indigo-950/30',
    icon: 'text-indigo-600 dark:text-indigo-400',
    btn: 'bg-indigo-600 hover:bg-indigo-700 text-white'
  }
};

export const ExcelUploadDropzone: React.FC<ExcelUploadDropzoneProps> = ({
  onParsedFile,
  onDownloadTemplate,
  templateLabel = 'Download Excel Template (.xlsx)',
  selectedFileName,
  parsedRowCount,
  onClearFile,
  accentColor = 'blue'
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const styles = ACCENT_CLASSES[accentColor];

  const handleFile = async (file?: File) => {
    if (!file) return;
    setErrorMsg(null);
    setIsParsing(true);
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.rows.length === 0) {
        setErrorMsg('The uploaded file has no data rows beneath the header row.');
      }
      onParsedFile(parsed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Could not read spreadsheet: ${err.message}`
          : 'Failed to parse Excel / CSV file. Please use the .xlsx template.'
      );
    } finally {
      setIsParsing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Upload Excel (.xlsx, .xls) or CSV File
        </span>
        <button
          type="button"
          onClick={onDownloadTemplate}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-md transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>{templateLabel}</span>
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={(e) => handleFile(e.target.files?.[0])}
        className="hidden"
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const droppedFile = e.dataTransfer.files?.[0];
          if (droppedFile) handleFile(droppedFile);
        }}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors cursor-pointer ${
          isDragging
            ? `${styles.borderDrag} ${styles.bgDrag}`
            : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 hover:border-slate-400 dark:hover:border-slate-600'
        }`}
      >
        <div className="flex flex-col items-center gap-1.5">
          <FileSpreadsheet className={`w-7 h-7 ${styles.icon}`} />
          {isParsing ? (
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Reading spreadsheet...
            </div>
          ) : selectedFileName ? (
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="font-mono">{selectedFileName}</span>
              {typeof parsedRowCount === 'number' && (
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  ({parsedRowCount} rows ready)
                </span>
              )}
              {onClearFile && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClearFile();
                  }}
                  className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  title="Clear file"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Drop your Excel (.xlsx / .xls) or CSV file here, or{' '}
                <span className="underline">browse computer</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Supports multi-column workbooks generated from the downloadable template
              </div>
            </>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 rounded-md">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};
