import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Boxes, Scale, AlertTriangle, ArrowRight, CheckCircle2,
  FileSpreadsheet, Sparkles, Filter
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { api } from '../services/api';

export const BomConsumptionPage: React.FC = () => {
  const navigate = useNavigate();
  const [recipes, setRecipes] = useState<any[]>([]);
  const [consumptions, setConsumptions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'consumption' | 'recipes'>('consumption');

  const fetchData = async () => {
    try {
      const [rData, cData] = await Promise.all([
        api.getRecipes(),
        api.getConsumption()
      ]);
      setRecipes(rData);
      setConsumptions(cData);
    } catch (err) {
      console.error('Failed to load BOM & consumption:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleStartInvestigation = async (recordId: number) => {
    try {
      const res = await api.startMaterialInvestigation(recordId);
      navigate(`/investigations?case_id=${res.case_id}`);
    } catch (err) {
      console.error('Failed to start material investigation:', err);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bills of Materials (BOM) & Raw Material Reconciliation"
        subtitle="Reconciling expected ingredient usage against enterprise ERP issue logs and physical dosing flowmeters"
        whatIsHappening="Comparing calculated bill-of-materials recipe requirements against actual ERP consumption records for active production orders."
        whyItMatters="Detects recipe drift, ingredient over-dosing, unrecorded hopper spills, and scrap leakage before raw material stockouts halt production."
        whatNext="Investigate material components showing greater than 5% consumption variance."
        actions={
          <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
            <button
              onClick={() => setActiveTab('consumption')}
              className={`px-3 py-1 rounded font-semibold transition-all ${
                activeTab === 'consumption'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Material Reconciliation
            </button>
            <button
              onClick={() => setActiveTab('recipes')}
              className={`px-3 py-1 rounded font-semibold transition-all ${
                activeTab === 'recipes'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Recipe Master (BOMs)
            </button>
          </div>
        }
      />

      {activeTab === 'consumption' ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Raw Material Consumption Ledger
              </h3>
              <p className="text-[11px] text-slate-500">Calculated Expected = (Produced Units × Recipe Qty) × (1 + Scrap Factor %)</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/60 text-slate-600 font-semibold text-[10px] uppercase">
                <tr>
                  <th className="p-3">Order Number</th>
                  <th className="p-3">Component</th>
                  <th className="p-3">Recipe Version</th>
                  <th className="p-3 text-right">Expected Qty</th>
                  <th className="p-3 text-right">ERP Recorded</th>
                  <th className="p-3 text-right">Physical Scrap</th>
                  <th className="p-3 text-right">Abs Variance</th>
                  <th className="p-3 text-right">Variance %</th>
                  <th className="p-3">Diagnostic Status</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {consumptions.map((c) => {
                  const hasDiscrepancy = c.variance_pct > 3.0;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="p-3 font-mono font-bold text-slate-800">{c.order_number}</td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-900">{c.component_name}</div>
                        <div className="text-[10px] font-mono text-slate-400">{c.component_code}</div>
                      </td>
                      <td className="p-3 font-mono text-slate-600">{c.recipe_version}</td>
                      <td className="p-3 text-right font-mono text-slate-700">
                        {c.expected_quantity} <span className="text-[10px] text-slate-400">{c.uom}</span>
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-slate-900">
                        {c.erp_recorded_quantity} <span className="text-[10px] text-slate-400">{c.uom}</span>
                      </td>
                      <td className="p-3 text-right font-mono text-slate-500">
                        {c.scrap_quantity} <span className="text-[10px] text-slate-400">{c.uom}</span>
                      </td>
                      <td className={`p-3 text-right font-mono font-bold ${hasDiscrepancy ? 'text-rose-600' : 'text-slate-600'}`}>
                        {c.variance_abs}
                      </td>
                      <td className="p-3 text-right font-mono font-bold">
                        <span className={hasDiscrepancy ? 'text-rose-600' : 'text-emerald-700'}>
                          {c.variance_pct}%
                        </span>
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          c.data_quality_status === 'Valid' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}>
                          {c.data_quality_status}
                        </span>
                        <span className="block text-[10px] text-slate-500 mt-0.5 max-w-44 truncate">{c.potential_explanation}</span>
                      </td>
                      <td className="p-3 text-right">
                        {hasDiscrepancy ? (
                          <button
                            onClick={() => handleStartInvestigation(c.id)}
                            className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded font-semibold text-[11px] inline-flex items-center gap-1"
                          >
                            <span>Investigate</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-normal">Normal</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Recipe Master Table */
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Standard Bills of Materials (BOM Master)
            </h3>
          </div>

          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100/60 text-slate-600 font-semibold text-[10px] uppercase">
              <tr>
                <th className="p-3">Product Name</th>
                <th className="p-3">Recipe Version</th>
                <th className="p-3">Component Name</th>
                <th className="p-3">Component Code</th>
                <th className="p-3 text-right">Standard Qty / Unit</th>
                <th className="p-3 text-right">Scrap Factor %</th>
                <th className="p-3">Effective Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {recipes.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="p-3 font-semibold text-slate-900">{r.product_name}</td>
                  <td className="p-3 font-mono text-slate-600">{r.version}</td>
                  <td className="p-3 text-slate-800">{r.component_name}</td>
                  <td className="p-3 font-mono text-slate-500">{r.component_code}</td>
                  <td className="p-3 text-right font-mono font-bold text-slate-900">
                    {r.standard_quantity} {r.uom}
                  </td>
                  <td className="p-3 text-right font-mono text-amber-700 font-bold">{r.scrap_factor_pct}%</td>
                  <td className="p-3 text-slate-400 font-mono text-[11px]">{r.effective_date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

