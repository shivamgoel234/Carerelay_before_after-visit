import React, { useState } from 'react';
import { ChevronLeft, FileText, AlertTriangle, TrendingUp, Activity, Clock } from 'lucide-react';
import { PreVisitSummary } from '../../types';
import { Avatar } from '../../components/shared/Avatar';
import { Button } from '../../components/shared/Button';
import { ProgressRing, LinearProgress } from '../../components/shared/ProgressRing';
import { PriorityBadge, StatusPill, CategoryIcon } from '../../components/shared/Badge';
import { cn } from '../../utils/cn';
import {
  generatePreVisitSummary,
  getPatientChatHistory,
  getPatientDetail,
  getPatientDocuments,
  type ChatHistoryMessage,
  type DoctorEscalationRecord,
  type DoctorPatientDetailTask,
  type DoctorPatientRecord,
  type DocumentRecord,
} from '../../lib/api';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

function getTimeAgo(date: Date): string {
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}



interface PatientDetailProps {
  patient: DoctorPatientRecord;
  onBack: () => void;
}

type DetailTab = 'overview' | 'plan' | 'chat' | 'documents';

export const PatientDetail: React.FC<PatientDetailProps> = ({ patient, onBack }) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [tasks, setTasks] = useState<DoctorPatientDetailTask[]>([]);
  const [escalations, setEscalations] = useState<DoctorEscalationRecord[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatHistoryMessage[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [nextAppointmentDate] = useState(() =>
    new Date(Date.now() + 86400000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  );
  const patientSince = patient.created_at
    ? new Date(patient.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'clinic onboarding';

  // Pre-Visit Summary State
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summary, setSummary] = useState<PreVisitSummary | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [showSummaryModal, setShowSummaryModal] = useState(false);

  const handleGenerateSummary = async () => {
    setSummaryLoading(true);
    setSummaryError(null);
    setShowSummaryModal(true);
    try {
      const data = await generatePreVisitSummary(patient.id);
      setSummary(data);
    } catch {
      setSummaryError('Failed to generate summary. Please try again.');
    } finally {
      setSummaryLoading(false);
    }
  };

  React.useEffect(() => {
    let active = true;
    Promise.all([
      getPatientDetail(patient.id),
      getPatientChatHistory(patient.id).catch(() => ({ messages: [] })),
      getPatientDocuments(patient.id).catch(() => ({ documents: [] }))
    ]).then(([detailData, chatData, docsData]) => {
      if (active) {
        setTasks(detailData.tasks || []);
        setEscalations(detailData.escalations || []);
        setChatMessages(chatData.messages || []);
        setDocuments(docsData.documents || []);
        setLoading(false);
      }
    }).catch(err => {
      console.error('Failed to fetch patient data', err);
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [patient.id]);

  const completed = tasks.filter(t => t.status === 'completed').length;
  const total = tasks.length || 1;
  const overdue = tasks.filter(t => t.status === 'overdue').length;
  const progress = Math.round((completed / total) * 100);

  const generateComplianceData = () => {
    const data = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = 9; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = d.toLocaleDateString('en-GB', { month: 'short', day: 'numeric' });
      
      const completedOnThisDay = tasks.filter(t => {
        const c = t.completed_at || t.completedAt;
        if (!c) return false;
        const cDate = new Date(c);
        return cDate.getDate() === d.getDate() && cDate.getMonth() === d.getMonth();
      }).length;

      const baseValue = progress || 50;
      data.push({ date: dateStr, value: Math.min(100, baseValue - (i * 2) + (completedOnThisDay * 5)) });
    }
    return data;
  };
  const complianceData = generateComplianceData();

  const generateActivityFeed = () => {
    const feed: Array<{ event: string; time: Date; type: string }> = [];
    tasks.forEach(t => {
      if (t.status === 'completed') {
        const time = t.completed_at || t.completedAt;
        feed.push({ event: `Completed ${t.title}`, time: new Date(time || Date.now()), type: 'complete' });
      } else if (t.status === 'overdue') {
        feed.push({ event: `Missed ${t.title} (overdue)`, time: new Date(t.created_at || Date.now()), type: 'overdue' });
      }
    });
    documents.forEach(d => feed.push({ event: `Uploaded ${d.name || d.type}`, time: new Date(d.uploaded_at), type: 'upload' }));
    escalations.forEach(e => feed.push({ event: e.message || `Escalation: ${e.type}`, time: new Date(e.created_at), type: 'escalation' }));
    
    feed.sort((a, b) => b.time.getTime() - a.time.getTime());
    return feed.slice(0, 8).map(f => ({ event: f.event, time: getTimeAgo(f.time), type: f.type }));
  };
  const activityFeed = generateActivityFeed();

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
              <p className="text-[12px] text-[#94A3B8] mt-0.5">Patient since {patientSince}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {escalations.filter(e => !e.acknowledged).length > 0 && (
              <Button variant="danger" size="sm" icon={<AlertTriangle size={14} />}>
                View Escalations ({escalations.filter(e => !e.acknowledged).length})
              </Button>
            )}
            <Button 
              variant="primary" 
              size="sm" 
              icon={<FileText size={14} />}
              onClick={handleGenerateSummary}
              loading={summaryLoading}
              disabled={loading}
            >
              Generate Pre-Visit Summary
            </Button>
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
                {tasks.slice(0, 5).map(task => (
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
                {tasks.length === 0 && !loading && (
                  <p className="text-[13px] text-[#64748B]">No active tasks.</p>
                )}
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
                    {activityFeed.length > 0 ? activityFeed.map((event, i) => (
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
                    )) : (
                      <p className="text-[12px] text-[#94A3B8] ml-6">No recent activity.</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Next appointment */}
              <div className="bg-[#EFF6FF] border border-[#1B4FD8]/20 rounded-[14px] p-4">
                <p className="text-[11px] font-semibold text-[#1B4FD8] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Clock size={12} /> NEXT APPOINTMENT
                </p>
                <p className="text-[16px] font-bold text-[#0F1D3C]">{nextAppointmentDate}</p>
                <p className="text-[13px] text-[#64748B] mb-3">Tomorrow · 09:00 AM</p>
                <Button 
                  variant="primary" 
                  fullWidth 
                  size="sm" 
                  icon={<FileText size={13} />}
                  onClick={handleGenerateSummary}
                  loading={summaryLoading}
                  disabled={loading}
                >
                  Generate Pre-Visit Summary
                </Button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'plan' && (
          <div className="p-6">
            <div className="space-y-2">
              {tasks.map(task => (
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
              {tasks.length === 0 && !loading && (
                <p className="text-[14px] text-[#64748B] text-center mt-8">No tasks in plan.</p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'chat' && (
          <div className="p-6">
            {chatMessages.length > 0 ? (
              <div className="space-y-4 max-w-3xl">
                {chatMessages.slice().reverse().map(msg => (
                  <div key={msg.id} className={cn("p-4 rounded-[12px] max-w-[80%]", msg.role === 'user' ? "bg-white border border-[#E2E8F0] ml-auto" : msg.role === 'emergency' ? "bg-red-50 border border-red-200 text-red-800" : "bg-[#EFF6FF] border border-[#1B4FD8]/20 mr-auto")}>
                    <p className="text-[12px] font-semibold mb-1 opacity-70">
                      {msg.role === 'user' ? patient.name : msg.role === 'emergency' ? 'Emergency Alert' : 'CareRelay AI'}
                    </p>
                    <p className="text-[14px]">{msg.content}</p>
                    <p className="text-[10px] mt-2 opacity-50">{new Date(msg.created_at).toLocaleString('en-GB')}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white border border-[#E2E8F0] rounded-[14px] p-6 shadow-sm text-center py-16">
                <p className="text-[#94A3B8] text-[14px]">No chat history available for this patient.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'documents' && (
          <div className="p-6">
            {documents.length > 0 ? (
              <div className="grid grid-cols-2 gap-4">
                {documents.map(doc => (
                  <div key={doc.id} className="bg-white border border-[#E2E8F0] rounded-[12px] p-4 shadow-sm flex items-start gap-4">
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-[#F1F5F9]">
                      <FileText size={20} className="text-[#64748B]" />
                    </div>
                    <div className="flex-1">
                      <p className="text-[14px] font-semibold text-[#0F1D3C]">{doc.name || doc.type}</p>
                      <p className="text-[12px] text-[#64748B] mb-2">Uploaded {new Date(doc.uploaded_at).toLocaleDateString('en-GB')}</p>
                      <StatusPill status={doc.status === 'processing' ? 'pending' : 'completed'} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white border border-[#E2E8F0] rounded-[14px] p-6 shadow-sm text-center py-16">
                <p className="text-[#94A3B8] text-[14px]">No documents uploaded by this patient yet.</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Pre-Visit Summary Modal */}
      {showSummaryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-[#0F1D3C]/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-[20px] shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#EFF6FF] flex items-center justify-center text-[#1B4FD8]">
                  <FileText size={20} />
                </div>
                <div>
                  <h2 className="text-[18px] font-bold text-[#0F1D3C]">Pre-Visit Briefing</h2>
                  <p className="text-[13px] text-[#64748B]">Generated by CareRelay AI for {patient.name}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {summary && !summaryLoading && (
                  <Button variant="secondary" size="sm" onClick={() => window.print()}>
                    Print / Export
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={() => setShowSummaryModal(false)}>Close</Button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-8">
              {summaryLoading ? (
                <div className="flex flex-col items-center justify-center py-20">
                  <div className="w-12 h-12 border-4 border-[#EFF6FF] border-t-[#1B4FD8] rounded-full animate-spin mb-4" />
                  <h3 className="text-[16px] font-semibold text-[#0F1D3C]">Analyzing Patient History...</h3>
                  <p className="text-[14px] text-[#64748B] mt-1 text-center max-w-md">
                    CareRelay AI is reviewing tasks, past visits, and escalations to build your briefing.
                  </p>
                </div>
              ) : summaryError ? (
                <div className="bg-red-50 text-red-700 p-4 rounded-[12px] flex items-center gap-3">
                  <AlertTriangle size={20} />
                  <p>{summaryError}</p>
                </div>
              ) : summary ? (
                <div className="space-y-8 print:space-y-6 max-w-2xl mx-auto">
                  
                  {/* Stats Grid */}
                  <div className="grid grid-cols-4 gap-4">
                    <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-4 rounded-[12px]">
                      <p className="text-[11px] font-semibold text-[#64748B] uppercase">Compliance</p>
                      <p className="text-[24px] font-bold text-[#0F1D3C]">{summary.keyMetrics.compliance}%</p>
                    </div>
                    <div className="bg-[#F0FDF4] border border-[#86EFAC] p-4 rounded-[12px]">
                      <p className="text-[11px] font-semibold text-[#166534] uppercase">Completed</p>
                      <p className="text-[24px] font-bold text-[#166534]">{summary.keyMetrics.completedTasks}</p>
                    </div>
                    <div className="bg-[#FEF2F2] border border-[#FECACA] p-4 rounded-[12px]">
                      <p className="text-[11px] font-semibold text-[#991B1B] uppercase">Overdue</p>
                      <p className="text-[24px] font-bold text-[#991B1B]">{summary.keyMetrics.overdueTasks}</p>
                    </div>
                    <div className="bg-[#FFFBEB] border border-[#FDE68A] p-4 rounded-[12px]">
                      <p className="text-[11px] font-semibold text-[#B45309] uppercase">Escalations</p>
                      <p className="text-[24px] font-bold text-[#B45309]">{summary.keyMetrics.totalEscalations}</p>
                    </div>
                  </div>

                  {/* Chief Complaint */}
                  <section>
                    <h3 className="text-[14px] font-bold text-[#0F1D3C] uppercase tracking-wider mb-2 border-b border-[#E2E8F0] pb-2">Context & Chief Complaint</h3>
                    <p className="text-[15px] text-[#334155] leading-relaxed">{summary.chiefComplaint}</p>
                  </section>

                  {/* Compliance Summary */}
                  <section>
                    <h3 className="text-[14px] font-bold text-[#0F1D3C] uppercase tracking-wider mb-2 border-b border-[#E2E8F0] pb-2">Compliance Review</h3>
                    <p className="text-[15px] text-[#334155] leading-relaxed mb-3">{summary.complianceSummary}</p>
                    <p className="text-[14px] text-[#64748B]"><span className="font-semibold text-[#0F1D3C]">Medications:</span> {summary.medicationReview}</p>
                  </section>

                  {/* Alerts & Escalations */}
                  {(summary.overdueAlerts.length > 0 || summary.recentEscalations.length > 0) && (
                    <section className="bg-[#FEF2F2] border border-[#FECACA] rounded-[12px] p-5">
                      <h3 className="text-[14px] font-bold text-[#991B1B] uppercase tracking-wider mb-3 flex items-center gap-2">
                        <AlertTriangle size={16} /> Needs Immediate Attention
                      </h3>
                      {summary.recentEscalations.length > 0 && (
                        <div className="mb-4">
                          <p className="text-[13px] font-semibold text-[#991B1B] mb-1">Recent Escalations:</p>
                          <ul className="list-disc pl-5 space-y-1">
                            {summary.recentEscalations.map((alert, i) => (
                              <li key={i} className="text-[14px] text-[#991B1B]">{alert}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {summary.overdueAlerts.length > 0 && (
                        <div>
                          <p className="text-[13px] font-semibold text-[#991B1B] mb-1">Overdue Important Tasks:</p>
                          <ul className="list-disc pl-5 space-y-1">
                            {summary.overdueAlerts.map((alert, i) => (
                              <li key={i} className="text-[14px] text-[#991B1B]">{alert}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </section>
                  )}

                  {/* Agenda */}
                  <section>
                    <h3 className="text-[14px] font-bold text-[#0F1D3C] uppercase tracking-wider mb-3 border-b border-[#E2E8F0] pb-2">Suggested Visit Agenda</h3>
                    <ul className="space-y-3">
                      {summary.suggestedAgendaItems.map((item, i) => (
                        <li key={i} className="flex items-start gap-3">
                          <span className="flex-shrink-0 w-6 h-6 rounded-full bg-[#EFF6FF] text-[#1B4FD8] text-[12px] font-bold flex items-center justify-center mt-0.5">
                            {i + 1}
                          </span>
                          <span className="text-[15px] text-[#334155] pt-0.5">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>

                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
