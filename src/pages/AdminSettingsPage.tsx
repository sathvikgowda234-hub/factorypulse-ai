import React, { useState, useEffect } from 'react';
import {
  Settings, Users, Sliders, ShieldCheck, Plus, CheckCircle2,
  AlertTriangle, RotateCcw, Factory, Cpu
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { api } from '../services/api';
import { useSimulation } from '../context/SimulationContext';

export const AdminSettingsPage: React.FC = () => {
  const { resetDemo } = useSimulation();
  const [lines, setLines] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [selectedMachineId, setSelectedMachineId] = useState<number>(1);
  const [tempThreshold, setTempThreshold] = useState<number>(75.0);
  const [vibThreshold, setVibThreshold] = useState<number>(4.5);
  const [tolerancePct, setTolerancePct] = useState<number>(3.0);
  const [notice, setNotice] = useState<string | null>(null);

  const [isNewUserModalOpen, setIsNewUserModalOpen] = useState(false);
  const [newUser, setNewUser] = useState({
    username: '',
    email: '',
    full_name: '',
    password: '',
    role: 'Operator',
    department: 'Manufacturing'
  });

  const fetchData = async () => {
    try {
      const [lData, uData] = await Promise.all([
        api.getAdminLines(),
        api.getAdminUsers()
      ]);
      setLines(lData);
      setUsers(uData);
    } catch (err) {
      console.error('Failed to load admin data:', err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleUpdateThresholds = async () => {
    try {
      await api.updateMachineThresholds(selectedMachineId, tempThreshold, vibThreshold);
      setNotice('Updated machine health thresholds and tolerances in system registry.');
      setTimeout(() => setNotice(null), 4000);
    } catch (err: any) {
      alert(`Update failed: ${err.message}`);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createAdminUser(newUser);
      setIsNewUserModalOpen(false);
      setNotice(`Created new user ${newUser.username}.`);
      setNewUser({
        username: '',
        email: '',
        full_name: '',
        password: '',
        role: 'Operator',
        department: 'Manufacturing'
      });
      await fetchData();
    } catch (err: any) {
      alert(`User creation failed: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administration & System Configuration"
        subtitle="Manage manufacturing production lines, machine condition thresholds, user credentials, and demo states"
        whatIsHappening="Configuring operating tolerances, CBM temperature/vibration boundaries, and user role authorizations."
        whyItMatters="Thresholds dictate when automated condition-based maintenance recommendations and reconciliation alerts fire."
        whatNext="Adjust machine operating limits or manage user role permissions."
      />

      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-xs font-medium flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-emerald-700 font-bold">✕</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Operating Limits & Tolerances */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
            <Sliders className="w-5 h-5 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">Machine Health & Reconciliation Tolerances</h3>
          </div>

          <div className="space-y-3.5 text-xs">
            <div>
              <label className="text-slate-500 font-medium block mb-1">Target Machine</label>
              <select
                value={selectedMachineId}
                onChange={(e) => setSelectedMachineId(Number(e.target.value))}
                className="w-full border border-slate-200 rounded px-2.5 py-1.5 bg-slate-50 text-slate-800"
              >
                <option value={1}>M-01: Rotary Monobloc Liquid Filler</option>
                <option value={2}>M-02: Pneumatic Capper / Sealer</option>
                <option value={3}>M-03: High-Speed Rotary Labeler</option>
                <option value={4}>M-04: Robotic Case Packer</option>
                <option value={5}>M-05: Carton Erector & Loader</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3 font-mono">
              <div>
                <label className="text-slate-500 font-sans block mb-1">Temperature Safety Limit (°C)</label>
                <input
                  type="number"
                  step="0.5"
                  value={tempThreshold}
                  onChange={(e) => setTempThreshold(Number(e.target.value))}
                  className="w-full border border-slate-200 rounded px-2.5 py-1.5"
                />
                <span className="text-[10px] text-slate-400 font-sans">Overheat threshold</span>
              </div>

              <div>
                <label className="text-slate-500 font-sans block mb-1">Vibration Safety Limit (mm/s)</label>
                <input
                  type="number"
                  step="0.1"
                  value={vibThreshold}
                  onChange={(e) => setVibThreshold(Number(e.target.value))}
                  className="w-full border border-slate-200 rounded px-2.5 py-1.5"
                />
                <span className="text-[10px] text-slate-400 font-sans">ISO 10816 Zone D Limit</span>
              </div>
            </div>

            <div>
              <label className="text-slate-500 block mb-1">Discrepancy Tolerance Threshold (%)</label>
              <input
                type="number"
                step="0.1"
                value={tolerancePct}
                onChange={(e) => setTolerancePct(Number(e.target.value))}
                className="w-full border border-slate-200 rounded px-2.5 py-1.5 font-mono"
              />
              <span className="text-[10px] text-slate-400">Variances below this percentage are treated as 'Within Tolerance'.</span>
            </div>

            <button
              onClick={handleUpdateThresholds}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold shadow-xs flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Persist Thresholds</span>
            </button>
          </div>
        </div>

        {/* User Accounts Management */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">User Accounts & Roles</h3>
            </div>
            <button
              onClick={() => setIsNewUserModalOpen(true)}
              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-semibold flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              <span>Add User</span>
            </button>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {users.map((u) => (
              <div key={u.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800">{u.full_name}</div>
                  <div className="text-[11px] text-slate-400 font-mono">@{u.username} • {u.email}</div>
                </div>
                <div className="text-right">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    u.role === 'Administrator' ? 'bg-purple-100 text-purple-800' :
                    u.role === 'ProductionManager' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-700'
                  }`}>
                    {u.role}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">{u.department}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Demo Controls Reset Card */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs text-xs space-y-3">
        <h4 className="font-bold text-slate-900 flex items-center gap-2">
          <RotateCcw className="w-4 h-4 text-slate-500" />
          <span>Hackathon Demonstration State Management</span>
        </h4>
        <p className="text-slate-600 text-[11px]">
          Reset all production lines, orders, telemetry count records, and active alerts to their clean factory baseline for repeatability during judge evaluations.
        </p>
        <button
          onClick={resetDemo}
          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-semibold flex items-center gap-1.5 shadow-xs"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reload Clean Demo Dataset</span>
        </button>
      </div>

      {/* New User Modal */}
      {isNewUserModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Provision New Plant User</h3>
            <form onSubmit={handleCreateUser} className="space-y-3 mt-4 text-xs">
              <div>
                <label className="text-slate-500 block mb-1">Username</label>
                <input
                  type="text"
                  required
                  value={newUser.username}
                  onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                  className="w-full border border-slate-200 rounded px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={newUser.full_name}
                  onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })}
                  className="w-full border border-slate-200 rounded px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  className="w-full border border-slate-200 rounded px-2.5 py-1.5"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 block mb-1">Role</label>
                  <select
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                    className="w-full border border-slate-200 rounded px-2.5 py-1.5 bg-slate-50"
                  >
                    <option value="Operator">Operator</option>
                    <option value="ProductionManager">Production Manager</option>
                    <option value="Administrator">Administrator</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">Password</label>
                  <input
                    type="password"
                    required
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    className="w-full border border-slate-200 rounded px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewUserModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

