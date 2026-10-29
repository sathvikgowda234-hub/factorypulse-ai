import React, { useState, useEffect } from 'react';
import {
  UploadCloud, FileText, Download, CheckCircle2, AlertTriangle,
  XCircle, FileSpreadsheet, ArrowRight, RotateCcw
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { api } from '../services/api';

const DATASETS = [
  { id: 'production_orders', name: 'Production Orders', desc: 'Planned manufacturing targets, shifts, and dates' },
  { id: 'erp_production_transactions', name: 'ERP Production Transactions', desc: 'End-of-shift batch bookings and ledger counts' },
  { id: 'raw_material_consumption', name: 'Raw Material Consumption', desc: 'Bill of materials components issued and scrapped' },
  { id: 'bills_of_materials', name: 'Bills of Materials (Recipes)', desc: 'Standard component ratios and scrap factors per product' },
  { id: 'equipment_master', name: 'Equipment Master Data', desc: 'Line machine codes, speed ratings, and operating thresholds' },
  { id: 'maintenance_work_orders', name: 'Maintenance Work Orders', desc: 'Historical work orders and scheduled maintenance tasks' }
];

export const ErpImportPage: React.FC = () => {
  const [selectedDataset, setSelectedDataset] = useState<string>('erp_production_transactions');
  const [file, setFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<any>(null);
  const [importResult, setImportResult] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [step, setStep] = useState<number>(1); // 1: Select, 2: Upload, 3: Preview, 4: Result

  const loadHistory = async () => {
    try {
      const data = await api.getImportHistory();
      setHistory(data);
    } catch (err) {
      console.error('Failed to load import history:', err);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      setFile(selected);
      setIsLoading(true);
      try {
        const preview = await api.previewCsv(selected);
        setPreviewData(preview);
        setStep(3); // Jump to Preview & Mapping
      } catch (err: any) {
        alert(`Error previewing CSV: ${err.message}`);
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleConfirmImport = async () => {
    if (!file) return;
    setIsLoading(true);
    try {
      const res = await api.validateAndImportCsv(file, selectedDataset);
      setImportResult(res);
      setStep(4);
      await loadHistory();
    } catch (err: any) {
      alert(`Import Validation Failed: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setPreviewData(null);
    setImportResult(null);
    setStep(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="ERP Data Import Center"
        subtitle="Idempotent CSV ingest workflow for enterprise production orders, batch transactions, and material ledgers"
        whatIsHappening="Importing enterprise ledger datasets from ERP systems (SAP, Oracle, NetSuite) for cross-reconciliation against shop-floor machines."
        whyItMatters="Ensures the reconciliation engine compares identical time windows without duplicate entries or silent row drops."
        whatNext="Select a dataset type, download the sample template, upload your CSV file, review column mappings, and validate the records."
      />

      {/* Stepper Navigation */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold ${
            step >= 1 ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'
          }`}>1</span>
          <span className={step >= 1 ? 'font-bold text-slate-900' : 'text-slate-500'}>Select Dataset</span>
        </div>
        <ArrowRight className="w-4 h-4 text-slate-300" />
        <div className="flex items-center gap-2">
          <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold ${
            step >= 2 ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'
          }`}>2</span>
          <span className={step >= 2 ? 'font-bold text-slate-900' : 'text-slate-500'}>Upload File</span>
        </div>
        <ArrowRight className="w-4 h-4 text-slate-300" />
        <div className="flex items-center gap-2">
          <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold ${
            step >= 3 ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'
          }`}>3</span>
          <span className={step >= 3 ? 'font-bold text-slate-900' : 'text-slate-500'}>Preview & Validate</span>
        </div>
        <ArrowRight className="w-4 h-4 text-slate-300" />
        <div className="flex items-center gap-2">
          <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold ${
            step === 4 ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'
          }`}>4</span>
          <span className={step === 4 ? 'font-bold text-slate-900' : 'text-slate-500'}>Import Summary</span>
        </div>
      </div>

      {/* Step 1 & 2: Dataset Selection & Upload */}
      {step < 3 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Dataset Types */}
          <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Step 1: Choose ERP Dataset Type</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {DATASETS.map((d) => (
                <div
                  key={d.id}
                  onClick={() => setSelectedDataset(d.id)}
                  className={`p-3.5 rounded-lg border cursor-pointer transition-all ${
                    selectedDataset === d.id
                      ? 'border-blue-600 bg-blue-50/50 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-900">{d.name}</span>
                    <a
                      href={`/api/erp/templates/${d.id}`}
                      download
                      onClick={(e) => e.stopPropagation()}
                      className="text-[10px] text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-0.5"
                      title="Download sample template"
                    >
                      <Download className="w-3 h-3" />
                      <span>Template</span>
                    </a>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">{d.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Upload Dropzone */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">Step 2: Select CSV File</h3>
              <p className="text-[11px] text-slate-500 mb-4">
                Upload your enterprise export. Protected against CSV formula injection and duplicate transaction posting.
              </p>

              <label className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer transition-colors bg-slate-50 hover:bg-blue-50/30">
                <UploadCloud className="w-10 h-10 text-slate-400 mb-2" />
                <span className="text-xs font-bold text-slate-800">Click to select CSV</span>
                <span className="text-[10px] text-slate-400 mt-1">.csv UTF-8 format up to 10MB</span>
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <div className="mt-4 p-3 bg-slate-50 rounded-lg text-[11px] text-slate-500 border border-slate-200">
              💡 Sample CSV templates with validated headers are ready in the left panel.
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Preview & Mapping Confirmation */}
      {step === 3 && previewData && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Step 3: Preview File & Verify Columns</h3>
              <p className="text-xs text-slate-500">
                File: <span className="font-mono font-semibold text-slate-700">{previewData.filename}</span> • Total Rows: {previewData.total_rows_detected}
              </p>
            </div>
            <button
              onClick={handleReset}
              className="text-xs text-slate-500 hover:text-slate-800 font-medium"
            >
              Cancel / Choose Another
            </button>
          </div>

          <div className="p-3 bg-blue-50 rounded-lg border border-blue-200 text-xs text-blue-900 flex items-center justify-between">
            <div>
              <span className="font-bold">Detected Columns ({previewData.detected_columns.length}):</span>
              <div className="flex gap-1.5 mt-1 flex-wrap">
                {previewData.detected_columns.map((col: string, i: number) => (
                  <span key={i} className="px-1.5 py-0.5 bg-white text-blue-700 font-mono text-[10px] rounded border border-blue-200">
                    {col}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Data Preview Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-lg max-h-60">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-100 text-slate-700 font-semibold sticky top-0">
                <tr>
                  {previewData.detected_columns.map((col: string, i: number) => (
                    <th key={i} className="p-2 border-r border-slate-200 last:border-0">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[11px]">
                {previewData.preview_data.map((row: string[], rIdx: number) => (
                  <tr key={rIdx} className="hover:bg-slate-50">
                    {row.map((val: string, cIdx: number) => (
                      <td key={cIdx} className="p-2 border-r border-slate-100 last:border-0 truncate max-w-44">{val}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <button
              onClick={handleReset}
              className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Back
            </button>
            <button
              onClick={handleConfirmImport}
              disabled={isLoading}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs flex items-center gap-2"
            >
              <span>{isLoading ? 'Validating...' : 'Confirm & Ingest Records'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Import Summary & Validation Result */}
      {step === 4 && importResult && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">ERP Ingestion Complete: {importResult.status}</h3>
                <p className="text-xs text-slate-500">Dataset: {importResult.dataset_type}</p>
              </div>
            </div>
            <button
              onClick={handleReset}
              className="px-3 py-1.5 bg-slate-900 text-white rounded text-xs font-semibold"
            >
              Import Another File
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Total Rows</span>
              <span className="text-lg font-bold text-slate-900 font-mono">{importResult.total_rows}</span>
            </div>
            <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200">
              <span className="text-[10px] text-emerald-700 uppercase font-bold block">Accepted & Landed</span>
              <span className="text-lg font-bold text-emerald-800 font-mono">{importResult.accepted_rows}</span>
            </div>
            <div className="p-3 bg-rose-50 rounded-lg border border-rose-200">
              <span className="text-[10px] text-rose-700 uppercase font-bold block">Rejected (Errors)</span>
              <span className="text-lg font-bold text-rose-800 font-mono">{importResult.rejected_rows}</span>
            </div>
            <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
              <span className="text-[10px] text-amber-700 uppercase font-bold block">Duplicates Skipped</span>
              <span className="text-lg font-bold text-amber-800 font-mono">{importResult.duplicate_rows}</span>
            </div>
          </div>

          {/* Validation Errors detail if any */}
          {importResult.validation_errors?.length > 0 && (
            <div className="mt-4 p-4 bg-rose-50 border border-rose-200 rounded-lg">
              <h4 className="text-xs font-bold text-rose-900 mb-2">Row-Level Rejection Log (Zero silent drops)</h4>
              <div className="space-y-1.5 text-[11px] font-mono text-rose-800">
                {importResult.validation_errors.map((err: any, i: number) => (
                  <div key={i} className="p-2 bg-white rounded border border-rose-100 flex items-center justify-between">
                    <span>Row {err.row_number}: {err.errors?.join(', ')}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Historical Imports Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">ERP Ingestion Audit History</h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-100/60 text-slate-600 font-semibold text-[10px] uppercase">
            <tr>
              <th className="p-3">File Name</th>
              <th className="p-3">Dataset Type</th>
              <th className="p-3 text-right">Processed</th>
              <th className="p-3 text-right">Accepted</th>
              <th className="p-3 text-right">Rejected</th>
              <th className="p-3">Status</th>
              <th className="p-3">Import Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium">
            {history.map((h) => (
              <tr key={h.id} className="hover:bg-slate-50">
                <td className="p-3 font-mono font-semibold text-slate-800">{h.filename}</td>
                <td className="p-3 text-slate-600">{h.dataset_type}</td>
                <td className="p-3 text-right font-mono">{h.total_rows}</td>
                <td className="p-3 text-right font-mono text-emerald-700 font-bold">{h.accepted_rows}</td>
                <td className="p-3 text-right font-mono text-rose-600">{h.rejected_rows}</td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    h.status === 'Success' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {h.status}
                  </span>
                </td>
                <td className="p-3 text-slate-400 font-mono text-[11px]">{h.imported_at}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

