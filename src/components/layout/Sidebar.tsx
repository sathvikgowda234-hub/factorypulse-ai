import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, Activity, Gauge, Scale, UploadCloud,
  Boxes, ShieldAlert, SearchCheck, HeartPulse, Wrench,
  Bell, ClipboardList, HardHat, FileText, History,
  Settings, Camera, Factory
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface NavItem {
  title: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  roles?: string[];
}

const navItems: NavItem[] = [
  { title: 'Overview Dashboard', path: '/', icon: LayoutDashboard },
  { title: 'Live Production', path: '/live-production', icon: Activity },
  { title: 'Sensor Monitoring', path: '/sensors', icon: Gauge },
  { title: 'Production Reconciliation', path: '/reconciliation', icon: Scale, badge: 'Core' },
  { title: 'ERP Data Imports', path: '/erp-imports', icon: UploadCloud, roles: ['Administrator', 'ProductionManager'] },
  { title: 'BOM & Consumption', path: '/bom-consumption', icon: Boxes },
  { title: 'Fault Detection', path: '/fault-detection', icon: ShieldAlert },
  { title: 'Fault Investigation', path: '/investigations', icon: SearchCheck, roles: ['Administrator', 'ProductionManager'] },
  { title: 'Machine Health (CBM)', path: '/machine-health', icon: HeartPulse },
  { title: 'Maintenance Orders', path: '/work-orders', icon: Wrench, roles: ['Administrator', 'ProductionManager'] },
  { title: 'Alerts & Notifications', path: '/alerts', icon: Bell },
  { title: 'Production Orders', path: '/orders', icon: ClipboardList },
  { title: 'Worker Fault Reports', path: '/worker-reports', icon: HardHat },
  { title: 'Camera Counting', path: '/camera-counting', icon: Camera },
  { title: 'Reports & Analytics', path: '/reports', icon: FileText, roles: ['Administrator', 'ProductionManager'] },
  { title: 'Audit Trail', path: '/audit-trail', icon: History, roles: ['Administrator'] },
  { title: 'Admin & Settings', path: '/admin-settings', icon: Settings, roles: ['Administrator'] }
];

export const Sidebar: React.FC = () => {
  const { user, hasRole } = useAuth();

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col flex-shrink-0 border-r border-slate-800 select-none z-30">
      {/* Brand Header */}
      <div className="h-16 flex items-center px-5 border-b border-slate-800 bg-slate-950/60">
        <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold shadow-md shadow-blue-500/20 mr-3">
          <Factory className="w-5 h-5" />
        </div>
        <div>
          <div className="text-base font-bold text-white tracking-tight flex items-center gap-1.5">
            FactoryPulse <span className="text-xs px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 font-semibold uppercase">AI</span>
          </div>
          <div className="text-[10px] text-slate-400 leading-tight">Reconciliation & CBM</div>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider px-3 py-1">
          Manufacturing Operations
        </div>

        {navItems.map((item) => {
          const isAllowed = !item.roles || hasRole(item.roles as any);
          if (!isAllowed) {
            return (
              <div
                key={item.path}
                className="flex items-center justify-between px-3 py-2 text-xs text-slate-600 cursor-not-allowed rounded-md opacity-60"
                title="Access restricted by role"
              >
                <div className="flex items-center gap-2.5">
                  <item.icon className="w-4 h-4 text-slate-600" />
                  <span>{item.title}</span>
                </div>
                <span className="text-[9px] bg-slate-800 text-slate-500 px-1 py-0.5 rounded font-mono">Restricted</span>
              </div>
            );
          }

          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2 text-xs font-medium rounded-md transition-colors ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm font-semibold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <div className="flex items-center gap-2.5">
                <item.icon className="w-4 h-4" />
                <span>{item.title}</span>
              </div>
              {item.badge && (
                <span className="text-[10px] bg-blue-500/20 text-blue-300 px-1.5 py-0.5 rounded font-semibold">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* User Status Footer */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/40">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs text-blue-400">
            {user?.full_name ? user.full_name.charAt(0) : 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium text-slate-200 truncate">{user?.full_name || 'Loading...'}</div>
            <div className="text-[11px] text-slate-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              <span>{user?.role || 'Operator'}</span>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};

