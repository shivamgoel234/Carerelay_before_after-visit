import React from 'react';
import { Activity, CheckSquare, FileText, Upload, MessageCircle } from 'lucide-react';
import { cn } from '../../utils/cn';
import { CountBadge } from '../shared/Badge';

export type PatientTab = 'tasks' | 'visit' | 'docs' | 'ask' | 'vitals';

interface BottomNavProps {
  activeTab: PatientTab;
  onTabChange: (tab: PatientTab) => void;
  unreadCount?: number;
}

const tabs: { id: PatientTab; label: string; Icon: React.FC<{ size?: number; className?: string }> }[] = [
  { id: 'tasks', label: 'Tasks', Icon: CheckSquare },
  { id: 'visit', label: 'Visit', Icon: FileText },
  { id: 'docs', label: 'Docs', Icon: Upload },
  { id: 'ask', label: 'Ask', Icon: MessageCircle },
  { id: 'vitals', label: 'Vitals', Icon: Activity },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onTabChange, unreadCount = 0 }) => {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#E2E8F0] shadow-[0_-4px_12px_rgba(0,0,0,0.06)] safe-bottom" style={{ maxWidth: 480, margin: '0 auto' }}>
      <div className="flex items-center">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-label={`${tab.label} tab`}
              data-saathi-target={`${tab.id}_tab`}
              onClick={() => onTabChange(tab.id)}
              className="flex-1 flex flex-col items-center pt-2 pb-3 gap-1 relative transition-all duration-150"
            >
              {/* Active indicator bar */}
              {isActive && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-6 bg-[#1B4FD8] rounded-full animate-scale-in" />
              )}

              <div className="relative">
                <tab.Icon
                  size={22}
                  className={cn(
                    'transition-colors duration-150',
                    isActive ? 'text-[#1B4FD8]' : 'text-[#94A3B8]'
                  )}
                />
                {tab.id === 'ask' && unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5">
                    <CountBadge count={unreadCount} />
                  </span>
                )}
              </div>
              <span
                className={cn(
                  'text-[11px] leading-none',
                  isActive ? 'text-[#1B4FD8] font-semibold' : 'text-[#94A3B8] font-normal'
                )}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
