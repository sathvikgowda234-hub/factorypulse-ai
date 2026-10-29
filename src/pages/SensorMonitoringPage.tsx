import React, { useState, useEffect } from 'react';
import {
  Gauge, Radio, AlertTriangle, ShieldCheck, RefreshCw,
  Sliders, Search, ArrowUpRight, Zap, CheckCircle2, XCircle
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { api } from '../services/api';
import { useSimulation } from '../context/SimulationContext';

export const SensorMonitoringPage: React.FC = () => {
  const { refreshKey, injectScenario } = useSimulation();
  const [sensors, setSensors] = useState<any[]>([]);
  const [selectedType, setSelectedType] = useState<string>('');
  const [selectedQuality, setSelectedQuality] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSensorDetail, setSelectedSensorDetail] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchSensors = async () => {
    try {
      const data = await api.getSensors({
        sensor_type: selectedType || undefined,
        quality_status: selectedQuality || undefined
      });
      setSensors(data);
    } catch (err) {
      console.error('Failed to load sensors:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSensors();
  }, [selectedType, selectedQuality, refreshKey]);

  const viewDetail = async (sensorId: number) => {
    try {
      const detail = await api.getSensorDetail(sensorId);
      setSelectedSensorDetail(detail);
    } catch (err) {
      console.error('Failed to fetch sensor detail:', err);
    }
  };

  const handleInjectFault = async (sensorId: number) => {
    await injectScenario('SensorFault', 1, undefined, sensorId);
    setNotice(`Injected communication failure on sensor. Telemetry marked as 'Missing'.`);
    setTimeout(() => setNotice(null), 4000);
    fetchSensors();
  };

  const filtered = sensors.filter(s =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.sensor_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.machine_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Industrial Sensor Monitoring & Telemetry Data Quality"
        subtitle="Real-time physical transducer telemetry stream with continuous automated signal health diagnostics"
        whatIsHappening="Monitoring physical sensors (encoders, proximity detectors, RTD thermal probes, piezoelectric accelerometers) across all production lines."
        whyItMatters="Faulty sensor signals mislead ERP reconciliation, triggering false alarms or disguising real process losses and equipment degradation."
        whatNext="Inspect sensors flagged as 'Suspect', 'Invalid', or 'Missing', or test telemetry failure modes."
      />

      {notice && (
        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-xs font-medium flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-amber-600 hover:text-amber-800">✕</button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search code, name, machine..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1 bg-slate-50 border border-slate-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 w-52"
            />
          </div>

          <div className="flex items-center gap-1">
            <label className="text-slate-400 text-[11px]">Type:</label>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="border border-slate-200 rounded px-2 py-1 bg-slate-50 text-slate-800 text-xs"
            >
              <option value="">All Types</option>
              <option value="count">Count / Pulse</option>
              <option value="temperature">Temperature (°C)</option>
              <option value="vibration">Vibration (mm/s)</option>
              <option value="flow">Flow (L/min)</option>
            </select>
          </div>

          <div className="flex items-center gap-1">
            <label className="text-slate-400 text-[11px]">Quality:</label>
            <select
              value={selectedQuality}
              onChange={(e) => setSelectedQuality(e.target.value)}
              className="border border-slate-200 rounded px-2 py-1 bg-slate-50 text-slate-800 text-xs"
            >
              <option value="">All Quality Flags</option>
              <option value="Valid">Valid</option>
              <option value="Suspect">Suspect</option>
              <option value="Invalid">Invalid</option>
              <option value="Missing">Missing</option>
              <option value="Stale">Stale</option>
            </select>
          </div>
        </div>

        <button
          onClick={() => {
            setSelectedType('');
            setSelectedQuality('');
            setSearchQuery('');
          }}
          className="text-slate-500 hover:text-slate-800 text-[11px] font-medium"
        >
          Reset Filters
        </button>
      </div>

      {/* Sensor Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((s) => {
          const isHealthy = s.quality_status === 'Valid' && s.communication_status === 'Connected';
          return (
            <div
              key={s.id}
              className={`p-4 rounded-xl border transition-all bg-white shadow-2xs ${
                !isHealthy ? 'border-amber-300 ring-1 ring-amber-200' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-mono text-slate-500 font-semibold">{s.sensor_code}</span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                    s.quality_status === 'Valid'
                      ? 'bg-emerald-100 text-emerald-800'
                      : s.quality_status === 'Suspect'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {s.quality_status}
                </span>
              </div>

              <h4 className="text-xs font-bold text-slate-900 truncate">{s.name}</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">{s.machine_name} • {s.line_name}</p>

              {/* Value Box */}
              <div className="mt-3 p-3 bg-slate-50 rounded-lg border border-slate-100 flex items-baseline justify-between">
                <div>
                  <span className="text-xl font-bold text-slate-900 font-mono">{s.last_value}</span>
                  <span className="text-xs text-slate-500 ml-1 font-medium">{s.uom}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">Comm: {s.communication_status}</span>
                  <span className="text-[10px] text-slate-400 block font-mono">{s.last_seen_at?.split(' ')[1] || 'live'}</span>
                </div>
              </div>

              {/* Threshold indicator */}
              {(s.warning_threshold > 0 || s.critical_threshold > 0) && (
                <div className="mt-2 text-[10px] text-slate-500 flex justify-between font-mono">
                  <span>Warn: {s.warning_threshold} {s.uom}</span>
                  <span className="text-rose-600 font-semibold">Crit: {s.critical_threshold} {s.uom}</span>
                </div>
              )}

              {/* Actions Footer */}
              <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                <button
                  onClick={() => viewDetail(s.id)}
                  className="text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1 text-[11px]"
                >
                  <span>Historical Trend</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>

                <button
                  onClick={() => handleInjectFault(s.id)}
                  className="text-slate-400 hover:text-amber-600 text-[11px] font-medium flex items-center gap-1"
                  title="Simulate signal failure"
                >
                  <Zap className="w-3 h-3" />
                  <span>Simulate Fault</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sensor Detail Modal with Historical Readings */}
      {selectedSensorDetail && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full p-6 border border-slate-200 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{selectedSensorDetail.name}</h3>
                <p className="text-xs text-slate-500 font-mono">{selectedSensorDetail.sensor_code} • {selectedSensorDetail.machine_name}</p>
              </div>
              <button
                onClick={() => setSelectedSensorDetail(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="my-4 grid grid-cols-3 gap-3 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div>
                <span className="text-slate-400 text-[10px] block">Current Reading</span>
                <span className="text-base font-bold text-slate-900 font-mono">{selectedSensorDetail.last_value} {selectedSensorDetail.uom}</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] block">Data Quality</span>
                <span className="font-bold text-slate-800">{selectedSensorDetail.quality_status}</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] block">Connection</span>
                <span className="font-bold text-emerald-700">{selectedSensorDetail.communication_status}</span>
              </div>
            </div>

            <h4 className="text-xs font-bold text-slate-800 mb-2">Raw Telemetry Audit Trail (Last 30 Readings)</h4>
            <div className="flex-1 overflow-y-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-600 font-semibold sticky top-0">
                  <tr>
                    <th className="p-2">Timestamp</th>
                    <th className="p-2">Raw Value</th>
                    <th className="p-2">Validated</th>
                    <th className="p-2">Quality Flag</th>
                    <th className="p-2">Diagnostic Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {selectedSensorDetail.historical_readings?.map((r: any) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="p-2 text-slate-500">{r.timestamp}</td>
                      <td className="p-2 font-bold text-slate-900">{r.raw_value}</td>
                      <td className="p-2 text-slate-600">{r.validated_value ?? r.raw_value}</td>
                      <td className="p-2">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-sans font-bold ${
                          r.quality_flag === 'Valid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {r.quality_flag}
                        </span>
                      </td>
                      <td className="p-2 text-slate-500 font-sans">{r.quality_reason || 'Normal'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                onClick={() => setSelectedSensorDetail(null)}
                className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded text-xs font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

