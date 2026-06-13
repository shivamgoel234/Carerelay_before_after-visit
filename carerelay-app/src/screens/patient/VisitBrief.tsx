import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  FileText,
  FlaskConical,
  ListChecks,
  Loader2,
  MessageSquareText,
  Mic2,
  Pill,
  RefreshCw,
  Stethoscope,
} from 'lucide-react';
import { Visit } from '../../types';
import { BottomSheet } from '../../components/shared/Modal';
import { Avatar } from '../../components/shared/Avatar';
import { getPatientVisitAudioUrl } from '../../lib/api';

interface VisitBriefProps {
  visit?: Visit;
}

export const VisitBrief: React.FC<VisitBriefProps> = ({ visit }) => {
  const [selectedTerm, setSelectedTerm] = useState<{ term: string; explanation: string } | null>(null);
  const [expandedTest, setExpandedTest] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | undefined>(visit?.audioUrl);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  useEffect(() => {
    setAudioUrl(visit?.audioUrl);
    setAudioError(null);
  }, [visit?.id, visit?.audioUrl]);

  const refreshAudioUrl = async () => {
    if (!visit?.id) return;
    try {
      setAudioLoading(true);
      setAudioError(null);
      const data = await getPatientVisitAudioUrl(visit.id);
      setAudioUrl(data.url);
    } catch (err) {
      console.error('Could not load visit recording:', err);
      setAudioError('Recording is not available right now.');
    } finally {
      setAudioLoading(false);
    }
  };

  if (!visit) {
    return (
      <div className="flex flex-col h-full bg-[#F8FAFC]">
        <div className="px-4 pt-5 pb-3 bg-white border-b border-[#F1F5F9]">
          <h1 className="text-[22px] font-bold text-[#0F1D3C]">Your Visit</h1>
          <p className="text-[13px] text-[#64748B] mt-0.5">Consultation recap and plan</p>
        </div>
        <div className="flex-1 flex items-center justify-center px-8 text-center">
          <div>
            <div className="w-16 h-16 rounded-full bg-[#EFF6FF] flex items-center justify-center mx-auto mb-4">
              <FileText size={28} className="text-[#1B4FD8]" />
            </div>
            <p className="text-[17px] font-bold text-[#0F1D3C]">No approved visit yet</p>
            <p className="text-[13px] text-[#64748B] mt-2 leading-relaxed">
              Once your doctor approves a visit plan, the summary, recording, conversation, and next steps will appear here.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const highlights = visit.summaryHighlights?.length
    ? visit.summaryHighlights
    : [visit.summary || 'No summary available for this visit.'];
  const conversation = visit.conversation?.length
    ? visit.conversation
    : buildConversationFallback(visit.transcript ?? '');
  const durationLabel = !visit.duration || visit.duration === '0 minutes' || visit.duration === 'Unknown duration'
    ? 'Duration unavailable'
    : visit.duration;

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC]">
      <div className="px-4 pt-5 pb-3 bg-white border-b border-[#F1F5F9]">
        <h1 className="text-[22px] font-bold text-[#0F1D3C]">Your Visit</h1>
        <p className="text-[13px] text-[#64748B] mt-0.5">Consultation recap and plan</p>
      </div>

      <div className="flex-1 overflow-y-auto pb-24">
        <div
          className="mx-4 mt-4 mb-4 rounded-[18px] overflow-hidden shadow-[0_8px_28px_rgba(27,79,216,0.18)]"
          style={{ background: 'linear-gradient(135deg, #0F1D3C 0%, #1B4FD8 100%)' }}
        >
          <div className="p-5">
            <div className="flex items-center gap-3 mb-3">
              <Avatar initials={visit.doctor?.slice(0, 2).toUpperCase() || 'DR'} size={44} />
              <div>
                <p className="text-white font-bold text-[16px]">{visit.doctor || 'Your Doctor'}</p>
                <p className="text-[#BFDBFE] text-[13px]">{visit.specialty || 'Internal Medicine'} · {visit.date || '-'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 mb-4">
              <span className="bg-white/20 text-white text-[11px] font-medium px-2.5 py-1 rounded-full">{durationLabel}</span>
              <span className="bg-[#DCFCE7]/30 text-[#BBF7D0] text-[11px] font-medium px-2.5 py-1 rounded-full">Active Plan</span>
            </div>

            <div className="bg-white/10 rounded-[12px] p-4" data-saathi-target="visit_audio_player">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center flex-shrink-0">
                  <Mic2 size={17} className="text-[#1B4FD8]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white text-[13px] font-semibold mb-2">Conversation recording</p>
                  {audioUrl ? (
                    <audio
                      controls
                      src={audioUrl}
                      className="w-full h-9"
                      onError={() => setAudioError('Recording link expired. Refresh the recording link.')}
                    />
                  ) : visit.hasRecording ? (
                    <button
                      onClick={refreshAudioUrl}
                      disabled={audioLoading}
                      className="inline-flex items-center gap-2 rounded-[9px] bg-white px-3 py-2 text-[13px] font-semibold text-[#1B4FD8]"
                    >
                      {audioLoading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                      Load recording
                    </button>
                  ) : (
                    <p className="text-[12px] text-white/70">No recording is attached to this visit.</p>
                  )}
                  {audioError && (
                    <div className="flex items-center justify-between gap-2 mt-2">
                      <p className="text-[12px] text-[#FDE68A]">{audioError}</p>
                      <button onClick={refreshAudioUrl} className="text-[12px] font-semibold text-white underline">
                        Refresh
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <section className="mx-4 mb-4 bg-white border border-[#E2E8F0] rounded-[14px] p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <FileText size={16} className="text-[#1B4FD8]" />
            <p className="text-[15px] font-bold text-[#0F1D3C]">Detailed visit summary</p>
          </div>
          <div className="space-y-3">
            {highlights.map((item, index) => (
              <p key={`${item}-${index}`} className="text-[14px] text-[#1E2B4A] leading-relaxed">
                {item}
              </p>
            ))}
          </div>
        </section>

        {visit.nextSteps && visit.nextSteps.length > 0 && (
          <section className="mx-4 mb-4 bg-white border border-[#E2E8F0] rounded-[14px] p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <ListChecks size={16} className="text-[#0D9488]" />
              <p className="text-[15px] font-bold text-[#0F1D3C]">Next steps from this visit</p>
            </div>
            <div className="space-y-2">
              {visit.nextSteps.map(step => (
                <div key={step.id} className="flex items-start justify-between gap-3 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2.5">
                  <p className="text-[13px] font-semibold text-[#0F1D3C] leading-snug">{step.title}</p>
                  <span className="text-[11px] font-semibold text-[#1B4FD8] bg-[#EFF6FF] px-2 py-0.5 rounded-full whitespace-nowrap">
                    {step.dueDate}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="mx-4 mb-4 bg-white border border-[#E2E8F0] rounded-[14px] p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <MessageSquareText size={16} className="text-[#1B4FD8]" />
            <p className="text-[15px] font-bold text-[#0F1D3C]">Conversation</p>
          </div>
          {conversation.length > 0 ? (
            <div className="space-y-2.5">
              {conversation.slice(0, 12).map((turn, index) => (
                <div key={`${turn.speaker}-${index}`} className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5">
                  <p className="text-[11px] font-bold text-[#64748B] mb-1">{turn.speaker}</p>
                  <p className="text-[13px] text-[#1E2B4A] leading-relaxed">{turn.content}</p>
                </div>
              ))}
              {conversation.length > 12 && (
                <p className="text-[12px] text-[#64748B] pt-1">
                  Showing the first {12} conversation entries. Open the recording to review the full discussion.
                </p>
              )}
            </div>
          ) : (
            <p className="text-[13px] text-[#64748B]">Transcript will appear here after the doctor records and approves a visit.</p>
          )}
        </section>

        <VisitSection title="Diagnoses Discussed" Icon={Stethoscope} iconColor="#1B4FD8">
          {(visit.diagnoses || []).length === 0 ? (
            <EmptyLine text="No diagnoses were saved for this visit." />
          ) : (
            visit.diagnoses.map((d, index) => (
              <div key={`${d.term}-${index}`} className="bg-white border border-[#E2E8F0] rounded-[12px] p-4 mb-2 shadow-sm">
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
              </div>
            ))
          )}
        </VisitSection>

        <VisitSection title="Medications" Icon={Pill} iconColor="#8B5CF6">
          {(visit.medications || []).length === 0 ? (
            <EmptyLine text="No medication changes were saved for this visit." />
          ) : (
            visit.medications.map((med, index) => (
              <div key={`${med.name}-${med.dose}-${index}`} className="bg-white border border-[#E2E8F0] rounded-[12px] p-4 mb-2 flex items-center gap-3 shadow-sm">
                <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 bg-[#F5F3FF]">
                  <Pill size={18} className="text-[#8B5CF6]" />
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
            ))
          )}
        </VisitSection>

        <VisitSection title="Tests Ordered" Icon={FlaskConical} iconColor="#0891B2">
          {(visit.tests || []).length === 0 ? (
            <EmptyLine text="No tests were saved for this visit." />
          ) : (
            visit.tests.map((test, index) => (
              <div key={`${test.name}-${index}`}>
                <div
                  className="bg-white border border-[#E2E8F0] rounded-[12px] p-4 mb-2 flex items-center gap-3 cursor-pointer hover:border-[#0891B2] transition-colors shadow-sm"
                  onClick={() => setExpandedTest(expandedTest === test.name ? null : test.name)}
                >
                  <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 bg-[#ECFEFF]">
                    <FlaskConical size={16} className="text-[#0891B2]" />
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
            ))
          )}
        </VisitSection>
      </div>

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

const VisitSection: React.FC<{
  title: string;
  Icon: React.ComponentType<{ size?: number; className?: string; style?: React.CSSProperties }>;
  iconColor: string;
  children: React.ReactNode;
}> = ({ title, Icon, iconColor, children }) => (
  <section className="mx-4 mb-4">
    <div className="flex items-center gap-2 mb-3">
      <Icon size={16} style={{ color: iconColor }} />
      <p className="text-[16px] font-semibold text-[#0F1D3C]">{title}</p>
    </div>
    {children}
  </section>
);

const EmptyLine: React.FC<{ text: string }> = ({ text }) => (
  <div className="bg-white border border-[#E2E8F0] rounded-[12px] p-4 shadow-sm">
    <p className="text-[13px] text-[#64748B]">{text}</p>
  </div>
);

function buildConversationFallback(transcript: string) {
  const trimmed = transcript.trim();
  if (!trimmed) return [];
  const sentences = trimmed.split(/(?<=[.!?])\s+/).filter(Boolean);
  const chunks: Array<{ speaker: string; content: string }> = [];
  for (let i = 0; i < sentences.length; i += 3) {
    chunks.push({
      speaker: i === 0 ? 'Conversation' : 'Visit discussion',
      content: sentences.slice(i, i + 3).join(' '),
    });
  }
  return chunks;
}
