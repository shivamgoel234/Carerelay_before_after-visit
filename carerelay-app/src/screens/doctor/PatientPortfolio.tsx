import React, { useState } from 'react';
import { Search, TrendingUp, AlertTriangle, ChevronUp, ChevronDown, MoreVertical, Calendar } from 'lucide-react';
import { Avatar } from '../../components/shared/Avatar';
import { LinearProgress } from '../../components/shared/ProgressRing';
import { cn } from '../../utils/cn';
import type { DoctorPatientRecord, RiskLevel } from '../../lib/api';



interface PatientPortfolioProps {
  onSelectPatient: (patient: DoctorPatientRecord) => void;
  patients: DoctorPatientRecord[];
}

type SortKey = 'name' | 'risk' | 'overdue' | 'lastActivity';
type SortDir = 'asc' | 'desc';
type DisplayRisk = {
  level: RiskLevel;
  score: number | null;
  sortScore: number;
  source: 'computed' | 'profile';
};

const profileRiskSortScore: Record<DoctorPatientRecord['risk_level'], number> = {
  low: 14,
  medium: 36,
  high: 62,
};

export const PatientPortfolio: React.FC<PatientPortfolioProps> = ({ onSelectPatient, patients = [] }) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'attention' | 'escalated'>('all');
  const [sortKey, setSortKey] = useState<SortKey>('risk');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const computedRisk = (patient: DoctorPatientRecord): DisplayRisk => {
    if (patient.riskRadar) {
      return {
        level: patient.riskRadar.level,
        score: patient.riskRadar.score,
        sortScore: patient.riskRadar.score,
        source: 'computed',
      };
    }

    const profileLevel = patient.risk_level ?? 'low';
    return {
      level: profileLevel,
      score: null,
      sortScore: profileRiskSortScore[profileLevel],
      source: 'profile',
    };
  };

  const filtered = patients
    .filter(p => p.name.toLowerCase().includes(search.toLowerCase()))
    .filter(p => {
      const risk = computedRisk(p);
      if (filter === 'attention') return p.stats?.overdue > 0 || risk.sortScore >= 50;
      if (filter === 'escalated') return risk.level === 'critical' || risk.level === 'high';
      return true;
    })
    .sort((a, b) => {
      if (sortKey === 'risk') {
        const diff = computedRisk(a).sortScore - computedRisk(b).sortScore;
        return sortDir === 'asc' ? diff : -diff;
      }
      if (sortKey === 'overdue') {
        const diff = (a.stats?.overdue || 0) - (b.stats?.overdue || 0);
        return sortDir === 'asc' ? diff : -diff;
      }
      return 0;
    });

  // Compute real stats from actual patients data
  const totalPatients = patients.length;
  const avgCompliance = totalPatients > 0
    ? Math.round(
        patients.reduce((sum, p) => {
          const stats = p.stats ?? { completed: 0, total: 0 };
          return sum + (stats.total > 0 ? (stats.completed / stats.total) * 100 : 0);
        }, 0) / totalPatients
      )
    : 0;
  const criticalOverdue = patients.reduce((sum, p) => sum + (p.stats?.overdue ?? 0), 0);
  const highRiskCount = patients.filter(p => {
    const risk = computedRisk(p);
    return risk.level === 'critical' || risk.level === 'high';
  }).length;

  const summaryStats = [
    { label: 'Avg Compliance', value: `${avgCompliance}%`, Icon: TrendingUp, color: '#059669' },
    { label: 'Overdue Tasks', value: String(criticalOverdue), Icon: AlertTriangle, color: '#DC2626' },
    { label: 'High Risk', value: String(highRiskCount), Icon: AlertTriangle, color: '#D97706' },
    { label: 'Total Patients', value: String(totalPatients), Icon: Calendar, color: '#1B4FD8' },
  ];

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-[#F8FAFC]">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-[24px] font-bold text-[#0F1D3C]">Patients</h1>
          <p className="text-[14px] text-[#64748B] mt-0.5">
            {patients.length} active patients ·{' '}
            <span className="text-[#DC2626] font-medium">
              {patients.filter(p => (p.stats?.overdue ?? 0) > 2 || computedRisk(p).sortScore >= 50).length} need attention
            </span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-white border border-[#E2E8F0] rounded-[10px] px-3 py-2 shadow-sm">
            <Search size={15} className="text-[#94A3B8]" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search patients..."
              className="text-[14px] outline-none text-[#0F1D3C] w-48 placeholder:text-[#94A3B8]"
            />
          </div>
        </div>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {summaryStats.map(s => (
          <div key={s.label} className="bg-white border border-[#E2E8F0] rounded-[10px] p-4 shadow-sm flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: s.color + '18' }}>
              <s.Icon size={16} style={{ color: s.color }} />
            </div>
            <div>
              <p className="text-[24px] font-bold leading-none" style={{ color: s.color === '#DC2626' ? '#DC2626' : '#0F1D3C' }}>{s.value}</p>
              <p className="text-[11px] text-[#64748B] mt-0.5">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-4">
        {[
          { id: 'all', label: 'All Patients' },
          { id: 'attention', label: 'Needs Attention' },
          { id: 'escalated', label: 'High Risk' },
        ].map(f => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id as 'all' | 'attention' | 'escalated')}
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

      {/* Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-[14px] shadow-sm overflow-hidden">
        {/* Table header */}
        <div className="grid grid-cols-[2fr_1fr_1fr_1fr_80px_1fr_100px_80px] gap-4 px-5 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          {[
            { key: 'name', label: 'Patient' },
            { key: null, label: 'Conditions' },
            { key: null, label: 'Last Visit' },
            { key: null, label: 'Plan Progress' },
            { key: 'overdue', label: 'Overdue' },
            { key: 'lastActivity', label: 'Last Active' },
            { key: 'risk', label: 'Risk' },
            { key: null, label: 'Actions' },
          ].map(h => (
            <button
              key={h.label}
              onClick={() => h.key && handleSort(h.key as SortKey)}
              className={cn(
                'text-[11px] font-semibold uppercase tracking-wider text-left flex items-center gap-1',
                h.key ? 'text-[#1B4FD8] cursor-pointer hover:opacity-80' : 'text-[#94A3B8] cursor-default'
              )}
            >
              {h.label}
              {h.key && sortKey === h.key && (
                sortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />
              )}
            </button>
          ))}
        </div>

        {/* Rows */}
        {filtered.map(patient => {
          const stats = patient.stats || { completed: 0, total: 0, overdue: 0 };
          const progress = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;
          const risk = computedRisk(patient);
          const isHighRisk = risk.level === 'critical' || risk.level === 'high';
          const needsAttention = stats.overdue > 0;
          const isInactive = false; // Mocked for now

          return (
            <div
              key={patient.id}
              onClick={() => onSelectPatient(patient)}
              className={cn(
                'grid grid-cols-[2fr_1fr_1fr_1fr_80px_1fr_100px_80px] gap-4 px-5 py-4 border-b border-[#E2E8F0] cursor-pointer transition-colors items-center',
                isHighRisk ? 'bg-[#FEF2F2] hover:bg-[#FEE2E2]' : needsAttention ? 'bg-[#FFFBEB] hover:bg-[#FEF3C7]' : 'hover:bg-[#F8FAFC]'
              )}
            >
              {/* Patient */}
              <div className="flex items-center gap-2.5">
                <Avatar initials={patient.avatar} size={36} />
                <div>
                  <p className="text-[14px] font-semibold text-[#0F1D3C]">{patient.name}</p>
                  <p className="text-[12px] text-[#64748B]">Age {patient.age}</p>
                </div>
              </div>

              {/* Conditions */}
              <div className="flex flex-wrap gap-1">
                {(patient.conditions || []).slice(0, 2).map((c: string) => (
                  <span key={c} className="text-[10px] font-medium text-[#1E40AF] bg-[#DBEAFE] px-1.5 py-0.5 rounded-full">{c}</span>
                ))}
                {(patient.conditions || []).length > 2 && <span className="text-[10px] text-[#94A3B8]">+{(patient.conditions || []).length - 2}</span>}
              </div>

              {/* Last visit */}
              <div>
                <p className="text-[13px] text-[#0F1D3C]">{patient.last_visit_date || 'No recent visit'}</p>
              </div>

              {/* Progress */}
              <div>
                <LinearProgress progress={progress} color="#1B4FD8" trackColor="#E2E8F0" height={5} className="mb-1" />
                <p className="text-[11px] text-[#64748B]">{stats.completed}/{stats.total} · {progress}%</p>
              </div>

              {/* Overdue */}
              <div>
                {stats.overdue === 0 ? (
                  <span className="text-[12px] font-semibold text-[#059669] bg-[#DCFCE7] px-2 py-1 rounded-full">✓ 0</span>
                ) : stats.overdue <= 2 ? (
                  <span className="text-[12px] font-semibold text-[#D97706] bg-[#FEF3C7] px-2 py-1 rounded-full">{stats.overdue}</span>
                ) : (
                  <span className="text-[12px] font-bold text-[#DC2626] bg-[#FEF2F2] px-2 py-1 rounded-full">{stats.overdue}</span>
                )}
              </div>

              {/* Last active */}
              <p className={cn('text-[13px]', isInactive ? 'text-[#D97706] font-medium' : 'text-[#64748B]')}>
                Active today
              </p>

              {/* Risk */}
              <div className="flex items-center gap-1.5">
                <span
                  className="inline-flex h-2 w-2 rounded-full"
                  style={{ backgroundColor: risk.level === 'critical' || risk.level === 'high' ? '#DC2626' : risk.level === 'medium' ? '#D97706' : '#059669' }}
                />
                <div>
                  <span
                    className={cn(
                      'text-[12px] font-semibold capitalize',
                      risk.level === 'critical' || risk.level === 'high' ? 'text-[#DC2626]' : risk.level === 'medium' ? 'text-[#D97706]' : 'text-[#059669]'
                    )}
                  >
                    {risk.level}
                  </span>
                  <p className="text-[10px] text-[#64748B]">{risk.source === 'computed' ? `${risk.score}/100` : 'Profile'}</p>
                </div>
              </div>

              {/* Actions */}
              <div onClick={e => e.stopPropagation()}>
                <button className="w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] flex items-center justify-center transition-colors">
                  <MoreVertical size={15} className="text-[#64748B]" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
