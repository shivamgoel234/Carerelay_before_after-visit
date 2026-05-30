import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Users, AlertTriangle, Zap, Loader2, Mic, Square, UploadCloud } from 'lucide-react';
import { Avatar } from '../../components/shared/Avatar';
import { LinearProgress } from '../../components/shared/ProgressRing';
import { Button } from '../../components/shared/Button';
import { getPendingDrafts, uploadRecording, type DoctorPatientRecord, type PendingDraft } from '../../lib/api';

interface DoctorInboxProps {
  onReviewPlan: (draftId: string) => void;
  patients?: DoctorPatientRecord[];
}

export const DoctorInbox: React.FC<DoctorInboxProps> = ({ onReviewPlan, patients = [] }) => {
  const [drafts, setDrafts] = useState<PendingDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [recordingState, setRecordingState] = useState<'idle' | 'recording' | 'uploading'>('idle');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);

  const loadDrafts = async (active = true) => {
    try {
      const data = await getPendingDrafts();
      if (active) setDrafts(data.drafts || []);
    } catch (err) {
      console.error('Failed to load drafts:', err);
    } finally {
      if (active) setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    loadDrafts(active);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selectedPatientId && patients.length > 0) {
      setSelectedPatientId(patients[0].id);
    }
  }, [patients, selectedPatientId]);

  useEffect(() => () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    mediaRecorderRef.current?.stream.getTracks().forEach(track => track.stop());
  }, []);

  const startRecording = async () => {
    if (!selectedPatientId) {
      setRecordingError('Choose a patient before recording.');
      return;
    }

    try {
      setRecordingError(null);
      chunksRef.current = [];
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : undefined });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = event => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        await uploadRecordedAudio();
      };

      recorder.start();
      setRecordingSeconds(0);
      setRecordingState('recording');
      timerRef.current = window.setInterval(() => setRecordingSeconds(prev => prev + 1), 1000);
    } catch (err) {
      console.error('Could not start recording:', err);
      setRecordingError('Microphone permission is required to record a visit.');
      setRecordingState('idle');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    setRecordingState('uploading');
    mediaRecorderRef.current?.stop();
  };

  const uploadRecordedAudio = async () => {
    try {
      const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
      if (!blob.size) throw new Error('Recording was empty');
      const file = new File([blob], `visit-recording-${Date.now()}.webm`, { type: 'audio/webm' });
      await uploadRecording(file, selectedPatientId);
      await loadDrafts(true);
      setRecordingError(null);
    } catch (err) {
      console.error('Recording upload failed:', err);
      setRecordingError('Recording upload or AI extraction failed. Please try again.');
    } finally {
      chunksRef.current = [];
      setRecordingState('idle');
      setRecordingSeconds(0);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
    const secs = (seconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  };

  // Compute real stats from fetched drafts
  const totalTasks = drafts.reduce((sum, d) => sum + (d.taskCount ?? 0), 0);
  const urgentDrafts = drafts.filter(d => d.p0Count > 0).length;

  const stats = [
    { label: 'Pending Review', value: drafts.length, color: '#1B4FD8', Icon: AlertTriangle },
    { label: 'Total Tasks', value: totalTasks, color: '#059669', Icon: CheckCircle2 },
    { label: 'Urgent (P0)', value: urgentDrafts, color: '#DC2626', Icon: Zap },
    { label: 'Avg Confidence', value: drafts.length > 0 ? `${Math.round(drafts.reduce((s, d) => s + (d.confidence ?? 0), 0) / drafts.length * 100)}%` : '—', color: '#1B4FD8', Icon: Users },
  ];

  if (loading) {
    return (
      <div className="flex-1 overflow-y-auto p-6 bg-[#F8FAFC] flex flex-col items-center justify-center">
        <Loader2 className="animate-spin text-[#1B4FD8] mb-4" size={32} />
        <p className="text-[14px] text-[#64748B]">Loading inbox...</p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-[#F8FAFC]">
      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-[24px] font-bold text-[#0F1D3C]">Inbox</h1>
        <p className="text-[14px] text-[#64748B] mt-0.5">{drafts.length} plan drafts awaiting your review</p>
      </div>

      <div className="bg-white border border-[#D8E4F3] rounded-[14px] p-5 shadow-sm mb-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-[17px] font-bold text-[#0F1D3C] flex items-center gap-2">
              <Mic size={18} className="text-[#1B4FD8]" /> Record doctor conversation
            </h2>
            <p className="text-[13px] text-[#64748B] mt-1">Capture the visit, transcribe it, and generate a care-plan draft for review.</p>
          </div>
          <div className="text-right">
            <p className="text-[24px] font-mono font-bold text-[#0F1D3C]">{formatDuration(recordingSeconds)}</p>
            <p className="text-[11px] uppercase tracking-wider text-[#64748B]">{recordingState === 'recording' ? 'Recording' : recordingState === 'uploading' ? 'Processing' : 'Ready'}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedPatientId}
            onChange={e => setSelectedPatientId(e.target.value)}
            disabled={recordingState !== 'idle'}
            className="min-h-10 min-w-[240px] rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-[14px] text-[#0F1D3C] focus:border-[#1B4FD8] outline-none"
          >
            {patients.length === 0 ? (
              <option value="">No patients loaded</option>
            ) : (
              patients.map(patient => <option key={patient.id} value={patient.id}>{patient.name}</option>)
            )}
          </select>

          {recordingState === 'recording' ? (
            <Button variant="danger" icon={<Square size={14} />} onClick={stopRecording}>
              Stop & Create Draft
            </Button>
          ) : (
            <Button
              variant="primary"
              icon={recordingState === 'uploading' ? <Loader2 size={14} className="animate-spin" /> : <Mic size={14} />}
              onClick={startRecording}
              disabled={recordingState === 'uploading' || !selectedPatientId}
            >
              {recordingState === 'uploading' ? 'Processing recording' : 'Start Recording'}
            </Button>
          )}

          <label className="inline-flex items-center gap-2 min-h-10 px-4 rounded-[10px] border border-[#CBD5E1] text-[13px] font-semibold text-[#1B4FD8] bg-white hover:bg-[#EFF6FF] cursor-pointer">
            <UploadCloud size={14} /> Upload audio
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              disabled={recordingState !== 'idle' || !selectedPatientId}
              onChange={async e => {
                const file = e.target.files?.[0];
                if (!file || !selectedPatientId) return;
                try {
                  setRecordingState('uploading');
                  setRecordingError(null);
                  await uploadRecording(file, selectedPatientId);
                  await loadDrafts(true);
                } catch (err) {
                  console.error('Audio upload failed:', err);
                  setRecordingError('Audio upload or AI extraction failed. Please try again.');
                } finally {
                  setRecordingState('idle');
                  e.target.value = '';
                }
              }}
            />
          </label>
        </div>

        {recordingError && (
          <p className="mt-3 text-[13px] text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-[10px] px-3 py-2">{recordingError}</p>
        )}
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {stats.map(s => (
          <div key={s.label} className="bg-white border border-[#E2E8F0] rounded-[10px] p-4 shadow-sm">
            <div className="flex items-center gap-2 mb-1">
              <s.Icon size={14} style={{ color: s.color }} />
              <p className="text-[11px] text-[#64748B] font-medium uppercase tracking-wider">{s.label}</p>
            </div>
            <p className="text-[26px] font-bold leading-none" style={{ color: s.color === '#DC2626' ? '#DC2626' : '#0F1D3C' }}>
              {s.value}
            </p>
          </div>
        ))}
      </div>

      {/* Pending plan cards */}
      <div className="space-y-3">
        {drafts.map(draft => {
          const borderColor = draft.p0Count > 0 ? '#DC2626' : draft.p1Count > 0 ? '#D97706' : '#1B4FD8';
          const confColor = draft.confidence >= 0.85 ? '#059669' : draft.confidence >= 0.70 ? '#D97706' : '#DC2626';

          return (
            <div
              key={draft.id}
              className="bg-white border border-[#E2E8F0] rounded-[14px] p-5 shadow-sm hover:shadow-md transition-shadow"
              style={{ borderLeft: `4px solid ${borderColor}` }}
            >
              <div className="flex items-start justify-between gap-4">
                {/* Patient info */}
                <div className="flex items-center gap-3">
                  <Avatar initials={draft.patient.avatar} size={46} />
                  <div>
                    <p className="text-[17px] font-semibold text-[#0F1D3C]">{draft.patient.name}</p>
                    <p className="text-[13px] text-[#64748B]">{draft.patient.age} · {draft.patient.conditions.join(', ')}</p>
                  </div>
                </div>

                {/* Priority badges */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  {draft.p0Count > 0 && (
                    <span className="flex items-center justify-center w-6 h-6 bg-[#FEF2F2] text-[#DC2626] text-[11px] font-bold rounded-full border border-[#FECACA]">
                      {draft.p0Count}
                    </span>
                  )}
                  {draft.p1Count > 0 && (
                    <span className="flex items-center justify-center w-6 h-6 bg-[#FFFBEB] text-[#D97706] text-[11px] font-bold rounded-full border border-[#FDE68A]">
                      {draft.p1Count}
                    </span>
                  )}
                </div>
              </div>

              {/* Visit info row */}
              <div className="flex items-center gap-4 mt-3 py-3 border-t border-b border-[#F1F5F9]">
                <div>
                  <p className="text-[11px] text-[#94A3B8] uppercase tracking-wider">Visit Date</p>
                  <p className="text-[13px] font-medium text-[#0F1D3C]">{draft.visitDate}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#94A3B8] uppercase tracking-wider">Recording</p>
                  <p className="text-[13px] font-medium text-[#0F1D3C]">{draft.duration}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#94A3B8] uppercase tracking-wider">Tasks</p>
                  <p className="text-[13px] font-medium text-[#0F1D3C]">{draft.taskCount} extracted</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#94A3B8] uppercase tracking-wider">Type</p>
                  <span className="text-[11px] font-semibold text-[#D97706] bg-[#FFFBEB] px-2 py-0.5 rounded-full">
                    {draft.visitType}
                  </span>
                </div>
              </div>

              {/* Confidence + actions */}
              <div className="flex items-center justify-between mt-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <LinearProgress
                      progress={draft.confidence * 100}
                      color={confColor}
                      trackColor="#E2E8F0"
                      height={6}
                      className="w-28"
                    />
                    <span className="text-[13px] font-semibold" style={{ color: confColor }}>
                      {Math.round(draft.confidence * 100)}% confidence
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className="text-[12px] text-[#64748B]">{draft.transcriptQuality}</p>
                    <span className="text-[11px] text-[#94A3B8]">· Received {draft.receivedAgo}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button className="text-[13px] text-[#64748B] hover:text-[#0F1D3C] px-3 py-2 rounded-[8px] hover:bg-[#F1F5F9] transition-colors">
                    View Only
                  </button>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<Zap size={14} />}
                    onClick={() => onReviewPlan(draft.id)}
                  >
                    Quick Review
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty state placeholder */}
      {drafts.length === 0 && (
        <div className="flex flex-col items-center justify-center py-24">
          <div className="w-16 h-16 rounded-full bg-[#DCFCE7] flex items-center justify-center mb-4">
            <CheckCircle2 size={32} className="text-[#059669]" />
          </div>
          <h3 className="text-[20px] font-semibold text-[#0F1D3C] mb-2">All caught up!</h3>
          <p className="text-[14px] text-[#64748B]">New plan drafts will appear here</p>
        </div>
      )}
    </div>
  );
};
