import React, { useEffect, useState } from 'react';
import { Loader2, Save, UserCog } from 'lucide-react';
import { Button } from '../../components/shared/Button';
import { getMe, updateMe } from '../../lib/api';

export const DoctorSettings: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    specialty: '',
    avatar_url: '',
  });

  useEffect(() => {
    let active = true;
    getMe()
      .then((data) => {
        if (!active) return;
        setForm({
          name: data.profile?.name ?? '',
          specialty: data.profile?.specialty ?? '',
          avatar_url: data.profile?.avatar_url ?? '',
        });
      })
      .catch((err) => {
        console.error('Failed to load settings:', err);
        if (active) setError('Could not load profile settings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async () => {
    try {
      setSaving(true);
      setError(null);
      await updateMe(form);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      console.error('Failed to save settings:', err);
      setError('Could not save profile settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-[#F8FAFC]">
      <div className="max-w-3xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-[12px] bg-[#EFF6FF] flex items-center justify-center">
            <UserCog size={20} className="text-[#1B4FD8]" />
          </div>
          <div>
            <h1 className="text-[24px] font-bold text-[#0F1D3C]">Settings</h1>
            <p className="text-[14px] text-[#64748B]">Profile and care-team preferences</p>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-[12px] shadow-sm">
          <div className="px-5 py-4 border-b border-[#E2E8F0]">
            <p className="text-[15px] font-semibold text-[#0F1D3C]">Doctor Profile</p>
            <p className="text-[13px] text-[#64748B] mt-0.5">Used across patient plans, chat context, and visit summaries.</p>
          </div>

          {loading ? (
            <div className="h-56 flex items-center justify-center">
              <Loader2 className="animate-spin text-[#1B4FD8]" size={28} />
            </div>
          ) : (
            <div className="p-5 space-y-4">
              {error && (
                <div className="rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#991B1B]">
                  {error}
                </div>
              )}
              {saved && (
                <div className="rounded-[10px] border border-[#86EFAC] bg-[#F0FDF4] px-4 py-3 text-[13px] text-[#166534]">
                  Settings saved.
                </div>
              )}

              <label className="block">
                <span className="text-[12px] font-semibold text-[#64748B] uppercase tracking-wider">Display name</span>
                <input
                  value={form.name}
                  onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                  className="mt-1.5 w-full border border-[#E2E8F0] rounded-[10px] p-3 text-[14px] text-[#0F1D3C] outline-none focus:border-[#1B4FD8]"
                />
              </label>

              <label className="block">
                <span className="text-[12px] font-semibold text-[#64748B] uppercase tracking-wider">Specialty</span>
                <input
                  value={form.specialty}
                  onChange={(event) => setForm((prev) => ({ ...prev, specialty: event.target.value }))}
                  className="mt-1.5 w-full border border-[#E2E8F0] rounded-[10px] p-3 text-[14px] text-[#0F1D3C] outline-none focus:border-[#1B4FD8]"
                />
              </label>

              <label className="block">
                <span className="text-[12px] font-semibold text-[#64748B] uppercase tracking-wider">Avatar URL</span>
                <input
                  value={form.avatar_url}
                  onChange={(event) => setForm((prev) => ({ ...prev, avatar_url: event.target.value }))}
                  placeholder="Optional"
                  className="mt-1.5 w-full border border-[#E2E8F0] rounded-[10px] p-3 text-[14px] text-[#0F1D3C] outline-none focus:border-[#1B4FD8]"
                />
              </label>

              <div className="flex justify-end pt-2">
                <Button icon={<Save size={14} />} loading={saving} disabled={!form.name.trim()} onClick={handleSave}>
                  Save Settings
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
