import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  width?: string;
  title?: string;
  showClose?: boolean;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  children,
  width = '560px',
  title,
  showClose = true,
}) => {
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleEsc);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 sheet-backdrop animate-fade-in"
        onClick={onClose}
      />
      <div
        className="relative bg-white rounded-[20px] shadow-2xl animate-scale-in max-h-[90vh] overflow-y-auto w-full"
        style={{ maxWidth: width }}
      >
        {(title || showClose) && (
          <div className="flex items-center justify-between p-7 pb-0">
            {title && <h2 className="text-xl font-bold text-[#0F1D3C]">{title}</h2>}
            {showClose && (
              <button
                onClick={onClose}
                className="ml-auto flex items-center justify-center w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] transition-colors"
              >
                <X size={16} className="text-[#64748B]" />
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
};

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: string;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({ isOpen, onClose, children, title }) => {
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleEsc);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end">
      <div className="absolute inset-0 sheet-backdrop animate-fade-in" onClick={onClose} />
      <div className="relative w-full bg-white rounded-t-[28px] shadow-2xl animate-slide-up max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-center pt-3 pb-1">
          <div className="w-10 h-1 bg-[#CBD5E1] rounded-full" />
        </div>
        {title && (
          <div className="px-6 pt-2 pb-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
            <h2 className="text-[17px] font-bold text-[#0F1D3C]">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${title}`}
              className="h-9 w-9 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#64748B] hover:bg-[#E2E8F0]"
            >
              <X size={16} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
};
