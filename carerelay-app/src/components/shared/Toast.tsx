import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, WifiOff, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastProps {
  type: ToastType;
  message: string;
  onDismiss: () => void;
  duration?: number;
}

export const Toast: React.FC<ToastProps> = ({ type, message, onDismiss, duration = 4000 }) => {
  useEffect(() => {
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [onDismiss, duration]);

  const configs = {
    success: { bg: '#F0FDF4', border: '#86EFAC', text: '#166534', Icon: CheckCircle2, iconColor: '#059669' },
    error: { bg: '#FEF2F2', border: '#FECACA', text: '#7F1D1D', Icon: WifiOff, iconColor: '#DC2626' },
    warning: { bg: '#FFFBEB', border: '#FDE68A', text: '#78350F', Icon: AlertCircle, iconColor: '#D97706' },
    info: { bg: '#EFF6FF', border: '#BFDBFE', text: '#1E3A8A', Icon: Info, iconColor: '#2563EB' },
  };
  const c = configs[type];

  return (
    <div
      className="animate-slide-down flex items-center gap-3 px-4 py-3 rounded-xl border shadow-lg max-w-sm w-full"
      style={{ backgroundColor: c.bg, borderColor: c.border }}
    >
      <c.Icon size={18} style={{ color: c.iconColor }} className="flex-shrink-0" />
      <p className="text-sm font-medium flex-1" style={{ color: c.text }}>{message}</p>
      <button onClick={onDismiss} className="flex-shrink-0 opacity-60 hover:opacity-100 transition-opacity">
        <X size={16} style={{ color: c.text }} />
      </button>
    </div>
  );
};

interface ToastContainerProps {
  toasts: { id: string; type: ToastType; message: string }[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] flex flex-col gap-2 items-center pointer-events-none">
      {toasts.map(t => (
        <div key={t.id} className="pointer-events-auto">
          <Toast type={t.type} message={t.message} onDismiss={() => onDismiss(t.id)} />
        </div>
      ))}
    </div>
  );
};
