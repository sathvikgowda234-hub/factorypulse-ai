import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldAlert, Radio, AlertTriangle, ArrowRight, RefreshCw,
  CheckCircle2, Search, Zap, Cpu
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { api } from '../services/api';
import { useSimulation } from '../context/SimulationContext';

export const FaultDetectionPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshKey, injectScenario } = useSimulation();
  const [diagnostics, setDiagnostics] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [filterFaultsOnly, setFilterFaultsOnly] = useState<boolean>(true);

  const fetchDiagnostics = async () => {
    try {
      const data = await api.auditSensors();
      setDiagnostics(data);
    } catch (err) {
      console.error('Failed to audit sensors:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDiagnostics();
  }, [refreshKey]);

  const displayed = filterFaultsOnly
    ? diagnostics.filter(d => d.quality_status !== 'Valid' || d.communication_status !== 'Connected' || d.is_fault_injected)
    : diagnostics;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Industrial Sensor Fault & Miscount Detection Engine"
        subtitle="Deterministic diagnostic rules engine detecting transmitter outages, frozen encoders, bounce spikes, and telemetry disagreements"
        whatIsHappening="Continuously scanning all shop-floor proximity counters, thermal sensors, and flowmeters across 10 deterministic fault scenarios."
        whyItMatters="Prevents corrupted or missing sensor signals from distorting production metrics or triggering invalid ERP financial adjustments."
        whatNext="Examine flagged sensors to verify physical hardware integrity or inspect wiring and alignment."
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() => setFilterFaultsOnly(!filterFaultsOnly)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                filterFaultsOnly
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              {filterFaultsOnly ? 'Showing Faults Only' : 'Showing All Sensors'}
            </button>
            <button
              onClick={fetchDiagnostics}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Rescan Sensors</span>
            </button>
          </div>
        }
      />

      {/* 10 Rules Overview Card */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
          Diagnostic Evaluation Framework (10 Transparent Scenarios)
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-[11px] text-slate-600">
          <div className="p-2 bg-slate-50 rounded border border-slate-100">1. Transmitter Silence</div>
          <div className="p-2 bg-slate-50 rounded border border-slate-100">2. Frozen / Stuck Signal</div>
          <div className="p-2 bg-slate-50 rounded border border-slate-100">3. Rapid Pulse Spike</div>
          <div className="p-2 bg-slate-50 rounded border border-slate-100">4. Timestamp Collisions</div>
          <div className="p-2 bg-slate-50 rounded border border-slate-100">5. Optical Disagreement</div>
          <div className="p-2 bg-slate-50 rounded border border-slate-100">6. ERP Ledger Conflict</div>
          <div className="p-2 bg-slate-50 rounded border border-slate-100">7. State-Flow Inversion</div>
          <div className="p-2 bg-slate-50 rounded border border-slate-100">8. Threshold Breach</div>
          <div className="p-2 bg-slate-50 rounded border border-slate-100">9. Telemetry Stale Buffer</div>
          <div className="p-2 bg-slate-50 rounded border border-slate-100">10. Implausible Bounds</div>
        </div>
      </div>

      {/* Detected Faults Grid */}
      <div className="space-y-3">
        {displayed.length === 0 ? (
          <div className="bg-white p-12 rounded-xl border border-slate-200 text-center">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2 opacity-70" />
            <h4 className="text-sm font-bold text-slate-800">All Industrial Transducers Healthy</h4>
            <p className="text-xs text-slate-500 mt-1">Zero sensor faults detected across active production lines.</p>
          </div>
        ) : (
          displayed.map((d) => (
            <div
              key={d.sensor_id}
              className="bg-white p-4 rounded-xl border border-amber-200 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center font-bold flex-shrink-0 mt-0.5">
                  <Radio className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900">{d.sensor_code}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                      d.quality_status === 'Valid' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}>
                      {d.quality_status}
                    </span>
                    <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">
                      {d.communication_status}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-800 mt-0.5">{d.sensor_name}</h4>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    <span className="font-semibold text-slate-700">Diagnostic Rule Evidence:</span> {d.fault_description}
                  </p>
                  <div className="text-[10px] text-slate-400 mt-1 font-mono">
                    Last valid reading: {d.last_value} • Last packet arrival: {d.last_seen_seconds_ago}s ago
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => navigate('/sensors')}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  View Telemetry
                </button>
                <button
                  onClick={() => navigate('/alerts')}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs"
                >
                  Review Alert
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

