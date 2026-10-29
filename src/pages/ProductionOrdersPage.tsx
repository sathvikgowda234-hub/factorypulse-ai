import React, { useState, useEffect } from 'react';
import {
  ClipboardList, Plus, Play, Pause, CheckCircle2,
  AlertTriangle, Search, Filter
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { api } from '../services/api';

export const ProductionOrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newOrder, setNewOrder] = useState({
    order_number: '',
    line_id: 1,
    product_id: 1,
    target_quantity: 10000,
    shift: 'Morning'
  });
  const [notice, setNotice] = useState<string | null>(null);

  const fetchOrders = async () => {
    try {
      const data = await api.getOrders();
      setOrders(data);
    } catch (err) {
      console.error('Failed to load orders:', err);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrder.order_number.trim()) {
      alert('Order number is required.');
      return;
    }
    try {
      await api.createOrder(newOrder);
      setIsCreateModalOpen(false);
      setNotice(`Created new production order ${newOrder.order_number}.`);
      setNewOrder({
        order_number: '',
        line_id: 1,
        product_id: 1,
        target_quantity: 10000,
        shift: 'Morning'
      });
      await fetchOrders();
    } catch (err: any) {
      alert(`Create order failed: ${err.message}`);
    }
  };

  const handleStatusChange = async (orderId: number, newStatus: string) => {
    try {
      await api.updateOrderStatus(orderId, newStatus);
      await fetchOrders();
    } catch (err: any) {
      alert(`Failed to update status: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Production Orders & Quota Management"
        subtitle="Active, scheduled, and completed work orders with real-time target fulfillment tracking"
        whatIsHappening="Monitoring production orders scheduled across lines with actual physical output against planned quotas."
        whyItMatters="Aligns daily shop-floor manufacturing schedules with customer delivery dates and ERP demand plans."
        whatNext="Schedule a new production order or advance an active run."
        actions={
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Schedule New Order</span>
          </button>
        }
      />

      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-xs font-medium flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-emerald-700 font-bold">✕</button>
        </div>
      )}

      {/* Orders Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[10px] uppercase">
            <tr>
              <th className="p-3.5">Order Number</th>
              <th className="p-3.5">Line & Shift</th>
              <th className="p-3.5">Product</th>
              <th className="p-3.5 text-right">Target Quota</th>
              <th className="p-3.5 text-right">Physical Produced</th>
              <th className="p-3.5 text-right">ERP Ledger</th>
              <th className="p-3.5 text-right">Achievement %</th>
              <th className="p-3.5 text-right">Discrepancy</th>
              <th className="p-3.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-medium">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-slate-50">
                <td className="p-3.5 font-mono font-bold text-slate-800">{o.order_number}</td>
                <td className="p-3.5">
                  <div className="font-semibold text-slate-900">{o.line_name}</div>
                  <div className="text-[10px] text-slate-400 font-mono">{o.shift} Shift</div>
                </td>
                <td className="p-3.5">
                  <div className="font-semibold text-slate-800">{o.product_name}</div>
                  <div className="text-[10px] font-mono text-slate-400">{o.product_code}</div>
                </td>
                <td className="p-3.5 text-right font-mono text-slate-700">{o.target_quantity?.toLocaleString()}</td>
                <td className="p-3.5 text-right font-mono font-bold text-blue-600">{o.produced_quantity?.toLocaleString()}</td>
                <td className="p-3.5 text-right font-mono font-bold text-slate-900">{o.erp_quantity?.toLocaleString()}</td>
                <td className="p-3.5 text-right font-mono font-bold">
                  <span className={o.achievement_pct >= 90 ? 'text-emerald-700' : 'text-slate-800'}>
                    {o.achievement_pct}%
                  </span>
                </td>
                <td className={`p-3.5 text-right font-mono font-bold ${o.discrepancy > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                  {o.discrepancy?.toLocaleString()}
                </td>
                <td className="p-3.5">
                  <select
                    value={o.status}
                    onChange={(e) => handleStatusChange(o.id, e.target.value)}
                    className="border border-slate-200 rounded px-2 py-1 text-xs bg-slate-50 font-semibold text-slate-800"
                  >
                    <option value="Scheduled">Scheduled</option>
                    <option value="InProgress">InProgress</option>
                    <option value="Completed">Completed</option>
                    <option value="Paused">Paused</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create Order Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Schedule New Production Order</h3>
            <p className="text-xs text-slate-500 mt-1">Initialize planned production run on shop floor.</p>

            <form onSubmit={handleCreateOrder} className="space-y-3.5 mt-4 text-xs">
              <div>
                <label className="text-slate-500 block mb-1">Order Number</label>
                <input
                  type="text"
                  required
                  value={newOrder.order_number}
                  onChange={(e) => setNewOrder({ ...newOrder, order_number: e.target.value })}
                  placeholder="e.g. PO-2026-9501"
                  className="w-full border border-slate-200 rounded px-2.5 py-1.5 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 block mb-1">Production Line</label>
                  <select
                    value={newOrder.line_id}
                    onChange={(e) => setNewOrder({ ...newOrder, line_id: Number(e.target.value) })}
                    className="w-full border border-slate-200 rounded px-2 py-1.5 bg-slate-50"
                  >
                    <option value={1}>Line 1: Bottling</option>
                    <option value={2}>Line 2: Packaging</option>
                    <option value={3}>Line 3: Canning</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-500 block mb-1">Shift</label>
                  <select
                    value={newOrder.shift}
                    onChange={(e) => setNewOrder({ ...newOrder, shift: e.target.value })}
                    className="w-full border border-slate-200 rounded px-2 py-1.5 bg-slate-50"
                  >
                    <option value="Morning">Morning</option>
                    <option value="Evening">Evening</option>
                    <option value="Night">Night</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-slate-500 block mb-1">Target Production Quota</label>
                <input
                  type="number"
                  required
                  value={newOrder.target_quantity}
                  onChange={(e) => setNewOrder({ ...newOrder, target_quantity: Number(e.target.value) })}
                  className="w-full border border-slate-200 rounded px-2.5 py-1.5 font-mono font-bold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold shadow-xs"
                >
                  Schedule Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

