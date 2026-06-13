import React from 'react';
import type { SaathiLanguage } from '../../lib/api';

interface LanguageSelectorProps {
  value: SaathiLanguage;
  onChange: (language: SaathiLanguage) => void;
  disabled?: boolean;
}

const languages: Array<{ value: SaathiLanguage; label: string }> = [
  { value: 'hinglish', label: 'Hinglish' },
  { value: 'hindi', label: 'Hindi' },
  { value: 'english', label: 'English' },
  { value: 'marathi', label: 'Marathi - text safe' },
  { value: 'tamil', label: 'Tamil - text safe' },
  { value: 'telugu', label: 'Telugu - text safe' },
  { value: 'bengali', label: 'Bengali - text safe' },
];

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({ value, onChange, disabled = false }) => {
  return (
    <label className="flex items-center gap-2 text-[12px] font-medium text-[#475569]">
      Language
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as SaathiLanguage)}
        disabled={disabled}
        className="rounded-[9px] border border-[#D8E4F3] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#0F1D3C] outline-none focus:border-[#1B4FD8] disabled:opacity-60"
      >
        {languages.map((language) => (
          <option key={language.value} value={language.value}>{language.label}</option>
        ))}
      </select>
    </label>
  );
};
