import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Package, Target, CheckCircle2, AlertOctagon, Scale,
  Radio, HardHat, Wrench, ShieldAlert, TrendingDown,
  Activity, ArrowUpRight, Clock
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, BarChart, Bar, Legend, LineChart, Line
} from 'recharts';
import { PageHeader } from '../components/common/PageHeader';
import { KpiCard } from '../components/common/KpiCard';
import { FilterBar } from '../components/common/FilterBar';
import { api } from '../services/api';
import { useSimulation } from '../context/SimulationContext';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshKey } = useSimulation();
  const [selectedLine, setSelectedLine] = useState<number | undefined>();
  const [selectedShift, setSelectedShift] = useState<string | undefined>();
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchDashboard = async () => {
    try {
      const res = await api.getDashboardOverview(selectedLine, selectedShift);
      setData(res);
    } catch (err) {
      console.error('Failed to load dashboard:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, [selectedLine, selectedShift, refreshKey]);

  if (isLoading && !data) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="flex flex-col items-center gap-2">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-xs text-slate-500 font-medium">Loading FactoryPulse live executive metrics...</span>
        </div>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const timeseries = data?.timeseries_data || [];
  const lineVariances = data?.line_variances || [];
  const recentAlerts = data?.recent_alerts || [];
  const recentWorkOrders = data?.recent_work_orders || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Production Reconciliation & Machine Health"
        subtitle="Real-time multi-source reconciliation connecting physical machine sensors with enterprise ERP records"
        whatIsHappening="Displaying consolidated physical telemetry, ERP transactions, and condition-based machine indicators across all manufacturing lines."
        whyItMatters="Identifies discrepancies between what the machine manufactured and what enterprise records claim, catching hidden shrinkage, sensor failures, and downtime."
        whatNext="Investigate flagged reconciliation variances, acknowledge critical equipment alerts, or review pending condition-based work orders."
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

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
        <KpiCard
          title="Recorded Output"
          value={`${kpis.total_production_recorded?.toLocaleString() || 0}`}
          subtext="Physical sensor count"
          icon={Package}
          variant="info"
        />
        <KpiCard
          title="Expected Output"
          value={`${kpis.expected_production?.toLocaleString() || 0}`}
          subtext="Target cumulative quota"
          icon={Target}
        />
        <KpiCard
          title="Achievement"
          value={`${kpis.production_achievement_pct || 0}%`}
          subtext="Target fulfillment rate"
          icon={CheckCircle2}
          variant={kpis.production_achievement_pct >= 90 ? 'success' : 'warning'}
        />
        <KpiCard
          title="Running Machines"
          value={`${kpis.running_machines || 0}`}
          subtext={`${kpis.stopped_machines || 0} stopped/disrupted`}
          icon={Activity}
          variant={kpis.stopped_machines === 0 ? 'success' : 'warning'}
          onClick={() => navigate('/live-production')}
        />
        <KpiCard
          title="ERP Discrepancies"
          value={`${kpis.unreconciled_discrepancies || 0}`}
          subtext="Unreconciled variances"
          icon={Scale}
          variant={kpis.unreconciled_discrepancies > 0 ? 'danger' : 'success'}
          onClick={() => navigate('/reconciliation')}
        />
        <KpiCard
          title="Sensor Faults"
          value={`${kpis.suspected_sensor_faults || 0}`}
          subtext="Telemetry anomalies"
          icon={Radio}
          variant={kpis.suspected_sensor_faults > 0 ? 'warning' : 'success'}
          onClick={() => navigate('/sensors')}
        />
      </div>

      {/* Secondary KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <KpiCard
          title="Worker Reports"
          value={`${kpis.unresolved_worker_reports || 0}`}
          subtext="Awaiting manager review"
          icon={HardHat}
          onClick={() => navigate('/worker-reports')}
        />
        <KpiCard
          title="Needs Inspection"
          value={`${kpis.machines_requiring_inspection || 0}`}
          subtext="CBM thermal/vibration warnings"
          icon={Wrench}
          variant={kpis.machines_requiring_inspection > 0 ? 'warning' : 'default'}
          onClick={() => navigate('/machine-health')}
        />
        <KpiCard
          title="Estimated Output Loss"
          value={`${kpis.estimated_production_loss || 0} u`}
          subtext="Unplanned disruption impact"
          icon={TrendingDown}
          variant="danger"
        />
        <KpiCard
          title="Last Data Sync"
          value="Live"
          subtext={kpis.last_sync_timestamp || 'Active'}
          icon={Clock}
          variant="success"
        />
      </div>

      {/* Charts Section: Graph A (Cumulative Output) & Graph B (Production Rate) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Cumulative Production: Physical vs Expected vs ERP */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Cumulative Production Trend</h2>
              <p className="text-[11px] text-slate-500">Actual physical output vs expected quota (flattens during downtime)</p>
            </div>
            <button
              onClick={() => navigate('/live-production')}
              className="text-xs text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1"
            >
              <span>Live Line View</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeseries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="timestamp" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#fff', fontSize: '11px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Area type="monotone" dataKey="cumulative_expected" name="Expected Output" stroke="#94a3b8" strokeDasharray="4 4" fill="#f8fafc" />
                <Area type="monotone" dataKey="cumulative_actual" name="Physical Sensor Output" stroke="#2563eb" strokeWidth={2} fill="#dbeafe" fillOpacity={0.4} />
                <Area type="monotone" dataKey="cumulative_erp" name="ERP Ledger Recorded" stroke="#10b981" strokeWidth={1.5} fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Production Rate Over Time with Disruption Events */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Production Rate (PPM) & Stoppages</h2>
              <p className="text-[11px] text-slate-500">Instantaneous production velocity (drops to 0 PPM during infeed jams)</p>
            </div>
            <span className="text-[11px] font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-medium border border-blue-200">
              Target: 60 PPM
            </span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timeseries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="timestamp" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis domain={[0, 80]} tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#fff', fontSize: '11px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Line type="stepAfter" dataKey="target_rate" name="Target Rate (60 PPM)" stroke="#94a3b8" strokeDasharray="3 3" dot={false} />
                <Line type="monotone" dataKey="actual_rate" name="Actual Measured Rate" stroke="#ef4444" strokeWidth={2} dot={{ r: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Multi-source Comparison & Recent Anomalies */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Physical vs ERP vs Camera Multi-source Comparison */}
        <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Multi-Source Verification: Sensor vs ERP vs Camera</h2>
              <p className="text-[11px] text-slate-500">Cross-checking independent physical telemetry against ERP transactions</p>
            </div>
            <button
              onClick={() => navigate('/reconciliation')}
              className="text-xs text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1"
            >
              <span>Reconcile Ledger</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lineVariances}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="line_code" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#fff', fontSize: '11px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Bar dataKey="sensor_count" name="Machine Sensor Count" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey="erp_count" name="ERP Booked Quantity" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="camera_count" name="Optical Camera Count" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Live Operational Alerts */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <span>Critical Active Alerts</span>
            </h2>
            <button
              onClick={() => navigate('/alerts')}
              className="text-xs text-blue-600 hover:text-blue-800 font-medium"
            >
              View All ({recentAlerts.length})
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto">
            {recentAlerts.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-xs">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-60" />
                All manufacturing lines operating normally without active alerts.
              </div>
            ) : (
              recentAlerts.map((a: any) => (
                <div
                  key={a.id}
                  onClick={() => navigate('/alerts')}
                  className="p-3 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-mono text-slate-500 font-semibold">{a.alert_code}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-semibold uppercase ${
                        a.severity === 'Critical'
                          ? 'bg-rose-100 text-rose-700'
                          : a.severity === 'High'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {a.severity}
                    </span>
                  </div>
                  <h4 className="text-xs font-semibold text-slate-800 truncate">{a.title}</h4>
                  <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">{a.description}</p>
                  <div className="text-[10px] text-slate-400 mt-2">{a.timestamp}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

