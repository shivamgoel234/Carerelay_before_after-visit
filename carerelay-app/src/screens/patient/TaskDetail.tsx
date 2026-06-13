import React, { useState } from 'react';
import { ChevronLeft, Eye, CheckCircle2, MessageCircle, Sparkles, Clock, Mic, RotateCcw } from 'lucide-react';
import { Task, Visit } from '../../types';
import { CATEGORY_CONFIG } from '../../constants/ui';
import { CategoryChip, PriorityBadge, StatusPill } from '../../components/shared/Badge';
import { Button } from '../../components/shared/Button';
import { BottomSheet } from '../../components/shared/Modal';
import { Avatar } from '../../components/shared/Avatar';
import { completeTask, blockTask } from '../../lib/api';

interface TaskDetailProps {
  task: Task;
  visit?: Visit | null;
  onBack: () => void;
  onTaskPersisted: (taskId: string, status: Task['status'], patch?: Partial<Task>) => void;
  onAskAboutThis?: (taskTitle: string) => void;
}

export const TaskDetail: React.FC<TaskDetailProps> = ({ task, visit, onBack, onTaskPersisted, onAskAboutThis }) => {
  const [showCompleteSheet, setShowCompleteSheet] = useState(false);
  const [showCantDoSheet, setShowCantDoSheet] = useState(false);
  const [completionNote, setCompletionNote] = useState('');
  const [cantDoReason, setCantDoReason] = useState('');
  const [isCompleted, setIsCompleted] = useState(task.status === 'completed');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const catConfig = CATEGORY_CONFIG[task.category];
  const doctorName = visit?.doctor || 'your doctor';
  const visitDate = visit?.date || 'your approved visit';
  const doctorInitials = doctorName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'DR';

  const handleConfirmComplete = async () => {
    try {
      setIsSubmitting(true);
      await completeTask(task.id, completionNote);
      setIsCompleted(true);
      setShowCompleteSheet(false);
      onTaskPersisted(task.id, 'completed');
    } catch (err) {
      console.error('Failed to complete task:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmCantDo = async () => {
    try {
      if (!cantDoReason) return;
      setIsSubmitting(true);
      await blockTask(task.id, cantDoReason);
      setShowCantDoSheet(false);
      onTaskPersisted(task.id, 'blocked', { blockedReason: cantDoReason });
    } catch (err) {
      console.error('Failed to block task:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const cantDoReasons = [
    'Appointment not available yet',
    "Couldn't get to pharmacy / lab",
    'Side effects from medication',
    'Feeling unwell',
    'Other',
  ];

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Nav header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#F1F5F9] bg-white">
        <button onClick={onBack} className="flex items-center gap-1 text-[#1B4FD8] font-medium text-[14px] hover:opacity-80 transition-opacity">
          <ChevronLeft size={18} />
          Tasks
        </button>
        <div />
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto pb-40">
        {/* Hero section */}
        <div className="px-5 pt-5 pb-4" style={{ backgroundColor: catConfig.color + '12', borderBottom: `1px solid ${catConfig.color}30` }}>
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <CategoryChip category={task.category} size="md" />
            <PriorityBadge priority={task.priority} showPulse={task.priority === 'P0'} size="md" />
          </div>
          <h1 className="text-[22px] font-bold text-[#0F1D3C] leading-snug mb-3">{task.title}</h1>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[12px] font-semibold text-[#2563EB] bg-[#EFF6FF] px-2.5 py-1 rounded-full flex items-center gap-1">
              <Clock size={11} /> Due {task.dueDate}
            </span>
            {task.recurring && (
              <span className="text-[11px] text-[#94A3B8] flex items-center gap-1 bg-[#F8FAFC] px-2 py-0.5 rounded-full border border-[#E2E8F0]">
                <RotateCcw size={9} /> {task.recurringFrequency}
              </span>
            )}
            <StatusPill status={isCompleted ? 'completed' : task.status} />
          </div>
        </div>

        {/* Why This Matters */}
        <Section icon={<Eye size={15} className="text-[#1B4FD8]" />} title="WHY THIS MATTERS">
          <div className="bg-[#EFF6FF] rounded-[10px] p-4">
            <p className="text-[14px] text-[#1E2B4A] leading-relaxed">{task.whyItMatters}</p>
          </div>
        </Section>

        {/* How To Do This */}
        <Section icon={<CheckCircle2 size={15} className="text-[#1B4FD8]" />} title="HOW TO DO THIS">
          <div className="space-y-3">
            {task.howTo.map((step, i) => (
              <div key={`step-${i}-${step.slice(0, 20)}`} className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-[#1B4FD8] text-white text-[11px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                  {i + 1}
                </div>
                <p className="text-[14px] text-[#0F1D3C] leading-relaxed">{step}</p>
              </div>
            ))}
          </div>
        </Section>

        {/* Doctor's Note */}
        {task.doctorNote && (
          <Section icon={<Sparkles size={15} className="text-[#1B4FD8]" />} title="YOUR DOCTOR'S NOTE">
            <div className="bg-white border border-[#E2E8F0] border-l-[3px] border-l-[#1B4FD8] rounded-[10px] p-4">
              <div className="flex items-center gap-2 mb-2">
                <Avatar initials={doctorInitials} size={28} />
                <div>
                  <p className="text-[13px] font-semibold text-[#0F1D3C]">{doctorName}</p>
                  <p className="text-[11px] text-[#64748B]">Personal note for you</p>
                </div>
              </div>
              <p className="text-[14px] italic text-[#1E2B4A] leading-relaxed">"{task.doctorNote}"</p>
            </div>
          </Section>
        )}

        {/* From Your Visit */}
        {task.sourceQuote && (
          <Section icon={<Mic size={15} className="text-[#1B4FD8]" />} title="FROM YOUR VISIT">
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] p-4">
              <p className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <span className="text-[#1B4FD8] text-[16px]">"</span>
                Your doctor said:
              </p>
              <p className="text-[14px] italic text-[#1E2B4A] leading-relaxed mb-2">
                "{task.sourceQuote}"
              </p>
              <div className="flex items-center gap-2 mt-2 pt-2 border-t border-[#E2E8F0]">
                <span className="text-[11px] text-[#64748B]">
                  Visit with {doctorName} - {visitDate} -{' '}
                  <button className="text-[#1B4FD8] underline underline-offset-2">
                    {task.sourceTimestamp} into recording
                  </button>
                </span>
              </div>
            </div>
          </Section>
        )}
      </div>

      {/* Fixed bottom action panel */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-[#E2E8F0] shadow-[0_-4px_12px_rgba(0,0,0,0.06)] px-5 py-4 pb-8 z-20" style={{ maxWidth: 480, margin: '0 auto' }}>
        {!isCompleted ? (
          <>
            <Button
              variant="success"
              fullWidth
              size="lg"
              icon={<CheckCircle2 size={18} />}
              className="mb-3"
              type="button"
              data-testid={`patient-task-detail-complete-${task.id}`}
              onClick={() => setShowCompleteSheet(true)}
            >
              Mark as Complete
            </Button>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                fullWidth
                type="button"
                data-testid={`patient-task-detail-block-${task.id}`}
                onClick={() => setShowCantDoSheet(true)}
                className="text-[#64748B] hover:bg-[#F1F5F9]"
              >
                Can't Do Today
              </Button>
              <Button
                variant="ghost"
                fullWidth
                icon={<MessageCircle size={15} />}
                className="text-[#1B4FD8]"
                type="button"
                data-testid={`patient-task-detail-ask-${task.id}`}
                onClick={() => {
                  if (onAskAboutThis) {
                    onAskAboutThis(task.title);
                  }
                }}
              >
                Ask About This
              </Button>
            </div>
          </>
        ) : (
          <div className="flex items-center justify-center gap-2 py-2">
            <CheckCircle2 size={20} className="text-[#0D9488]" />
            <p className="text-[15px] font-semibold text-[#0D9488]">Task Completed!</p>
          </div>
        )}
      </div>

      {/* Complete sheet */}
      <BottomSheet isOpen={showCompleteSheet} onClose={() => setShowCompleteSheet(false)} title="Mark as Complete">
        <div className="p-6">
          <div className="flex items-center justify-center mb-4">
            <div className="w-12 h-12 rounded-full bg-[#DCFCE7] flex items-center justify-center animate-bounce-check">
              <CheckCircle2 size={24} className="text-[#0D9488]" />
            </div>
          </div>
          <textarea
            value={completionNote}
            onChange={e => setCompletionNote(e.target.value)}
            placeholder="Add a note (optional) - e.g., took with food, reading was 120/80..."
            data-testid={`patient-task-completion-note-${task.id}`}
            className="w-full border border-[#E2E8F0] rounded-[10px] p-3 text-[14px] text-[#0F1D3C] resize-none h-20 mb-4 focus:border-[#1B4FD8] outline-none transition-colors"
          />
          <div className="space-y-2">
            <Button variant="success" fullWidth size="lg" type="button" loading={isSubmitting} onClick={handleConfirmComplete} data-testid={`patient-task-confirm-complete-${task.id}`}>
              Confirm Complete
            </Button>
            <Button variant="ghost" fullWidth type="button" onClick={() => setShowCompleteSheet(false)} disabled={isSubmitting} data-testid={`patient-task-cancel-complete-${task.id}`}>
              Cancel
            </Button>
          </div>
        </div>
      </BottomSheet>

      {/* Can't Do sheet */}
      <BottomSheet isOpen={showCantDoSheet} onClose={() => setShowCantDoSheet(false)} title="Can't Do Today">
        <div className="p-6">
          <p className="text-[13px] text-[#64748B] mb-4">What's stopping you? This helps your doctor understand your situation.</p>
          <div className="space-y-2 mb-6">
            {cantDoReasons.map(reason => (
              <label key={reason} className="flex items-center gap-3 p-3 rounded-[10px] border border-[#E2E8F0] cursor-pointer hover:bg-[#F8FAFC] transition-colors">
                <input
                  type="radio"
                  name="reason"
                  value={reason}
                  checked={cantDoReason === reason}
                  onChange={() => setCantDoReason(reason)}
                  className="accent-[#1B4FD8]"
                />
                <span className="text-[14px] text-[#0F1D3C]">{reason}</span>
              </label>
            ))}
          </div>
          {(task.priority === 'P0' || task.priority === 'P1') ? (
            <div className="flex items-center gap-2 mb-4 p-3 bg-[#FFFBEB] rounded-[10px] border border-[#FDE68A]">
              <span className="text-[12px] text-[#92400E]">Your doctor will be notified (high priority task)</span>
            </div>
          ) : null}
          <div className="space-y-2">
            <Button variant="secondary" fullWidth size="lg" type="button" loading={isSubmitting} onClick={handleConfirmCantDo} disabled={!cantDoReason} data-testid={`patient-task-confirm-block-${task.id}`}>
              Confirm
            </Button>
            <Button variant="ghost" fullWidth type="button" onClick={() => setShowCantDoSheet(false)} disabled={isSubmitting} data-testid={`patient-task-cancel-block-${task.id}`}>
              Cancel
            </Button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
};

const Section: React.FC<{ icon: React.ReactNode; title: string; children: React.ReactNode }> = ({ icon, title, children }) => (
  <div className="px-5 py-4 border-b border-[#F1F5F9]">
    <div className="flex items-center gap-2 mb-3">
      {icon}
      <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">{title}</span>
    </div>
    {children}
  </div>
);
