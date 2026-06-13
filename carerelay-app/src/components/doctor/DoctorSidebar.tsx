import React from 'react';
import { LayoutDashboard, Inbox, Users, AlertTriangle, Library, Settings, HelpCircle, Stethoscope, LogOut, Repeat2 } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Avatar } from '../shared/Avatar';
import { CountBadge } from '../shared/Badge';

export type DoctorTab = 'dashboard' | 'inbox' | 'patients' | 'escalations' | 'templates' | 'settings';

interface DoctorSidebarProps {
  activeTab: DoctorTab;
  onTabChange: (tab: DoctorTab) => void;
  pendingCount: number;
  escalationCount: number;
  onSwitchRole: () => void;
  onSignOut: () => void;
}

const navItems: { id: DoctorTab; label: string; Icon: React.FC<{ size?: number }> }[] = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'inbox', label: 'Inbox', Icon: Inbox },
  { id: 'patients', label: 'Patients', Icon: Users },
  { id: 'escalations', label: 'Escalations', Icon: AlertTriangle },
  { id: 'templates', label: 'Templates', Icon: Library },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export const DoctorSidebar: React.FC<DoctorSidebarProps> = ({ activeTab, onTabChange, pendingCount, escalationCount, onSwitchRole, onSignOut }) => {
  return (
    <div className="w-60 flex-shrink-0 bg-white border-r border-[#E2E8F0] flex flex-col h-full">
      {/* Logo */}
      <div className="px-5 pt-6 pb-4 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-2.5 mb-0.5">
          <div className="w-8 h-8 rounded-[8px] bg-[#1B4FD8] flex items-center justify-center">
            <Stethoscope size={15} className="text-white" />
          </div>
          <span className="text-[16px] font-bold text-[#0F1D3C]">CareRelay</span>
        </div>
        <p className="text-[11px] text-[#64748B] ml-10">Doctor Portal</p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {navItems.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          const badge = id === 'inbox' ? pendingCount : id === 'escalations' ? escalationCount : 0;
          return (
            <button
              key={id}
              onClick={() => onTabChange(id)}
              className={cn(
                'w-full flex items-center gap-3 px-4 py-2.5 rounded-[8px] text-[14px] font-medium transition-all duration-150 text-left',
                isActive
                  ? 'bg-[#EFF6FF] text-[#1B4FD8] border-l-[3px] border-[#1B4FD8] pl-[13px]'
                  : 'text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F1D3C]'
              )}
            >
              <Icon size={17} />
              <span className="flex-1">{label}</span>
              {badge > 0 && <CountBadge count={badge} color={id === 'escalations' ? '#DC2626' : '#1B4FD8'} />}
            </button>
          );
        })}
      </nav>

      {/* Help */}
      <div className="px-3 pb-2 border-t border-[#E2E8F0] pt-2">
        <button className="w-full flex items-center gap-3 px-4 py-2.5 rounded-[8px] text-[14px] font-medium text-[#64748B] hover:bg-[#F1F5F9] transition-all">
          <HelpCircle size={17} /> Help & docs
        </button>
      </div>

      {/* Doctor profile */}
      <div className="px-4 py-4 border-t border-[#E2E8F0]">
        <div className="flex items-center gap-3">
          <Avatar initials="PS" size={40} />
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold text-[#0F1D3C] truncate">Dr. Priya Sharma</p>
            <p className="text-[11px] text-[#64748B]">Internal Medicine</p>
          </div>
          <Settings size={15} className="text-[#94A3B8] cursor-pointer hover:text-[#64748B]" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            onClick={onSwitchRole}
            className="flex items-center justify-center gap-1.5 rounded-[8px] border border-[#DBEAFE] bg-[#EFF6FF] px-2 py-1.5 text-[11px] font-semibold text-[#1B4FD8] hover:bg-[#DBEAFE] transition-colors"
          >
            <Repeat2 size={12} /> Switch
          </button>
          <button
            onClick={onSignOut}
            className="flex items-center justify-center gap-1.5 rounded-[8px] border border-[#E2E8F0] bg-white px-2 py-1.5 text-[11px] font-semibold text-[#64748B] hover:bg-[#F8FAFC] transition-colors"
          >
            <LogOut size={12} /> Sign out
          </button>
        </div>
      </div>
    </div>
  );
};
