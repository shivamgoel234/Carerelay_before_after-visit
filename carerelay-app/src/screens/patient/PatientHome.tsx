import React, { useEffect, useState } from 'react';
import { Bell, AlertTriangle, ChevronRight, CheckCheck, Loader2 } from 'lucide-react';
import { Task } from '../../types';
import { TaskCard } from '../../components/patient/TaskCard';
import { DailyProgressCard } from '../../components/patient/DailyProgressCard';
import { TaskCardSkeleton } from '../../components/shared/Skeleton';
import { CountBadge } from '../../components/shared/Badge';
import {
  getPatientNotifications,
  markAllPatientNotificationsRead,
  markPatientNotificationRead,
  type PatientDashboardPatient,
  type PatientNotification,
} from '../../lib/api';

interface PatientHomeProps {
  tasks: Task[];
  patient?: PatientDashboardPatient | null;
  onTaskSelect: (task: Task) => void;
  onTaskComplete: (taskId: string) => void;
  loading?: boolean;
}

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export const PatientHome: React.FC<PatientHomeProps> = ({ tasks, patient, onTaskSelect, onTaskComplete, loading = false }) => {
  const [notifications, setNotifications] = useState<PatientNotification[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationError, setNotificationError] = useState<string | null>(null);

  const overdueTasks = tasks.filter(t => t.status === 'overdue');
  const urgentTasks = tasks.filter(t => t.priority === 'P0' && t.status !== 'completed' && t.status !== 'blocked');
  const todayTasks = tasks.filter(t => t.dueDate === 'Today' && t.priority !== 'P0' && t.status === 'pending');
  const blockedTasks = tasks.filter(t => t.status === 'blocked');
  const ongoingTasks = tasks.filter(t => t.dueDate === 'Ongoing' && t.status !== 'completed' && t.status !== 'blocked');
  const completedTasks = tasks.filter(t => t.status === 'completed');
  const totalCompleted = completedTasks.length;
  const totalTasks = tasks.length;
  const remaining = tasks.filter(t => t.status === 'pending' && t.dueDate === 'Today').length;
  const unreadCount = notifications.filter(notification => !notification.readAt).length;

  const loadNotifications = async () => {
    try {
      setNotificationsLoading(true);
      setNotificationError(null);
      const data = await getPatientNotifications();
      setNotifications(data.notifications);
    } catch (err) {
      console.error('Failed to load notifications:', err);
      setNotificationError('Could not load notifications.');
    } finally {
      setNotificationsLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleToggleNotifications = async () => {
    const nextOpen = !notificationsOpen;
    setNotificationsOpen(nextOpen);
    if (nextOpen) await loadNotifications();
  };

  const handleNotificationClick = async (notification: PatientNotification) => {
    if (notification.readAt) return;
    setNotifications(prev => prev.map(item =>
      item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item
    ));
    try {
      await markPatientNotificationRead(notification.id);
    } catch (err) {
      console.error('Failed to mark notification read:', err);
      await loadNotifications();
    }
  };

  const handleMarkAllRead = async () => {
    const readAt = new Date().toISOString();
    setNotifications(prev => prev.map(item => ({ ...item, readAt: item.readAt ?? readAt })));
    try {
      await markAllPatientNotificationsRead();
    } catch (err) {
      console.error('Failed to mark notifications read:', err);
      await loadNotifications();
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 pt-5 pb-3 bg-white border-b border-[#F1F5F9]">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[22px] font-bold text-[#0F1D3C] leading-tight">
              {getGreeting()}, {patient?.name || 'Patient'} 👋
            </h1>
            <p className="text-[13px] text-[#64748B] mt-0.5">{today}</p>
          </div>
          <div className="relative">
            <button
              onClick={handleToggleNotifications}
              aria-label="Open notifications"
              data-saathi-target="notification_bell"
              className="w-10 h-10 flex items-center justify-center rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] transition-colors"
            >
              <Bell size={20} className="text-[#64748B]" />
            </button>
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5">
                <CountBadge count={unreadCount} />
              </span>
            )}
            {notificationsOpen && (
              <div className="absolute right-0 top-12 z-40 w-[340px] max-w-[calc(100vw-32px)] rounded-[12px] border border-[#D8E4F3] bg-white shadow-xl overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-[#F1F5F9]">
                  <div>
                    <p className="text-[14px] font-bold text-[#0F1D3C]">Notifications</p>
                    <p className="text-[11px] text-[#64748B]">{unreadCount} unread</p>
                  </div>
                  <button
                    onClick={handleMarkAllRead}
                    disabled={unreadCount === 0}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1B4FD8] disabled:text-[#94A3B8]"
                  >
                    <CheckCheck size={13} /> Mark all read
                  </button>
                </div>
                <div className="max-h-[360px] overflow-y-auto">
                  {notificationsLoading ? (
                    <div className="flex items-center justify-center gap-2 py-8 text-[13px] text-[#64748B]">
                      <Loader2 size={14} className="animate-spin" /> Loading notifications
                    </div>
                  ) : notificationError ? (
                    <div className="p-4">
                      <p className="text-[13px] text-[#B91C1C] mb-2">{notificationError}</p>
                      <button onClick={loadNotifications} className="text-[12px] font-semibold text-[#1B4FD8]">Retry</button>
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="px-5 py-8 text-center">
                      <p className="text-[14px] font-semibold text-[#0F1D3C]">Nothing new</p>
                      <p className="text-[12px] text-[#64748B] mt-1">Care plan updates and document alerts will appear here.</p>
                    </div>
                  ) : (
                    notifications.map(notification => (
                      <button
                        key={notification.id}
                        onClick={() => handleNotificationClick(notification)}
                        className={`w-full text-left px-4 py-3 border-b border-[#F1F5F9] hover:bg-[#F8FAFC] transition-colors ${notification.readAt ? 'bg-white' : 'bg-[#EFF6FF]'}`}
                      >
                        <div className="flex items-start gap-2">
                          {!notification.readAt && <span className="mt-1.5 h-2 w-2 rounded-full bg-[#1B4FD8] flex-shrink-0" />}
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-semibold text-[#0F1D3C]">{notification.title}</p>
                            {notification.body && <p className="text-[12px] text-[#64748B] mt-0.5 leading-snug">{notification.body}</p>}
                            <p className="text-[11px] text-[#94A3B8] mt-1">{formatNotificationTime(notification.createdAt)}</p>
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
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
                  <TaskCard key={task.id} task={task} onComplete={onTaskComplete} onSelect={onTaskSelect} />
                ))}
              </>
            )}

            {/* Overdue Section */}
            {overdueTasks.filter(t => t.priority !== 'P0').length > 0 && (
              <>
                <SectionHeader label="OVERDUE" count={overdueTasks.filter(t => t.priority !== 'P0').length} color="#DC2626" />
                {overdueTasks.filter(t => t.priority !== 'P0').map(task => (
                  <TaskCard key={task.id} task={task} onComplete={onTaskComplete} onSelect={onTaskSelect} />
                ))}
              </>
            )}

            {/* Today Section */}
            {todayTasks.length > 0 && (
              <>
                <SectionHeader label="TODAY" count={todayTasks.length} color="#2563EB" />
                {todayTasks.map(task => (
                  <TaskCard key={task.id} task={task} onComplete={onTaskComplete} onSelect={onTaskSelect} />
                ))}
              </>
            )}

            {/* Blocked Section */}
            {blockedTasks.length > 0 && (
              <>
                <SectionHeader label="REPORTED TO DOCTOR" count={blockedTasks.length} color="#D97706" />
                {blockedTasks.map(task => (
                  <TaskCard key={task.id} task={task} onComplete={onTaskComplete} onSelect={onTaskSelect} />
                ))}
              </>
            )}

            {/* Ongoing Section */}
            {ongoingTasks.length > 0 && (
              <>
                <SectionHeader label="ONGOING" count={ongoingTasks.length} color="#059669" />
                {ongoingTasks.map(task => (
                  <TaskCard key={task.id} task={task} onComplete={onTaskComplete} onSelect={onTaskSelect} />
                ))}
              </>
            )}

            {/* Upcoming / Other */}
            {tasks.filter(t => !['Today', 'Ongoing'].includes(t.dueDate) && t.status !== 'completed' && t.status !== 'overdue' && t.status !== 'blocked').length > 0 && (
              <>
                <SectionHeader label="UPCOMING" count={tasks.filter(t => !['Today', 'Ongoing'].includes(t.dueDate) && t.status !== 'completed' && t.status !== 'overdue' && t.status !== 'blocked').length} color="#94A3B8" />
                {tasks.filter(t => !['Today', 'Ongoing'].includes(t.dueDate) && t.status !== 'completed' && t.status !== 'overdue' && t.status !== 'blocked').map(task => (
                  <TaskCard key={task.id} task={task} onComplete={onTaskComplete} onSelect={onTaskSelect} />
                ))}
              </>
            )}

            {/* Completed Section */}
            {completedTasks.length > 0 && (
              <>
                <SectionHeader label="COMPLETED" count={completedTasks.length} color="#0D9488" />
                {completedTasks.map(task => (
                  <TaskCard key={task.id} task={task} onComplete={onTaskComplete} onSelect={onTaskSelect} />
                ))}
              </>
            )}

            {/* All done state */}
            {tasks.every(t => t.status === 'completed') && (
              <div className="flex flex-col items-center justify-center py-16 px-8">
                <div className="w-16 h-16 rounded-full bg-[#DCFCE7] flex items-center justify-center mb-4 animate-bounce-check">
                  <span className="text-3xl">🎉</span>
                </div>
                <h3 className="text-[18px] font-bold text-[#0F1D3C] mb-2">Good morning, {patient?.name?.split(' ')[0]}</h3>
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

function formatNotificationTime(value: string) {
  const date = new Date(value);
  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.floor(diffMs / 60000);
  if (diffMinutes < 1) return 'Just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
