import React, { useState, useEffect } from 'react';
import { LoginScreen } from './screens/auth/LoginScreen';
import { PatientHome } from './screens/patient/PatientHome';
import { TaskDetail } from './screens/patient/TaskDetail';
import { VisitBrief } from './screens/patient/VisitBrief';
import { Documents } from './screens/patient/Documents';
import { AskChat } from './screens/patient/AskChat';
import { BottomNav, PatientTab } from './components/patient/BottomNav';
import { DoctorSidebar, DoctorTab } from './components/doctor/DoctorSidebar';
import { DoctorDashboard } from './screens/doctor/DoctorDashboard';
import { DoctorInbox } from './screens/doctor/DoctorInbox';
import { PlanReview } from './screens/doctor/PlanReview';
import { PatientPortfolio } from './screens/doctor/PatientPortfolio';
import { PatientDetail } from './screens/doctor/PatientDetail';
import { EscalationQueue } from './screens/doctor/EscalationQueue';
import { ToastContainer } from './components/shared/Toast';
import { Task, Patient, escalations, pendingPlanDrafts } from './data/mockData';

type ToastItem = { id: string; type: 'success' | 'error' | 'warning' | 'info'; message: string };
type AppRole = 'patient' | 'doctor';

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

  // Patient state
  const [patientTab, setPatientTab] = useState<PatientTab>('tasks');
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  // Doctor state
  const [doctorTab, setDoctorTab] = useState<DoctorTab>('dashboard');
  const [reviewingDraftId, setReviewingDraftId] = useState<string | null>(null);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  const addToast = (type: ToastItem['type'], message: string) => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, type, message }]);
  };

  const dismissToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const handleLogin = (selectedRole: AppRole) => {
    setRole(selectedRole);
    addToast('success', selectedRole === 'patient' ? 'Welcome back, Carlos!' : 'Welcome, Dr. Sharma!');
  };

  const handleTaskComplete = (_taskId: string) => {
    addToast('success', 'Task marked complete! Great work keeping yourself healthy.');
    setSelectedTask(null);
  };

  const handleReviewPlan = (draftId: string) => {
    setReviewingDraftId(draftId);
  };

  const handlePatientSelect = (patient: Patient) => {
    setSelectedPatient(patient);
  };

  const handleDoctorNavigate = (tab: string) => {
    setDoctorTab(tab as DoctorTab);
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
                task={selectedTask}
                onBack={() => setSelectedTask(null)}
                onComplete={handleTaskComplete}
              />
            ) : patientTab === 'tasks' ? (
              <PatientHome
                onTaskSelect={(task) => setSelectedTask(task)}
              />
            ) : patientTab === 'visit' ? (
              <VisitBrief />
            ) : patientTab === 'docs' ? (
              <Documents />
            ) : (
              <AskChat />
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
        pendingCount={pendingPlanDrafts.length}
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
            <button className="text-[13px] font-semibold text-white bg-[#1B4FD8] px-3 py-1.5 rounded-[8px] hover:bg-[#1744C0] transition-colors">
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
            <DoctorDashboard onNavigate={handleDoctorNavigate} />
          ) : doctorTab === 'inbox' ? (
            <DoctorInbox onReviewPlan={handleReviewPlan} />
          ) : doctorTab === 'patients' ? (
            <PatientPortfolio onSelectPatient={handlePatientSelect} />
          ) : doctorTab === 'escalations' ? (
            <EscalationQueue />
          ) : doctorTab === 'templates' ? (
            <TemplatesPlaceholder />
          ) : (
            <SettingsPlaceholder />
          )}
        </div>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

const TemplatesPlaceholder: React.FC = () => (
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

const SettingsPlaceholder: React.FC = () => (
  <div className="flex-1 p-6">
    <h1 className="text-[24px] font-bold text-[#0F1D3C] mb-2">Settings</h1>
    <p className="text-[14px] text-[#64748B]">Doctor portal settings and preferences</p>
  </div>
);
