import React from 'react';
import { TrendingUp, Users, AlertTriangle, CheckCircle2, Clock, Zap } from 'lucide-react';
import { doctorPatients, escalations, pendingPlanDrafts } from '../../data/mockData';
import { Avatar } from '../../components/shared/Avatar';
import { LinearProgress } from '../../components/shared/ProgressRing';
import { Button } from '../../components/shared/Button';

interface DoctorDashboardProps {
  onNavigate: (tab: string) => void;
}

export const DoctorDashboard: React.FC<DoctorDashboardProps> = ({ onNavigate }) => {
  const patientStats: Record<string, { completed: number; total: number; overdue: number }> = {
    p1: { completed: 7, total: 11, overdue: 3 },
    p2: { completed: 5, total: 8, overdue: 1 },
    p3: { completed: 3, total: 9, overdue: 4 },
    p4: { completed: 6, total: 7, overdue: 0 },
    p5: { completed: 4, total: 12, overdue: 5 },
  };

  const avgCompliance = Math.round(
    Object.values(patientStats).reduce((sum, s) => sum + (s.completed / s.total) * 100, 0) / Object.keys(patientStats).length
  );

  const kpis = [
    { label: 'Average Compliance', value: `${avgCompliance}%`, Icon: TrendingUp, color: '#059669', bg: '#F0FDF4' },
    { label: 'Active Patients', value: doctorPatients.length, Icon: Users, color: '#1B4FD8', bg: '#EFF6FF' },
    { label: 'Open Escalations', value: escalations.filter(e => !e.acknowledged).length, Icon: AlertTriangle, color: '#DC2626', bg: '#FEF2F2' },
    { label: 'Pending Review', value: pendingPlanDrafts.length, Icon: Clock, color: '#D97706', bg: '#FFFBEB' },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-[#F8FAFC]">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-[24px] font-bold text-[#0F1D3C]">Good morning, Dr. Sharma 👋</h1>
        <p className="text-[14px] text-[#64748B] mt-0.5">Here's your overview for today</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {kpis.map(k => (
          <div key={k.label} className="bg-white border border-[#E2E8F0] rounded-[12px] p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-[10px] flex items-center justify-center" style={{ backgroundColor: k.bg }}>
                <k.Icon size={18} style={{ color: k.color }} />
              </div>
            </div>
            <p className="text-[28px] font-bold text-[#0F1D3C] leading-none mb-1">{k.value}</p>
            <p className="text-[13px] text-[#64748B]">{k.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-5">
        {/* Pending reviews */}
        <div className="bg-white border border-[#E2E8F0] rounded-[14px] shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
            <h3 className="text-[15px] font-semibold text-[#0F1D3C]">Pending Review</h3>
            <Button variant="ghost" size="sm" icon={<Zap size={13} />} onClick={() => onNavigate('inbox')}>
              Go to Inbox
            </Button>
          </div>
          {pendingPlanDrafts.map(draft => (
            <div key={draft.id} className="flex items-center gap-3 px-5 py-3.5 border-b border-[#F1F5F9] hover:bg-[#F8FAFC] cursor-pointer transition-colors">
              <Avatar initials={draft.patient.avatar} size={36} />
              <div className="flex-1">
                <p className="text-[14px] font-semibold text-[#0F1D3C]">{draft.patient.name}</p>
                <p className="text-[12px] text-[#64748B]">{draft.taskCount} tasks · {draft.visitDate.split(',')[0]}</p>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-semibold text-[#059669]">{Math.round(draft.confidence * 100)}%</span>
                {draft.p0Count > 0 && <span className="text-[11px] text-[#DC2626] font-bold ml-1">⚠{draft.p0Count}</span>}
              </div>
            </div>
          ))}
          {pendingPlanDrafts.length === 0 && (
            <div className="py-8 text-center">
              <CheckCircle2 size={24} className="text-[#059669] mx-auto mb-2" />
              <p className="text-[13px] text-[#64748B]">All reviews done!</p>
            </div>
          )}
        </div>

        {/* Patient compliance */}
        <div className="bg-white border border-[#E2E8F0] rounded-[14px] shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
            <h3 className="text-[15px] font-semibold text-[#0F1D3C]">Patient Compliance</h3>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('patients')}>All patients</Button>
          </div>
          {doctorPatients.slice(0, 5).map(patient => {
            const stats = patientStats[patient.id];
            const progress = Math.round((stats.completed / stats.total) * 100);
            return (
              <div key={patient.id} className="flex items-center gap-3 px-5 py-3.5 border-b border-[#F1F5F9] hover:bg-[#F8FAFC] cursor-pointer transition-colors">
                <Avatar initials={patient.avatar} size={32} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-[13px] font-semibold text-[#0F1D3C]">{patient.name}</p>
                    <p className="text-[12px] font-semibold text-[#64748B]">{progress}%</p>
                  </div>
                  <LinearProgress progress={progress} color="#1B4FD8" trackColor="#E2E8F0" height={4} />
                </div>
                {stats.overdue > 0 && (
                  <span className="text-[11px] font-bold text-[#DC2626] bg-[#FEF2F2] px-1.5 py-0.5 rounded-full">{stats.overdue} OD</span>
                )}
              </div>
            );
          })}
        </div>

        {/* Escalations */}
        <div className="bg-white border border-[#E2E8F0] rounded-[14px] shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
            <h3 className="text-[15px] font-semibold text-[#0F1D3C] flex items-center gap-2">
              Open Escalations
              {escalations.filter(e => !e.acknowledged && e.severity === 'critical').length > 0 && (
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#DC2626]" />
                </span>
              )}
            </h3>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('escalations')}>View all</Button>
          </div>
          {escalations.filter(e => !e.acknowledged).slice(0, 3).map(esc => (
            <div key={esc.id} className="flex items-start gap-3 px-5 py-3.5 border-b border-[#F1F5F9] hover:bg-[#FEF2F2] cursor-pointer transition-colors">
              <div
                className="w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0"
                style={{ backgroundColor: esc.severity === 'critical' ? '#DC2626' : esc.severity === 'high' ? '#D97706' : '#2563EB' }}
              />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-[#0F1D3C]">{esc.patientName}</p>
                <p className="text-[12px] text-[#64748B] truncate">{esc.message.slice(0, 60)}...</p>
              </div>
              <span className="text-[11px] text-[#94A3B8] whitespace-nowrap">{esc.time}</span>
            </div>
          ))}
        </div>

        {/* Quick actions */}
        <div className="bg-white border border-[#E2E8F0] rounded-[14px] shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0]">
            <h3 className="text-[15px] font-semibold text-[#0F1D3C]">Quick Actions</h3>
          </div>
          <div className="p-4 grid grid-cols-2 gap-3">
            {[
              { label: 'Review Plans', icon: '📋', action: () => onNavigate('inbox') },
              { label: 'View Patients', icon: '👥', action: () => onNavigate('patients') },
              { label: 'Escalations', icon: '🚨', action: () => onNavigate('escalations') },
              { label: 'Templates', icon: '📁', action: () => onNavigate('templates') },
            ].map(qa => (
              <button
                key={qa.label}
                onClick={qa.action}
                className="flex items-center gap-2.5 p-3.5 bg-[#F8FAFC] rounded-[10px] border border-[#E2E8F0] hover:border-[#1B4FD8] hover:bg-[#EFF6FF] transition-all text-left"
              >
                <span className="text-xl">{qa.icon}</span>
                <span className="text-[13px] font-medium text-[#0F1D3C]">{qa.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
