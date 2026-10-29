import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';

interface FilterBarProps {
  selectedLine?: number;
  onLineChange: (lineId?: number) => void;
  selectedShift?: string;
  onShiftChange: (shift?: string) => void;
  onReset: () => void;
  extraControls?: React.ReactNode;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  selectedLine,
  onLineChange,
  selectedShift,
  onShiftChange,
  onReset,
  extraControls
}) => {
  return (
    <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs mb-5 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1.5 text-slate-500 font-semibold">
          <Filter className="w-3.5 h-3.5" />
          <span>Filters:</span>
        </div>

        {/* Line Filter */}
        <div className="flex items-center gap-1">
          <label className="text-slate-500 text-[11px]">Line:</label>
          <select
            value={selectedLine || ''}
            onChange={(e) => onLineChange(e.target.value ? Number(e.target.value) : undefined)}
            className="border border-slate-200 rounded px-2 py-1 bg-slate-50 text-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">All Lines</option>
            <option value="1">Line 1: Bottling & Filling</option>
            <option value="2">Line 2: Precision Packaging</option>
            <option value="3">Line 3: Canning & Seaming</option>
          </select>
        </div>

        {/* Shift Filter */}
        <div className="flex items-center gap-1">
          <label className="text-slate-500 text-[11px]">Shift:</label>
          <select
            value={selectedShift || ''}
            onChange={(e) => onShiftChange(e.target.value || undefined)}
            className="border border-slate-200 rounded px-2 py-1 bg-slate-50 text-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">All Shifts</option>
            <option value="Morning">Morning (06:00 - 14:00)</option>
            <option value="Evening">Evening (14:00 - 22:00)</option>
            <option value="Night">Night (22:00 - 06:00)</option>
          </select>
        </div>

        {extraControls}
      </div>

      <button
        onClick={onReset}
        className="text-slate-500 hover:text-slate-800 flex items-center gap-1 text-[11px] font-medium px-2 py-1 hover:bg-slate-100 rounded transition-colors"
        title="Reset filters to default"
      >
        <RotateCcw className="w-3 h-3" />
        <span>Reset Filters</span>
      </button>
    </div>
  );
};

