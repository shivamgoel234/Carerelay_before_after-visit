import React, { useState } from 'react';
import { Eye, EyeOff, Stethoscope } from 'lucide-react';
import { Button } from '../../components/shared/Button';
import { supabase } from '../../lib/supabase';

interface LoginScreenProps {
  onLogin: (role: 'patient' | 'doctor') => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'login' | 'role'>('role');

  const [errorMsg, setErrorMsg] = useState('');

  const handleDemoLogin = async (role: 'patient' | 'doctor') => {
    // For the hackathon demo, we can hardcode the credentials for the two roles
    // if the user clicks the quick role buttons
    const demoEmail = role === 'doctor' ? 'doctor@carerelay.com' : 'patient@carerelay.com';
    const demoPassword = 'password123';
    
    setEmail(demoEmail);
    setPassword(demoPassword);
    await performLogin(demoEmail, demoPassword);
  };

  const performLogin = async (loginEmail = email, loginPass = password) => {
    if (!loginEmail || !loginPass) {
      setErrorMsg('Please enter email and password');
      return;
    }
    
    setLoading(true);
    setErrorMsg('');
    
    const { data, error } = await supabase.auth.signInWithPassword({
      email: loginEmail,
      password: loginPass,
    });

    setLoading(false);

    if (error || !data.user) {
      setErrorMsg(error?.message || 'Failed to sign in');
      return;
    }

    const userRole = data.user.user_metadata?.role as 'patient' | 'doctor';
    onLogin(userRole || 'patient');
  };

  if (mode === 'role') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0F1D3C] via-[#1B4FD8] to-[#1E40AF] p-6">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white/10 backdrop-blur mb-4">
              <Stethoscope size={28} className="text-white" />
            </div>
            <h1 className="text-[32px] font-bold text-white mb-2">CareRelay</h1>
            <p className="text-[15px] text-[#93C5FD]">Your doctor's plan. Your daily action.</p>
          </div>

          <div className="text-center mb-6">
            <p className="text-[18px] font-semibold text-white mb-1">How will you use CareRelay?</p>
            <p className="text-[13px] text-[#93C5FD]">Choose your role to continue</p>
          </div>

          {loading && (
            <div className="flex items-center justify-center gap-2 mb-4 py-3 bg-white/10 rounded-[12px]">
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <p className="text-[13px] text-white">Signing in...</p>
            </div>
          )}

          {errorMsg && (
            <div className="mb-4 p-3 bg-red-500/20 backdrop-blur border border-red-400/30 text-white text-[13px] rounded-[12px] text-center">
              ⚠️ {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 mb-6">
            {[
              {
                role: 'patient' as const,
                emoji: '🧑‍⚕️',
                title: "I'm a patient",
                desc: 'Track your health plan and stay accountable',
              },
              {
                role: 'doctor' as const,
                emoji: '👨‍⚕️',
                title: "I'm a clinician",
                desc: 'Review and manage patient action plans',
              },
            ].map(({ role, emoji, title, desc }) => (
              <button
                key={role}
                onClick={() => handleDemoLogin(role)}
                disabled={loading}
                className="group bg-white rounded-[20px] p-6 text-center shadow-xl hover:-translate-y-1 transition-all duration-200 hover:shadow-2xl active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="text-4xl mb-3">{emoji}</div>
                <p className="text-[15px] font-bold text-[#0F1D3C] mb-1.5">{title}</p>
                <p className="text-[12px] text-[#64748B] leading-relaxed">{desc}</p>
              </button>
            ))}
          </div>

          <button
            onClick={() => setMode('login')}
            className="w-full text-center text-[13px] text-[#93C5FD] hover:text-white transition-colors"
          >
            Already have an account? Sign in
          </button>

          <p className="text-center text-[11px] text-[#6B7280] mt-6">
            Not a replacement for your doctor's care.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex">
      {/* Left panel - hidden on mobile */}
      <div className="hidden lg:flex w-[45%] flex-col justify-between p-12 relative overflow-hidden" style={{ background: 'linear-gradient(135deg, #0F1D3C 0%, #1B4FD8 100%)' }}>
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-20 left-20 w-64 h-64 rounded-full bg-white" />
          <div className="absolute bottom-20 right-10 w-48 h-48 rounded-full bg-white" />
        </div>
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-16">
            <div className="w-10 h-10 rounded-[10px] bg-white/20 flex items-center justify-center">
              <Stethoscope size={18} className="text-white" />
            </div>
            <span className="text-[18px] font-bold text-white">CareRelay</span>
          </div>
          <h2 className="text-[32px] font-bold text-white leading-tight mb-4">
            Your doctor's plan.<br/>Your daily action.
          </h2>
          <p className="text-[15px] text-[#93C5FD] leading-relaxed">
            CareRelay bridges the gap between your consultation and your daily life — turning medical instructions into achievable daily tasks.
          </p>
        </div>
        <div className="flex gap-8 relative z-10">
          {[['80%', 'Better adherence'], ['14min', 'Avg consultation'], ['100%', 'Doctor-controlled']].map(([num, label]) => (
            <div key={label}>
              <p className="text-[22px] font-bold text-white">{num}</p>
              <p className="text-[12px] text-[#93C5FD]">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-8 bg-white">
        <div className="w-full max-w-sm">
          <h2 className="text-[28px] font-bold text-[#0F1D3C] mb-1">Welcome back</h2>
          <p className="text-[14px] text-[#64748B] mb-8">Sign in to your care account</p>

          <div className="space-y-4 mb-6">
            <div className="relative">
              <label className="block text-[12px] font-semibold text-[#64748B] uppercase tracking-wider mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="carlos@example.com"
                className="w-full border-[1.5px] border-[#E2E8F0] rounded-[10px] px-4 py-3.5 text-[14px] text-[#0F1D3C] outline-none focus:border-[#1B4FD8] transition-colors placeholder:text-[#94A3B8]"
              />
            </div>
            <div className="relative">
              <label className="block text-[12px] font-semibold text-[#64748B] uppercase tracking-wider mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border-[1.5px] border-[#E2E8F0] rounded-[10px] px-4 py-3.5 text-[14px] text-[#0F1D3C] outline-none focus:border-[#1B4FD8] transition-colors placeholder:text-[#94A3B8] pr-12"
                />
                <button
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#64748B]"
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <button className="mt-1.5 text-[12px] text-[#1B4FD8] float-right hover:underline">Forgot password?</button>
            </div>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 bg-red-50 text-red-600 text-[13px] rounded-[8px] border border-red-100">
              {errorMsg}
            </div>
          )}

          <Button variant="primary" fullWidth size="lg" loading={loading} onClick={() => performLogin()} className="mb-4">
            Sign In
          </Button>

          <div className="relative flex items-center gap-3 mb-4">
            <div className="flex-1 h-px bg-[#E2E8F0]" />
            <span className="text-[12px] text-[#94A3B8]">or continue with</span>
            <div className="flex-1 h-px bg-[#E2E8F0]" />
          </div>

          <div className="grid grid-cols-2 gap-3 mb-6">
            {['🍎 Apple', '🌐 Google'].map(s => (
              <button key={s} className="flex items-center justify-center gap-2 border border-[#E2E8F0] rounded-[10px] py-2.5 text-[13px] font-medium text-[#0F1D3C] hover:bg-[#F8FAFC] transition-colors">
                {s}
              </button>
            ))}
          </div>

          <p className="text-center text-[13px] text-[#64748B]">
            Don't have an account?{' '}
            <button onClick={() => setMode('role')} className="text-[#1B4FD8] font-medium hover:underline">Register</button>
          </p>
        </div>
      </div>
    </div>
  );
};
