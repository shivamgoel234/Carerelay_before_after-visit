import React, { useState, useEffect } from 'react';
import { ChevronLeft, Check, X, Edit3, AlertTriangle, Plus, FileText, RotateCcw, Layers, Loader2 } from 'lucide-react';
import { Task } from '../../types';
import { CATEGORY_CONFIG, PRIORITY_CONFIG } from '../../constants/ui';
import { PriorityBadge, CategoryChip, CategoryIcon } from '../../components/shared/Badge';
import { Avatar } from '../../components/shared/Avatar';
import { Button } from '../../components/shared/Button';
import { Modal } from '../../components/shared/Modal';
import { LinearProgress } from '../../components/shared/ProgressRing';
import { cn } from '../../utils/cn';
import {
  addDraftTask,
  applyTemplateToDraft,
  getPendingDrafts,
  getTemplates,
  approvePlan,
  updateDraftTask,
  type PendingDraft,
  type TemplatePackRecord,
} from '../../lib/api';

interface PlanReviewProps {
  draftId: string;
  onBack: () => void;
}

type TaskReviewStatus = 'pending' | 'approved' | 'rejected';

export const PlanReview: React.FC<PlanReviewProps> = ({ draftId, onBack }) => {
  const [draft, setDraft] = useState<PendingDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [taskStatuses, setTaskStatuses] = useState<Record<string, TaskReviewStatus>>({});
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [approvedAll, setApprovedAll] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [templates, setTemplates] = useState<TemplatePackRecord[]>([]);
  const [editForm, setEditForm] = useState<Partial<Task>>({});
  const [addingTask, setAddingTask] = useState(false);
  const [addForm, setAddForm] = useState<Partial<Task>>({ title: '', category: 'education', priority: 'P2', dueDate: 'TBD' });

  useEffect(() => {
    let active = true;
    getPendingDrafts().then(data => {
      if (active) {
        const found = (data.drafts || []).find((draft) => draft.id === draftId);
        setDraft(found || null);
        setLoading(false);
      }
    }).catch(err => {
      console.error('Failed to load draft:', err);
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [draftId]);

  useEffect(() => {
    getTemplates()
      .then((data) => setTemplates(data.templates))
      .catch((err) => console.error('Failed to load templates:', err));
  }, []);

  const handleApprove = (taskId: string) => {
    setTaskStatuses(p => ({ ...p, [taskId]: 'approved' }));
  };

  const handleReject = (taskId: string) => {
    setTaskStatuses(p => ({ ...p, [taskId]: 'rejected' }));
  };

  const handleApproveAll = async () => {
    if (!draft || !draft.tasks.length) return;
    try {
      setIsApproving(true);
      const allTaskIds = draft.tasks.map((task) => task.id);
      await approvePlan(draftId, allTaskIds, [], {});
      const all: Record<string, TaskReviewStatus> = {};
      draft.tasks.forEach((task) => { all[task.id] = 'approved'; });
      setTaskStatuses(all);
      setApprovedAll(true);
    } catch (err) {
      console.error('Failed to approve plan:', err);
    } finally {
      setIsApproving(false);
    }
  };

  const handleApproveReviewed = async () => {
    if (!draft || !draft.tasks.length) return;
    try {
      setIsApproving(true);
      const approvedIds = draft.tasks
        .filter((task) => taskStatuses[task.id] !== 'rejected')
        .map((task) => task.id);
      const rejectedIds = draft.tasks
        .filter((task) => taskStatuses[task.id] === 'rejected')
        .map((task) => task.id);
      await approvePlan(draftId, approvedIds, rejectedIds, {});
      setApprovedAll(true);
    } catch (err) {
      console.error('Failed to approve reviewed plan:', err);
    } finally {
      setIsApproving(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingTask || !draft) return;
    try {
      const updated = await updateDraftTask(editingTask.id, editForm);
      setDraft({
        ...draft,
        tasks: draft.tasks.map((task) => task.id === editingTask.id ? updated : task),
      });
      handleApprove(editingTask.id);
      setEditingTask(null);
      setEditForm({});
    } catch (err) {
      console.error('Failed to save task edit:', err);
    }
  };

  const handleAddTask = async () => {
    if (!draft || !addForm.title) return;
    try {
      const created = await addDraftTask(draft.id, addForm as Partial<Task> & { title: string });
      setDraft({
        ...draft,
        tasks: [...draft.tasks, created],
        taskCount: draft.taskCount + 1,
      });
      setAddingTask(false);
      setAddForm({ title: '', category: 'education', priority: 'P2', dueDate: 'TBD' });
    } catch (err) {
      console.error('Failed to add task:', err);
    }
  };

  const handleApplyTemplate = async () => {
    if (!draft || !selectedTemplate) return;
    try {
      const result = await applyTemplateToDraft(draft.id, selectedTemplate);
      setDraft({
        ...draft,
        tasks: [...draft.tasks, ...result.tasks],
        taskCount: draft.taskCount + result.count,
      });
      setShowTemplates(false);
    } catch (err) {
      console.error('Failed to apply template:', err);
    }
  };

  const approvedCount = Object.values(taskStatuses).filter(s => s === 'approved').length;
  const totalTasks = draft ? draft.tasks.length : 0;
  const hasTasks = totalTasks > 0;
  const progress = totalTasks > 0 ? Math.round((approvedCount / totalTasks) * 100) : 0;

  const confColor = (c: number) => c >= 0.85 ? '#059669' : c >= 0.70 ? '#D97706' : '#DC2626';
  const confLabel = (c: number) => c >= 0.85 ? 'High confidence' : c >= 0.70 ? 'Review recommended' : '⚠ Please verify';

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#F8FAFC]">
        <Loader2 className="animate-spin text-[#1B4FD8] mb-4" size={32} />
        <p className="text-[14px] text-[#64748B]">Loading plan draft...</p>
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#F8FAFC]">
        <p className="text-[14px] text-[#64748B]">Draft not found.</p>
        <Button variant="ghost" onClick={onBack} className="mt-4">Back to Inbox</Button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#F8FAFC]">
      {/* Header */}
      <div className="bg-white border-b border-[#E2E8F0] px-6 py-4">
        <button onClick={onBack} className="flex items-center gap-1 text-[#1B4FD8] text-[13px] font-medium mb-2 hover:opacity-80">
          <ChevronLeft size={16} /> Inbox
        </button>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-[22px] font-bold text-[#0F1D3C]">{draft.patient.name}</h1>
            <p className="text-[13px] text-[#64748B]">{draft.visitDate} · Internal Medicine · Dr. Priya Sharma</p>
          </div>
          <div>
            <p className="text-[18px] font-semibold text-[#059669] text-right">{Math.round(draft.confidence * 100)}% Confidence</p>
            <p className="text-[12px] text-[#64748B] text-right">{draft.transcriptQuality}</p>
          </div>
        </div>
        {/* Review progress */}
        <div className="flex items-center justify-between mt-3">
          <div className="flex items-center gap-3 flex-1 mr-4">
            <LinearProgress progress={progress} color="#1B4FD8" trackColor="#E2E8F0" height={6} className="flex-1" />
            <span className="text-[13px] font-medium text-[#64748B] whitespace-nowrap">{approvedCount} / {totalTasks} reviewed</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" icon={<Layers size={14} />} onClick={() => setShowTemplates(true)}>Templates</Button>
            <Button variant="ghost" size="sm" icon={<Plus size={14} />} onClick={() => setAddingTask(true)}>Add Task</Button>
            <Button
              variant="secondary"
              size="sm"
              loading={isApproving}
              onClick={handleApproveReviewed}
              disabled={!hasTasks || approvedAll || isApproving}
              title={!hasTasks ? 'No extracted tasks in this draft.' : undefined}
            >
              Approve Reviewed
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Check size={14} />}
              loading={isApproving}
              onClick={handleApproveAll}
              disabled={!hasTasks || approvedAll || isApproving}
              title={!hasTasks ? 'No extracted tasks in this draft.' : undefined}
            >
              {approvedAll ? 'Plan Approved!' : `Approve All (${totalTasks})`}
            </Button>
          </div>
        </div>
      </div>

      {/* Two-column layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Task list */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {approvedAll && (
            <div className="bg-[#F0FDF4] border border-[#86EFAC] rounded-[14px] p-4 flex items-center gap-3 animate-scale-in">
              <div className="w-10 h-10 rounded-full bg-[#059669] flex items-center justify-center">
                <Check size={20} className="text-white" />
              </div>
              <div>
                <p className="text-[15px] font-bold text-[#166534]">Plan approved & sent to {draft.patient.name}!</p>
                <p className="text-[13px] text-[#166534]/80">Patient will see {totalTasks} tasks in their app</p>
              </div>
            </div>
          )}

          {!draft.tasks.length && (
            <div className="bg-white border border-[#E2E8F0] rounded-[14px] p-8 text-center shadow-sm">
              <div className="w-12 h-12 rounded-full bg-[#EFF6FF] mx-auto mb-3 flex items-center justify-center">
                <FileText size={22} className="text-[#1B4FD8]" />
              </div>
              <p className="text-[15px] font-bold text-[#0F1D3C]">No extracted tasks in this draft.</p>
              <p className="text-[13px] text-[#64748B] mt-1">
                Use Add Task or apply a template pack before approving this plan.
              </p>
            </div>
          )}

          {draft.tasks.map((task: Task) => {
            const status = taskStatuses[task.id] || 'pending';
            const catConfig = CATEGORY_CONFIG[task.category];
            const conf = task.confidence || 0.9;

            return (
              <div
                key={task.id}
                className={cn(
                  'bg-white border rounded-[12px] p-4 transition-all duration-300',
                  status === 'approved' && 'opacity-70 border-l-[#0D9488]',
                  status === 'rejected' && 'opacity-30 scale-95',
                  status === 'pending' && 'shadow-sm hover:shadow-md',
                  conf < 0.70 && status === 'pending' && 'border-t-2 border-t-[#D97706]',
                )}
                style={{ borderLeft: `4px solid ${status === 'approved' ? '#0D9488' : status === 'rejected' ? '#DC2626' : catConfig.color}` }}
              >
                {/* Low confidence warning */}
                {conf < 0.70 && status === 'pending' && (
                  <div className="flex items-center gap-2 mb-2 bg-[#FFFBEB] border border-[#FDE68A] rounded-[8px] px-3 py-2">
                    <AlertTriangle size={13} className="text-[#D97706]" />
                    <span className="text-[12px] text-[#92400E] font-medium">AI flagged for verification — manual review required</span>
                  </div>
                )}

                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <CategoryIcon category={task.category} size={36} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <CategoryChip category={task.category} />
                        <PriorityBadge priority={task.priority} />
                        <span
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
                          style={{ color: confColor(conf), backgroundColor: confColor(conf) + '18' }}
                        >
                          {confLabel(conf)}
                        </span>
                        {status === 'approved' && (
                          <span className="text-[10px] font-semibold text-[#059669] bg-[#DCFCE7] px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                            <Check size={9} /> Approved
                          </span>
                        )}
                        {!task.aiExtracted && (
                          <span className="text-[10px] font-semibold text-[#1B4FD8] bg-[#EFF6FF] px-1.5 py-0.5 rounded-full">Doctor Added</span>
                        )}
                      </div>
                      <p className="text-[15px] font-semibold text-[#0F1D3C]">{task.title}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[12px] text-[#64748B]">Due: {task.dueDate || task.dueWindow}</span>
                        {task.recurring && <span className="text-[11px] text-[#94A3B8] flex items-center gap-0.5"><RotateCcw size={9} /> {task.recurringFrequency}</span>}
                      </div>
                      {/* Source quote */}
                      {task.sourceQuote && (
                        <div className="mt-2 px-3 py-2 bg-[#F8FAFC] rounded-[8px] border border-[#E2E8F0]">
                          <p className="text-[11px] italic text-[#64748B]">"{task.sourceQuote.slice(0, 80)}..."</p>
                          <button className="text-[10px] text-[#1B4FD8] font-medium mt-0.5">{task.sourceTimestamp} into recording</button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action buttons */}
                  {status === 'pending' && (
                    <div className="flex items-center gap-1 flex-shrink-0 mt-1">
                      <button
                        onClick={() => {
                          setEditingTask(task);
                          setEditForm(task);
                        }}
                        className="w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] flex items-center justify-center transition-colors"
                        title="Edit"
                      >
                        <Edit3 size={14} className="text-[#64748B]" />
                      </button>
                      <button
                        onClick={() => handleReject(task.id)}
                        className="w-8 h-8 rounded-full bg-[#FEF2F2] hover:bg-[#FECACA] flex items-center justify-center transition-colors"
                        title="Remove"
                      >
                        <X size={14} className="text-[#DC2626]" />
                      </button>
                      <button
                        onClick={() => handleApprove(task.id)}
                        disabled={conf < 0.70}
                        className={cn(
                          'w-8 h-8 rounded-full flex items-center justify-center transition-colors',
                          conf < 0.70
                            ? 'bg-[#F1F5F9] cursor-not-allowed'
                            : 'bg-[#DCFCE7] hover:bg-[#86EFAC]'
                        )}
                        title="Approve"
                      >
                        <Check size={14} className={conf < 0.70 ? 'text-[#94A3B8]' : 'text-[#059669]'} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: Patient context */}
        <div className="w-80 flex-shrink-0 border-l border-[#E2E8F0] bg-white overflow-y-auto p-5">
          <div className="flex items-center gap-3 mb-4">
            <Avatar initials={draft.patient.avatar} size={52} />
            <div>
              <p className="text-[16px] font-bold text-[#0F1D3C]">{draft.patient.name}</p>
              <p className="text-[12px] text-[#64748B]">Age {draft.patient.age} · {draft.patient.dob}</p>
            </div>
          </div>

          <div className="mb-4">
            <p className="text-[11px] font-semibold text-[#94A3B8] uppercase tracking-wider mb-2">Known Conditions</p>
            <div className="flex flex-wrap gap-1.5">
              {draft.patient?.conditions?.map((c: string) => (
                <span key={c} className="text-[11px] font-medium text-[#1E40AF] bg-[#DBEAFE] px-2.5 py-1 rounded-full">{c}</span>
              ))}
            </div>
          </div>

          <div className="mb-4">
            <p className="text-[11px] font-semibold text-[#94A3B8] uppercase tracking-wider mb-2">Current Medications</p>
            {draft.patient?.medications?.map((m: string) => (
              <p key={m} className="text-[13px] text-[#0F1D3C] py-1 border-b border-[#F1F5F9]">{m}</p>
            ))}
          </div>

          <div className="mb-4">
            <p className="text-[11px] font-semibold text-[#94A3B8] uppercase tracking-wider mb-2">Visit Stats</p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Duration', value: draft.duration },
                { label: 'Visit Date', value: draft.visitDate.split(',')[0] },
                { label: 'Tasks', value: `${draft.taskCount} extracted` },
                { label: 'Quality', value: draft.transcriptQuality },
              ].map(s => (
                <div key={s.label} className="bg-[#F8FAFC] rounded-[8px] p-2">
                  <p className="text-[10px] text-[#94A3B8] uppercase tracking-wider">{s.label}</p>
                  <p className="text-[12px] font-medium text-[#0F1D3C]">{s.value}</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold text-[#94A3B8] uppercase tracking-wider mb-2">Quick Apply Templates</p>
            {templates.slice(0, 2).map((tp) => (
              <div key={tp.id} className="flex items-center justify-between mb-2 p-2.5 bg-[#F8FAFC] rounded-[8px] border border-[#E2E8F0]">
                <div>
                  <p className="text-[12px] font-medium text-[#0F1D3C]">{tp.name.split('—')[0].trim()}</p>
                  <p className="text-[11px] text-[#94A3B8]">{tp.taskCount} tasks</p>
                </div>
                <button
                  onClick={() => { setSelectedTemplate(tp.id); setShowTemplates(true); }}
                  className="text-[11px] font-semibold text-[#1B4FD8] hover:text-[#1744C0] transition-colors"
                >
                  Apply
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Task Edit Modal */}
      <Modal isOpen={!!editingTask} onClose={() => setEditingTask(null)} title="Edit Task" width="560px">
        {editingTask && (
          <div className="p-7 pt-4">
            <p className="text-[12px] text-[#64748B] mb-4">Changes will be reviewed — patient sees the final version</p>

            {editingTask.sourceQuote && (
              <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-[8px] p-3 mb-4">
                <p className="text-[11px] font-semibold text-[#92400E] uppercase tracking-wider mb-1">AI extracted from:</p>
                <p className="text-[13px] italic text-[#0F1D3C]">"{editingTask.sourceQuote}"</p>
                <button className="text-[11px] text-[#1B4FD8] mt-1">{editingTask.sourceTimestamp} into recording</button>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="text-[12px] font-semibold text-[#64748B] uppercase tracking-wider block mb-1.5">Task Title (Patient-facing)</label>
                <textarea
                  value={String(editForm.title ?? '')}
                  onChange={(event) => setEditForm((prev) => ({ ...prev, title: event.target.value }))}
                  rows={2}
                  className="w-full border border-[#E2E8F0] rounded-[10px] p-3 text-[14px] text-[#0F1D3C] resize-none focus:border-[#1B4FD8] outline-none"
                  maxLength={80}
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#64748B] uppercase tracking-wider block mb-1.5">Priority</label>
                <div className="flex gap-2">
                  {(['P0', 'P1', 'P2', 'P3'] as const).map(p => {
                    const pc = PRIORITY_CONFIG[p];
                    const isSelected = editForm.priority === p;
                    return (
                      <button
                        key={p}
                        onClick={() => setEditForm((prev) => ({ ...prev, priority: p }))}
                        className="flex-1 py-2 rounded-[8px] text-[12px] font-semibold border transition-all"
                        style={{
                          backgroundColor: isSelected ? pc.bg : 'white',
                          color: pc.color,
                          borderColor: isSelected ? pc.border : '#E2E8F0',
                        }}
                      >
                        {pc.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#64748B] uppercase tracking-wider block mb-1.5">Doctor's Note to Patient</label>
                <textarea
                  value={String(editForm.doctorNote ?? '')}
                  onChange={(event) => setEditForm((prev) => ({ ...prev, doctorNote: event.target.value }))}
                  placeholder={`Add a personal message to ${draft.patient.name.split(' ')[0]} (optional)`}
                  rows={3}
                  className="w-full bg-[#EFF6FF] border border-[#BFDBFE] rounded-[10px] p-3 text-[14px] text-[#0F1D3C] resize-none focus:border-[#1B4FD8] outline-none"
                />
                <p className="text-[11px] text-[#64748B] mt-1">This will appear with a doctor icon on the patient's task card</p>
              </div>
            </div>

            <div className="flex items-center justify-between mt-6 pt-4 border-t border-[#E2E8F0]">
              <Button variant="danger" size="sm">Delete Task</Button>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setEditingTask(null)}>Cancel</Button>
                <Button variant="primary" size="sm" onClick={handleSaveEdit}>
                  Save & Approve
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Templates Modal */}
      <Modal isOpen={showTemplates} onClose={() => setShowTemplates(false)} title="Apply Template Pack" width="680px">
        <div className="p-7 pt-4">
          <div className="flex gap-4">
            <div className="w-52 flex-shrink-0 border-r border-[#E2E8F0] pr-4 space-y-1">
              {templates.map(tp => (
                <button
                  key={tp.id}
                  onClick={() => setSelectedTemplate(tp.id)}
                  className={cn(
                    'w-full text-left p-3 rounded-[8px] transition-colors',
                    selectedTemplate === tp.id ? 'bg-[#EFF6FF] border border-[#1B4FD8]' : 'hover:bg-[#F8FAFC]'
                  )}
                >
                  <p className="text-[13px] font-semibold text-[#0F1D3C]">{tp.name.split('—')[0].trim()}</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[11px] text-[#64748B]">{tp.specialty}</span>
                    <span className="text-[11px] font-medium text-[#64748B] ml-auto">[{tp.taskCount}]</span>
                  </div>
                </button>
              ))}
            </div>
            <div className="flex-1">
              {selectedTemplate ? (
                <div>
                  {templates.find(tp => tp.id === selectedTemplate)?.tasks.map((t) => (
                    <div key={t.title} className="flex items-center gap-3 py-2 border-b border-[#F1F5F9]">
                      <span className="text-base">{CATEGORY_CONFIG[t.category].emoji}</span>
                      <span className="flex-1 text-[13px] text-[#0F1D3C]">{t.title}</span>
                      <span className="text-[11px] text-[#94A3B8]">{t.dueWindow}</span>
                      <PriorityBadge priority={t.priority} />
                    </div>
                  ))}
                  <div className="mt-4 flex items-center justify-between">
                    <Button variant="ghost" size="sm" onClick={() => setShowTemplates(false)}>Cancel</Button>
                    <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={handleApplyTemplate}>
                      Add {templates.find(tp => tp.id === selectedTemplate)?.taskCount} tasks to plan
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center h-40 text-[#94A3B8]">
                  <div className="text-center">
                    <FileText size={32} className="mx-auto mb-2 opacity-50" />
                    <p className="text-[13px]">Select a template pack to preview</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </Modal>

      <Modal isOpen={addingTask} onClose={() => setAddingTask(false)} title="Add Task" width="560px">
        <div className="p-7 pt-4 space-y-4">
          <input
            value={String(addForm.title ?? '')}
            onChange={(event) => setAddForm((prev) => ({ ...prev, title: event.target.value }))}
            placeholder="Task title"
            className="w-full border border-[#E2E8F0] rounded-[10px] p-3 text-[14px] outline-none focus:border-[#1B4FD8]"
          />
          <input
            value={String(addForm.dueDate ?? '')}
            onChange={(event) => setAddForm((prev) => ({ ...prev, dueDate: event.target.value, dueWindow: event.target.value }))}
            placeholder="Due window"
            className="w-full border border-[#E2E8F0] rounded-[10px] p-3 text-[14px] outline-none focus:border-[#1B4FD8]"
          />
          <textarea
            value={String(addForm.doctorNote ?? '')}
            onChange={(event) => setAddForm((prev) => ({ ...prev, doctorNote: event.target.value }))}
            placeholder="Doctor note"
            rows={3}
            className="w-full border border-[#E2E8F0] rounded-[10px] p-3 text-[14px] outline-none resize-none focus:border-[#1B4FD8]"
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAddingTask(false)}>Cancel</Button>
            <Button icon={<Plus size={14} />} disabled={!addForm.title} onClick={handleAddTask}>Add Task</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
