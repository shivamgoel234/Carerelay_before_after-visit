import React from 'react';
import { cn } from '../../utils/cn';

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  rounded?: string;
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  width = '100%',
  height = 16,
  rounded = '8px',
  className,
}) => {
  return (
    <div
      className={cn('shimmer', className)}
      style={{
        width,
        height,
        borderRadius: rounded,
        flexShrink: 0,
      }}
    />
  );
};

export const TaskCardSkeleton: React.FC = () => {
  return (
    <div className="bg-white border border-[#E2E8F0] rounded-[14px] p-4 mx-4 mb-2 flex items-center gap-3">
      <Skeleton width={40} height={40} rounded="50%" />
      <div className="flex-1 space-y-2">
        <Skeleton width="70%" height={14} />
        <Skeleton width="45%" height={12} />
      </div>
      <Skeleton width={24} height={24} rounded="50%" />
    </div>
  );
};

export const PatientRowSkeleton: React.FC = () => {
  return (
    <div className="flex items-center gap-4 p-4 border-b border-[#E2E8F0]">
      <Skeleton width={36} height={36} rounded="50%" />
      <div className="flex-1 space-y-1">
        <Skeleton width="40%" height={14} />
        <Skeleton width="25%" height={12} />
      </div>
      <Skeleton width={80} height={6} />
      <Skeleton width={40} height={22} rounded="11px" />
    </div>
  );
};
