import React, { useState } from 'react';
import {
  Play, Pause, Zap, RefreshCw, AlertTriangle, ShieldCheck,
  Search, Bell, LogOut, ChevronDown, CheckCircle2, RotateCcw
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSimulation } from '../../context/SimulationContext';
import { UserRole } from '../../types';
import { Link } from 'react-router-dom';

export const Topbar: React.FC = () => {
  const { user, role, switchRole, logout } = useAuth();
  const { state, start, pause, setSpeed, injectScenario, resetDemo } = useSimulation();
  const [isScenarioMenuOpen, setIsScenarioMenuOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleInject = async (scenario: string) => {
    setIsScenarioMenuOpen(false);
    await injectScenario(scenario);
    showToast(`Simulation injected scenario: ${scenario}`);
  };

  const handleReset = async () => {
    setIsResetConfirmOpen(false);
    await resetDemo();
    showToast('Demo dataset cleanly restored to factory baseline.');
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shadow-sm z-20">
      {/* Left: Tagline & Search */}
      <div className="flex items-center gap-6">
        <div className="hidden lg:block text-xs font-medium text-slate-500 italic border-l-2 border-blue-500 pl-3">
          "Connecting physical production with trusted enterprise records"
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search orders, machines, faults..."
            className="w-56 md:w-64 pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all"
          />
        </div>
      </div>

      {/* Center: Live Simulation Controls (Judges Toolbar) */}
      <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-lg border border-slate-200">
        <span className="text-[11px] font-bold text-slate-600 px-2 flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${state.is_running ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`}></span>
          Demo Engine
        </span>

        {/* Play/Pause */}
        {state.is_running ? (
          <button
            onClick={pause}
            className="px-2 py-1 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded border border-slate-200 flex items-center gap-1 shadow-2xs"
            title="Pause Simulation"
          >
            <Pause className="w-3 h-3 text-amber-600" />
            <span>Pause</span>
          </button>
        ) : (
          <button
            onClick={start}
            className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded flex items-center gap-1 shadow-2xs"
            title="Resume Simulation"
          >
            <Play className="w-3 h-3 fill-white" />
            <span>Resume</span>
          </button>
        )}

        {/* Speed multiplier */}
        <div className="flex items-center border-l border-slate-200 pl-1.5 space-x-0.5">
          {[1, 2, 5].map((spd) => (
            <button
              key={spd}
              onClick={() => setSpeed(spd)}
              className={`px-1.5 py-0.5 text-[11px] rounded font-mono font-medium ${
                state.speed_multiplier === spd
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              {spd}x
            </button>
          ))}
        </div>

        {/* Scenario Injection Dropdown */}
        <div className="relative">
          <button
            onClick={() => setIsScenarioMenuOpen(!isScenarioMenuOpen)}
            className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold rounded flex items-center gap-1 border border-blue-200"
          >
            <Zap className="w-3 h-3 text-blue-600" />
            <span>Inject Event</span>
            <ChevronDown className="w-3 h-3" />
          </button>

          {isScenarioMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-lg shadow-xl py-1 z-50 text-xs">
              <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                Hackathon Fault Injections
              </div>
              <button
                onClick={() => handleInject('Jam')}
                className="w-full text-left px-3 py-2 hover:bg-rose-50 text-rose-700 flex items-center justify-between"
              >
                <span>⚠️ Inject Production Jam (Line 1)</span>
                <span className="text-[10px] text-rose-500 font-mono">Rate=0</span>
              </button>
              <button
                onClick={() => handleInject('SensorFault')}
                className="w-full text-left px-3 py-2 hover:bg-amber-50 text-amber-700 flex items-center justify-between"
              >
                <span>📡 Inject Sensor Failure</span>
                <span className="text-[10px] text-amber-500 font-mono">Offline</span>
              </button>
              <button
                onClick={() => handleInject('Miscount')}
                className="w-full text-left px-3 py-2 hover:bg-indigo-50 text-indigo-700 flex items-center justify-between"
              >
                <span>🔢 Inject Sensor Miscount</span>
                <span className="text-[10px] text-indigo-500 font-mono">-25% Count</span>
              </button>
              <button
                onClick={() => handleInject('Overheating')}
                className="w-full text-left px-3 py-2 hover:bg-orange-50 text-orange-700 flex items-center justify-between"
              >
                <span>🔥 Inject Overheating (CBM)</span>
                <span className="text-[10px] text-orange-500 font-mono">84.5°C</span>
              </button>
              <button
                onClick={() => handleInject('Vibration')}
                className="w-full text-left px-3 py-2 hover:bg-purple-50 text-purple-700 flex items-center justify-between"
              >
                <span>〰️ Inject Vibration Spike (CBM)</span>
                <span className="text-[10px] text-purple-500 font-mono">5.8mm/s</span>
              </button>
              <button
                onClick={() => handleInject('MaterialShortage')}
                className="w-full text-left px-3 py-2 hover:bg-yellow-50 text-yellow-800 flex items-center justify-between"
              >
                <span>📦 Inject Material Starvation</span>
                <span className="text-[10px] text-yellow-600 font-mono">Hopper empty</span>
              </button>
              <div className="border-t border-slate-100 my-1"></div>
              <button
                onClick={() => handleInject('Normal')}
                className="w-full text-left px-3 py-2 hover:bg-emerald-50 text-emerald-700 font-medium flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Restore Normal Production</span>
              </button>
            </div>
          )}
        </div>

        {/* Reset Demo Button */}
        <button
          onClick={() => setIsResetConfirmOpen(true)}
          className="p-1 hover:bg-slate-200 text-slate-500 rounded"
          title="Reset Demo Dataset"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Right: Demo Role Switcher & User Profile */}
      <div className="flex items-center gap-4">
        {/* Role Switcher */}
        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-md text-xs">
          <span className="text-[11px] text-slate-400 font-medium">Role:</span>
          <select
            value={role}
            onChange={(e) => switchRole(e.target.value as UserRole)}
            className="bg-transparent font-semibold text-slate-800 text-xs focus:outline-none cursor-pointer"
          >
            <option value="Administrator">Administrator</option>
            <option value="ProductionManager">Production Manager</option>
            <option value="Operator">Worker / Operator</option>
          </select>
        </div>

        {/* Notifications */}
        <Link
          to="/alerts"
          className="relative p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-full transition-colors"
          title="Active Alerts"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-rose-500 rounded-full animate-ping"></span>
          <span className="absolute top-1 right-1 w-2 h-2 bg-rose-500 rounded-full"></span>
        </Link>

        {/* User Info / Logout */}
        <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
          <div className="text-right">
            <div className="text-xs font-semibold text-slate-800 leading-tight">{user?.username || 'user'}</div>
            <div className="text-[10px] text-slate-400">{user?.department || 'Operations'}</div>
          </div>
          <button
            onClick={logout}
            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 border border-slate-200">
            <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mb-4">
              <RotateCcw className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Reset Demo Baseline?</h3>
            <p className="text-xs text-slate-600 mt-2">
              This will restore all production lines, orders, telemetry records, and alerts to their clean default state for hackathon judges.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                onClick={() => setIsResetConfirmOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-md font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleReset}
                className="px-4 py-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-md shadow-xs"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 bg-slate-900 text-white px-4 py-2.5 rounded-lg shadow-xl text-xs font-medium flex items-center gap-2 z-50 border border-slate-700 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </header>
  );
};

