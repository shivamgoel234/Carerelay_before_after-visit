import React, { useEffect, useRef, useState } from 'react';
import { LoginScreen } from './screens/auth/LoginScreen';
import { PatientHome } from './screens/patient/PatientHome';
import { TaskDetail } from './screens/patient/TaskDetail';
import { VisitBrief } from './screens/patient/VisitBrief';
import { Documents } from './screens/patient/Documents';
import { AskChat } from './screens/patient/AskChat';
import { Vitals } from './screens/patient/Vitals';
import { BottomNav, PatientTab } from './components/patient/BottomNav';
import { DoctorSidebar, DoctorTab } from './components/doctor/DoctorSidebar';
import { DoctorDashboard } from './screens/doctor/DoctorDashboard';
import { DoctorInbox } from './screens/doctor/DoctorInbox';
import { PlanReview } from './screens/doctor/PlanReview';
import { PatientPortfolio } from './screens/doctor/PatientPortfolio';
import { PatientDetail } from './screens/doctor/PatientDetail';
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
type RealtimeEscalationRow = {
  id: string;
  patient_id: string;
  severity: Escalation['severity'];
  message: string;
  created_at: string;
  acknowledged?: boolean;
  type?: string;
};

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

  // Doctor state
  const [doctorTab, setDoctorTab] = useState<DoctorTab>('dashboard');
  const [reviewingDraftId, setReviewingDraftId] = useState<string | null>(null);
  const [selectedPatient, setSelectedPatient] = useState<DoctorPatientRecord | null>(null);
  const [doctorKpis, setDoctorKpis] = useState<DoctorDashboardKpis | undefined>(undefined);
  const [doctorPatients, setDoctorPatients] = useState<DoctorPatientRecord[]>([]);
  const doctorPatientsRef = useRef<DoctorPatientRecord[]>([]);

  const addToast = (type: ToastItem['type'], message: string) => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, type, message }]);
  };

  const dismissToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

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
        setRole(null);
      } else {
        const userRole = session.user?.user_metadata?.role as AppRole | undefined;
        // Only set role if we actually have a role in metadata
        // Avoids overriding handleLogin's role set for demo accounts without metadata
        if (userRole) setRole(userRole);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    doctorPatientsRef.current = doctorPatients;
  }, [doctorPatients]);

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
          const data = await getDoctorDashboard();
          if (active) {
            setEscalations(data.escalations);
            setDoctorKpis(data.kpis);
            setDoctorPatients(data.patients);
          }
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
    if (role === 'doctor') {
      channel = supabase.channel('doctor-escalations')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'escalations' }, (payload) => {
          console.log('Realtime escalation update:', payload);
          if (payload.eventType === 'INSERT') {
            const newEsc = payload.new as RealtimeEscalationRow;
            // Look up patient name from already-loaded doctorPatients state
            // doctorPatients is loaded at role=doctor bootstrap — see loadData() above
            const knownPatient = doctorPatientsRef.current.find((patient) => patient.id === newEsc.patient_id);
            const mappedEsc: Escalation = {
              id: newEsc.id,
              patientId: newEsc.patient_id,
              patientName: knownPatient?.name ?? `Patient ${newEsc.patient_id.slice(0, 4)}`,
              severity: newEsc.severity,
              message: newEsc.message,
              time: new Date(newEsc.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
              acknowledged: newEsc.acknowledged ?? false,
              type: newEsc.type || 'SYSTEM_ALERT',
            };
            setEscalations(prev => [mappedEsc, ...prev]);
            addToast('warning', 'New escalation received!');
          } else if (payload.eventType === 'UPDATE') {
            setEscalations(prev => prev.map(e => e.id === payload.new.id ? { ...e, acknowledged: payload.new.acknowledged ?? false } : e));
          }
        })
        .subscribe();
    }

    return () => { 
      active = false; 
      if (channel) supabase.removeChannel(channel);
    };
  }, [role]);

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

  const handleAcknowledgeEscalation = async (id: string, note?: string) => {
    try {
      await acknowledgeEscalation(id, note);
      setEscalations(prev => prev.map(e =>
        e.id === id
          ? { ...e, acknowledged: true, acknowledgedBy: 'Dr. Sharma', acknowledgedAt: 'Just now' }
          : e
      ));
    } catch (err) {
      console.error('Failed to acknowledge:', err);
      addToast('error', 'Failed to acknowledge escalation.');
    }
  };

  const handleReviewPlan = (draftId: string) => {
    setReviewingDraftId(draftId);
  };

  const handlePatientSelect = (patient: DoctorPatientRecord) => {
    setSelectedPatient(patient);
  };

  const handleDoctorNavigate = (tab: DoctorTab) => {
    setDoctorTab(tab);
    setReviewingDraftId(null);
    setSelectedPatient(null);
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
          {/* Main content */}
          <div className="flex-1 overflow-hidden relative">
            {selectedTask ? (
              <TaskDetail
                task={tasks.find(t => t.id === selectedTask.id) || selectedTask}
                onBack={() => setSelectedTask(null)}
                onComplete={handleTaskComplete}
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
              <AskChat visitId={currentVisit?.id} />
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
          setSelectedPatient(null);
        }}
        pendingCount={doctorKpis?.pendingReview || 0}
        escalationCount={escalations.filter(e => !e.acknowledged).length}
      />

      {/* Main content area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="bg-white border-b border-[#E2E8F0] px-6 py-0 flex items-center justify-between h-14 flex-shrink-0">
          <div className="flex items-center gap-2">
            <h2 className="text-[16px] font-semibold text-[#0F1D3C] capitalize">
              {reviewingDraftId ? 'Plan Review' : selectedPatient ? selectedPatient.name : doctorTab}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => { setDoctorTab('templates'); setReviewingDraftId(null); setSelectedPatient(null); }}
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
          ) : selectedPatient ? (
            <PatientDetail
              patient={selectedPatient}
              onBack={() => setSelectedPatient(null)}
            />
          ) : doctorTab === 'dashboard' ? (
            <DoctorDashboard onNavigate={handleDoctorNavigate} escalations={escalations} kpis={doctorKpis} patients={doctorPatients} />
          ) : doctorTab === 'inbox' ? (
            <DoctorInbox onReviewPlan={handleReviewPlan} patients={doctorPatients} />
          ) : doctorTab === 'patients' ? (
            <PatientPortfolio onSelectPatient={handlePatientSelect} patients={doctorPatients} />
          ) : doctorTab === 'escalations' ? (
            <EscalationQueue escalations={escalations} onAcknowledge={handleAcknowledgeEscalation} patients={doctorPatients} onSelectPatient={(patient) => handlePatientSelect(patient)} />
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
