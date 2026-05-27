import React, { useEffect, useState } from 'react';

interface ProgressRingProps {
  size?: number;
  strokeWidth?: number;
  progress: number; // 0-100
  color?: string;
  trackColor?: string;
  label?: string;
  labelSize?: number;
  labelColor?: string;
  animate?: boolean;
}

export const ProgressRing: React.FC<ProgressRingProps> = ({
  size = 72,
  strokeWidth = 6,
  progress,
  color = '#FFFFFF',
  trackColor = 'rgba(255,255,255,0.2)',
  label,
  labelSize = 18,
  labelColor = '#FFFFFF',
  animate = true,
}) => {
  const [displayProgress, setDisplayProgress] = useState(animate ? 0 : progress);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (displayProgress / 100) * circumference;

  useEffect(() => {
    if (animate) {
      const timer = setTimeout(() => setDisplayProgress(progress), 100);
      return () => clearTimeout(timer);
    }
    setDisplayProgress(progress);
  }, [progress, animate]);

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: animate ? 'stroke-dashoffset 1s cubic-bezier(0.34, 1.56, 0.64, 1)' : 'none' }}
        />
      </svg>
      {label && (
        <span
          className="absolute font-bold"
          style={{ fontSize: labelSize, color: labelColor, fontFamily: 'Inter' }}
        >
          {label}
        </span>
      )}
    </div>
  );
};

interface LinearProgressProps {
  progress: number;
  color?: string;
  trackColor?: string;
  height?: number;
  animate?: boolean;
  className?: string;
}

export const LinearProgress: React.FC<LinearProgressProps> = ({
  progress,
  color = '#1B4FD8',
  trackColor = '#E2E8F0',
  height = 6,
  animate = true,
  className = '',
}) => {
  const [displayProgress, setDisplayProgress] = useState(animate ? 0 : progress);

  useEffect(() => {
    if (animate) {
      const timer = setTimeout(() => setDisplayProgress(progress), 100);
      return () => clearTimeout(timer);
    }
    setDisplayProgress(progress);
  }, [progress, animate]);

  return (
    <div
      className={`rounded-full overflow-hidden ${className}`}
      style={{ height, backgroundColor: trackColor }}
    >
      <div
        className="h-full rounded-full"
        style={{
          width: `${displayProgress}%`,
          backgroundColor: color,
          transition: animate ? 'width 1s cubic-bezier(0.34, 1.56, 0.64, 1)' : 'none',
        }}
      />
    </div>
  );
};
