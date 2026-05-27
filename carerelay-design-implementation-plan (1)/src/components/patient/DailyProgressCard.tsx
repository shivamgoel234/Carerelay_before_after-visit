import React from 'react';
import { ProgressRing, LinearProgress } from '../shared/ProgressRing';

interface DailyProgressCardProps {
  completed: number;
  total: number;
  overdue: number;
  remaining: number;
}

export const DailyProgressCard: React.FC<DailyProgressCardProps> = ({
  completed,
  total,
  overdue,
  remaining,
}) => {
  const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div
      className="mx-4 mb-3 rounded-[20px] p-5 shadow-[0_8px_32px_rgba(27,79,216,0.25)] overflow-hidden relative"
      style={{ background: 'linear-gradient(135deg, #1B4FD8 0%, #1E40AF 100%)' }}
    >
      {/* Background decorative circles */}
      <div className="absolute -top-8 -right-8 w-40 h-40 rounded-full bg-white opacity-[0.05]" />
      <div className="absolute -bottom-10 -left-4 w-32 h-32 rounded-full bg-white opacity-[0.04]" />

      <div className="flex items-center justify-between relative z-10">
        {/* Left content */}
        <div className="flex-1">
          <p className="text-[11px] font-semibold tracking-widest uppercase text-white opacity-70 mb-1">
            Today's Tasks
          </p>
          <p className="text-[28px] font-bold text-white leading-none mb-2">
            {completed} of {total} complete
          </p>

          <LinearProgress
            progress={progress}
            color="rgba(255,255,255,0.9)"
            trackColor="rgba(255,255,255,0.25)"
            height={6}
            className="mb-2 max-w-[180px]"
          />

          <p className="text-[12px] text-white opacity-70">
            {overdue > 0 && <span className="text-red-300 font-medium">{overdue} overdue · </span>}
            {remaining} remaining today
          </p>
        </div>

        {/* Progress Ring */}
        <ProgressRing
          size={76}
          strokeWidth={6}
          progress={progress}
          color="rgba(255,255,255,0.95)"
          trackColor="rgba(255,255,255,0.2)"
          label={`${progress}%`}
          labelSize={15}
          labelColor="white"
        />
      </div>
    </div>
  );
};
