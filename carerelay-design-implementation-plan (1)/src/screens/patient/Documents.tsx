import React, { useState } from 'react';
import { CloudUpload, Camera, FolderOpen, FileText, Loader2, CheckCircle2, ChevronRight } from 'lucide-react';

interface Doc {
  id: string;
  name: string;
  type: string;
  date: string;
  status: 'processing' | 'complete' | 'linked';
  linkedTo?: string;
  summary?: string;
}

const mockDocs: Doc[] = [
  {
    id: 'd1',
    name: 'Blood Test Results - May 2026.pdf',
    type: 'Lab Result',
    date: 'Uploaded 10 May · 2 days ago',
    status: 'linked',
    linkedTo: 'HbA1c Blood Test',
    summary: 'HbA1c: 8.2% (High), Glucose: 11.4 mmol/L (High), Creatinine: 95 µmol/L (Normal)',
  },
  {
    id: 'd2',
    name: 'Discharge Summary.pdf',
    type: 'Discharge Paper',
    date: 'Uploaded 8 May · 4 days ago',
    status: 'complete',
    summary: 'Outpatient visit summary for Internal Medicine consultation',
  },
  {
    id: 'd3',
    name: 'Prescription_May2026.pdf',
    type: 'Prescription',
    date: 'Uploading now...',
    status: 'processing',
  },
];

const typeColors: Record<string, { bg: string; text: string }> = {
  'Lab Result': { bg: '#ECFEFF', text: '#155E75' },
  'Discharge Paper': { bg: '#EFF6FF', text: '#1E40AF' },
  'Prescription': { bg: '#F5F3FF', text: '#5B21B6' },
};

export const Documents: React.FC = () => {
  const [docs] = useState<Doc[]>(mockDocs);
  const [selectedDoc, setSelectedDoc] = useState<Doc | null>(null);

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC]">
      {/* Header */}
      <div className="px-4 pt-5 pb-3 bg-white border-b border-[#F1F5F9]">
        <h1 className="text-[22px] font-bold text-[#0F1D3C]">Documents</h1>
        <p className="text-[13px] text-[#64748B] mt-0.5">Upload & track your medical documents</p>
      </div>

      <div className="flex-1 overflow-y-auto pb-24">
        {/* Upload area */}
        <div className="mx-4 mt-4 mb-4">
          <div className="border-2 border-dashed border-[#CBD5E1] rounded-[14px] bg-[#F8FAFC] p-6 text-center hover:border-[#1B4FD8] hover:bg-[#EFF6FF] transition-all duration-200 cursor-pointer group">
            <CloudUpload size={36} className="text-[#94A3B8] group-hover:text-[#1B4FD8] mx-auto mb-3 transition-colors" />
            <p className="text-[15px] font-semibold text-[#0F1D3C] mb-1">Upload a document</p>
            <p className="text-[12px] text-[#64748B] mb-4">Prescriptions · Lab results · Discharge papers · Referral letters</p>
            <div className="flex gap-2 justify-center">
              <button className="flex items-center gap-1.5 px-4 py-2 border border-[#E2E8F0] rounded-[10px] bg-white text-[13px] font-medium text-[#0F1D3C] hover:border-[#1B4FD8] hover:text-[#1B4FD8] transition-colors">
                <Camera size={14} /> Take Photo
              </button>
              <button className="flex items-center gap-1.5 px-4 py-2 border border-[#E2E8F0] rounded-[10px] bg-white text-[13px] font-medium text-[#0F1D3C] hover:border-[#1B4FD8] hover:text-[#1B4FD8] transition-colors">
                <FolderOpen size={14} /> Browse Files
              </button>
            </div>
          </div>
        </div>

        {/* Documents list */}
        <div className="px-4">
          <p className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider mb-3">YOUR DOCUMENTS ({docs.length})</p>
          {docs.map(doc => {
            const typeColor = typeColors[doc.type] || { bg: '#F1F5F9', text: '#64748B' };
            return (
              <div
                key={doc.id}
                className="bg-white border border-[#E2E8F0] rounded-[12px] p-4 mb-2 flex items-center gap-3 cursor-pointer hover:border-[#1B4FD8] hover:shadow-md transition-all shadow-sm"
                onClick={() => setSelectedDoc(doc)}
              >
                {/* Thumbnail */}
                <div className="w-12 h-14 rounded-[8px] bg-[#EFF6FF] flex items-center justify-center flex-shrink-0 relative">
                  <FileText size={22} className="text-[#1B4FD8]" />
                  {doc.status === 'processing' && (
                    <div className="absolute inset-0 bg-white/80 rounded-[8px] flex items-center justify-center">
                      <Loader2 size={16} className="text-[#1B4FD8] animate-spin" />
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-semibold text-[#0F1D3C] truncate">{doc.name}</p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: typeColor.bg, color: typeColor.text }}>
                      {doc.type}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#64748B] mt-1">{doc.date}</p>
                </div>

                {/* Status */}
                <div className="flex-shrink-0">
                  {doc.status === 'processing' && (
                    <span className="text-[12px] text-[#1B4FD8] flex items-center gap-1">
                      <Loader2 size={12} className="animate-spin" /> Analyzing...
                    </span>
                  )}
                  {doc.status === 'complete' && (
                    <span className="text-[12px] text-[#1B4FD8] font-medium">View summary</span>
                  )}
                  {doc.status === 'linked' && (
                    <div className="flex items-center gap-1">
                      <CheckCircle2 size={14} className="text-[#0D9488]" />
                      <span className="text-[11px] text-[#0D9488] font-medium">Linked</span>
                    </div>
                  )}
                  <ChevronRight size={14} className="text-[#CBD5E1] mt-1 ml-auto" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Doc detail panel */}
      {selectedDoc && (
        <div className="fixed inset-0 z-50 bg-white flex flex-col animate-slide-up" style={{ maxWidth: 480, margin: '0 auto' }}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#F1F5F9]">
            <button onClick={() => setSelectedDoc(null)} className="text-[#1B4FD8] font-medium text-[14px]">← Back</button>
            <h2 className="text-[15px] font-semibold text-[#0F1D3C]">Document</h2>
            <div />
          </div>
          <div className="flex-1 overflow-y-auto p-5">
            <div className="bg-[#EFF6FF] rounded-[14px] p-6 flex items-center justify-center mb-4 min-h-[160px]">
              <div className="text-center">
                <FileText size={48} className="text-[#1B4FD8] mx-auto mb-2" />
                <p className="text-[14px] font-semibold text-[#0F1D3C]">{selectedDoc.name}</p>
              </div>
            </div>

            {selectedDoc.summary && (
              <div className="bg-white border border-[#E2E8F0] rounded-[12px] p-4 mb-4">
                <p className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  ✨ AI Analysis
                </p>
                <p className="text-[14px] text-[#1E2B4A] leading-relaxed mb-4">{selectedDoc.summary}</p>
                {selectedDoc.linkedTo && (
                  <div className="flex items-center gap-2 pt-3 border-t border-[#E2E8F0]">
                    <CheckCircle2 size={14} className="text-[#0D9488]" />
                    <span className="text-[12px] text-[#0D9488] font-medium">Linked to: {selectedDoc.linkedTo}</span>
                  </div>
                )}
              </div>
            )}

            <button className="w-full bg-[#1B4FD8] text-white font-semibold py-3.5 rounded-[10px] hover:bg-[#1744C0] transition-colors">
              Share with Doctor
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
