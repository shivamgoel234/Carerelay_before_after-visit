import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LoginScreen } from './screens/auth/LoginScreen';
import { PatientHome } from './screens/patient/PatientHome';
import { TaskDetail } from './screens/patient/TaskDetail';
import { VisitBrief } from './screens/patient/VisitBrief';
import { Documents } from './screens/patient/Documents';
import { AskChat } from './screens/patient/AskChat';
import { Vitals } from './screens/patient/Vitals';
import { BottomNav, PatientTab } from './components/patient/BottomNav';
import { SaathiFloatingButton } from './components/patient/SaathiFloatingButton';
import { SaathiPanel } from './components/patient/SaathiPanel';
import { DoctorSidebar, DoctorTab } from './components/doctor/DoctorSidebar';
import { DoctorDashboard } from './screens/doctor/DoctorDashboard';
import { DoctorInbox } from './screens/doctor/DoctorInbox';
import { PlanReview } from './screens/doctor/PlanReview';
import { PatientPortfolio } from './screens/doctor/PatientPortfolio';
import { PatientDetail, type DetailTab } from './screens/doctor/PatientDetail';
import { EscalationQueue } from './screens/doctor/EscalationQueue';
import { TemplateLibrary } from './screens/doctor/TemplateLibrary';
import { DoctorSettings } from './screens/doctor/DoctorSettings';
import { ToastContainer } from './components/shared/Toast';
import { Task, Escalation, Visit } from './types';
import { supabase } from './lib/supabase';
import {
  acknowledgeEscalation,
  completeTask,
  getDoctorDashboard,
  getPatientDashboard,
  type DoctorDashboardKpis,
  type DoctorPatientRecord,
  type PatientDashboardPatient,
} from './lib/api';

type ToastItem = { id: string; type: 'success' | 'error' | 'warning' | 'info'; message: string };
type AppRole = 'patient' | 'doctor';
type SelectedPatientView = { patient: DoctorPatientRecord; initialTab?: DetailTab };
const DOCTOR_DASHBOARD_FALLBACK_POLL_MS = 10000;

// Splash screen
const SplashScreen: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  useEffect(() => {
    const t = setTimeout(onDone, 1800);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div
      className="fixed inset-0 flex flex-col items-center justify-center z-[999]"
      style={{ background: 'radial-gradient(ellipse at center, #1B4FD8 0%, #0F1D3C 70%)' }}
    >
      <div className="flex flex-col items-center animate-scale-in">
        <div className="w-20 h-20 rounded-[20px] bg-white/10 flex items-center justify-center mb-4 animate-bounce-check">
          <span className="text-4xl">❤️‍🩹</span>
        </div>
        <h1 className="text-[28px] font-bold text-white mb-2">CareRelay</h1>
        <p className="text-[14px] text-[#93C5FD] text-center">Your doctor's plan. Your daily action.</p>
      </div>
    </div>
  );
};

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [role, setRole] = useState<AppRole | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Shared state
  const [tasks, setTasks] = useState<Task[]>([]);
  const [escalations, setEscalations] = useState<Escalation[]>([]);

  const [patientTab, setPatientTab] = useState<PatientTab>('tasks');
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [currentPatientProfile, setCurrentPatientProfile] = useState<PatientDashboardPatient | null>(null);
  const [currentVisit, setCurrentVisit] = useState<Visit | undefined>(undefined);
  const [saathiOpen, setSaathiOpen] = useState(false);
  const [activeGuideTarget, setActiveGuideTarget] = useState<string | null>(null);

  // Doctor state
  const [doctorTab, setDoctorTab] = useState<DoctorTab>('dashboard');
  const [reviewingDraftId, setReviewingDraftId] = useState<string | null>(null);
  const [selectedPatientView, setSelectedPatientView] = useState<SelectedPatientView | null>(null);
  const [patientDetailRefreshKey, setPatientDetailRefreshKey] = useState(0);
  const [doctorRealtimeDegraded, setDoctorRealtimeDegraded] = useState(false);
  const [doctorKpis, setDoctorKpis] = useState<DoctorDashboardKpis | undefined>(undefined);
  const [doctorPatients, setDoctorPatients] = useState<DoctorPatientRecord[]>([]);
  const doctorPatientsRef = useRef<DoctorPatientRecord[]>([]);
  const selectedPatientViewRef = useRef<SelectedPatientView | null>(null);
  const knownEscalationIdsRef = useRef<Set<string>>(new Set());
  const doctorDashboardRefreshRef = useRef<ReturnType<typeof window.setTimeout> | undefined>(undefined);
  const patientDashboardRefreshRef = useRef<ReturnType<typeof window.setTimeout> | undefined>(undefined);

  const addToast = useCallback((type: ToastItem['type'], message: string) => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, type, message }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const resetRoleState = useCallback(() => {
    setTasks([]);
    setEscalations([]);
    setPatientTab('tasks');
    setSelectedTask(null);
    setCurrentPatientProfile(null);
    setCurrentVisit(undefined);
    setSaathiOpen(false);
    setActiveGuideTarget(null);
    setDoctorTab('dashboard');
    setReviewingDraftId(null);
    setSelectedPatientView(null);
    setPatientDetailRefreshKey((value) => value + 1);
    setDoctorKpis(undefined);
    setDoctorPatients([]);
    setDoctorRealtimeDegraded(false);
    knownEscalationIdsRef.current = new Set();
    if (doctorDashboardRefreshRef.current) {
      window.clearTimeout(doctorDashboardRefreshRef.current);
      doctorDashboardRefreshRef.current = undefined;
    }
  }, []);

  // Load Auth Session — role driven ONLY by Supabase auth state
  useEffect(() => {
    // Initial session restore
    supabase.auth.getSession().then(({ data: { session } }) => {
      const userRole = session?.user?.user_metadata?.role as AppRole | undefined;
      setRole(userRole ?? null);
    });

    // Ongoing auth changes (sign in, sign out, token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        resetRoleState();
        setRole(null);
      } else {
        const userRole = session.user?.user_metadata?.role as AppRole | undefined;
        // Only set role if we actually have a role in metadata
        // Avoids overriding handleLogin's role set for demo accounts without metadata
        if (userRole) setRole(userRole);
      }
    });

    return () => subscription.unsubscribe();
  }, [resetRoleState]);

  useEffect(() => {
    doctorPatientsRef.current = doctorPatients;
  }, [doctorPatients]);

  useEffect(() => {
    selectedPatientViewRef.current = selectedPatientView;
  }, [selectedPatientView]);

  const handleSignOut = useCallback(async (mode: 'signout' | 'switch' = 'signout') => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error('Failed to sign out:', err);
    } finally {
      resetRoleState();
      setRole(null);
      addToast('info', mode === 'switch' ? 'Choose a role to continue.' : 'Signed out.');
    }
  }, [addToast, resetRoleState]);

  const refreshDoctorDashboard = useCallback(async (
    reason = 'manual',
    options: { notifyNewEscalation?: boolean; refreshSelectedPatient?: boolean } = {}
  ) => {
    const previousIds = knownEscalationIdsRef.current;
    const data = await getDoctorDashboard();
    const newOpenEscalation = data.escalations.some((item) => !item.acknowledged && !previousIds.has(item.id));

    setEscalations(data.escalations);
    setDoctorKpis(data.kpis);
    setDoctorPatients(data.patients);
    knownEscalationIdsRef.current = new Set(data.escalations.map((item) => item.id));

    const currentView = selectedPatientViewRef.current;
    if (currentView) {
      const updatedPatient = data.patients.find((item) => item.id === currentView.patient.id);
      if (updatedPatient) {
        setSelectedPatientView((prev) =>
          prev && prev.patient.id === updatedPatient.id ? { ...prev, patient: updatedPatient } : prev
        );
      }
      if (options.refreshSelectedPatient) {
        setPatientDetailRefreshKey((value) => value + 1);
      }
    }

    if (options.notifyNewEscalation && newOpenEscalation) {
      addToast('warning', 'New escalation received!');
    }

    console.log(`[doctor-dashboard] refreshed: ${reason}`);
    return data;
  }, [addToast]);

  const scheduleDoctorDashboardRefresh = useCallback((
    reason = 'scheduled',
    options: { notifyNewEscalation?: boolean; refreshSelectedPatient?: boolean } = {}
  ) => {
    if (doctorDashboardRefreshRef.current) {
      window.clearTimeout(doctorDashboardRefreshRef.current);
    }
    doctorDashboardRefreshRef.current = window.setTimeout(() => {
      refreshDoctorDashboard(reason, options).catch((err) => {
        console.error('Failed to refresh doctor dashboard:', err);
        addToast('error', 'Could not refresh doctor dashboard.');
      });
    }, 350);
  }, [addToast, refreshDoctorDashboard]);

  // Fetch initial data based on role
  useEffect(() => {
    if (!role) return;

    let active = true;
    const loadData = async () => {
      setLoadingData(true);
      try {
        if (role === 'patient') {
          const data = await getPatientDashboard();
          if (active) {
            setTasks(data.tasks);
            setCurrentPatientProfile(data.patient);
            setCurrentVisit(data.currentVisit ?? undefined);
          }
        } else if (role === 'doctor') {
          await refreshDoctorDashboard('initial-load');
        }
      } catch (err) {
        console.error('Failed to load dashboard:', err);
        addToast('error', 'Failed to connect to backend.');
      } finally {
        if (active) setLoadingData(false);
      }
    };

    loadData();

    let channel: Parameters<typeof supabase.removeChannel>[0] | undefined;
    let closingRealtime = false;
    let realtimeWarningShown = false;
    if (role === 'doctor') {
      channel = supabase.channel('doctor-escalations')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'escalations' }, (payload) => {
          console.log('Realtime escalation update:', payload);
          scheduleDoctorDashboardRefresh(`realtime-${payload.eventType}`, {
            notifyNewEscalation: payload.eventType === 'INSERT',
            refreshSelectedPatient: true,
          });
        })
        .subscribe((status) => {
          console.log('Doctor realtime status:', status);
          if (status === 'SUBSCRIBED') {
            setDoctorRealtimeDegraded(false);
            realtimeWarningShown = false;
          }
          if (status === 'CLOSED' && closingRealtime) return;
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            setDoctorRealtimeDegraded(true);
            if (!realtimeWarningShown) {
              addToast('warning', 'Realtime updates paused. Periodic refresh is active.');
              realtimeWarningShown = true;
            }
          }
        });
    }

    return () => { 
      active = false; 
      closingRealtime = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [addToast, refreshDoctorDashboard, role, scheduleDoctorDashboardRefresh]);

  useEffect(() => {
    if (role !== 'doctor') return;

    const poll = window.setInterval(() => {
      refreshDoctorDashboard('fallback-poll').catch((err) => {
        console.error('Doctor dashboard fallback refresh failed:', err);
      });
    }, DOCTOR_DASHBOARD_FALLBACK_POLL_MS);

    const refreshOnResume = () => {
      refreshDoctorDashboard('resume').catch((err) => {
        console.error('Doctor dashboard resume refresh failed:', err);
      });
    };

    window.addEventListener('focus', refreshOnResume);
    window.addEventListener('online', refreshOnResume);
    return () => {
      window.clearInterval(poll);
      window.removeEventListener('focus', refreshOnResume);
      window.removeEventListener('online', refreshOnResume);
    };
  }, [refreshDoctorDashboard, role]);

  useEffect(() => {
    if (role !== 'patient' || !currentPatientProfile?.id) return;

    let active = true;
    const patientId = currentPatientProfile.id;

    const scheduleRefresh = () => {
      if (patientDashboardRefreshRef.current) {
        window.clearTimeout(patientDashboardRefreshRef.current);
      }

      patientDashboardRefreshRef.current = window.setTimeout(async () => {
        try {
          const data = await getPatientDashboard();
          if (!active) return;
          setTasks(data.tasks);
          setCurrentPatientProfile(data.patient);
          setCurrentVisit(data.currentVisit ?? undefined);
        } catch (err) {
          console.error('Failed to refresh patient dashboard after realtime update:', err);
        }
      }, 250);
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') scheduleRefresh();
    };

    const channel = supabase.channel(`patient-care-plan-${patientId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'tasks',
        filter: `patient_id=eq.${patientId}`,
      }, scheduleRefresh)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'visits',
        filter: `patient_id=eq.${patientId}`,
      }, scheduleRefresh)
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') {
          console.error('Patient care plan realtime channel failed.');
        }
      });

    window.addEventListener('focus', scheduleRefresh);
    window.addEventListener('online', scheduleRefresh);
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      active = false;
      if (patientDashboardRefreshRef.current) {
        window.clearTimeout(patientDashboardRefreshRef.current);
        patientDashboardRefreshRef.current = undefined;
      }
      window.removeEventListener('focus', scheduleRefresh);
      window.removeEventListener('online', scheduleRefresh);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      supabase.removeChannel(channel);
    };
  }, [role, currentPatientProfile?.id]);

  // handleLogin is called after successful Supabase signInWithPassword
  // It sets the role directly (for demo accounts that may not have user_metadata.role)
  // and shows the welcome toast
  const handleLogin = (selectedRole: AppRole) => {
    setRole(selectedRole); // Explicit role set takes priority over metadata
    addToast('success', selectedRole === 'patient' ? 'Welcome back, Carlos! 👋' : 'Welcome, Dr. Sharma! 🩺');
  };

  const handleTaskComplete = async (taskId: string) => {
    // Optimistic UI update — mark complete immediately
    setTasks(prev => prev.map(t =>
      t.id === taskId
        ? { ...t, status: 'completed' as const, completedAt: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) }
        : t
    ));
    setSelectedTask(null);
    // Persist to backend — fire and forget (optimistic already done above)
    try {
      await completeTask(taskId);
      addToast('success', 'Task marked complete! Great work keeping yourself healthy. 🌟');
    } catch (err) {
      console.error('Failed to persist task completion:', err);
      // Rollback optimistic update on failure
      setTasks(prev => prev.map(t =>
        t.id === taskId ? { ...t, status: 'pending' as const, completedAt: undefined } : t
      ));
      addToast('error', 'Could not save task — please try again.');
    }
  };

  const handleTaskDetailPersisted = (taskId: string, status: Task['status'], patch: Partial<Task> = {}) => {
    setTasks(prev => prev.map(t =>
      t.id === taskId
        ? {
            ...t,
            ...patch,
            status,
            completedAt: status === 'completed'
              ? new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
              : undefined,
          }
        : t
    ));
    setSelectedTask(null);
    addToast(
      status === 'completed' ? 'success' : 'warning',
      status === 'completed'
        ? 'Task marked complete! Great work keeping yourself healthy.'
        : 'Your doctor has been notified about this blocked task.'
    );
  };

  const handleSaathiHighlight = (target: string | null) => {
    setActiveGuideTarget(target);
    if (target) {
      window.setTimeout(() => {
        setActiveGuideTarget(prev => prev === target ? null : prev);
      }, 4500);
    }
  };

  const handleAcknowledgeEscalation = async (id: string, note?: string) => {
    try {
      await acknowledgeEscalation(id, note);
      await refreshDoctorDashboard('acknowledge-escalation', { refreshSelectedPatient: true });
      addToast('success', 'Escalation acknowledged.');
    } catch (err) {
      console.error('Failed to acknowledge:', err);
      addToast('error', 'Failed to acknowledge escalation.');
    }
  };

  const handleEscalationChanged = async () => {
    try {
      await refreshDoctorDashboard('escalation-action', { refreshSelectedPatient: true });
      addToast('success', 'Escalation status updated.');
    } catch (err) {
      console.error('Failed to refresh after escalation action:', err);
      addToast('error', 'Escalation updated, but refresh failed.');
    }
  };

  const handleReviewPlan = (draftId: string) => {
    setReviewingDraftId(draftId);
  };

  const handlePatientSelect = (patient: DoctorPatientRecord, initialTab: DetailTab = 'overview') => {
    setSelectedPatientView({ patient, initialTab });
  };

  const handleDoctorNavigate = (tab: DoctorTab) => {
    setDoctorTab(tab);
    setReviewingDraftId(null);
    setSelectedPatientView(null);
  };

  // Splash
  if (showSplash) {
    return <SplashScreen onDone={() => setShowSplash(false)} />;
  }

  // Auth
  if (!role) {
    return (
      <>
        <LoginScreen onLogin={handleLogin} />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Patient App
  if (role === 'patient') {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#E5E7EB]">
        {/* Mobile frame */}
        <div
          className="relative bg-white overflow-hidden flex flex-col shadow-2xl"
          style={{
            width: 'min(480px, 100vw)',
            height: '100vh',
            maxHeight: '100vh',
          }}
        >
          {!selectedTask && (
            <div className="absolute right-3 top-3 z-40 flex items-center gap-1">
              <button
                onClick={() => handleSignOut('switch')}
                className="rounded-full bg-white/90 border border-[#E2E8F0] px-2.5 py-1 text-[10px] font-semibold text-[#1B4FD8] shadow-sm backdrop-blur"
              >
                Switch role
              </button>
              <button
                onClick={() => handleSignOut('signout')}
                className="rounded-full bg-white/90 border border-[#E2E8F0] px-2.5 py-1 text-[10px] font-semibold text-[#64748B] shadow-sm backdrop-blur"
              >
                Sign out
              </button>
            </div>
          )}
          {/* Main content */}
          <div className={`flex-1 overflow-hidden relative ${activeGuideTarget ? `saathi-guide-active saathi-guide-${activeGuideTarget}` : ''}`}>
            {selectedTask ? (
              <TaskDetail
                task={tasks.find(t => t.id === selectedTask.id) || selectedTask}
                visit={currentVisit}
                onBack={() => setSelectedTask(null)}
                onTaskPersisted={handleTaskDetailPersisted}
                onAskAboutThis={(taskTitle) => {
                  setSelectedTask(null);
                  setPatientTab('ask');
                  // AskChat will receive the task title via sessionStorage for pre-fill
                  sessionStorage.setItem('careRelay_askContext', `I have a question about my task: "${taskTitle}"`);
                }}
              />
            ) : patientTab === 'tasks' ? (
              <PatientHome
                tasks={tasks}
                patient={currentPatientProfile}
                onTaskSelect={(task) => setSelectedTask(task)}
                onTaskComplete={handleTaskComplete}
                loading={loadingData}
              />
            ) : patientTab === 'visit' ? (
              <VisitBrief visit={currentVisit} />
            ) : patientTab === 'docs' ? (
              <Documents />
            ) : patientTab === 'ask' ? (
              <AskChat visit={currentVisit} />
            ) : (
              <Vitals />
            )}
          </div>

          {/* Bottom nav — hidden when task detail is open */}
          {!selectedTask && (
            <BottomNav
              activeTab={patientTab}
              onTabChange={setPatientTab}
            />
          )}
          {!selectedTask && (
            <>
              <SaathiFloatingButton onClick={() => setSaathiOpen(true)} isActive={saathiOpen} />
              <SaathiPanel
                isOpen={saathiOpen}
                activeTab={patientTab}
                onClose={() => {
                  setSaathiOpen(false);
                  handleSaathiHighlight(null);
                }}
                onNavigate={setPatientTab}
                onHighlightTarget={handleSaathiHighlight}
              />
            </>
          )}
        </div>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  // Doctor Portal
  return (
    <div className="flex h-screen overflow-hidden bg-[#F8FAFC]">
      {/* Sidebar */}
      <DoctorSidebar
        activeTab={doctorTab}
        onTabChange={(tab) => {
          setDoctorTab(tab);
          setReviewingDraftId(null);
          setSelectedPatientView(null);
        }}
        pendingCount={doctorKpis?.pendingReview || 0}
        escalationCount={escalations.filter(e => !e.acknowledged).length}
        onSwitchRole={() => handleSignOut('switch')}
        onSignOut={() => handleSignOut('signout')}
      />

      {/* Main content area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="bg-white border-b border-[#E2E8F0] px-4 sm:px-6 py-2 flex items-center justify-between gap-2 min-h-14 flex-shrink-0 flex-wrap">
          <div className="flex items-center gap-2">
            <h2 className="text-[16px] font-semibold text-[#0F1D3C] capitalize">
              {reviewingDraftId ? 'Plan Review' : selectedPatientView ? selectedPatientView.patient.name : doctorTab}
            </h2>
            {doctorRealtimeDegraded && (
              <span className="text-[11px] font-semibold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-full px-2 py-0.5">
                Realtime fallback
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => { setDoctorTab('templates'); setReviewingDraftId(null); setSelectedPatientView(null); }}
              className="text-[13px] font-semibold text-white bg-[#1B4FD8] px-3 py-1.5 rounded-[8px] hover:bg-[#1744C0] transition-colors"
            >
              + New Plan
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 flex overflow-hidden">
          {reviewingDraftId ? (
            <PlanReview
              draftId={reviewingDraftId}
              onBack={() => setReviewingDraftId(null)}
            />
          ) : selectedPatientView ? (
            <PatientDetail
              patient={selectedPatientView.patient}
              initialTab={selectedPatientView.initialTab}
              refreshKey={patientDetailRefreshKey}
              onBack={() => setSelectedPatientView(null)}
            />
          ) : doctorTab === 'dashboard' ? (
            <DoctorDashboard onNavigate={handleDoctorNavigate} escalations={escalations} kpis={doctorKpis} patients={doctorPatients} />
          ) : doctorTab === 'inbox' ? (
            <DoctorInbox onReviewPlan={handleReviewPlan} patients={doctorPatients} />
          ) : doctorTab === 'patients' ? (
            <PatientPortfolio onSelectPatient={handlePatientSelect} patients={doctorPatients} />
          ) : doctorTab === 'escalations' ? (
            <EscalationQueue
              escalations={escalations}
              onAcknowledge={handleAcknowledgeEscalation}
              onEscalationChanged={handleEscalationChanged}
              patients={doctorPatients}
              onSelectPatient={handlePatientSelect}
            />
          ) : doctorTab === 'templates' ? (
            <TemplateLibrary />
          ) : (
            <DoctorSettings />
          )}
        </div>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export const TemplatesPlaceholder: React.FC = () => (
  <div className="flex-1 p-6">
    <h1 className="text-[24px] font-bold text-[#0F1D3C] mb-2">Template Library</h1>
    <p className="text-[14px] text-[#64748B] mb-6">Pre-built care plan packs for common conditions</p>
    <div className="grid grid-cols-3 gap-4">
      {[
        { name: 'Type 2 Diabetes — Initial', specialty: 'Endocrinology', tasks: 10, emoji: '🩸' },
        { name: 'Hypertension — Initial', specialty: 'Cardiology', tasks: 9, emoji: '❤️' },
        { name: 'Post-Stent / CAD', specialty: 'Cardiology', tasks: 9, emoji: '🫀' },
        { name: 'Asthma — Acute Episode', specialty: 'Respiratory', tasks: 6, emoji: '🫁' },
        { name: 'Depression/Anxiety', specialty: 'Mental Health', tasks: 8, emoji: '🧠' },
        { name: 'Create Custom Pack', specialty: 'All specialties', tasks: 0, emoji: '➕' },
      ].map(t => (
        <div key={t.name} className="bg-white border border-[#E2E8F0] rounded-[14px] p-5 shadow-sm hover:border-[#1B4FD8] hover:shadow-md cursor-pointer transition-all">
          <span className="text-3xl mb-3 block">{t.emoji}</span>
          <p className="text-[15px] font-semibold text-[#0F1D3C] mb-1">{t.name}</p>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-[#1B4FD8] bg-[#EFF6FF] px-2 py-0.5 rounded-full">{t.specialty}</span>
            {t.tasks > 0 && <span className="text-[12px] text-[#64748B]">{t.tasks} tasks</span>}
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const SettingsPlaceholder: React.FC = () => (
  <div className="flex-1 p-6">
    <h1 className="text-[24px] font-bold text-[#0F1D3C] mb-2">Settings</h1>
    <p className="text-[14px] text-[#64748B]">Doctor portal settings and preferences</p>
  </div>
);
