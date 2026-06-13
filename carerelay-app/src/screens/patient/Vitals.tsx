import React from 'react';

export const Vitals: React.FC = () => (
  <div className="flex flex-col h-full bg-[#F8FAFC]">
    <div className="px-4 pt-5 pb-3 bg-white border-b border-[#F1F5F9]">
      <h1 className="text-[22px] font-bold text-[#0F1D3C]">Vitals</h1>
      <p className="text-[13px] text-[#64748B] mt-0.5">VitalScan health readings</p>
    </div>

    <div className="flex-1 min-h-0 pb-20">
      <iframe
        title="VitalScan AI"
        src="/vitalscan/index.html"
        allow="camera; microphone"
        className="w-full h-full border-0 bg-white"
      />
    </div>
  </div>
);
