import React, { useState } from 'react';
import { Bell, AlertTriangle, ChevronRight } from 'lucide-react';
import { patientTasks, currentPatient, Task } from '../../data/mockData';
import { TaskCard } from '../../components/patient/TaskCard';
import { DailyProgressCard } from '../../components/patient/DailyProgressCard';
import { TaskCardSkeleton } from '../../components/shared/Skeleton';
import { CountBadge } from '../../components/shared/Badge';

interface PatientHomeProps {
  onTaskSelect: (task: Task) => void;
  loading?: boolean;
}

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export const PatientHome: React.FC<PatientHomeProps> = ({ onTaskSelect, loading = false }) => {
  const [tasks, setTasks] = useState(patientTasks);

  const handleComplete = (taskId: string) => {
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: 'completed' as const, completedAt: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) } : t));
  };

  const overdueTasks = tasks.filter(t => t.status === 'overdue');
  const urgentTasks = tasks.filter(t => t.priority === 'P0' && t.status !== 'completed');
  const todayTasks = tasks.filter(t => t.dueDate === 'Today' && t.priority !== 'P0' && t.status === 'pending');
  const ongoingTasks = tasks.filter(t => t.dueDate === 'Ongoing' && t.status !== 'completed');
  const completedTasks = tasks.filter(t => t.status === 'completed');
  const totalCompleted = completedTasks.length;
  const totalTasks = tasks.length;
  const remaining = tasks.filter(t => t.status === 'pending' && t.dueDate === 'Today').length;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 pt-5 pb-3 bg-white border-b border-[#F1F5F9]">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[22px] font-bold text-[#0F1D3C] leading-tight">
              {getGreeting()}, {currentPatient.name} 👋
            </h1>
            <p className="text-[13px] text-[#64748B] mt-0.5">{today}</p>
          </div>
          <div className="relative">
            <button className="w-10 h-10 flex items-center justify-center rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] transition-colors">
              <Bell size={20} className="text-[#64748B]" />
            </button>
            <span className="absolute -top-0.5 -right-0.5">
              <CountBadge count={3} />
            </span>
          </div>
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto pb-24 bg-[#F8FAFC]">

        {/* Progress card */}
        <div className="pt-4">
          <DailyProgressCard
            completed={totalCompleted}
            total={totalTasks}
            overdue={overdueTasks.length}
            remaining={remaining}
          />
        </div>

        {/* Overdue alert */}
        {overdueTasks.length > 0 && (
          <div className="mx-4 mb-3 px-3 py-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] border-l-[3px] border-l-[#DC2626] flex items-center gap-2.5 cursor-pointer hover:bg-[#FEE2E2] transition-colors animate-fade-in">
            <AlertTriangle size={18} className="text-[#DC2626] flex-shrink-0" />
            <div className="flex-1">
              <span className="text-[13px] font-bold text-[#DC2626]">{overdueTasks.length} task{overdueTasks.length > 1 ? 's' : ''} overdue</span>
              <span className="text-[13px] text-[#64748B] ml-1.5">· Tap to review</span>
            </div>
            <ChevronRight size={16} className="text-[#DC2626]" />
          </div>
        )}

        {loading ? (
          <>
            <TaskCardSkeleton />
            <TaskCardSkeleton />
            <TaskCardSkeleton />
          </>
        ) : (
          <>
            {/* Urgent Section */}
            {urgentTasks.length > 0 && (
              <>
                <SectionHeader label="URGENT" count={urgentTasks.length} color="#DC2626" />
                {urgentTasks.map(task => (
                  <TaskCard key={task.id} task={task} onComplete={handleComplete} onSelect={onTaskSelect} />
                ))}
              </>
            )}

            {/* Overdue Section */}
            {overdueTasks.filter(t => t.priority !== 'P0').length > 0 && (
              <>
                <SectionHeader label="OVERDUE" count={overdueTasks.filter(t => t.priority !== 'P0').length} color="#DC2626" />
                {overdueTasks.filter(t => t.priority !== 'P0').map(task => (
                  <TaskCard key={task.id} task={task} onComplete={handleComplete} onSelect={onTaskSelect} />
                ))}
              </>
            )}

            {/* Today Section */}
            {todayTasks.length > 0 && (
              <>
                <SectionHeader label="TODAY" count={todayTasks.length} color="#2563EB" />
                {todayTasks.map(task => (
                  <TaskCard key={task.id} task={task} onComplete={handleComplete} onSelect={onTaskSelect} />
                ))}
              </>
            )}

            {/* Ongoing Section */}
            {ongoingTasks.length > 0 && (
              <>
                <SectionHeader label="ONGOING" count={ongoingTasks.length} color="#059669" />
                {ongoingTasks.map(task => (
                  <TaskCard key={task.id} task={task} onComplete={handleComplete} onSelect={onTaskSelect} />
                ))}
              </>
            )}

            {/* Upcoming / Other */}
            {tasks.filter(t => !['Today', 'Ongoing'].includes(t.dueDate) && t.status !== 'completed' && t.status !== 'overdue').length > 0 && (
              <>
                <SectionHeader label="UPCOMING" count={tasks.filter(t => !['Today', 'Ongoing'].includes(t.dueDate) && t.status !== 'completed' && t.status !== 'overdue').length} color="#94A3B8" />
                {tasks.filter(t => !['Today', 'Ongoing'].includes(t.dueDate) && t.status !== 'completed' && t.status !== 'overdue').map(task => (
                  <TaskCard key={task.id} task={task} onComplete={handleComplete} onSelect={onTaskSelect} />
                ))}
              </>
            )}

            {/* Completed Section */}
            {completedTasks.length > 0 && (
              <>
                <SectionHeader label="COMPLETED" count={completedTasks.length} color="#0D9488" />
                {completedTasks.map(task => (
                  <TaskCard key={task.id} task={task} onComplete={handleComplete} onSelect={onTaskSelect} />
                ))}
              </>
            )}

            {/* All done state */}
            {tasks.every(t => t.status === 'completed') && (
              <div className="flex flex-col items-center justify-center py-16 px-8">
                <div className="w-16 h-16 rounded-full bg-[#DCFCE7] flex items-center justify-center mb-4 animate-bounce-check">
                  <span className="text-3xl">🎉</span>
                </div>
                <h3 className="text-[18px] font-semibold text-[#0F1D3C] mb-2">You're all caught up, {currentPatient.name}!</h3>
                <p className="text-[14px] text-[#64748B] text-center">Next task: HbA1c Blood Test — due in 3 months</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

const SectionHeader: React.FC<{ label: string; count: number; color: string }> = ({ label, count, color }) => (
  <div className="flex items-center gap-2 px-4 py-1.5 bg-[#F8FAFC] mt-2 mb-1">
    <span className="relative flex h-2 w-2">
      <span className="relative inline-flex rounded-full h-2 w-2" style={{ backgroundColor: color }} />
    </span>
    <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
      {label} ({count})
    </span>
  </div>
);
