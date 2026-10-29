import React, { useState, useEffect } from 'react';
import {
  Wrench, CheckCircle2, Clock, AlertTriangle, Search,
  Calendar, UserCheck, ShieldCheck
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { api } from '../services/api';

export const MaintenanceOrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [completeModalWo, setCompleteModalWo] = useState<any>(null);
  const [completionNotes, setCompletionNotes] = useState<string>('');
  const [notice, setNotice] = useState<string | null>(null);

  const fetchOrders = async () => {
    try {
      const data = await api.getWorkOrders({ status: selectedStatus || undefined });
      setOrders(data);
    } catch (err) {
      console.error('Failed to load work orders:', err);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [selectedStatus]);

  const handleComplete = async () => {
    if (!completeModalWo || !completionNotes.trim()) {
      alert('Completion notes and technician summary are required.');
      return;
    }
    try {
      await api.completeWorkOrder(completeModalWo.id, completionNotes);
      setCompleteModalWo(null);
      setCompletionNotes('');
      setNotice(`Closed work order ${completeModalWo.work_order_number}.`);
      await fetchOrders();
    } catch (err: any) {
      alert(`Failed to complete work order: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Maintenance Work Orders & Dispatch Queue"
        subtitle="Managing condition-based, preventive, and emergency repairs triggered by telemetry anomalies"
        whatIsHappening="Tracking scheduled and telemetry-triggered maintenance jobs across all plant machines."
        whyItMatters="Closes the loop between detected sensor anomalies and physical factory floor maintenance actions."
        whatNext="Review open condition-based maintenance dispatches and close completed work orders."
      />

      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-xs font-medium flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-emerald-600 hover:text-emerald-800">✕</button>
        </div>
      )}

      {/* Filter */}
      <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="text-slate-400 font-medium">Status Filter:</span>
          {['', 'Open', 'InProgress', 'Completed'].map((s) => (
            <button
              key={s}
              onClick={() => setSelectedStatus(s)}
              className={`px-3 py-1 rounded text-xs font-medium transition-all ${
                selectedStatus === s
                  ? 'bg-blue-600 text-white font-semibold shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {s || 'All Orders'}
            </button>
          ))}
        </div>
        <span className="text-slate-400 font-mono text-[11px]">{orders.length} total orders</span>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[10px] uppercase">
            <tr>
              <th className="p-3.5">Work Order #</th>
              <th className="p-3.5">Machine & Line</th>
              <th className="p-3.5">Task Description</th>
              <th className="p-3.5">Type</th>
              <th className="p-3.5">Priority</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5">Technician</th>
              <th className="p-3.5">Due Date</th>
              <th className="p-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium">
            {orders.map((wo) => (
              <tr key={wo.id} className="hover:bg-slate-50">
                <td className="p-3.5 font-mono font-bold text-slate-800">{wo.work_order_number}</td>
                <td className="p-3.5">
                  <div className="font-semibold text-slate-900">{wo.machine_name}</div>
                  <div className="text-[10px] text-slate-400 font-mono">{wo.machine_code}</div>
                </td>
                <td className="p-3.5 max-w-xs">
                  <div className="font-semibold text-slate-800 truncate">{wo.title}</div>
                  <div className="text-[11px] text-slate-500 line-clamp-1">{wo.trigger_reason}</div>
                </td>
                <td className="p-3.5">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 font-mono">
                    {wo.maintenance_type}
                  </span>
                </td>
                <td className="p-3.5">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    wo.priority === 'Critical' ? 'bg-rose-100 text-rose-800' :
                    wo.priority === 'High' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                  }`}>
                    {wo.priority}
                  </span>
                </td>
                <td className="p-3.5">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    wo.status === 'Completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                  }`}>
                    {wo.status}
                  </span>
                </td>
                <td className="p-3.5 text-slate-700 text-[11px] font-sans">{wo.assigned_technician}</td>
                <td className="p-3.5 font-mono text-slate-500 text-[11px]">{wo.due_date || 'N/A'}</td>
                <td className="p-3.5 text-right">
                  {wo.status !== 'Completed' ? (
                    <button
                      onClick={() => setCompleteModalWo(wo)}
                      className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded font-semibold text-[11px] inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>Close Order</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-emerald-700 font-semibold font-mono">Closed</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Complete Order Modal */}
      {completeModalWo && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Close Work Order {completeModalWo.work_order_number}</h3>
            <p className="text-xs text-slate-500 mt-1">
              Document technician service actions and parts replaced for the audit record.
            </p>
            <textarea
              rows={4}
              value={completionNotes}
              onChange={(e) => setCompletionNotes(e.target.value)}
              placeholder="e.g. Replaced grease seal on main drive spindle. Cleaned cooling fins. Re-tested vibration RMS at 1.8 mm/s within Zone A normal baseline."
              className="w-full mt-3 p-2.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setCompleteModalWo(null)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleComplete}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-semibold"
              >
                Sign Off & Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

