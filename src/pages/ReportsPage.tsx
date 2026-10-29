import React, { useState } from 'react';
import {
  FileText, Download, Printer, Filter, CheckCircle2,
  Calendar, Layers, Table
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { FilterBar } from '../components/common/FilterBar';

const REPORT_TYPES = [
  { id: 'reconciliation', name: 'Production Reconciliation Report', desc: 'Discrepancy audit matching physical sensor count against ERP transaction bookings' },
  { id: 'material_consumption', name: 'Raw Material Consumption & Scrap Report', desc: 'Expected recipe usage vs ERP issue records and scrap factors' },
  { id: 'sensor_health', name: 'Sensor Diagnostics & Data Quality Audit', desc: 'Quality flags, transmitter latency, stuck readings, and thresholds' },
  { id: 'cbm_maintenance', name: 'Condition-Based Maintenance & Telemetry Health', desc: 'Vibration velocity and temperature drift logs with work order dispatches' },
  { id: 'production_orders', name: 'Production Order Performance & Output Loss', desc: 'Planned target quantities vs recorded actual output across active shifts' }
];

export const ReportsPage: React.FC = () => {
  const [selectedReport, setSelectedReport] = useState<string>('reconciliation');
  const [selectedLine, setSelectedLine] = useState<number | undefined>();
  const [selectedShift, setSelectedShift] = useState<string | undefined>();

  const getExportUrl = () => {
    const params = new URLSearchParams();
    if (selectedLine) params.append('line_id', selectedLine.toString());
    if (selectedShift) params.append('shift', selectedShift);
    return `/api/reports/export/${selectedReport}?${params.toString()}`;
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Industrial Reports & Export Center"
        subtitle="Standardized manufacturing reports with verifiable source attributions and CSV formula-injection protection"
        whatIsHappening="Generating consolidated production audit sheets, material consumption reconciliations, and sensor health logs."
        whyItMatters="Delivers auditable, non-repudiable production reports for plant managers, supply chain auditors, and financial reconciliations."
        whatNext="Select a report type, apply line/shift filters, and download the verified CSV or print the report."
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Sheet</span>
            </button>
            <a
              href={getExportUrl()}
              download
              className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </a>
          </div>
        }
      />

      <FilterBar
        selectedLine={selectedLine}
        onLineChange={setSelectedLine}
        selectedShift={selectedShift}
        onShiftChange={setSelectedShift}
        onReset={() => {
          setSelectedLine(undefined);
          setSelectedShift(undefined);
        }}
      />

      {/* Report Types Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {REPORT_TYPES.map((r) => {
          const isSelected = selectedReport === r.id;
          return (
            <div
              key={r.id}
              onClick={() => setSelectedReport(r.id)}
              className={`p-4 rounded-xl border cursor-pointer transition-all bg-white shadow-2xs ${
                isSelected
                  ? 'border-blue-600 ring-1 ring-blue-500 shadow-xs'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <FileText className={`w-5 h-5 ${isSelected ? 'text-blue-600' : 'text-slate-400'}`} />
                {isSelected && (
                  <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    Selected
                  </span>
                )}
              </div>
              <h3 className="text-xs font-bold text-slate-900">{r.name}</h3>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{r.desc}</p>
            </div>
          );
        })}
      </div>

      {/* Report Specification & Security Notice */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs text-xs space-y-3">
        <h4 className="font-bold text-slate-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>Report Security & Data Traceability Guarantees</span>
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px] text-slate-600">
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
            <span className="font-bold text-slate-800 block mb-1">CSV Formula Injection Escaped</span>
            All exported CSV cells starting with dangerous characters (=, +, -, @) are automatically sanitized.
          </div>
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
            <span className="font-bold text-slate-800 block mb-1">Immutable Source Records</span>
            Reports maintain strict separation between physical measurements, ERP entries, and synthetic demo seeds.
          </div>
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
            <span className="font-bold text-slate-800 block mb-1">Audit Header Metadata</span>
            Exports include report generation timestamp, user role credentials, applied filters, and UTC synchronization notes.
          </div>
        </div>
      </div>
    </div>
  );
};

