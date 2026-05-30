import React, { useState } from 'react';
import { Play, ChevronDown, ChevronUp, BookOpen, Stethoscope, FlaskConical, Pill } from 'lucide-react';
import { Visit } from '../../types';
import { BottomSheet } from '../../components/shared/Modal';
import { Avatar } from '../../components/shared/Avatar';

interface VisitBriefProps {
  visit?: Visit;
}

export const VisitBrief: React.FC<VisitBriefProps> = ({ visit }) => {
  const [selectedTerm, setSelectedTerm] = useState<{ term: string; explanation: string } | null>(null);
  const [expandedTest, setExpandedTest] = useState<string | null>(null);

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC]">
      {/* Top bar */}
      <div className="px-4 pt-5 pb-3 bg-white border-b border-[#F1F5F9]">
        <h1 className="text-[22px] font-bold text-[#0F1D3C]">Your Visit</h1>
        <p className="text-[13px] text-[#64748B] mt-0.5">Consultation recap & plan</p>
      </div>

      <div className="flex-1 overflow-y-auto pb-24">
        {/* Visit Hero Card */}
        <div className="mx-4 mt-4 mb-4 rounded-[20px] overflow-hidden shadow-[0_8px_32px_rgba(27,79,216,0.2)]"
          style={{ background: 'linear-gradient(135deg, #0F1D3C 0%, #1B4FD8 100%)' }}>
          <div className="p-5">
            <div className="flex items-center gap-3 mb-3">
              <Avatar initials={visit?.doctor?.slice(0, 2).toUpperCase() || 'DR'} size={44} />
              <div>
                <p className="text-white font-bold text-[16px]">{visit?.doctor || 'Your Doctor'}</p>
                <p className="text-[#93C5FD] text-[13px]">{visit?.specialty || 'Internal Medicine'} · {visit?.date || '—'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 mb-4">
              <span className="bg-white/20 text-white text-[11px] font-medium px-2.5 py-1 rounded-full">⏱ {visit?.duration || 'N/A'}</span>
              <span className="bg-[#DCFCE7]/30 text-[#86EFAC] text-[11px] font-medium px-2.5 py-1 rounded-full">● Active Plan</span>
            </div>
            {/* Waveform visual */}
            <div className="bg-white/10 rounded-[12px] p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center flex-shrink-0 cursor-pointer hover:scale-105 transition-transform">
                  <Play size={16} className="text-[#1B4FD8] ml-0.5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-end gap-0.5 h-8 mb-1">
                    {[3,5,8,4,6,9,5,7,4,6,8,3,5,7,4,6,9,5,8,4,6,3,7,5,9,4,6,8,5,7].map((h, i) => (
                      <div key={i} className="w-1 rounded-full bg-white opacity-60" style={{ height: `${h * 3}px` }} />
                    ))}
                  </div>
                  <p className="text-white/60 text-[11px] font-mono">0:00 / {visit?.duration || '0:00'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="mx-4 mb-4 bg-white border border-[#E2E8F0] rounded-[14px] p-5 shadow-sm">
          <p className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider mb-3">VISIT SUMMARY</p>
          <p className="text-[14px] text-[#1E2B4A] leading-relaxed">
            {visit?.summary || 'No summary available for this visit.'}
          </p>
        </div>

        {/* Diagnoses */}
        <div className="mx-4 mb-4">
          <div className="flex items-center gap-2 mb-3">
            <Stethoscope size={16} className="text-[#1B4FD8]" />
            <p className="text-[16px] font-semibold text-[#0F1D3C]">Diagnoses Discussed</p>
          </div>
          {(visit?.diagnoses || []).map((d, index) => (
            <div key={`${d.term}-${index}`} className="bg-white border border-[#E2E8F0] border-l-[3px] border-l-[#1B4FD8] rounded-[12px] p-4 mb-2 shadow-sm">
              <div className="flex items-center justify-between mb-1.5">
                <button
                  onClick={() => setSelectedTerm({ term: d.term, explanation: d.explanation })}
                  className="text-[15px] font-semibold text-[#0F1D3C] hover:text-[#1B4FD8] text-left underline decoration-dotted decoration-[#1B4FD8] underline-offset-3 transition-colors"
                >
                  {d.term}
                </button>
                {d.isNew && (
                  <span className="text-[10px] font-semibold text-[#D97706] bg-[#FEF3C7] px-2 py-0.5 rounded-full">NEW</span>
                )}
              </div>
              <p className="text-[13px] text-[#64748B] leading-relaxed">{d.explanation}</p>
              <button
                onClick={() => setSelectedTerm({ term: d.term, explanation: d.explanation })}
                className="text-[12px] text-[#1B4FD8] font-medium mt-2 hover:underline"
              >
                Learn more →
              </button>
            </div>
          ))}
        </div>

        {/* Medications */}
        <div className="mx-4 mb-4">
          <div className="flex items-center gap-2 mb-3">
            <Pill size={16} className="text-[#8B5CF6]" />
            <p className="text-[16px] font-semibold text-[#0F1D3C]">Medications</p>
          </div>
          {(visit?.medications || []).map((med, index) => (
            <div key={`${med.name}-${med.dose}-${index}`} className="bg-white border border-[#E2E8F0] rounded-[12px] p-4 mb-2 flex items-center gap-3 shadow-sm">
              <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: '#F5F3FF' }}>
                <span className="text-lg">💊</span>
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-0.5">
                  <p className="text-[15px] font-semibold text-[#0F1D3C]">{med.name} {med.dose}</p>
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${med.isNew ? 'bg-[#DCFCE7] text-[#059669]' : 'bg-[#F1F5F9] text-[#64748B]'}`}>
                    {med.isNew ? 'NEW' : 'EXISTING'}
                  </span>
                </div>
                <p className="text-[13px] text-[#64748B]">{med.frequency}</p>
                {med.note && <p className="text-[12px] text-[#94A3B8] mt-0.5 italic">{med.note}</p>}
              </div>
            </div>
          ))}
        </div>

        {/* Tests Ordered */}
        <div className="mx-4 mb-4">
          <div className="flex items-center gap-2 mb-3">
            <FlaskConical size={16} className="text-[#0891B2]" />
            <p className="text-[16px] font-semibold text-[#0F1D3C]">Tests Ordered</p>
          </div>
          {(visit?.tests || []).map((test, index) => (
            <div key={`${test.name}-${index}`}>
              <div
                className="bg-white border border-[#E2E8F0] rounded-[12px] p-4 mb-2 flex items-center gap-3 cursor-pointer hover:border-[#0891B2] transition-colors shadow-sm"
                onClick={() => setExpandedTest(expandedTest === test.name ? null : test.name)}
              >
                <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: '#ECFEFF' }}>
                  <span className="text-base">🧪</span>
                </div>
                <div className="flex-1">
                  <p className="text-[14px] font-semibold text-[#0F1D3C]">{test.name}</p>
                </div>
                <span className="text-[11px] font-medium text-[#0891B2] bg-[#ECFEFF] px-2 py-0.5 rounded-full">{test.dueWindow}</span>
                {expandedTest === test.name ? <ChevronUp size={14} className="text-[#94A3B8]" /> : <ChevronDown size={14} className="text-[#94A3B8]" />}
              </div>
              {expandedTest === test.name && (
                <div className="mx-2 -mt-1 mb-2 px-4 py-3 bg-[#ECFEFF] rounded-b-[10px] border border-t-0 border-[#A5F3FC]">
                  <p className="text-[13px] text-[#155E75]">{test.explanation}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Term explanation sheet */}
      {selectedTerm && (
        <BottomSheet isOpen={!!selectedTerm} onClose={() => setSelectedTerm(null)}>
          <div className="p-6">
            <h2 className="text-[22px] font-bold text-[#0F1D3C] mb-1">{selectedTerm.term}</h2>
            <div className="w-12 h-0.5 bg-[#1B4FD8] rounded-full mb-4" />
            <p className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <BookOpen size={12} /> What it means
            </p>
            <p className="text-[15px] text-[#1E2B4A] leading-relaxed mb-6">{selectedTerm.explanation}</p>
            <button
              onClick={() => setSelectedTerm(null)}
              className="w-full bg-[#1B4FD8] text-white font-semibold text-[14px] py-3.5 rounded-[10px] hover:bg-[#1744C0] transition-colors"
            >
              Got it
            </button>
          </div>
        </BottomSheet>
      )}
    </div>
  );
};
