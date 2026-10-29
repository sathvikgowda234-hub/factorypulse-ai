import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  SearchCheck, UserCheck, CheckCircle2, RotateCcw, AlertTriangle,
  FileText, ShieldCheck, ArrowRight, UserPlus, Clock
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export const FaultInvestigationPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const caseIdFromUrl = searchParams.get('case_id');
  const { role, user } = useAuth();

  const [cases, setCases] = useState<any[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<number | null>(
    caseIdFromUrl ? Number(caseIdFromUrl) : null
  );
  const [caseDetail, setCaseDetail] = useState<any>(null);
  const [adminUsers, setAdminUsers] = useState<any[]>([]);

  // Modals state
  const [isResolveModalOpen, setIsResolveModalOpen] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [isReopenModalOpen, setIsReopenModalOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [isProposalModalOpen, setIsProposalModalOpen] = useState(false);
  const [proposalData, setProposalData] = useState({
    record_type: 'ERP',
    original_value: 0,
    proposed_value: 0,
    reason: '',
    uom: 'units'
  });
  const [notice, setNotice] = useState<string | null>(null);

  const fetchCases = async () => {
    try {
      const data = await api.getInvestigations();
      setCases(data);
      if (!selectedCaseId && data.length > 0) {
        setSelectedCaseId(data[0].id);
      }
    } catch (err) {
      console.error('Failed to load cases:', err);
    }
  };

  const fetchDetail = async (id: number) => {
    try {
      const detail = await api.getInvestigationDetail(id);
      setCaseDetail(detail);
      setProposalData(prev => ({
        ...prev,
        original_value: detail.calculated_lost_output || 0,
        proposed_value: detail.calculated_lost_output || 0
      }));
    } catch (err) {
      console.error('Failed to load case detail:', err);
    }
  };

  const fetchUsers = async () => {
    try {
      const u = await api.getAdminUsers();
      setAdminUsers(u);
    } catch {
      // fallback
    }
  };

  useEffect(() => {
    fetchCases();
    fetchUsers();
  }, []);

  useEffect(() => {
    if (selectedCaseId) {
      fetchDetail(selectedCaseId);
    }
  }, [selectedCaseId]);

  const handleAssign = async (userId: number) => {
    if (!selectedCaseId) return;
    try {
      await api.assignInvestigator(selectedCaseId, userId);
      setNotice('Assigned investigator to case.');
      await fetchDetail(selectedCaseId);
      await fetchCases();
    } catch (err: any) {
      alert(`Assignment failed: ${err.message}`);
    }
  };

  const handleResolve = async () => {
    if (!selectedCaseId || !resolutionNotes.trim()) {
      alert('Resolution justification notes are strictly required.');
      return;
    }
    try {
      await api.resolveInvestigation(selectedCaseId, resolutionNotes);
      setIsResolveModalOpen(false);
      setResolutionNotes('');
      setNotice('Case marked as Resolved with documented justification.');
      await fetchDetail(selectedCaseId);
      await fetchCases();
    } catch (err: any) {
      alert(`Resolve failed: ${err.message}`);
    }
  };

  const handleReopen = async () => {
    if (!selectedCaseId || !reopenReason.trim()) {
      alert('A documented reason is required to reopen an investigation.');
      return;
    }
    try {
      await api.reopenInvestigation(selectedCaseId, reopenReason);
      setIsReopenModalOpen(false);
      setReopenReason('');
      setNotice('Investigation case has been reopened.');
      await fetchDetail(selectedCaseId);
      await fetchCases();
    } catch (err: any) {
      alert(`Reopen failed: ${err.message}`);
    }
  };

  const handleProposeCorrection = async () => {
    if (!selectedCaseId || !proposalData.reason.trim()) {
      alert('Explanation and evidence rationale are required.');
      return;
    }
    try {
      await api.proposeCorrection(selectedCaseId, proposalData);
      setIsProposalModalOpen(false);
      setNotice('Created formal correction proposal awaiting manager authorization.');
      await fetchDetail(selectedCaseId);
    } catch (err: any) {
      alert(`Correction proposal failed: ${err.message}`);
    }
  };

  const handleDecideCorrection = async (proposalId: number, decision: 'Approved' | 'Rejected') => {
    try {
      await api.decideCorrection(proposalId, decision);
      setNotice(`Proposal ${decision.toLowerCase()} by authorized manager.`);
      if (selectedCaseId) await fetchDetail(selectedCaseId);
    } catch (err: any) {
      alert(`Decision failed: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fault & Variance Investigation Workspace"
        subtitle="Formal root-cause attribution workspace for reconciling discrepancies, assigning investigators, and authorizing ledger corrections"
        whatIsHappening="Investigating confirmed discrepancies between physical sensor telemetry and enterprise ERP records."
        whyItMatters="Ensures production adjustments are evidence-based, transparently documented, and approved by authorized personnel rather than silently overwritten."
        whatNext="Review supporting and contradictory evidence, assign an investigator, propose a correction, or resolve the case."
      />

      {notice && (
        <div className="p-3 bg-blue-50 border border-blue-200 text-blue-900 rounded-lg text-xs font-medium flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-blue-600 hover:text-blue-800">✕</button>
        </div>
      )}

      {/* Main Workspace Layout: Cases List on Left, Case Detail on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Investigation Cases Queue */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Active Investigations</h3>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">{cases.length} cases</span>
          </div>

          <div className="space-y-2 max-h-[70vh] overflow-y-auto">
            {cases.map((c) => (
              <div
                key={c.id}
                onClick={() => setSelectedCaseId(c.id)}
                className={`p-3 rounded-lg border cursor-pointer transition-all ${
                  selectedCaseId === c.id
                    ? 'border-blue-600 bg-blue-50/40 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-mono font-bold text-slate-700">{c.case_number}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold uppercase ${
                    c.severity === 'Critical' ? 'bg-rose-100 text-rose-700' :
                    c.severity === 'High' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
                  }`}>
                    {c.severity}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-slate-900 line-clamp-1">{c.title}</h4>
                <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
                  <span>{c.line_name}</span>
                  <span className="font-semibold text-slate-700">{c.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Detailed Case Workspace */}
        {caseDetail ? (
          <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-5">
            {/* Header info */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-slate-200 gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    {caseDetail.case_number}
                  </span>
                  <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                    caseDetail.status === 'Resolved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {caseDetail.status}
                  </span>
                </div>
                <h2 className="text-base font-bold text-slate-900 mt-1.5">{caseDetail.title}</h2>
                <p className="text-xs text-slate-500 font-mono mt-0.5">
                  Line: {caseDetail.line_name} • Order: {caseDetail.order_number}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                {caseDetail.status !== 'Resolved' ? (
                  <>
                    <button
                      onClick={() => setIsProposalModalOpen(true)}
                      className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-semibold"
                    >
                      Propose Adjustment
                    </button>
                    <button
                      onClick={() => setIsResolveModalOpen(true)}
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-xs"
                    >
                      Resolve Case
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => setIsReopenModalOpen(true)}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                  >
                    Reopen Case
                  </button>
                )}
              </div>
            </div>

            {/* Investigator Assignment */}
            <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-slate-500" />
                <span className="text-slate-600">Assigned Lead Investigator:</span>
                <span className="font-bold text-slate-900">{caseDetail.assigned_to_name}</span>
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  onChange={(e) => handleAssign(Number(e.target.value))}
                  defaultValue=""
                  className="border border-slate-200 bg-white rounded px-2 py-1 text-xs"
                >
                  <option value="" disabled>Reassign Investigator...</option>
                  {adminUsers.map((u) => (
                    <option key={u.id} value={u.id}>{u.full_name} ({u.role})</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Observed Discrepancy */}
            <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 text-xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Observed Physical vs ERP Discrepancy
              </span>
              <p className="text-slate-800 leading-relaxed font-mono text-[11px]">{caseDetail.observed_discrepancy}</p>
              {caseDetail.calculated_lost_output > 0 && (
                <div className="mt-2 text-rose-600 font-bold font-mono">
                  Calculated Output Disparity: {caseDetail.calculated_lost_output} units
                </div>
              )}
            </div>

            {/* Evidence-Based Diagnostic Attribution */}
            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                Root-Cause Diagnostic Attribution
              </h3>
              <div className="p-4 bg-blue-50/50 border border-blue-200 rounded-lg text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-blue-900 text-sm">Primary Diagnosis</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                    {caseDetail.attribution_status}
                  </span>
                </div>
                <div className="text-slate-700 leading-relaxed text-[11px]">
                  <span className="font-semibold text-slate-900">Recommended Next Step:</span> {caseDetail.recommended_action}
                </div>
              </div>
            </div>

            {/* Correction Proposals Workflow Section */}
            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                Traceable Correction Proposals (Zero Silent Rewrites)
              </h3>
              {caseDetail.correction_proposals?.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No ledger adjustment proposals created yet.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {caseDetail.correction_proposals?.map((cp: any) => (
                    <div key={cp.id} className="p-3 bg-white border border-slate-200 rounded-lg shadow-2xs flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-800">{cp.record_type} Adjustment</span>
                          <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold uppercase ${
                            cp.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' :
                            cp.status === 'Rejected' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {cp.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 mt-1 font-mono">
                          Original: <span className="line-through">{cp.original_value}</span> → Proposed: <span className="font-bold text-blue-600">{cp.proposed_value} {cp.uom}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">Rationale: {cp.reason}</p>
                      </div>

                      {cp.status === 'Pending' && (role === 'Administrator' || role === 'ProductionManager') && (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleDecideCorrection(cp.id, 'Approved')}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-semibold text-[11px]"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleDecideCorrection(cp.id, 'Rejected')}
                            className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded font-semibold text-[11px]"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Resolution History if resolved */}
            {caseDetail.resolution_notes && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
                <span className="font-bold block mb-1">Official Resolution Record:</span>
                <p className="leading-relaxed text-[11px]">{caseDetail.resolution_notes}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="lg:col-span-2 bg-white p-12 rounded-xl border border-slate-200 text-center text-slate-400 text-xs">
            Select an investigation case from the queue to view full evidence and manage workflows.
          </div>
        )}
      </div>

      {/* Resolve Modal */}
      {isResolveModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Document Resolution Justification</h3>
            <p className="text-xs text-slate-500 mt-1">
              Provide verifiable physical or ERP transaction notes explaining how this discrepancy was reconciled.
            </p>
            <textarea
              rows={4}
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder="e.g. Verified physical outfeed pallet count matches sensor tally. Operator acknowledged typographic mistake in ERP batch record #8410. Correction approved."
              className="w-full mt-3 p-2.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setIsResolveModalOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleResolve}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-semibold"
              >
                Submit Resolution
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reopen Modal */}
      {isReopenModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Reopen Investigation Case</h3>
            <p className="text-xs text-slate-500 mt-1">A documented reason is required to reopen a closed investigation.</p>
            <textarea
              rows={3}
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              placeholder="e.g. Subsequent physical inventory audit revealed 120 uncounted bottles in staging area."
              className="w-full mt-3 p-2.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setIsReopenModalOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleReopen}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold"
              >
                Reopen Case
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Proposal Modal */}
      {isProposalModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Propose Ledger Adjustment</h3>
            <p className="text-xs text-slate-500 mt-1">
              Submit an immutable adjustment proposal with required justification for manager sign-off.
            </p>

            <div className="space-y-3 mt-4 text-xs">
              <div>
                <label className="text-slate-500 block mb-1">Target Ledger</label>
                <select
                  value={proposalData.record_type}
                  onChange={(e) => setProposalData({ ...proposalData, record_type: e.target.value })}
                  className="w-full border border-slate-200 rounded px-2.5 py-1.5 bg-slate-50"
                >
                  <option value="ERP">ERP Production Batch Ledger</option>
                  <option value="Sensor">Machine Physical Counter Telemetry</option>
                  <option value="Material">Raw Material Consumption Ledger</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3 font-mono">
                <div>
                  <label className="text-slate-500 block mb-1 font-sans">Current Recorded</label>
                  <input
                    type="number"
                    value={proposalData.original_value}
                    onChange={(e) => setProposalData({ ...proposalData, original_value: Number(e.target.value) })}
                    className="w-full border border-slate-200 rounded px-2.5 py-1.5 bg-slate-50"
                  />
                </div>
                <div>
                  <label className="text-slate-500 block mb-1 font-sans">Proposed Value</label>
                  <input
                    type="number"
                    value={proposalData.proposed_value}
                    onChange={(e) => setProposalData({ ...proposalData, proposed_value: Number(e.target.value) })}
                    className="w-full border border-slate-200 rounded px-2.5 py-1.5 bg-white font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-500 block mb-1">Audit Reason & Verification Proof</label>
                <textarea
                  rows={3}
                  value={proposalData.reason}
                  onChange={(e) => setProposalData({ ...proposalData, reason: e.target.value })}
                  placeholder="Explain proof: e.g. Physical optical camera count of 4,115 confirms machine output."
                  className="w-full border border-slate-200 rounded p-2 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setIsProposalModalOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleProposeCorrection}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold"
              >
                Submit Proposal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

