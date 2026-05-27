import React from 'react';
import { cn } from '../../utils/cn';
import { Priority, Category } from '../../types';
import { PRIORITY_CONFIG, CATEGORY_CONFIG } from '../../constants/ui';

const FALLBACK_CATEGORY = { color: '#64748B', bg: '#F1F5F9', label: 'Other', emoji: '📋' };

interface PriorityBadgeProps {
  priority: Priority;
  size?: 'sm' | 'md';
  showPulse?: boolean;
}

export const PriorityBadge: React.FC<PriorityBadgeProps> = ({ priority, size = 'sm', showPulse = false }) => {
  const config = PRIORITY_CONFIG[priority];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 font-semibold rounded-full border',
        size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-[11px] px-2.5 py-1'
      )}
      style={{ color: config.color, backgroundColor: config.bg, borderColor: config.border }}
    >
      {priority === 'P0' && showPulse && (
        <span className="relative flex h-1.5 w-1.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ backgroundColor: config.color }} />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5" style={{ backgroundColor: config.color }} />
        </span>
      )}
      {!showPulse && (
        <span className="inline-flex rounded-full h-1.5 w-1.5" style={{ backgroundColor: config.color }} />
      )}
      {config.label}
    </span>
  );
};

interface CategoryChipProps {
  category: Category;
  showLabel?: boolean;
  size?: 'sm' | 'md';
}

export const CategoryChip: React.FC<CategoryChipProps> = ({ category, showLabel = true, size = 'sm' }) => {
  const config = CATEGORY_CONFIG[category] ?? FALLBACK_CATEGORY;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-medium',
        size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-[11px] px-2.5 py-1'
      )}
      style={{ color: config.color, backgroundColor: config.bg }}
    >
      <span>{config.emoji}</span>
      {showLabel && config.label}
    </span>
  );
};

interface CategoryIconProps {
  category: Category;
  size?: number;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({ category, size = 40 }) => {
  const config = CATEGORY_CONFIG[category] ?? FALLBACK_CATEGORY;
  return (
    <div
      className="flex items-center justify-center rounded-full flex-shrink-0"
      style={{
        width: size,
        height: size,
        backgroundColor: config.color + '20',
      }}
    >
      <span style={{ fontSize: size * 0.45 }}>{config.emoji}</span>
    </div>
  );
};

interface StatusPillProps {
  status: 'pending' | 'completed' | 'overdue' | 'blocked' | 'active' | 'escalated';
}

export const StatusPill: React.FC<StatusPillProps> = ({ status }) => {
  const configs = {
    pending: { bg: '#FEF3C7', text: '#D97706', dot: '#D97706', label: 'Pending', pulse: false },
    completed: { bg: '#F0FDF4', text: '#059669', dot: '#059669', label: 'Complete', pulse: false },
    overdue: { bg: '#FEF2F2', text: '#DC2626', dot: '#DC2626', label: 'Overdue', pulse: true },
    blocked: { bg: '#F1F5F9', text: '#64748B', dot: '#94A3B8', label: 'Blocked', pulse: false },
    active: { bg: '#DCFCE7', text: '#059669', dot: '#059669', label: 'Active', pulse: false },
    escalated: { bg: '#FEF2F2', text: '#DC2626', dot: '#DC2626', label: 'Escalated', pulse: true },
  };
  const c = configs[status];
  return (
    <span
      className="inline-flex items-center gap-1.5 text-[11px] font-semibold rounded-full px-2.5 py-1"
      style={{ backgroundColor: c.bg, color: c.text }}
    >
      <span className="relative flex h-1.5 w-1.5">
        {c.pulse && (
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ backgroundColor: c.dot }} />
        )}
        <span className="relative inline-flex rounded-full h-1.5 w-1.5" style={{ backgroundColor: c.dot }} />
      </span>
      {c.label}
    </span>
  );
};

interface CountBadgeProps {
  count: number;
  color?: string;
}

export const CountBadge: React.FC<CountBadgeProps> = ({ count, color = '#DC2626' }) => {
  if (count === 0) return null;
  return (
    <span
      className="inline-flex items-center justify-center text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1"
      style={{ backgroundColor: color }}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
};
