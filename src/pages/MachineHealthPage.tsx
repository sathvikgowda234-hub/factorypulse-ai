import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  HeartPulse, Thermometer, Activity, Wrench, ShieldAlert,
  CheckCircle2, ArrowRight, AlertTriangle, Cpu, TrendingUp
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { api } from '../services/api';
import { useSimulation } from '../context/SimulationContext';

export const MachineHealthPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshKey, injectScenario } = useSimulation();
  const [machines, setMachines] = useState<any[]>([]);
  const [selectedMachine, setSelectedMachine] = useState<any>(null);
  const [isWoModalOpen, setIsWoModalOpen] = useState(false);
  const [selectedCondition, setSelectedCondition] = useState<any>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchHealth = async () => {
    try {
      const data = await api.getMachineHealth();
      setMachines(data);
      if (!selectedMachine && data.length > 0) {
        setSelectedMachine(data[0]);
      } else if (selectedMachine) {
        const updated = data.find((m: any) => m.machine_id === selectedMachine.machine_id);
        if (updated) setSelectedMachine(updated);
      }
    } catch (err) {
      console.error('Failed to load machine health:', err);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, [refreshKey]);

  const openCreateWo = (cond: any) => {
    setSelectedCondition(cond);
    setIsWoModalOpen(true);
  };

  const handleCreateWorkOrder = async () => {
    if (!selectedMachine || !selectedCondition) return;
    try {
      const res = await api.createWorkOrderFromCondition({
        machine_id: selectedMachine.machine_id,
        condition_title: selectedCondition.condition,
        description: selectedCondition.reason,
        severity: selectedCondition.severity,
        reading_value: selectedCondition.measured_value,
        threshold_value: selectedCondition.threshold
      });
      setIsWoModalOpen(false);
      setNotice(`Created Work Order ${res.work_order_number} for ${selectedMachine.machine_name}.`);
      await fetchHealth();
    } catch (err: any) {
      alert(`Failed to create work order: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Condition-Based Maintenance & Machine Telemetry Health"
        subtitle="Vibration velocity and continuous thermal signatures evaluated against ISO 10816 standards to prevent catastrophic equipment failures"
        whatIsHappening="Evaluating real-time accelerometer readings and RTD thermal probes against baseline equipment limits."
        whyItMatters="Condition-based maintenance triggers repairs before bearing seizure occurs, eliminating unplanned downtime and preventing product quality defects."
        whatNext="Review machines showing 'Warning' or 'Critical' signatures and dispatch work orders."
      />

      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-xs font-medium flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-emerald-600 hover:text-emerald-800">✕</button>
        </div>
      )}

      {/* Machine Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {machines.map((m) => {
          const isSelected = selectedMachine?.machine_id === m.machine_id;
          const isCritical = m.overall_status === 'Critical';
          const isWarning = m.overall_status === 'Warning';

          return (
            <div
              key={m.machine_id}
              onClick={() => setSelectedMachine(m)}
              className={`p-5 rounded-xl border cursor-pointer transition-all bg-white shadow-2xs ${
                isSelected
                  ? 'border-blue-600 ring-1 ring-blue-500 shadow-md'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-mono font-bold text-slate-500">{m.machine_code}</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                  isCritical ? 'bg-rose-100 text-rose-800' :
                  isWarning ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {m.cbm_status}
                </span>
              </div>

              <h3 className="text-sm font-bold text-slate-900 truncate">{m.machine_name}</h3>
              <p className="text-[11px] text-slate-500 mb-3">{m.machine_type}</p>

              {/* Health Score Meter */}
              <div className="mb-3">
                <div className="flex justify-between text-[11px] mb-1 font-semibold">
                  <span className="text-slate-500">Equipment Health Index:</span>
                  <span className={m.health_score > 80 ? 'text-emerald-700' : 'text-rose-600'}>
                    {m.health_score}/100
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      m.health_score > 80 ? 'bg-emerald-500' : m.health_score > 50 ? 'bg-amber-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${m.health_score}%` }}
                  ></div>
                </div>
              </div>

              {/* Physical Readings Pill */}
              <div className="grid grid-cols-2 gap-2 text-xs font-mono bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                <div>
                  <span className="text-[9px] text-slate-400 block font-sans">Temperature</span>
                  <span className={`font-bold ${m.current_temperature >= m.temperature_threshold ? 'text-rose-600' : 'text-slate-800'}`}>
                    {m.current_temperature}°C
                  </span>
                  <span className="text-[9px] text-slate-400 block">Limit: {m.temperature_threshold}°C</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 block font-sans">Vibration RMS</span>
                  <span className={`font-bold ${m.current_vibration >= m.vibration_threshold ? 'text-rose-600' : 'text-slate-800'}`}>
                    {m.current_vibration} mm/s
                  </span>
                  <span className="text-[9px] text-slate-400 block">Limit: {m.vibration_threshold} mm/s</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Machine Detail & CBM Recommendations */}
      {selectedMachine && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-slate-200 gap-3">
            <div>
              <span className="text-[10px] font-mono text-slate-400 font-bold uppercase tracking-wider">
                Telemetry Health Deep Dive
              </span>
              <h2 className="text-base font-bold text-slate-900 mt-0.5">
                {selectedMachine.machine_name} ({selectedMachine.machine_code})
              </h2>
              <p className="text-xs text-slate-500">
                Operating Hours: {selectedMachine.operating_hours} hrs • Downtime Logged: {selectedMachine.total_downtime_minutes} mins
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => navigate('/work-orders')}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
              >
                View Work Orders
              </button>
            </div>
          </div>

          {/* Condition-Based Maintenance Triggered Recommendations */}
          <div>
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
              Automated Condition-Based Recommendations
            </h3>

            {selectedMachine.recommendations?.length === 0 ? (
              <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 text-xs flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                <div>
                  <span className="font-bold block">No Maintenance Interventions Required</span>
                  <span>Equipment temperature and vibration trends are operating within standard historical baselines.</span>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedMachine.recommendations?.map((rec: any, idx: number) => (
                  <div
                    key={idx}
                    className={`p-4 rounded-xl border text-xs ${
                      rec.severity === 'Critical'
                        ? 'border-rose-300 bg-rose-50/40'
                        : 'border-amber-300 bg-amber-50/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">{rec.condition}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          rec.severity === 'Critical' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {rec.severity}
                        </span>
                      </div>

                      <button
                        onClick={() => openCreateWo(rec)}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold shadow-2xs flex items-center gap-1"
                      >
                        <Wrench className="w-3 h-3" />
                        <span>Create Work Order</span>
                      </button>
                    </div>

                    <p className="text-slate-700 leading-relaxed text-[11px] mb-2">{rec.reason}</p>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 font-mono text-[11px] bg-white p-2.5 rounded-lg border border-slate-200/60 mb-2">
                      <div>
                        <span className="text-[9px] text-slate-400 block font-sans">Measured Reading</span>
                        <span className="font-bold text-rose-600">{rec.measured_value} {rec.uom}</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 block font-sans">Safety Threshold</span>
                        <span className="font-bold text-slate-800">{rec.threshold} {rec.uom}</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 block font-sans">Trend Profile</span>
                        <span className="font-semibold text-slate-700">{rec.trend}</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 block font-sans">Confidence</span>
                        <span className="text-emerald-700 font-semibold">{rec.confidence}</span>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-800 font-medium">
                      <span className="font-bold text-blue-900">Recommended action:</span> {rec.recommended_action}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Work Order Modal */}
      {isWoModalOpen && selectedCondition && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Dispatch Condition-Based Work Order</h3>
            <p className="text-xs text-slate-500 mt-1">
              Creates a formal maintenance dispatch order linked to physical transducer telemetry evidence.
            </p>

            <div className="my-4 space-y-2 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200 font-mono">
              <div><span className="text-slate-400 font-sans">Machine:</span> {selectedMachine.machine_name}</div>
              <div><span className="text-slate-400 font-sans">Condition:</span> {selectedCondition.condition}</div>
              <div><span className="text-slate-400 font-sans">Trigger Reading:</span> {selectedCondition.measured_value} {selectedCondition.uom} (Limit: {selectedCondition.threshold})</div>
              <div><span className="text-slate-400 font-sans">Severity:</span> {selectedCondition.severity}</div>
            </div>

            <div className="flex justify-end gap-2 mt-4">
              <button
                onClick={() => setIsWoModalOpen(false)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateWorkOrder}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold shadow-xs"
              >
                Confirm Dispatch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

