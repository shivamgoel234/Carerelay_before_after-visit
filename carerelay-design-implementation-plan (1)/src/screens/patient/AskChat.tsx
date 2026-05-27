import React, { useState, useRef, useEffect } from 'react';
import { Send, AlertTriangle, Phone, X } from 'lucide-react';
import { Avatar } from '../../components/shared/Avatar';

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'emergency';
  content: string;
  timestamp: string;
}

const EMERGENCY_TRIGGERS = ['chest pain', 'chest tightness', 'heart attack', 'can\'t breathe', 'stroke', 'unconscious', 'severe bleeding'];

const CANNED_RESPONSES: Record<string, string> = {
  'medication': "Based on your visit on 10 May, Dr. Sharma prescribed Metformin 500mg twice daily with meals and Lisinopril 10mg every morning. Metformin helps control your blood sugar, while Lisinopril manages your blood pressure and protects your kidneys. Always confirm specifics with Dr. Sharma.",
  'lab': "Your HbA1c test is due within 3 months, and your Lipid Panel is due within 1 month. Dr. Sharma ordered these to get a full picture of your blood sugar control and heart health. You can visit any certified laboratory — no appointment needed for blood tests. Always confirm with Dr. Sharma.",
  'blood sugar': "During your visit, Dr. Sharma noted your blood sugar has been elevated. Metformin will help, but diet and exercise play a big role too. Aim to reduce white rice, bread, and sugary drinks. A 30-minute walk after dinner can significantly help. Always confirm with Dr. Sharma.",
  'diabetes': "Type 2 Diabetes means your body isn't using insulin as effectively as it should. The good news is it's very manageable with medication, diet, and exercise. Dr. Sharma has set you up with a clear plan. Consistency is key. Always confirm with Dr. Sharma.",
  'worried': "It's completely understandable to feel worried about a new diagnosis. Many people with Type 2 Diabetes and hypertension live full, healthy lives with the right management. Your plan is designed to support you step by step. You don't have to face this alone. Always confirm with Dr. Sharma.",
};

function getResponse(message: string): string | 'emergency' {
  const lower = message.toLowerCase();
  if (EMERGENCY_TRIGGERS.some(t => lower.includes(t))) return 'emergency';
  for (const [key, response] of Object.entries(CANNED_RESPONSES)) {
    if (lower.includes(key)) return response;
  }
  return "Based on your visit on 10 May with Dr. Priya Sharma, I can help you understand your care plan. For questions about specific symptoms or medical decisions, please contact Dr. Sharma directly. Always confirm with Dr. Sharma.";
}

const quickChips = [
  'About my medications 💊',
  'When is my next lab? 🧪',
  'What is diabetes? 📖',
  "I'm feeling worried 😟",
];

export const AskChat: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'm0',
      role: 'assistant',
      content: "Hi Carlos! I'm here to help you understand your care plan from your visit with Dr. Priya Sharma on 10 May. What would you like to know?",
      timestamp: 'Just now',
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const sendMessage = (text: string) => {
    if (!text.trim()) return;
    const userMsg: Message = {
      id: `m${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    setTimeout(() => {
      setIsTyping(false);
      const response = getResponse(text);
      if (response === 'emergency') {
        setMessages(prev => [...prev, {
          id: `m${Date.now()}`,
          role: 'emergency',
          content: '',
          timestamp: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        }]);
      } else {
        setMessages(prev => [...prev, {
          id: `m${Date.now()}`,
          role: 'assistant',
          content: response,
          timestamp: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        }]);
      }
    }, 1500);
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#F1F5F9] bg-white">
        <div className="flex items-center gap-3">
          <Avatar initials="PS" size={36} />
          <div>
            <p className="text-[15px] font-semibold text-[#0F1D3C]">Ask about your visit</p>
            <p className="text-[12px] text-[#64748B]">Powered by your visit · 10 May 2026</p>
          </div>
        </div>
      </div>

      {/* Context banner */}
      <div className="px-4 py-2 bg-[#EFF6FF] border-b border-[#BFDBFE] flex items-center justify-between">
        <p className="text-[12px] text-[#2563EB] flex items-center gap-1.5">
          <span>📖</span> Answering from your visit with Dr. Sharma · 10 May
        </p>
        <X size={14} className="text-[#2563EB] cursor-pointer" />
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.map(msg => (
          <div key={msg.id}>
            {msg.role === 'emergency' ? (
              <EmergencyCard />
            ) : msg.role === 'user' ? (
              <div className="flex justify-end">
                <div className="max-w-[80%]">
                  <div className="bg-[#1B4FD8] text-white px-4 py-3 rounded-[18px_18px_4px_18px] text-[15px] leading-relaxed">
                    {msg.content}
                  </div>
                  <p className="text-[11px] text-[#94A3B8] text-right mt-1">{msg.timestamp}</p>
                </div>
              </div>
            ) : (
              <div className="flex justify-start">
                <div className="max-w-[85%]">
                  <div className="bg-white border border-[#E2E8F0] px-4 py-3.5 rounded-[4px_18px_18px_18px] shadow-xs">
                    <p className="text-[11px] text-[#64748B] italic mb-1.5">Based on your visit on 10 May...</p>
                    <p className="text-[15px] text-[#0F1D3C] leading-relaxed">{msg.content}</p>
                    <p className="text-[11px] text-[#94A3B8] text-right mt-2">Always confirm with Dr. Sharma.</p>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] mt-1">{msg.timestamp}</p>
                </div>
              </div>
            )}
          </div>
        ))}

        {/* Typing indicator */}
        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-white border border-[#E2E8F0] px-4 py-3.5 rounded-[4px_18px_18px_18px] shadow-xs">
              <div className="flex items-center gap-1 h-5">
                {[0, 1, 2].map(i => (
                  <div
                    key={i}
                    className="w-2 h-2 rounded-full bg-[#94A3B8]"
                    style={{
                      animation: `waveform 1.2s ease-in-out infinite`,
                      animationDelay: `${i * 0.15}s`,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick chips */}
      <div className="px-4 py-2 overflow-x-auto">
        <div className="flex gap-2 whitespace-nowrap">
          {quickChips.map(chip => (
            <button
              key={chip}
              onClick={() => sendMessage(chip)}
              className="text-[13px] text-[#1B4FD8] bg-white border border-[#E2E8F0] px-3.5 py-2 rounded-full hover:bg-[#EFF6FF] hover:border-[#1B4FD8] transition-colors whitespace-nowrap"
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      {/* Input */}
      <div className="px-4 py-3 pb-28 border-t border-[#E2E8F0] bg-white">
        <div className="flex items-end gap-2">
          <div className="flex-1 bg-[#F8FAFC] border-[1.5px] border-[#E2E8F0] rounded-[24px] px-4 py-3 focus-within:border-[#1B4FD8] transition-colors">
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(input); }}}
              placeholder="Ask anything about your visit..."
              className="w-full bg-transparent text-[14px] text-[#0F1D3C] resize-none outline-none leading-relaxed min-h-[20px] max-h-[80px]"
              rows={1}
            />
          </div>
          <button
            onClick={() => sendMessage(input)}
            disabled={!input.trim()}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-150 active:scale-90 ${
              input.trim() ? 'bg-[#1B4FD8] text-white' : 'bg-[#E2E8F0] text-[#94A3B8] cursor-not-allowed'
            }`}
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

const EmergencyCard: React.FC = () => (
  <div className="bg-[#FEF2F2] border-2 border-[#DC2626] rounded-[16px] p-5 mx-0 animate-scale-in">
    <div className="flex items-start gap-3 mb-3">
      <div className="w-10 h-10 rounded-full bg-[#DC2626] flex items-center justify-center flex-shrink-0">
        <AlertTriangle size={20} className="text-white" />
      </div>
      <div>
        <h3 className="text-[18px] font-bold text-[#DC2626]">This sounds urgent</h3>
        <p className="text-[13px] text-[#7F1D1D] leading-relaxed mt-1">
          Chest pain or tightness can be a sign of a cardiac emergency. Please don't wait.
        </p>
      </div>
    </div>
    <p className="text-[13px] text-[#7F1D1D] font-semibold mb-3">If this is a medical emergency:</p>
    <a href="tel:999" className="flex items-center justify-center gap-2 w-full bg-[#DC2626] text-white font-semibold text-[15px] py-3.5 rounded-[10px] hover:bg-[#B91C1C] transition-colors mb-2">
      <Phone size={16} /> Call 999 / 112 now
    </a>
    <button className="w-full text-[#DC2626] font-medium text-[13px] py-2.5 border border-[#FECACA] rounded-[10px] hover:bg-[#FEF2F2] transition-colors">
      This was hypothetical / I'm OK
    </button>
    <p className="text-[11px] text-[#94A3B8] text-center mt-3">Your doctor has been notified of this conversation.</p>
  </div>
);
