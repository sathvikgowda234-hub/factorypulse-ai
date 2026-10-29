import React, { useState, useEffect } from 'react';
import {
  HardHat, Camera, Send, CheckCircle2, AlertTriangle,
  Upload, XCircle, ArrowRight, UserCheck
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = [
  'Material-flow jam',
  'Machine breakdown',
  'Sensor malfunction',
  'Counting error',
  'Product quality issue',
  'Material shortage',
  'Power interruption',
  'Operator or process issue',
  'Maintenance concern',
  'Safety concern',
  'Other'
];

export const WorkerFaultReportPage: React.FC = () => {
  const { user, role } = useAuth();
  const [reports, setReports] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    line_id: 1,
    machine_id: 1,
    category: 'Material-flow jam',
    severity: 'Medium',
    description: '',
    production_impact: 'Line halted',
    photo_data_url: ''
  });
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submissionSuccess, setSubmissionSuccess] = useState<any>(null);
  const [rejectModalReport, setRejectModalReport] = useState<any>(null);
  const [rejectReason, setRejectReason] = useState<string>('');
  const [resolveModalReport, setResolveModalReport] = useState<any>(null);
  const [resolveNotes, setResolveNotes] = useState<string>('');

  const fetchReports = async () => {
    try {
      const data = await api.getWorkerReports();
      setReports(data);
    } catch (err) {
      console.error('Failed to load reports:', err);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        setFormData(prev => ({ ...prev, photo_data_url: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.description.trim()) {
      alert('Detailed description of the observed fault is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.submitWorkerReport(formData);
      setSubmissionSuccess(res);
      setFormData({
        line_id: 1,
        machine_id: 1,
        category: 'Material-flow jam',
        severity: 'Medium',
        description: '',
        production_impact: 'Line halted',
        photo_data_url: ''
      });
      await fetchReports();
    } catch (err: any) {
      alert(`Submission failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAcknowledge = async (id: number) => {
    try {
      await api.acknowledgeWorkerReport(id);
      await fetchReports();
    } catch (err: any) {
      alert(`Acknowledge failed: ${err.message}`);
    }
  };

  const handleReject = async () => {
    if (!rejectModalReport || !rejectReason.trim()) {
      alert('Documented rejection reason is mandatory.');
      return;
    }
    try {
      await api.rejectWorkerReport(rejectModalReport.id, rejectReason);
      setRejectModalReport(null);
      setRejectReason('');
      await fetchReports();
    } catch (err: any) {
      alert(`Reject failed: ${err.message}`);
    }
  };

  const handleResolve = async () => {
    if (!resolveModalReport || !resolveNotes.trim()) {
      alert('Resolution notes are mandatory.');
      return;
    }
    try {
      await api.resolveWorkerReport(resolveModalReport.id, resolveNotes);
      setResolveModalReport(null);
      setResolveNotes('');
      await fetchReports();
    } catch (err: any) {
      alert(`Resolve failed: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Worker Fault Reporting Terminal"
        subtitle="Mobile-friendly shop-floor terminal for machine operators to record jams, sensor failures, and quality defects"
        whatIsHappening="Direct operator feedback mechanism correlating physical shop-floor observations with automated sensor telemetry and ERP batch reconciliations."
        whyItMatters="Gives workers a voice to record reasons for stoppages, preventing operators from being unfairly blamed for mechanical jams or sensor miscounts."
        whatNext="Submit an operator fault observation or review pending worker reports in the manager dispatch queue."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Worker Submission Form */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
            <HardHat className="w-5 h-5 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">Operator Fault Incident Form</h3>
          </div>

          {submissionSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-start justify-between">
              <div>
                <span className="font-bold block">Fault Report Registered!</span>
                <span className="font-mono">{submissionSuccess.report_code}</span>
                <p className="mt-1 text-[11px] text-emerald-800">{submissionSuccess.message}</p>
              </div>
              <button onClick={() => setSubmissionSuccess(null)} className="text-emerald-700 font-bold">✕</button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-500 font-medium block mb-1">Production Line</label>
                <select
                  value={formData.line_id}
                  onChange={(e) => setFormData({ ...formData, line_id: Number(e.target.value) })}
                  className="w-full border border-slate-200 rounded px-2.5 py-1.5 bg-slate-50 text-slate-800"
                >
                  <option value={1}>Line 1: Bottling</option>
                  <option value={2}>Line 2: Packaging</option>
                  <option value={3}>Line 3: Canning</option>
                </select>
              </div>

              <div>
                <label className="text-slate-500 font-medium block mb-1">Severity</label>
                <select
                  value={formData.severity}
                  onChange={(e) => setFormData({ ...formData, severity: e.target.value })}
                  className="w-full border border-slate-200 rounded px-2.5 py-1.5 bg-slate-50 text-slate-800 font-bold"
                >
                  <option value="Low">Low (Informational)</option>
                  <option value="Medium">Medium (Disrupted)</option>
                  <option value="High">High (Line Stop)</option>
                  <option value="Critical">Critical (Safety/Emergency)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-slate-500 font-medium block mb-1">Fault Category</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full border border-slate-200 rounded px-2.5 py-1.5 bg-slate-50 text-slate-800"
              >
                {CATEGORIES.map((cat, i) => (
                  <option key={i} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-slate-500 font-medium block mb-1">Production Impact</label>
              <input
                type="text"
                value={formData.production_impact}
                onChange={(e) => setFormData({ ...formData, production_impact: e.target.value })}
                placeholder="e.g. Line halted, Conveyor stopped, Speed degraded"
                className="w-full border border-slate-200 rounded px-2.5 py-1.5 text-xs bg-slate-50"
              />
            </div>

            <div>
              <label className="text-slate-500 font-medium block mb-1">Observed Problem Description</label>
              <textarea
                rows={3}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Describe what occurred: e.g. Preforms jammed at infeed starwheel. Proximity photocell beam blocked by packaging debris."
                className="w-full border border-slate-200 rounded p-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {/* Photo Attachment */}
            <div>
              <label className="text-slate-500 font-medium block mb-1">Supporting Photo (Optional)</label>
              <div className="flex items-center gap-3">
                <label className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded cursor-pointer text-slate-700 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-slate-600" />
                  <span>Choose Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                {formData.photo_data_url && (
                  <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Photo Attached
                  </span>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold shadow-xs flex items-center justify-center gap-2"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Registering...' : 'Submit Fault Report'}</span>
            </button>
          </form>
        </div>

        {/* Right: Manager Queue & Reports Ledger */}
        <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-3">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Operator Fault Reports Queue ({reports.length})
            </h3>
            <span className="text-[11px] text-slate-400">Traceable operator entries</span>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[70vh]">
            {reports.map((r) => (
              <div key={r.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-slate-800">{r.report_code}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      r.severity === 'Critical' ? 'bg-rose-100 text-rose-800' :
                      r.severity === 'High' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                    }`}>
                      {r.severity}
                    </span>
                    <span className="text-xs font-semibold text-slate-700">{r.category}</span>
                  </div>

                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    r.status === 'Resolved' ? 'bg-emerald-100 text-emerald-800' :
                    r.status === 'Rejected' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {r.status}
                  </span>
                </div>

                <p className="text-xs text-slate-800 mt-2 leading-relaxed">{r.description}</p>
                <div className="text-[11px] text-slate-500 mt-1">Impact: <span className="font-semibold text-slate-700">{r.production_impact}</span></div>

                {r.photo_data_url && (
                  <div className="mt-2">
                    <img src={r.photo_data_url} alt="Worker photo" className="w-28 h-20 object-cover rounded-md border border-slate-200 shadow-2xs" />
                  </div>
                )}

                {r.rejection_reason && (
                  <div className="mt-2 text-[11px] text-rose-700 bg-rose-50 p-2 rounded border border-rose-200">
                    <span className="font-bold">Rejection Justification:</span> {r.rejection_reason}
                  </div>
                )}

                {r.resolution_notes && (
                  <div className="mt-2 text-[11px] text-emerald-800 bg-emerald-50 p-2 rounded border border-emerald-200">
                    <span className="font-bold">Manager Resolution:</span> {r.resolution_notes}
                  </div>
                )}

                <div className="mt-3 pt-2.5 border-t border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-[10px] text-slate-400 font-mono">
                    By {r.reporter_name} ({r.line_name}) at {r.created_at}
                  </span>

                  {(role === 'Administrator' || role === 'ProductionManager') && r.status === 'Submitted' && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleAcknowledge(r.id)}
                        className="px-2.5 py-1 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded text-[11px] font-semibold"
                      >
                        Acknowledge
                      </button>
                      <button
                        onClick={() => setResolveModalReport(r)}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold shadow-2xs"
                      >
                        Resolve
                      </button>
                      <button
                        onClick={() => setRejectModalReport(r)}
                        className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded text-[11px] font-semibold"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Reject Modal */}
      {rejectModalReport && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Reject Worker Report {rejectModalReport.report_code}</h3>
            <p className="text-xs text-slate-500 mt-1">
              Documented reason is strictly required by labor agreement rules to reject an operator fault observation.
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Physical inspection revealed photoeye was clean; stoppage caused by downstream pallet wrapper."
              className="w-full mt-3 p-2.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setRejectModalReport(null)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-xs font-semibold"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resolve Modal */}
      {resolveModalReport && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Resolve Report {resolveModalReport.report_code}</h3>
            <p className="text-xs text-slate-500 mt-1">Document corrective action taken on the line.</p>
            <textarea
              rows={3}
              value={resolveNotes}
              onChange={(e) => setResolveNotes(e.target.value)}
              placeholder="e.g. Mechanic dispatched, preform track rail cleared and lubricated. Resumed normal 60 ppm production."
              className="w-full mt-3 p-2.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setResolveModalReport(null)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleResolve}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-semibold"
              >
                Resolve Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

