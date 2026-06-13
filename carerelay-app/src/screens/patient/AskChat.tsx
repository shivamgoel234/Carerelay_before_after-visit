import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Phone, Send, X } from 'lucide-react';
import { Avatar } from '../../components/shared/Avatar';
import { getChatHistory, sendChatMessage, type ChatHistoryMessage } from '../../lib/api';
import type { Visit } from '../../types';

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'emergency';
  content: string;
  timestamp: string;
}

interface AskChatProps {
  visit?: Visit | null;
}

const quickChips = [
  'About my medications',
  'When is my next lab?',
  'What is diabetes?',
  "I'm feeling worried",
];

let localMessageCounter = 0;

function createLocalMessageId(): string {
  localMessageCounter += 1;
  return `m${localMessageCounter}`;
}

function currentTimestamp(): string {
  return new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'DR';
}

export const AskChat: React.FC<AskChatProps> = ({ visit }) => {
  const visitId = visit?.id;
  const doctorName = visit?.doctor || 'your doctor';
  const visitDate = visit?.date || 'your approved visit';
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState(() => {
    if (typeof window === 'undefined') return '';
    return sessionStorage.getItem('careRelay_askContext') ?? '';
  });
  const [isTyping, setIsTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  useEffect(() => {
    sessionStorage.removeItem('careRelay_askContext');
  }, []);

  useEffect(() => {
    if (!visitId) {
      setMessages([{
        id: 'm0',
        role: 'assistant',
        content: 'Once your doctor approves a visit, I can answer from that care plan.',
        timestamp: currentTimestamp(),
      }]);
      return;
    }

    getChatHistory(visitId).then((data) => {
      if (data.messages && data.messages.length > 0) {
        setMessages(data.messages.map((m: ChatHistoryMessage) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          timestamp: new Date(m.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        })));
      } else {
        setMessages([{
          id: 'm0',
          role: 'assistant',
          content: "Hi. I'm here to help you understand your care plan. What would you like to know?",
          timestamp: currentTimestamp(),
        }]);
      }
    }).catch((err) => console.error('Failed to load chat history:', err));
  }, [visitId]);

  const sendMessageText = async (text: string) => {
    if (!text.trim() || !visitId) return;
    const userMsg: Message = {
      id: createLocalMessageId(),
      role: 'user',
      content: text,
      timestamp: currentTimestamp(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const response = await sendChatMessage(text, visitId);
      setMessages((prev) => [...prev, {
        id: createLocalMessageId(),
        role: response.role as 'assistant' | 'emergency',
        content: response.content || text,
        timestamp: currentTimestamp(),
      }]);
    } catch (err) {
      console.error('Failed to send message:', err);
      setMessages((prev) => [...prev, {
        id: createLocalMessageId(),
        role: 'assistant',
        content: 'Sorry, I am having trouble connecting right now. Please try again later.',
        timestamp: currentTimestamp(),
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const latestEmergencyIndex = messages.reduce((latest, msg, index) => (
    msg.role === 'emergency' ? index : latest
  ), -1);

  return (
    <div className="flex flex-col h-full bg-white">
      <div className="px-4 py-3 border-b border-[#F1F5F9] bg-white">
        <div className="flex items-center gap-3">
          <Avatar initials={initials(doctorName)} size={36} />
          <div>
            <p className="text-[15px] font-semibold text-[#0F1D3C]">Ask about your visit</p>
            <p className="text-[12px] text-[#64748B]">Powered by your visit - {visitDate}</p>
          </div>
        </div>
      </div>

      <div className="px-4 py-2 bg-[#EFF6FF] border-b border-[#BFDBFE] flex items-center justify-between">
        <p className="text-[12px] text-[#2563EB] flex items-center gap-1.5">
          <span>Visit</span> Answering from your visit with {doctorName} - {visitDate}
        </p>
        <X size={14} className="text-[#2563EB] cursor-pointer" />
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.map((msg, index) => (
          <div key={msg.id}>
            {msg.role === 'emergency' ? (
              index === latestEmergencyIndex
                ? <EmergencyCard message={msg.content} timestamp={msg.timestamp} />
                : <CompactEmergencyMessage message={msg.content} timestamp={msg.timestamp} />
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
                    <p className="text-[11px] text-[#64748B] italic mb-1.5">Based on your visit on {visitDate}...</p>
                    <p className="text-[15px] text-[#0F1D3C] leading-relaxed">{msg.content}</p>
                    <p className="text-[11px] text-[#94A3B8] text-right mt-2">Always confirm with {doctorName}.</p>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] mt-1">{msg.timestamp}</p>
                </div>
              </div>
            )}
          </div>
        ))}

        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-white border border-[#E2E8F0] px-4 py-3.5 rounded-[4px_18px_18px_18px] shadow-xs">
              <div className="flex items-center gap-1 h-5">
                {[0, 1, 2].map((item) => (
                  <div
                    key={item}
                    className="w-2 h-2 rounded-full bg-[#94A3B8]"
                    style={{
                      animation: 'waveform 1.2s ease-in-out infinite',
                      animationDelay: `${item * 0.15}s`,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="px-4 py-2 overflow-x-auto">
        <div className="flex gap-2 whitespace-nowrap">
          {quickChips.map((chip) => (
            <button
              key={chip}
              onClick={() => sendMessageText(chip)}
              disabled={isTyping || !visitId}
              className="text-[13px] text-[#1B4FD8] bg-white border border-[#E2E8F0] px-3.5 py-2 rounded-full hover:bg-[#EFF6FF] hover:border-[#1B4FD8] transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 py-3 pb-28 border-t border-[#E2E8F0] bg-white">
        <div className="flex items-end gap-2">
          <div className="flex-1 bg-[#F8FAFC] border-[1.5px] border-[#E2E8F0] rounded-[24px] px-4 py-3 focus-within:border-[#1B4FD8] transition-colors">
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  sendMessageText(input);
                }
              }}
              disabled={isTyping || !visitId}
              placeholder="Ask anything about your visit..."
              className="w-full bg-transparent text-[14px] text-[#0F1D3C] resize-none outline-none leading-relaxed min-h-[20px] max-h-[80px]"
              rows={1}
            />
          </div>
          <button
            onClick={() => sendMessageText(input)}
            disabled={!input.trim() || isTyping || !visitId}
            aria-label="Send patient chat message"
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-150 active:scale-90 ${
              input.trim() && !isTyping && visitId ? 'bg-[#1B4FD8] text-white' : 'bg-[#E2E8F0] text-[#94A3B8] cursor-not-allowed'
            }`}
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

const EmergencyCard: React.FC<{ message: string; timestamp: string }> = ({ message, timestamp }) => (
  <div className="bg-[#FEF2F2] border-2 border-[#DC2626] rounded-[16px] p-5 mx-0 animate-scale-in">
    <div className="flex items-start gap-3 mb-3">
      <div className="w-10 h-10 rounded-full bg-[#DC2626] flex items-center justify-center flex-shrink-0">
        <AlertTriangle size={20} className="text-white" />
      </div>
      <div>
        <h3 className="text-[18px] font-bold text-[#DC2626]">This sounds urgent</h3>
        <p className="text-[13px] text-[#7F1D1D] leading-relaxed mt-1">
          Chest pain or tightness can be a sign of a cardiac emergency. Please do not wait.
        </p>
      </div>
    </div>
    {message && <p className="text-[13px] text-[#7F1D1D] mb-3">Message: "{message}"</p>}
    <p className="text-[13px] text-[#7F1D1D] font-semibold mb-3">If this is a medical emergency:</p>
    <a href="tel:999" className="flex items-center justify-center gap-2 w-full bg-[#DC2626] text-white font-semibold text-[15px] py-3.5 rounded-[10px] hover:bg-[#B91C1C] transition-colors mb-2">
      <Phone size={16} /> Call 999 / 112 now
    </a>
    <button className="w-full text-[#DC2626] font-medium text-[13px] py-2.5 border border-[#FECACA] rounded-[10px] hover:bg-[#FEF2F2] transition-colors">
      This was hypothetical / I am OK
    </button>
    <p className="text-[11px] text-[#94A3B8] text-center mt-3">Your doctor has been notified of this conversation. {timestamp}</p>
  </div>
);

const CompactEmergencyMessage: React.FC<{ message: string; timestamp: string }> = ({ message, timestamp }) => (
  <div className="flex justify-start">
    <div className="max-w-[85%] rounded-[12px] border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3">
      <div className="flex items-center gap-2 mb-1">
        <AlertTriangle size={14} className="text-[#DC2626]" />
        <p className="text-[12px] font-bold text-[#B91C1C]">Urgent message recorded</p>
      </div>
      <p className="text-[13px] text-[#7F1D1D] leading-relaxed">{message || 'Emergency language was detected.'}</p>
      <p className="text-[11px] text-[#B91C1C]/70 mt-1">Doctor notified - {timestamp}</p>
    </div>
  </div>
);
