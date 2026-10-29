import React, { useState, useEffect, useRef } from 'react';
import {
  Camera, Play, Pause, RotateCcw, CheckCircle2, AlertTriangle,
  Scale, Eye, Radio, ShieldCheck
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { api } from '../services/api';
import { useSimulation } from '../context/SimulationContext';

export const CameraCountingPage: React.FC = () => {
  const { refreshKey } = useSimulation();
  const [sessions, setSessions] = useState<any[]>([]);
  const [activeSession, setActiveSession] = useState<any>(null);
  const [isWebcamActive, setIsWebcamActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [simulatedTriggerCount, setSimulatedTriggerCount] = useState<number>(0);

  const videoRef = useRef<HTMLVideoElement>(null);

  const fetchSessions = async () => {
    try {
      const data = await api.getCameraSessions(1);
      setSessions(data);
      if (data.length > 0) {
        setActiveSession(data[0]);
      }
    } catch (err) {
      console.error('Failed to load camera sessions:', err);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, [refreshKey]);

  // Request browser camera
  const startCamera = async () => {
    setCameraError(null);
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
          setIsWebcamActive(true);
        }
      } else {
        setCameraError('Webcam API not supported in this browser environment. Using high-fidelity simulated camera mode.');
      }
    } catch (err: any) {
      setCameraError(`Camera hardware unavailable (${err.message}). Defaulting to simulated optical detection mode.`);
      setIsWebcamActive(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsWebcamActive(false);
  };

  const handleAction = async (action: 'start' | 'pause' | 'resume' | 'reset') => {
    if (!activeSession) return;
    try {
      await api.controlCameraSession(activeSession.id, action);
      await fetchSessions();
    } catch (err: any) {
      alert(`Camera control failed: ${err.message}`);
    }
  };

  const triggerSimulatedCrossing = async () => {
    if (!activeSession) return;
    try {
      await api.incrementCameraCount(activeSession.id, 1);
      setSimulatedTriggerCount(c => c + 1);
      await fetchSessions();
    } catch (err: any) {
      console.error('Increment failed:', err);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Optical Camera-Based Counting & Independent Verification"
        subtitle="Computer vision tripwire counter providing an independent physical verification source alongside machine proximity encoders"
        whatIsHappening="Optical camera detects and tracks bottles/cartons crossing the conveyor tripwire, generating an independent count tally."
        whyItMatters="When machine proximity sensors miscount (due to optical chatter or reflector drift), the camera provides the empirical truth to verify ERP vs sensor discrepancies."
        whatNext="Compare camera tally against the line proximity counter to detect sensor undercounting or overcounting."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Video & Tripwire Canvas */}
        <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <Camera className="w-5 h-5 text-purple-600" />
              <h3 className="text-sm font-bold text-slate-900">
                {activeSession?.session_name || 'Line 1 Outfeed Optical Counter'}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                activeSession?.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'
              }`}>
                {activeSession?.status || 'Active'}
              </span>

              {!isWebcamActive ? (
                <button
                  onClick={startCamera}
                  className="px-2.5 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded text-xs font-semibold"
                >
                  Enable Physical Camera
                </button>
              ) : (
                <button
                  onClick={stopCamera}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-semibold"
                >
                  Stop Feed
                </button>
              )}
            </div>
          </div>

          {cameraError && (
            <div className="p-2.5 bg-blue-50 border border-blue-200 rounded text-[11px] text-blue-900 flex items-center justify-between">
              <span>{cameraError}</span>
              <button onClick={() => setCameraError(null)} className="text-blue-500 font-bold">✕</button>
            </div>
          )}

          {/* Video / Simulator Viewport */}
          <div className="relative w-full h-80 bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center">
            {isWebcamActive ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-slate-400 p-6 text-center">
                <div className="w-16 h-16 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mb-3 text-purple-400">
                  <Camera className="w-8 h-8 animate-pulse" />
                </div>
                <span className="text-xs font-bold text-slate-200">High-Resolution Synthetic Optical Feed</span>
                <p className="text-[11px] text-slate-500 max-w-sm mt-1">
                  Computer vision detector tracking products crossing the virtual cyan tripwire line.
                </p>
                <button
                  onClick={triggerSimulatedCrossing}
                  className="mt-4 px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5"
                >
                  <span>Simulate Object Crossing (+1 Unit)</span>
                </button>
              </div>
            )}

            {/* Virtual Cyan Tripwire Overlay */}
            <div className="absolute inset-y-0 left-1/2 w-0.5 bg-cyan-400 shadow-[0_0_8px_#22d3ee]">
              <span className="absolute top-2 -left-16 bg-cyan-500 text-slate-950 text-[9px] font-bold font-mono px-1.5 py-0.5 rounded shadow">
                COUNT LINE
              </span>
            </div>

            {/* Live Camera Counter Watermark */}
            <div className="absolute bottom-3 left-3 bg-slate-900/80 backdrop-blur-xs text-white px-3 py-1.5 rounded-lg border border-slate-700/60 font-mono text-xs">
              <span className="text-slate-400 text-[10px] block font-sans">Optical Tally</span>
              <span className="text-base font-bold text-cyan-300">{activeSession?.total_count?.toLocaleString()}</span>
              <span className="text-[10px] text-slate-400 ml-1">units</span>
            </div>

            <div className="absolute top-3 right-3 bg-slate-900/80 backdrop-blur-xs text-white px-2 py-1 rounded text-[10px] font-mono text-slate-300">
              FPS: 30.0 • Conf: 97.4%
            </div>
          </div>

          {/* Session Controls */}
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleAction('start')}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-semibold flex items-center gap-1 shadow-2xs"
              >
                <Play className="w-3 h-3 fill-white" />
                <span>Start Session</span>
              </button>
              <button
                onClick={() => handleAction('pause')}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-semibold flex items-center gap-1"
              >
                <Pause className="w-3 h-3" />
                <span>Pause</span>
              </button>
              <button
                onClick={() => handleAction('reset')}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-semibold flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Count</span>
              </button>
            </div>

            <span className="text-[11px] text-slate-400 font-mono">
              Started: {activeSession?.start_time || 'N/A'}
            </span>
          </div>
        </div>

        {/* Right: Multi-Source Comparison (Camera vs Sensor) */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider pb-2 border-b border-slate-200 flex items-center gap-2">
              <Scale className="w-4 h-4 text-blue-600" />
              <span>Independent Verification Delta</span>
            </h3>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-purple-50 rounded-lg border border-purple-200">
                <span className="text-[10px] font-bold text-purple-700 uppercase block">Optical Camera Tally</span>
                <span className="text-xl font-bold font-mono text-purple-900">
                  {activeSession?.total_count?.toLocaleString()}
                </span>
                <span className="text-[10px] text-purple-600 block mt-0.5">Primary Vision AI Tripwire</span>
              </div>

              <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                <span className="text-[10px] font-bold text-blue-700 uppercase block">Proximity Sensor Tally</span>
                <span className="text-xl font-bold font-mono text-blue-900">
                  {activeSession?.sensor_count?.toLocaleString()}
                </span>
                <span className="text-[10px] text-blue-600 block mt-0.5">Physical Machine Infeed Counter</span>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 font-mono">
                <div className="flex justify-between mb-1">
                  <span className="text-slate-500 font-sans">Variance Delta:</span>
                  <span className="font-bold text-slate-800">{activeSession?.count_discrepancy} units</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-sans">Percentage Delta:</span>
                  <span className={`font-bold ${activeSession?.pct_discrepancy > 2.0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                    {activeSession?.pct_discrepancy}%
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg text-[11px] text-slate-600 leading-relaxed border border-slate-200">
              <span className="font-bold block text-slate-900 mb-1">Industrial Insight:</span>
              When the physical proximity sensor disagrees with the optical camera by &gt; 2%, the discrepancy attribution engine flags a probable proximity sensor false bounce or reflector misalignment.
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 text-center">
            <span className="text-[10px] text-slate-400 font-mono">Camera Session ID: #{activeSession?.id}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

