import React, { useState } from 'react';
import { Check, RotateCcw, ChevronRight } from 'lucide-react';
import { Task } from '../../types';
import { CategoryIcon, PriorityBadge } from '../shared/Badge';
import { cn } from '../../utils/cn';

interface TaskCardProps {
  task: Task;
  onComplete: (taskId: string) => void;
  onSelect: (task: Task) => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({ task, onComplete, onSelect }) => {
  const [completing, setCompleting] = useState(false);
  const [completed, setCompleted] = useState(task.status === 'completed');

  const getCategoryColor = () => {
    const colors: Record<string, string> = {
      medication: '#8B5CF6', lab_test: '#0891B2', appointment: '#059669',
      monitoring: '#2563EB', lifestyle_diet: '#65A30D', lifestyle_exercise: '#0D9488',
      warning_sign: '#DC2626', referral: '#7C3AED', documentation: '#6B7280', education: '#D97706',
    };
    return colors[task.category] || '#1B4FD8';
  };

  const catColor = getCategoryColor();
  const isOverdue = task.status === 'overdue';
  const isCompleted = completed || task.status === 'completed';
  const isBlocked = task.status === 'blocked';
  const isUrgent = task.priority === 'P0';

  const handleComplete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isCompleted || isBlocked) return;
    setCompleting(true);
    setTimeout(() => {
      setCompleted(true);
      setCompleting(false);
      onComplete(task.id);
    }, 600);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Open task: ${task.title}`}
      data-testid={`patient-task-card-${task.id}`}
      className={cn(
        'bg-white border rounded-[14px] mb-2 mx-4 overflow-hidden cursor-pointer transition-all duration-200',
        'hover:shadow-md group',
        isCompleted && 'opacity-75',
        isUrgent && !isCompleted && 'shadow-[0_0_0_1px_rgba(220,38,38,0.2),0_4px_12px_rgba(220,38,38,0.1)]',
        !isUrgent && 'shadow-[0_1px_3px_rgba(0,0,0,0.08),0_1px_2px_rgba(0,0,0,0.06)]',
      )}
      style={{
        borderLeft: `4px solid ${catColor}`,
        borderColor: isUrgent && !isCompleted ? '#FECACA' : isCompleted ? '#D1FAE5' : '#E2E8F0',
        borderLeftColor: isCompleted ? '#0D9488' : catColor,
        background: isUrgent && !isCompleted
          ? 'linear-gradient(180deg, #FFFFFF 0%, #FFF5F5 100%)'
          : isCompleted
          ? '#FAFFFE'
          : '#FFFFFF',
      }}
      onClick={() => onSelect(task)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(task);
        }
      }}
    >
      {/* Urgent pulse dot */}
      {isUrgent && !isCompleted && (
        <div className="absolute top-3 right-3 z-10">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#DC2626]" />
          </span>
        </div>
      )}

      <div className="flex items-center gap-3 p-4 pl-3 relative">
        {/* Category Icon */}
        <CategoryIcon category={task.category} size={40} />

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start gap-2 flex-wrap">
            <p
              className={cn(
                'text-[15px] font-semibold leading-snug flex-1',
                isCompleted ? 'text-[#94A3B8]' : 'text-[#0F1D3C]'
              )}
            >
              {task.title}
            </p>
          </div>

          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
            {/* Due date */}
            <span className="text-[10px] font-semibold text-[#2563EB] bg-[#EFF6FF] px-2 py-0.5 rounded-full">
              📅 {task.dueDate}
            </span>
            {/* Priority */}
            <PriorityBadge priority={task.priority} showPulse={isUrgent && !isCompleted} />
            {/* Recurring */}
            {task.recurring && (
              <span className="text-[10px] text-[#94A3B8] flex items-center gap-0.5">
                <RotateCcw size={9} /> Daily
              </span>
            )}
          </div>

          {/* Description */}
          {task.description && (
            <p className="text-[12px] text-[#64748B] mt-1 truncate">{task.description}</p>
          )}

          {/* Completed timestamp */}
          {isCompleted && task.completedAt && (
            <p className="text-[11px] text-[#0D9488] mt-1 font-medium">
              ✓ Completed {task.completedAt}
            </p>
          )}
        </div>

        {/* Status circle */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            aria-label={isCompleted ? `${task.title} completed` : isBlocked ? `${task.title} reported to doctor` : `Mark ${task.title} complete`}
            data-testid={`patient-task-complete-${task.id}`}
            data-saathi-target="task_complete_button"
            onClick={handleComplete}
            disabled={isBlocked}
            className={cn(
              'w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all duration-300 flex-shrink-0',
              isCompleted
                ? 'bg-[#0D9488] border-[#0D9488] scale-100'
                : isBlocked
                ? 'bg-[#FEF3C7] border-[#D97706] cursor-not-allowed'
                : completing
                ? 'bg-[#0D9488] border-[#0D9488] scale-110'
                : isOverdue
                ? 'border-[#DC2626]'
                : 'border-[#CBD5E1] hover:border-[#0D9488]'
            )}
          >
            {(isCompleted || completing) && (
              <Check size={13} className="text-white animate-bounce-check" strokeWidth={3} />
            )}
            {isOverdue && !isCompleted && !completing && (
              <span className="text-[#DC2626] text-[10px] font-bold">!</span>
            )}
            {isBlocked && !isCompleted && !completing && (
              <span className="text-[#D97706] text-[10px] font-bold">!</span>
            )}
          </button>
          <ChevronRight size={14} className="text-[#CBD5E1] group-hover:text-[#1B4FD8] transition-colors" />
        </div>
      </div>
    </div>
  );
};
