import React from 'react';
import { BookOpen, ClipboardCheck, FileText, HeartPulse, MapPinned, MessageSquareText } from 'lucide-react';
import type { SaathiSourceCard } from '../../lib/api';

interface SaathiSourceCardsProps {
  sources: SaathiSourceCard[];
}

const sourceConfig: Record<SaathiSourceCard['type'], { label: string; Icon: React.FC<{ size?: number; className?: string }> }> = {
  visit: { label: 'Visit', Icon: BookOpen },
  task: { label: 'Task', Icon: ClipboardCheck },
  document: { label: 'Document', Icon: FileText },
  conversation: { label: 'Conversation', Icon: MessageSquareText },
  app_guide: { label: 'App guide', Icon: MapPinned },
  vitals: { label: 'Vitals', Icon: HeartPulse },
};

export const SaathiSourceCards: React.FC<SaathiSourceCardsProps> = ({ sources }) => {
  if (!sources.length) return null;

  return (
    <div className="space-y-2">
      <p className="text-[11px] font-semibold text-[#64748B]">Sources</p>
      <div className="grid grid-cols-1 gap-2">
        {sources.map((source, index) => {
          const config = sourceConfig[source.type] ?? sourceConfig.app_guide;
          return (
            <div key={`${source.type}-${source.title}-${index}`} className="flex items-center gap-2 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
              <div className="h-8 w-8 rounded-full bg-white border border-[#E2E8F0] flex items-center justify-center flex-shrink-0">
                <config.Icon size={15} className="text-[#1B4FD8]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-semibold text-[#0F1D3C] truncate">{source.title}</p>
                <p className="text-[11px] text-[#64748B]">{config.label}{source.date ? ` · ${source.date}` : ''}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
