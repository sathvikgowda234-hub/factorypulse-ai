import React, { useState, useEffect } from 'react';
import {
  Activity, Play, Pause, AlertOctagon, RotateCcw,
  CheckCircle2, Clock, Zap, Cpu, Gauge, Package
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';
import { PageHeader } from '../components/common/PageHeader';
import { api } from '../services/api';
import { useSimulation } from '../context/SimulationContext';

export const LiveProductionPage: React.FC = () => {
  const { refreshKey, injectScenario, state } = useSimulation();
  const [selectedLineId, setSelectedLineId] = useState<number>(1);
  const [lineDetail, setLineDetail] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const fetchLine = async () => {
    try {
      const data = await api.getLineDetail(selectedLineId);
      setLineDetail(data);
    } catch (err) {
      console.error('Failed to load line detail:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLine();
  }, [selectedLineId, refreshKey]);

  const triggerJam = async () => {
    await injectScenario('Jam', selectedLineId);
    setActionNotice('Injected Production Jam: Rate fell to 0 PPM, cumulative output frozen.');
    setTimeout(() => setActionNotice(null), 4000);
  };

  const triggerRestore = async () => {
    await injectScenario('Normal', selectedLineId);
    setActionNotice('Restored normal continuous production.');
    setTimeout(() => setActionNotice(null), 4000);
  };

  if (isLoading && !lineDetail) {
    return (
      <div className="flex items-center justify-center h-96 text-xs text-slate-500">
        Loading live production telemetry...
      </div>
    );
  }

  const line = lineDetail?.line || {};
  const order = lineDetail?.order || {};
  const machines = lineDetail?.machines || [];
  const graphs = lineDetail?.graphs || [];

  const isStopped = line.status === 'Stopped' || line.status === 'Disrupted';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live Production Line Monitoring & Telemetry"
        subtitle="High-frequency telemetry stream with synchronized cumulative output and production rate graphs"
        whatIsHappening={`Currently monitoring ${line.name || 'Line 1'} running Order ${order.order_number || 'N/A'}. Operating status is ${line.status}.`}
        whyItMatters="Detects micro-stoppages, feed starvation, and speed losses in real time, preventing cumulative quota divergence."
        whatNext={isStopped ? "Investigate machine stop on infeed hopper, clear jam, or dispatch line mechanic." : "Maintain rated speed of 60 units/minute."}
        actions={
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1 text-xs">
              <span className="text-slate-400 font-medium px-1">Select Line:</span>
              {[1, 2, 3].map((num) => (
                <button
                  key={num}
                  onClick={() => setSelectedLineId(num)}
                  className={`px-2.5 py-1 rounded font-semibold transition-all ${
                    selectedLineId === num
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Line {num}
                </button>
              ))}
            </div>

            {isStopped ? (
              <button
                onClick={triggerRestore}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-xs"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Resume Production</span>
              </button>
            ) : (
              <button
                onClick={triggerJam}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-xs"
              >
                <AlertOctagon className="w-3.5 h-3.5" />
                <span>Simulate Jam</span>
              </button>
            )}
          </div>
        }
      />

      {actionNotice && (
        <div className="p-3 bg-blue-50 border border-blue-200 text-blue-800 rounded-lg text-xs font-medium flex items-center justify-between animate-in fade-in">
          <span>{actionNotice}</span>
          <button onClick={() => setActionNotice(null)} className="text-blue-500 hover:text-blue-700">✕</button>
        </div>
      )}

      {/* Production Status Strip */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 text-xs">
        <div>
          <span className="text-slate-400 font-semibold text-[10px] uppercase block">Operating Status</span>
          <div className="flex items-center gap-1.5 mt-1">
            <span className={`w-2.5 h-2.5 rounded-full ${isStopped ? 'bg-rose-500 animate-ping' : 'bg-emerald-500'}`}></span>
            <span className={`font-bold text-sm ${isStopped ? 'text-rose-600' : 'text-emerald-700'}`}>
              {line.status}
            </span>
          </div>
        </div>

        <div>
          <span className="text-slate-400 font-semibold text-[10px] uppercase block">Active Order</span>
          <div className="font-bold text-sm text-slate-800 mt-1">{order.order_number || 'None'}</div>
          <div className="text-[10px] text-slate-500 truncate">{order.product_name || 'N/A'}</div>
        </div>

        <div>
          <span className="text-slate-400 font-semibold text-[10px] uppercase block">Physical Sensor Count</span>
          <div className="font-bold text-sm text-blue-600 mt-1">{order.produced_quantity?.toLocaleString() || 0} units</div>
          <div className="text-[10px] text-slate-500">Target: {order.target_quantity?.toLocaleString() || 0}</div>
        </div>

        <div>
          <span className="text-slate-400 font-semibold text-[10px] uppercase block">ERP Recorded Count</span>
          <div className="font-bold text-sm text-slate-800 mt-1">{order.erp_quantity?.toLocaleString() || 0} units</div>
          <div className="text-[10px] text-slate-500">Shift: {order.shift || 'Morning'}</div>
        </div>

        <div>
          <span className="text-slate-400 font-semibold text-[10px] uppercase block">Optical Camera Count</span>
          <div className="font-bold text-sm text-purple-600 mt-1">{order.camera_quantity?.toLocaleString() || 0} units</div>
          <div className="text-[10px] text-slate-500">Tripwire verification</div>
        </div>

        <div>
          <span className="text-slate-400 font-semibold text-[10px] uppercase block">Production Rate</span>
          <div className={`font-bold text-sm mt-1 ${isStopped ? 'text-rose-600' : 'text-slate-800'}`}>
            {isStopped ? '0 PPM (Halted)' : `${line.target_rate_per_min || 60} PPM`}
          </div>
          <div className="text-[10px] text-slate-500">Rated speed</div>
        </div>
      </div>

      {/* Synchronized Graphs A & B */}
      <div className="grid grid-cols-1 gap-6">
        {/* Graph A: Cumulative Output */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Graph A: Cumulative Production (Actual vs Expected vs ERP)</h3>
              <p className="text-[11px] text-slate-500">
                Notice: During stoppages, physical cumulative output stays completely FLAT while expected quota increases.
              </p>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">Live Time-Series (2s sample rate)</span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={graphs}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="timestamp" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#fff', fontSize: '11px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Area type="monotone" dataKey="cumulative_expected" name="Expected Output (Units)" stroke="#94a3b8" strokeDasharray="4 4" fill="#f8fafc" />
                <Area type="monotone" dataKey="cumulative_actual" name="Physical Cumulative Output (Units)" stroke="#2563eb" strokeWidth={2.5} fill="#dbeafe" fillOpacity={0.4} />
                <Area type="monotone" dataKey="cumulative_erp" name="ERP Ledger Quantity (Units)" stroke="#10b981" strokeWidth={1.5} fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Graph B: Production Rate with Downtime Annotations */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Graph B: Instantaneous Production Rate (PPM) & Stoppage Intervals</h3>
              <p className="text-[11px] text-slate-500">
                During simulated infeed jams or downtime events, production rate plummets to exactly 0 PPM.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] bg-rose-50 text-rose-700 px-2 py-0.5 rounded font-medium border border-rose-200">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span> Jam Interval
              </span>
            </div>
          </div>

          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={graphs}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="timestamp" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis domain={[0, 80]} tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#fff', fontSize: '11px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Line type="stepAfter" dataKey="target_rate" name="Nominal Target Rate (60 PPM)" stroke="#94a3b8" strokeDasharray="3 3" dot={false} />
                <Line type="monotone" dataKey="actual_rate" name="Measured Actual Rate (PPM)" stroke="#ef4444" strokeWidth={2} dot={{ r: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Line Equipment & Physical Machines */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-blue-600" />
          <span>Line Equipment & Sensor Array</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {machines.map((m: any) => (
            <div key={m.id} className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-800">{m.name}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold uppercase ${
                  m.status === 'Running' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                }`}>
                  {m.status}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mb-3 font-mono">{m.code} • {m.machine_type}</div>

              <div className="space-y-1.5 text-[11px] border-t border-slate-200 pt-2 text-slate-600">
                <div className="flex justify-between">
                  <span>Operating Hours:</span>
                  <span className="font-semibold text-slate-800">{m.operating_hours} hrs</span>
                </div>
                <div className="flex justify-between">
                  <span>Downtime Recorded:</span>
                  <span className="font-semibold text-slate-800">{m.total_downtime_minutes} mins</span>
                </div>
                <div className="flex justify-between">
                  <span>Sensors Active:</span>
                  <span className="font-semibold text-blue-600">{m.sensors?.length || 0} transducers</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

