import React, { useState } from 'react';
import { ChevronLeft, FileText, AlertTriangle, TrendingUp, Activity, Clock } from 'lucide-react';
import { Patient, patientTasks } from '../../data/mockData';
import { Avatar } from '../../components/shared/Avatar';
import { Button } from '../../components/shared/Button';
import { ProgressRing, LinearProgress } from '../../components/shared/ProgressRing';
import { PriorityBadge, StatusPill, CategoryIcon } from '../../components/shared/Badge';
import { cn } from '../../utils/cn';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

const complianceData = [
  { date: 'May 1', value: 55 }, { date: 'May 2', value: 70 }, { date: 'May 3', value: 60 },
  { date: 'May 4', value: 80 }, { date: 'May 5', value: 75 }, { date: 'May 6', value: 85 },
  { date: 'May 7', value: 65 }, { date: 'May 8', value: 90 }, { date: 'May 9', value: 72 },
  { date: 'May 10', value: 64 },
];

const activityFeed = [
  { event: 'Completed Blood pressure check', time: '2 hours ago', type: 'complete' },
  { event: 'Completed Lisinopril morning dose', time: '8 hours ago', type: 'complete' },
  { event: 'Missed HbA1c blood test (overdue)', time: '1 day ago', type: 'overdue' },
  { event: 'Chat message: asked about chest tightness', time: '1 day ago', type: 'escalation' },
  { event: 'Uploaded Blood Test Results PDF', time: '2 days ago', type: 'upload' },
  { event: 'Completed Walk 30 minutes after dinner', time: '2 days ago', type: 'complete' },
];

interface PatientDetailProps {
  patient: Patient;
  onBack: () => void;
}

type DetailTab = 'overview' | 'plan' | 'chat' | 'documents';

export const PatientDetail: React.FC<PatientDetailProps> = ({ patient, onBack }) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');

  const completed = 7;
  const total = 11;
  const overdue = 3;
  const progress = Math.round((completed / total) * 100);

  const tabs: { id: DetailTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'plan', label: 'Action Plan' },
    { id: 'chat', label: 'Chat Transcripts' },
    { id: 'documents', label: 'Documents' },
  ];

  const eventColors: Record<string, string> = {
    complete: '#059669', overdue: '#DC2626', escalation: '#7C3AED', upload: '#0891B2', doctor: '#1B4FD8',
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#F8FAFC]">
      {/* Header */}
      <div className="bg-white border-b border-[#E2E8F0] px-6 py-5">
        <button onClick={onBack} className="flex items-center gap-1 text-[#1B4FD8] text-[13px] font-medium mb-3 hover:opacity-80">
          <ChevronLeft size={16} /> Patients
        </button>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <Avatar initials={patient.avatar} size={56} />
            <div>
              <h1 className="text-[24px] font-bold text-[#0F1D3C]">{patient.name}</h1>
              <p className="text-[13px] text-[#64748B]">Age {patient.age} · {patient.dob} · {patient.conditions.join(', ')}</p>
              <p className="text-[12px] text-[#94A3B8] mt-0.5">Patient since {patient.assignedSince}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="danger" size="sm" icon={<AlertTriangle size={14} />}>View Escalations (2)</Button>
            <Button variant="primary" size="sm" icon={<FileText size={14} />}>Generate Pre-Visit Summary</Button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-end gap-0 mt-4 border-b -mb-5 border-[#E2E8F0]">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'px-4 py-2.5 text-[14px] font-medium border-b-2 transition-all mr-1',
                activeTab === tab.id
                  ? 'text-[#1B4FD8] border-[#1B4FD8]'
                  : 'text-[#64748B] border-transparent hover:text-[#0F1D3C]'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'overview' && (
          <div className="flex gap-5 p-6">
            {/* Left column */}
            <div className="flex-1 space-y-5">
              {/* Compliance card */}
              <div className="rounded-[16px] p-5 text-white" style={{ background: 'linear-gradient(135deg, #0F1D3C 0%, #1B4FD8 100%)' }}>
                <p className="text-[11px] font-semibold tracking-widest uppercase text-white/70 mb-2">PLAN COMPLIANCE</p>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[36px] font-bold leading-none mb-2">{progress}%</p>
                    <LinearProgress progress={progress} color="rgba(255,255,255,0.9)" trackColor="rgba(255,255,255,0.2)" height={8} className="max-w-[200px] mb-2" />
                    <p className="text-[13px] text-white/80">{completed} of {total} tasks completed</p>
                    <div className="flex items-center gap-3 mt-2">
                      <span className="text-[12px] text-[#86EFAC]">✓ {completed} Complete</span>
                      <span className="text-[12px] text-[#FCA5A5]">⚠ {overdue} Overdue</span>
                      <span className="text-[12px] text-white/60">○ {total - completed - overdue} Pending</span>
                    </div>
                  </div>
                  <ProgressRing size={80} strokeWidth={6} progress={progress} label={`${progress}%`} labelSize={16} />
                </div>
              </div>

              {/* Chart */}
              <div className="bg-white border border-[#E2E8F0] rounded-[14px] p-5 shadow-sm">
                <p className="text-[13px] font-semibold text-[#0F1D3C] mb-4 flex items-center gap-2">
                  <TrendingUp size={14} className="text-[#1B4FD8]" /> Compliance Trend (10 days)
                </p>
                <ResponsiveContainer width="100%" height={140}>
                  <AreaChart data={complianceData}>
                    <defs>
                      <linearGradient id="complianceGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#1B4FD8" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#1B4FD8" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E2E8F0' }} />
                    <Area type="monotone" dataKey="value" stroke="#1B4FD8" strokeWidth={2} fill="url(#complianceGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Active tasks */}
              <div className="bg-white border border-[#E2E8F0] rounded-[14px] p-5 shadow-sm">
                <p className="text-[13px] font-semibold text-[#0F1D3C] mb-3">Active Tasks</p>
                {patientTasks.slice(0, 5).map(task => (
                  <div key={task.id} className="flex items-center gap-3 py-2.5 border-b border-[#F1F5F9] last:border-0">
                    <CategoryIcon category={task.category} size={28} />
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-[#0F1D3C] truncate">{task.title}</p>
                      <p className="text-[11px] text-[#64748B]">Due {task.dueDate}</p>
                    </div>
                    <PriorityBadge priority={task.priority} />
                    <StatusPill status={task.status === 'pending' ? 'active' : task.status} />
                  </div>
                ))}
              </div>
            </div>

            {/* Right column */}
            <div className="w-72 space-y-5 flex-shrink-0">
              {/* Activity feed */}
              <div className="bg-white border border-[#E2E8F0] rounded-[14px] p-5 shadow-sm">
                <p className="text-[11px] font-semibold text-[#94A3B8] uppercase tracking-wider mb-4 flex items-center gap-1.5">
                  <Activity size={12} /> ACTIVITY
                </p>
                <div className="relative">
                  <div className="absolute left-[7px] top-0 bottom-0 w-px bg-[#E2E8F0]" />
                  <div className="space-y-4">
                    {activityFeed.map((event, i) => (
                      <div key={i} className="flex items-start gap-3 relative">
                        <div
                          className="w-3.5 h-3.5 rounded-full border-2 border-white flex-shrink-0 mt-0.5 relative z-10"
                          style={{ backgroundColor: eventColors[event.type] || '#64748B' }}
                        />
                        <div>
                          <p className="text-[12px] text-[#0F1D3C] leading-snug">{event.event}</p>
                          <p className="text-[11px] text-[#94A3B8] mt-0.5">{event.time}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Next appointment */}
              <div className="bg-[#EFF6FF] border border-[#1B4FD8]/20 rounded-[14px] p-4">
                <p className="text-[11px] font-semibold text-[#1B4FD8] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Clock size={12} /> NEXT APPOINTMENT
                </p>
                <p className="text-[16px] font-bold text-[#0F1D3C]">15 May 2026</p>
                <p className="text-[13px] text-[#64748B] mb-3">Tomorrow · 09:00 AM</p>
                <Button variant="primary" fullWidth size="sm" icon={<FileText size={13} />}>
                  Generate Pre-Visit Summary
                </Button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'plan' && (
          <div className="p-6">
            <div className="space-y-2">
              {patientTasks.map(task => (
                <div
                  key={task.id}
                  className="bg-white border border-[#E2E8F0] rounded-[12px] p-4 flex items-center gap-3 shadow-sm"
                  style={{ borderLeft: `4px solid ${task.status === 'completed' ? '#0D9488' : task.status === 'overdue' ? '#DC2626' : '#E2E8F0'}` }}
                >
                  <CategoryIcon category={task.category} size={36} />
                  <div className="flex-1">
                    <p className="text-[14px] font-semibold text-[#0F1D3C]">{task.title}</p>
                    <p className="text-[12px] text-[#64748B]">Due {task.dueDate} {task.recurring && '· Recurring'}</p>
                  </div>
                  <PriorityBadge priority={task.priority} />
                  <StatusPill status={task.status === 'pending' ? 'active' : task.status} />
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'chat' && (
          <div className="p-6">
            <div className="bg-white border border-[#E2E8F0] rounded-[14px] p-6 shadow-sm text-center py-16">
              <p className="text-[#94A3B8] text-[14px]">Chat transcript viewer — patient's conversation history with the AI will appear here</p>
            </div>
          </div>
        )}

        {activeTab === 'documents' && (
          <div className="p-6">
            <div className="bg-white border border-[#E2E8F0] rounded-[14px] p-6 shadow-sm text-center py-16">
              <p className="text-[#94A3B8] text-[14px]">Patient-uploaded documents will appear here for your review</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
