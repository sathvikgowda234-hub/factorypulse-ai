import React, { useState } from 'react';
import { HelpCircle, ChevronUp, ChevronDown } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  subtitle: string;
  whatIsHappening: string;
  whyItMatters: string;
  whatNext: string;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  whatIsHappening,
  whyItMatters,
  whatNext,
  actions
}) => {
  const [showGuide, setShowGuide] = useState(false);

  return (
    <div className="mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">{title}</h1>
            <button
              onClick={() => setShowGuide(!showGuide)}
              className="text-slate-400 hover:text-blue-600 transition-colors"
              title="Toggle Industrial Operational Context"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
        </div>

        {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
      </div>

      {/* 3 Core Questions Industrial Context Banner */}
      {showGuide && (
        <div className="mt-3.5 p-3.5 bg-blue-50/70 border border-blue-200/80 rounded-lg text-xs grid grid-cols-1 md:grid-cols-3 gap-3 animate-in fade-in">
          <div>
            <span className="font-bold text-blue-900 block mb-0.5">1. What is happening?</span>
            <p className="text-slate-700 leading-relaxed text-[11px]">{whatIsHappening}</p>
          </div>
          <div>
            <span className="font-bold text-blue-900 block mb-0.5">2. Why does it matter?</span>
            <p className="text-slate-700 leading-relaxed text-[11px]">{whyItMatters}</p>
          </div>
          <div>
            <span className="font-bold text-blue-900 block mb-0.5">3. Recommended next action</span>
            <p className="text-slate-700 leading-relaxed text-[11px]">{whatNext}</p>
          </div>
        </div>
      )}
    </div>
  );
};

