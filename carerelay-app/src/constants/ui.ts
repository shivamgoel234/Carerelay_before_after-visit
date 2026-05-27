import { Category, Priority } from '../types';

export const CATEGORY_CONFIG: Record<Category, { color: string; bg: string; label: string; emoji: string }> = {
  medication: { color: '#8B5CF6', bg: '#F5F3FF', label: 'Medication', emoji: '💊' },
  lab_test: { color: '#0891B2', bg: '#ECFEFF', label: 'Lab Test', emoji: '🧪' },
  appointment: { color: '#059669', bg: '#ECFDF5', label: 'Appointment', emoji: '📅' },
  monitoring: { color: '#2563EB', bg: '#EFF6FF', label: 'Monitoring', emoji: '📊' },
  lifestyle_diet: { color: '#65A30D', bg: '#F7FEE7', label: 'Diet', emoji: '🥗' },
  lifestyle_exercise: { color: '#0D9488', bg: '#F0FDFA', label: 'Exercise', emoji: '🏃' },
  warning_sign: { color: '#DC2626', bg: '#FEF2F2', label: 'Warning Sign', emoji: '⚠️' },
  referral: { color: '#7C3AED', bg: '#F5F3FF', label: 'Referral', emoji: '🔗' },
  documentation: { color: '#6B7280', bg: '#F9FAFB', label: 'Documentation', emoji: '📄' },
  education: { color: '#D97706', bg: '#FFFBEB', label: 'Education', emoji: '📚' },
};

export const PRIORITY_CONFIG: Record<Priority, { label: string; color: string; bg: string; border: string }> = {
  P0: { label: 'URGENT', color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' },
  P1: { label: 'HIGH', color: '#D97706', bg: '#FFFBEB', border: '#FDE68A' },
  P2: { label: 'NORMAL', color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE' },
  P3: { label: 'LOW', color: '#64748B', bg: '#F8FAFC', border: '#E2E8F0' },
};
