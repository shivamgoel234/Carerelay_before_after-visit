import React, { useState } from 'react';
import { Phone, Eye, CheckCircle2 } from 'lucide-react';
import { Escalation } from '../../types';
import { Button } from '../../components/shared/Button';
import { cn } from '../../utils/cn';
import { dismissEscalation, resolveEscalation, type DoctorPatientRecord } from '../../lib/api';

interface EscalationQueueProps {
  escalations: Escalation[];
  onAcknowledge: (id: string, note?: string) => void | Promise<void>;
  onEscalationChanged?: (id: string) => void | Promise<void>;
  patients?: DoctorPatientRecord[];
  onSelectPatient?: (patient: DoctorPatientRecord, initialTab?: 'overview' | 'chat') => void;
}

export const EscalationQueue: React.FC<EscalationQueueProps> = ({ escalations, onAcknowledge, onEscalationChanged, patients = [], onSelectPatient }) => {
  const [acknowledging, setAcknowledging] = useState<string | null>(null);
  const [ackNote, setAckNote] = useState('');
  const [filter, setFilter] = useState<'all' | 'critical' | 'high' | 'acknowledged'>('all');

  const handleAcknowledge = async (id: string) => {
    await onAcknowledge(id, ackNote.trim() || undefined);
    setAcknowledging(null);
    setAckNote('');
  };

  const handleCallPatient = (patientId: string) => {
    const patient = patients.find(p => p.id === patientId);
    if (patient?.phone) {
      window.open(`tel:${patient.phone}`, '_self');
    }
  };

  const handleResolve = async (id: string) => {
    await resolveEscalation(id, 'Resolved from escalation queue');
    await onEscalationChanged?.(id);
  };

  const handleDismiss = async (id: string) => {
    await dismissEscalation(id, 'Dismissed from escalation queue');
    await onEscalationChanged?.(id);
  };

  const severityConfig = {
    critical: { color: '#DC2626', bg: '#FEF2F2', label: '🔴 CRITICAL', border: 6 },
    high: { color: '#D97706', bg: '#FFFBEB', label: '🟡 HIGH', border: 6 },
    medium: { color: '#2563EB', bg: '#EFF6FF', label: '🔵 MEDIUM', border: 4 },
    low: { color: '#64748B', bg: '#F8FAFC', label: '⚪ LOW', border: 4 },
  };

  const unacknowledgedEscalations = escalations.filter(e => !e.acknowledged);
  const counts = {
    all: unacknowledgedEscalations.length,
    critical: unacknowledgedEscalations.filter(e => e.severity === 'critical').length,
    high: unacknowledgedEscalations.filter(e => e.severity === 'high').length,
    acknowledged: escalations.filter(e => e.acknowledged).length,
  };

  const filtered = escalations.filter(e => {
    if (filter === 'all') return !e.acknowledged;
    if (filter === 'critical') return e.severity === 'critical' && !e.acknowledged;
    if (filter === 'high') return e.severity === 'high' && !e.acknowledged;
    if (filter === 'acknowledged') return e.acknowledged;
    return true;
  });

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-[#F8FAFC]">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-3 mb-0.5">
            <h1 className="text-[24px] font-bold text-[#0F1D3C]">Escalations</h1>
            {counts.critical > 0 && (
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-[#DC2626]" />
              </span>
            )}
          </div>
          <p className="text-[14px]">
            <span className="text-[#DC2626] font-semibold">{counts.critical} critical</span>
            <span className="text-[#64748B]"> · {counts.all} open</span>
          </p>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-5">
        {[
          { id: 'all', label: `All (${counts.all})` },
          { id: 'critical', label: `Critical (${counts.critical})` },
          { id: 'high', label: `High (${counts.high})` },
          { id: 'acknowledged', label: `Acknowledged (${counts.acknowledged})` },
        ].map(f => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id as 'all' | 'critical' | 'high' | 'acknowledged')}
            className={cn(
              'px-4 py-2 rounded-[8px] text-[13px] font-medium transition-all',
              filter === f.id
                ? 'bg-[#1B4FD8] text-white shadow-sm'
                : 'bg-white text-[#64748B] border border-[#E2E8F0] hover:border-[#1B4FD8]'
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Escalation cards */}
      <div className="space-y-3">
        {filtered.map(esc => {
          const config = severityConfig[esc.severity];
          const isAcking = acknowledging === esc.id;

          return (
            <div
              key={esc.id}
              className={cn(
                'bg-white border border-[#E2E8F0] rounded-[14px] overflow-hidden shadow-sm transition-all',
                esc.severity === 'critical' && !esc.acknowledged && 'shadow-[0_0_0_1px_rgba(220,38,38,0.2),0_4px_12px_rgba(220,38,38,0.1)]',
                esc.acknowledged && 'opacity-60',
              )}
              style={{
                borderLeft: `${config.border}px solid ${esc.acknowledged ? '#CBD5E1' : config.color}`,
                background: esc.severity === 'critical' && !esc.acknowledged
                  ? 'linear-gradient(180deg, #FFFFFF 0%, #FFF5F5 100%)'
                  : 'white',
              }}
            >
              <div className="p-5">
                {/* Top row */}
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-0.5">
                        <span
                          className={cn(
                            'text-[12px] font-bold',
                            esc.acknowledged ? 'text-[#94A3B8]' : ''
                          )}
                          style={{ color: esc.acknowledged ? '#94A3B8' : config.color }}
                        >
                          {esc.acknowledged ? '✅ ACKNOWLEDGED' : config.label}
                        </span>
                        {esc.severity === 'critical' && !esc.acknowledged && (
                          <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ backgroundColor: config.color }} />
                            <span className="relative inline-flex rounded-full h-2 w-2" style={{ backgroundColor: config.color }} />
                          </span>
                        )}
                      </div>
                      <button
                        className="text-[16px] font-semibold text-[#1B4FD8] hover:underline"
                        onClick={() => {
                          const patient = patients.find(p => p.id === esc.patientId);
                          if (patient && onSelectPatient) onSelectPatient(patient, 'overview');
                        }}
                      >
                        {esc.patientName}
                      </button>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[12px] font-mono text-[#94A3B8]">{esc.time}</p>
                  </div>
                </div>

                {/* Type chip */}
                <div className="mb-2">
                  <span
                    className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-[4px]"
                    style={{ backgroundColor: config.bg, color: config.color }}
                  >
                    {esc.type}
                  </span>
                </div>

                {/* Message */}
                <p className="text-[14px] text-[#1E2B4A] leading-relaxed mb-3">{esc.message}</p>

                {/* Links */}
                <div className="flex items-center gap-3 mb-3 text-[#1B4FD8] text-[12px] font-medium">
                  <button className="flex items-center gap-1 hover:underline" onClick={() => {
                    const patient = patients.find(p => p.id === esc.patientId);
                    if (patient && onSelectPatient) onSelectPatient(patient, 'chat');
                  }}><Eye size={13} /> View chat conversation</button>
                  <button className="flex items-center gap-1 hover:underline" onClick={() => {
                    const patient = patients.find(p => p.id === esc.patientId);
                    if (patient && onSelectPatient) onSelectPatient(patient, 'overview');
                  }}><Eye size={13} /> View patient record</button>
                </div>

                {/* Acknowledged info */}
                {esc.acknowledged && (
                  <div className="bg-[#F0FDF4] border border-[#86EFAC] rounded-[8px] px-3 py-2 mb-3 flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-[#059669]" />
                    <p className="text-[12px] text-[#166534]">
                      Acknowledged by {esc.acknowledgedBy} · {esc.acknowledgedAt}
                    </p>
                  </div>
                )}

                {/* Acknowledge expansion */}
                {isAcking && (
                  <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] p-4 mb-3 animate-slide-down">
                    <p className="text-[12px] font-semibold text-[#64748B] uppercase tracking-wider mb-2">Acknowledgment Note (optional)</p>
                    <textarea
                      value={ackNote}
                      onChange={e => setAckNote(e.target.value)}
                      rows={2}
                      className="w-full border border-[#E2E8F0] rounded-[8px] p-2.5 text-[13px] text-[#0F1D3C] resize-none outline-none focus:border-[#1B4FD8]"
                      placeholder="Add a note..."
                    />
                    <div className="flex items-center gap-2 mt-2">
                      <Button variant="success" size="sm" onClick={() => handleAcknowledge(esc.id)}>
                        Confirm Acknowledge
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setAcknowledging(null)}>Cancel</Button>
                    </div>
                  </div>
                )}

                {/* Action buttons */}
                {!esc.acknowledged && (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setAcknowledging(isAcking ? null : esc.id)}
                        className="text-[#64748B]"
                      >
                        {isAcking ? 'Cancel' : 'Acknowledge'}
                      </Button>
                      <button
                        className="text-[13px] text-[#64748B] hover:text-[#0F1D3C] px-2 py-1 hover:bg-[#F1F5F9] rounded-[6px] transition-colors"
                        onClick={() => handleDismiss(esc.id)}
                      >
                        Dismiss
                      </button>
                      <button
                        className="text-[13px] text-[#0D9488] hover:text-[#0F766E] px-2 py-1 hover:bg-[#F0FDFA] rounded-[6px] transition-colors"
                        onClick={() => handleResolve(esc.id)}
                      >
                        Resolve
                      </button>
                    </div>
                    {(() => {
                      const patientPhone = patients.find(p => p.id === esc.patientId)?.phone;
                      return (
                        <Button
                          variant="primary"
                          size="sm"
                          icon={<Phone size={13} />}
                          onClick={() => handleCallPatient(esc.patientId)}
                          disabled={!patientPhone}
                          title={!patientPhone ? 'No phone number on file' : `Call ${esc.patientName}`}
                        >
                          {patientPhone ? 'Call Patient' : 'No Phone on File'}
                        </Button>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-16 h-16 rounded-full bg-[#DCFCE7] flex items-center justify-center mb-4">
              <CheckCircle2 size={30} className="text-[#059669]" />
            </div>
            <h3 className="text-[18px] font-semibold text-[#0F1D3C] mb-2">No escalations here</h3>
            <p className="text-[14px] text-[#64748B]">All patient flags have been addressed</p>
          </div>
        )}
      </div>
    </div>
  );
};
