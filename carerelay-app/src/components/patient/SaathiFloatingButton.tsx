import React from 'react';
import { Mic, Sparkles } from 'lucide-react';

interface SaathiFloatingButtonProps {
  onClick: () => void;
  isActive?: boolean;
}

export const SaathiFloatingButton: React.FC<SaathiFloatingButtonProps> = ({ onClick, isActive = false }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open CareRelay Saathi voice assistant"
      className={`fixed right-5 bottom-24 z-40 flex h-14 w-14 items-center justify-center rounded-full text-white shadow-[0_12px_28px_rgba(27,79,216,0.35)] transition-all duration-200 active:scale-95 ${
        isActive ? 'bg-[#0D9488]' : 'bg-[#1B4FD8] hover:bg-[#1744C0]'
      }`}
    >
      <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#F59E0B] shadow-sm">
        <Sparkles size={11} />
      </span>
      <Mic size={24} />
    </button>
  );
};
