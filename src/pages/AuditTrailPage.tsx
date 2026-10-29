import React, { useState, useEffect } from 'react';
import {
  History, Search, ShieldCheck, Filter, Eye, CheckCircle2
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { api } from '../services/api';

export const AuditTrailPage: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [searchAction, setSearchAction] = useState<string>('');
  const [selectedEntity, setSelectedEntity] = useState<string>('');
  const [activeLog, setActiveLog] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchLogs = async () => {
    try {
      const data = await api.getAuditLogs({
        action: searchAction || undefined,
        entity_type: selectedEntity || undefined,
        limit: 100
      });
      setLogs(data);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [searchAction, selectedEntity]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enterprise Audit Trail & Immutable Action Logs"
        subtitle="Verifiable event logging recording all system logins, ledger adjustments, work orders, and simulation triggers"
        whatIsHappening="Logging every operator submission, manager correction approval, alert dismissal, and configuration change."
        whyItMatters="Guarantees non-repudiation and traceability for regulatory compliance (FDA CFR Part 11, ISO 9001)."
        whatNext="Filter audit logs to trace who authorized a ledger correction or review system events."
      />

      {/* Filter strip */}
      <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search action or keyword..."
              value={searchAction}
              onChange={(e) => setSearchAction(e.target.value)}
              className="pl-8 pr-3 py-1 bg-slate-50 border border-slate-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 w-56"
            />
          </div>

          <div className="flex items-center gap-1">
            <label className="text-slate-400 text-[11px]">Entity Type:</label>
            <select
              value={selectedEntity}
              onChange={(e) => setSelectedEntity(e.target.value)}
              className="border border-slate-200 rounded px-2 py-1 bg-slate-50 text-slate-800 text-xs"
            >
              <option value="">All Entities</option>
              <option value="CorrectionProposal">Correction Proposal</option>
              <option value="VarianceInvestigation">Variance Investigation</option>
              <option value="WorkerFaultReport">Worker Fault Report</option>
              <option value="Alert">Alert</option>
              <option value="MaintenanceWorkOrder">Maintenance Work Order</option>
              <option value="Simulation">Simulation Trigger</option>
              <option value="User">User Login</option>
            </select>
          </div>
        </div>

        <button
          onClick={() => {
            setSearchAction('');
            setSelectedEntity('');
          }}
          className="text-slate-500 hover:text-slate-800 text-[11px] font-medium"
        >
          Reset Filters
        </button>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[10px] uppercase">
            <tr>
              <th className="p-3">Timestamp (UTC)</th>
              <th className="p-3">User & Role</th>
              <th className="p-3">Action</th>
              <th className="p-3">Entity</th>
              <th className="p-3">Documented Rationale</th>
              <th className="p-3 text-right">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium">
            {logs.map((log) => (
              <tr key={log.id} className="hover:bg-slate-50">
                <td className="p-3 font-mono text-slate-500 text-[11px] whitespace-nowrap">{log.timestamp}</td>
                <td className="p-3">
                  <div className="font-semibold text-slate-900">{log.user_name}</div>
                  <div className="text-[10px] text-slate-400 font-mono">{log.role}</div>
                </td>
                <td className="p-3">
                  <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded text-[10px] border border-blue-200">
                    {log.action}
                  </span>
                </td>
                <td className="p-3 text-slate-700 font-mono text-[11px]">{log.entity_type} #{log.entity_id || ''}</td>
                <td className="p-3 text-slate-600 max-w-md truncate text-[11px]">{log.reason || 'Automated action'}</td>
                <td className="p-3 text-right">
                  <button
                    onClick={() => setActiveLog(log)}
                    className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded"
                    title="View details"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Log Detail Modal */}
      {activeLog && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Audit Record Detail #{activeLog.id}</h3>
            <div className="my-4 space-y-2.5 text-xs font-mono bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div><span className="text-slate-400 font-sans">Timestamp:</span> {activeLog.timestamp}</div>
              <div><span className="text-slate-400 font-sans">User:</span> {activeLog.user_name} ({activeLog.username})</div>
              <div><span className="text-slate-400 font-sans">Role:</span> {activeLog.role}</div>
              <div><span className="text-slate-400 font-sans">Action:</span> {activeLog.action}</div>
              <div><span className="text-slate-400 font-sans">Entity:</span> {activeLog.entity_type} (ID: {activeLog.entity_id})</div>
              <div><span className="text-slate-400 font-sans">Client IP:</span> {activeLog.ip_address}</div>
              {activeLog.previous_value && <div><span className="text-slate-400 font-sans">Prev:</span> {activeLog.previous_value}</div>}
              {activeLog.new_value && <div><span className="text-slate-400 font-sans">New:</span> {activeLog.new_value}</div>}
              <div className="pt-2 border-t border-slate-200 font-sans text-slate-700">
                <span className="font-bold text-slate-900 block">Documented Reason:</span>
                {activeLog.reason}
              </div>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setActiveLog(null)}
                className="px-4 py-1.5 bg-slate-900 text-white rounded text-xs font-medium"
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

