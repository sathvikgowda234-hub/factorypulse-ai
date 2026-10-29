import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Scale, RefreshCw, AlertTriangle, CheckCircle2, Search,
  ExternalLink, ArrowRight, HelpCircle, FileSpreadsheet, Eye
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { FilterBar } from '../components/common/FilterBar';
import { api } from '../services/api';
import { useSimulation } from '../context/SimulationContext';

export const ReconciliationPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshKey } = useSimulation();
  const [results, setResults] = useState<any[]>([]);
  const [selectedLine, setSelectedLine] = useState<number | undefined>();
  const [selectedShift, setSelectedShift] = useState<string | undefined>();
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [activeDetail, setActiveDetail] = useState<any>(null);
  const [isReconciling, setIsReconciling] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchReconciliation = async () => {
    try {
      const data = await api.getReconciliationResults({
        line_id: selectedLine,
        shift: selectedShift,
        status: selectedStatus || undefined
      });
      setResults(data);
    } catch (err) {
      console.error('Failed to load reconciliation:', err);
    }
  };

  useEffect(() => {
    fetchReconciliation();
  }, [selectedLine, selectedShift, selectedStatus, refreshKey]);

  const handleRunReconciliation = async () => {
    setIsReconciling(true);
    try {
      const res = await api.runReconciliation(selectedLine);
      setToastMessage(res.message);
      await fetchReconciliation();
    } catch (err: any) {
      setToastMessage(`Error: ${err.message}`);
    } finally {
      setIsReconciling(false);
      setTimeout(() => setToastMessage(null), 4000);
    }
  };

  const openDetail = async (id: number) => {
    try {
      const detail = await api.getReconciliationDetail(id);
      setActiveDetail(detail);
    } catch (err) {
      console.error('Failed to get detail:', err);
    }
  };

  const handleStartInvestigation = async (recId: number) => {
    try {
      const res = await api.startInvestigationFromReconciliation(recId);
      navigate(`/investigations?case_id=${res.case_id}`);
    } catch (err) {
      console.error('Failed to start investigation:', err);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Matched':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">Matched (0% Var)</span>;
      case 'WithinTolerance':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">Within Tolerance</span>;
      case 'VarianceDetected':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">Variance Detected</span>;
      case 'DataQualityConcern':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">Data Quality Concern</span>;
      case 'Resolved':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800">Resolved</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">{status}</span>;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Core Production Reconciliation Engine"
        subtitle="Cross-checking physical machine telemetry with enterprise ERP ledgers to detect and explain operational discrepancies"
        whatIsHappening="Reconciliation engine matches physical pulse counts, ERP batch bookings, and camera counters by production order, line, and time window."
        whyItMatters="Resolves the core problem: 'When the machine says one thing and the ERP says another.' Prevents phantom inventory, tax penalties, and undetected shrinkage."
        whatNext="Examine orders flagged with 'Variance Detected' or 'Data Quality Concern' to identify root-causes and propose authorized adjustments."
        actions={
          <button
            onClick={handleRunReconciliation}
            disabled={isReconciling}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isReconciling ? 'animate-spin' : ''}`} />
            <span>{isReconciling ? 'Evaluating Ledger...' : 'Run Reconciliation Engine'}</span>
          </button>
        }
      />

      {toastMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-xs font-medium flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{toastMessage}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="text-emerald-700 hover:text-emerald-900">✕</button>
        </div>
      )}

      {/* Filter Bar */}
      <FilterBar
        selectedLine={selectedLine}
        onLineChange={setSelectedLine}
        selectedShift={selectedShift}
        onShiftChange={setSelectedShift}
        onReset={() => {
          setSelectedLine(undefined);
          setSelectedShift(undefined);
          setSelectedStatus('');
        }}
        extraControls={
          <div className="flex items-center gap-1">
            <label className="text-slate-400 text-[11px]">Match Status:</label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="border border-slate-200 rounded px-2 py-1 bg-slate-50 text-slate-800 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="Matched">Matched</option>
              <option value="WithinTolerance">Within Tolerance</option>
              <option value="VarianceDetected">Variance Detected</option>
              <option value="DataQualityConcern">Data Quality Concern</option>
            </select>
          </div>
        }
      />

      {/* Reconciliation Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-3.5">Order Number</th>
                <th className="p-3.5">Line & Product</th>
                <th className="p-3.5 text-right">Physical Sensor</th>
                <th className="p-3.5 text-right">ERP Booked</th>
                <th className="p-3.5 text-right">Optical Camera</th>
                <th className="p-3.5 text-right">Abs Variance</th>
                <th className="p-3.5 text-right">Variance %</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Primary Root-Cause Category</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {results.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-slate-400">
                    No reconciliation records found matching the selected filters.
                  </td>
                </tr>
              ) : (
                results.map((r) => {
                  const hasDiscrepancy = r.abs_variance > 0;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-3.5 font-mono font-bold text-slate-800">
                        {r.order_number}
                        <span className="block text-[10px] text-slate-400 font-normal">{r.shift} Shift</span>
                      </td>
                      <td className="p-3.5">
                        <div className="font-semibold text-slate-900">{r.line_code}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-44">{r.product_name}</div>
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold text-blue-600">
                        {r.sensor_quantity?.toLocaleString()} <span className="text-[10px] font-sans font-normal text-slate-400">{r.uom}</span>
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold text-slate-800">
                        {r.erp_quantity?.toLocaleString()} <span className="text-[10px] font-sans font-normal text-slate-400">{r.uom}</span>
                      </td>
                      <td className="p-3.5 text-right font-mono text-purple-600">
                        {r.camera_quantity ? r.camera_quantity.toLocaleString() : 'N/A'}
                      </td>
                      <td className={`p-3.5 text-right font-mono font-bold ${hasDiscrepancy ? 'text-rose-600' : 'text-slate-500'}`}>
                        {r.abs_variance?.toLocaleString()}
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold">
                        <span className={r.pct_variance > r.tolerance_pct ? 'text-rose-600' : 'text-emerald-700'}>
                          {r.pct_variance}%
                        </span>
                        <span className="block text-[9px] text-slate-400 font-normal">Tol: {r.tolerance_pct}%</span>
                      </td>
                      <td className="p-3.5">
                        {getStatusBadge(r.match_status)}
                        <span className="block text-[9px] text-slate-400 mt-0.5">Conf: {r.data_confidence}</span>
                      </td>
                      <td className="p-3.5 text-slate-700 text-[11px]">
                        <span className="font-medium">{r.primary_cause_category}</span>
                      </td>
                      <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => openDetail(r.id)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-semibold text-[11px] inline-flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Inspect</span>
                        </button>
                        {r.match_status !== 'Matched' && (
                          <button
                            onClick={() => handleStartInvestigation(r.id)}
                            className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded font-semibold text-[11px] inline-flex items-center gap-1"
                          >
                            <span>Investigate</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Deep Discrepancy Diagnostics Drawer/Modal */}
      {activeDetail && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full p-6 border border-slate-200 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <span className="text-[10px] font-mono text-blue-600 uppercase font-bold tracking-wider">
                  Reconciliation Investigation Breakdown
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  Order {activeDetail.order_number} • {activeDetail.line_name}
                </h3>
              </div>
              <button
                onClick={() => setActiveDetail(null)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="my-4 overflow-y-auto space-y-4 text-xs pr-1">
              {/* Formula & Calculation Box */}
              <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                  Deterministic Variance Calculation
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
                  <div className="p-2 bg-white rounded border border-slate-200">
                    <span className="text-[9px] text-slate-400 block font-sans">Physical Sensor (A)</span>
                    <span className="text-sm font-bold text-blue-600">{activeDetail.metrics.sensor_quantity}</span>
                  </div>
                  <div className="p-2 bg-white rounded border border-slate-200">
                    <span className="text-[9px] text-slate-400 block font-sans">ERP Ledger (B)</span>
                    <span className="text-sm font-bold text-slate-800">{activeDetail.metrics.erp_quantity}</span>
                  </div>
                  <div className="p-2 bg-white rounded border border-slate-200">
                    <span className="text-[9px] text-slate-400 block font-sans">Absolute Variance |A-B|</span>
                    <span className="text-sm font-bold text-rose-600">{activeDetail.metrics.abs_variance}</span>
                  </div>
                  <div className="p-2 bg-white rounded border border-slate-200">
                    <span className="text-[9px] text-slate-400 block font-sans">Percentage Variance</span>
                    <span className="text-sm font-bold text-rose-600">{activeDetail.metrics.pct_variance}%</span>
                  </div>
                </div>
                <div className="text-[10px] text-slate-500 mt-2">
                  Configured line tolerance threshold: <span className="font-semibold text-slate-700">{activeDetail.metrics.tolerance_pct}%</span>.
                  Reference source: <span className="font-semibold text-slate-700">{activeDetail.metrics.reference_source}</span>.
                </div>
              </div>

              {/* Root Cause Candidates */}
              <div>
                <h4 className="font-bold text-slate-900 mb-2">Evidence-Based Root-Cause Attribution</h4>
                <div className="space-y-2">
                  {activeDetail.attribution_diagnostics?.candidates?.map((c: any, i: number) => (
                    <div key={i} className="p-3 bg-blue-50/50 border border-blue-200 rounded-lg">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-blue-900">{c.cause}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                          {c.confidence}
                        </span>
                      </div>
                      <p className="text-slate-700 text-[11px] leading-relaxed mb-2">{c.reasoning}</p>

                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-500 uppercase">Supporting Telemetry Evidence:</span>
                        <ul className="list-disc list-inside text-[11px] text-slate-600 space-y-0.5">
                          {c.supporting_evidence?.map((ev: string, idx: number) => (
                            <li key={idx}>{ev}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-blue-200/60 text-[11px] text-blue-800">
                        <span className="font-bold">Recommended action:</span> {c.recommended_action}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-between items-center">
              <span className="text-[11px] text-slate-500">Source records preserved immutably.</span>
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveDetail(null)}
                  className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-semibold"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    handleStartInvestigation(activeDetail.id);
                  }}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold shadow-xs"
                >
                  Open Investigation Case
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

