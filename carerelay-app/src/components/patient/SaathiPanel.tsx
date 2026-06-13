import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Loader2, Mic, MicOff, Send, Volume2, VolumeX, X } from 'lucide-react';
import { getSaathiContext, sendSaathiMessage, type SaathiLanguage, type SaathiMessageResponse } from '../../lib/api';
import type { PatientTab } from './BottomNav';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { useSpeechSynthesis } from '../../hooks/useSpeechSynthesis';
import { LanguageSelector } from './LanguageSelector';
import { SaathiSourceCards } from './SaathiSourceCards';

interface SaathiPanelProps {
  isOpen: boolean;
  activeTab: PatientTab;
  onClose: () => void;
  onNavigate: (tab: PatientTab) => void;
  onHighlightTarget: (target: string | null) => void;
}

type SaathiTurn = {
  question: string;
  response: SaathiMessageResponse;
};

const welcomeText = 'Ask me about your visit, medicines, reports, tasks, or how to use this app.';
const demoSafeVoiceLanguages = new Set<SaathiLanguage>(['hinglish', 'hindi', 'english']);

type BackendStatus = 'unknown' | 'ready' | 'expired' | 'unavailable';
type ReadinessStatus = 'ready' | 'unsupported' | 'blocked' | 'error' | 'unavailable' | 'unknown';

export const SaathiPanel: React.FC<SaathiPanelProps> = ({
  isOpen,
  activeTab,
  onClose,
  onNavigate,
  onHighlightTarget,
}) => {
  const [language, setLanguage] = useState<SaathiLanguage>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('careRelay_saathiLanguage') : null;
    return isSaathiLanguage(saved) && demoSafeVoiceLanguages.has(saved) ? saved : 'hinglish';
  });
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<SaathiTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [backendStatus, setBackendStatus] = useState<BackendStatus>('unknown');
  const [backendError, setBackendError] = useState<string | null>(null);

  const speech = useSpeechRecognition(language);
  const tts = useSpeechSynthesis(language);
  const latestResponse = turns[turns.length - 1]?.response;

  useEffect(() => {
    localStorage.setItem('careRelay_saathiLanguage', language);
  }, [language]);

  useEffect(() => {
    if (!isOpen) {
      speech.stopListening();
      tts.stop();
    }
  }, [isOpen, speech.stopListening, tts.stop]);

  useEffect(() => {
    if (!isOpen) return undefined;

    let active = true;
    setBackendStatus('unknown');
    setBackendError(null);

    getSaathiContext()
      .then(() => {
        if (!active) return;
        setBackendStatus('ready');
      })
      .catch((err) => {
        if (!active) return;
        const message = err instanceof Error ? err.message : 'Saathi backend is unavailable.';
        const expired = message.toLowerCase().includes('session expired');
        setBackendStatus(expired ? 'expired' : 'unavailable');
        setBackendError(expired ? 'Session expired. Switch role or sign in again.' : 'Saathi backend unavailable. Typed input will retry when you send.');
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  const helperText = useMemo(() => {
    if (!speech.isSupported) return 'Voice input may not work in this browser. Typing still works.';
    if (!tts.isSupported) return 'Voice output may not work in this browser. Text answers still work.';
    if (!demoSafeVoiceLanguages.has(language)) return 'This language is text-safe. Browser voice may vary on this device.';
    return 'Hindi, English, and Hinglish are safest for demo voice output.';
  }, [language, speech.isSupported, tts.isSupported]);

  const micReadiness = useMemo<ReadinessStatus>(() => {
    if (!speech.isSupported) return 'unsupported';
    if (speech.permissionState === 'denied') return 'blocked';
    if (speech.status === 'error') return 'error';
    return 'ready';
  }, [speech.isSupported, speech.permissionState, speech.status]);

  const ttsReadiness = useMemo<ReadinessStatus>(() => {
    if (!tts.isSupported) return 'unsupported';
    if (tts.lastError) return 'error';
    return tts.voiceAvailable ? 'ready' : 'unavailable';
  }, [tts.isSupported, tts.lastError, tts.voiceAvailable]);

  const submitQuestion = async (question: string) => {
    const text = question.trim();
    if (!text || loading) return;

    setError(null);
    setInput('');
    setLoading(true);
    try {
      const response = await sendSaathiMessage({
        message: text,
        language,
        currentTab: activeTab,
      });
      setBackendStatus('ready');
      setBackendError(null);
      setTurns((prev) => [...prev, { question: text, response }]);
      applyUiActions(response);
      if (response.speakText) tts.speak(response.speakText);
    } catch (err) {
      console.error('Saathi failed:', err);
      const message = err instanceof Error ? err.message : 'Saathi could not answer right now. Please try again.';
      const expired = message.toLowerCase().includes('session expired');
      setBackendStatus(expired ? 'expired' : 'unavailable');
      setBackendError(expired ? 'Session expired. Switch role or sign in again.' : 'Saathi backend unavailable. Typed mode is still ready when the connection returns.');
      setError(expired ? 'Session expired. Switch role or sign in again.' : 'Saathi could not answer right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const applyUiActions = (response: SaathiMessageResponse) => {
    const actions = response.uiActions ?? [];
    const navigateAction = actions.find((action) => action.type === 'navigate' && isPatientTab(action.target));
    if (navigateAction) {
      onNavigate(navigateAction.target as PatientTab);
    }

    const highlightAction = actions.find((action) => action.type === 'highlight' || action.type === 'open_panel');
    const target = normalizeGuideTarget(highlightAction?.target ?? response.guideStep?.target);
    if (target) {
      window.setTimeout(() => {
        onHighlightTarget(target);
        const element = document.querySelector(`[data-saathi-target="${target}"]`) as HTMLElement | null;
        element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, navigateAction ? 350 : 0);
    }
  };

  const startVoice = () => {
    speech.startListening((transcript) => {
      setInput(transcript);
      submitQuestion(transcript);
    });
  };

  const focusTypedMode = () => {
    const inputElement = document.querySelector('[data-testid="patient-saathi-input"]') as HTMLTextAreaElement | null;
    inputElement?.focus();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-end justify-center" role="dialog" aria-modal="true" aria-label="CareRelay Saathi" data-testid="patient-saathi-panel">
      <div className="w-full max-w-[480px] rounded-t-[22px] bg-white shadow-2xl max-h-[86vh] flex flex-col animate-slide-up">
        <div className="px-4 pt-4 pb-3 border-b border-[#E2E8F0]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[18px] font-bold text-[#0F1D3C]">CareRelay Saathi</p>
              <p className="text-[12px] text-[#64748B] mt-0.5">{welcomeText}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Saathi"
              data-testid="patient-saathi-close"
              className="h-9 w-9 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#64748B] hover:bg-[#E2E8F0]"
            >
              <X size={17} />
            </button>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <LanguageSelector value={language} onChange={setLanguage} disabled={loading || speech.isListening} />
            <p className="text-[11px] text-[#64748B] text-right leading-snug">{helperText}</p>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2" aria-label="Saathi readiness">
            <ReadinessPill label="Mic" status={micReadiness} detail={micReadinessText(micReadiness)} />
            <ReadinessPill label="Voice" status={ttsReadiness} detail={tts.voiceName ?? readinessText(ttsReadiness)} />
            <ReadinessPill label="Backend" status={backendStatusToReadiness(backendStatus)} detail={backendReadinessText(backendStatus)} />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {turns.length === 0 ? (
            <div className="rounded-[14px] bg-[#EFF6FF] border border-[#BFDBFE] p-4">
              <p className="text-[14px] font-semibold text-[#0F1D3C] mb-2">Try asking</p>
              <div className="space-y-2">
                {[
                  'Meri last visit me doctor ne kya bola?',
                  'Document upload kaise karu?',
                  'Meri medicine kab leni hai?',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => submitQuestion(sample)}
                    data-testid={`patient-saathi-suggestion-${indexToTestId(sample)}`}
                    className="w-full rounded-[10px] bg-white px-3 py-2 text-left text-[13px] font-medium text-[#1B4FD8] border border-[#D8E4F3]"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            turns.map((turn, index) => (
              <div key={`${turn.question}-${index}`} className="space-y-3">
                <div className="flex justify-end">
                  <div className="max-w-[82%] rounded-[18px_18px_4px_18px] bg-[#1B4FD8] px-4 py-3 text-[14px] leading-relaxed text-white">
                    {turn.question}
                  </div>
                </div>
                <div className={`rounded-[16px] border p-4 ${turn.response.role === 'emergency' ? 'border-[#FCA5A5] bg-[#FEF2F2]' : 'border-[#E2E8F0] bg-white'}`}>
                  {turn.response.role === 'emergency' && (
                    <div className="mb-3 flex items-center gap-2 text-[#B91C1C]">
                      <AlertTriangle size={17} />
                      <p className="text-[13px] font-bold">Urgent guidance</p>
                    </div>
                  )}
                  <p className="text-[14px] leading-relaxed text-[#0F1D3C]">{turn.response.answer}</p>
                  {turn.response.guideStep && (
                    <div className="mt-3 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                      <p className="text-[12px] font-bold text-[#0F1D3C]">{turn.response.guideStep.title}</p>
                      <p className="text-[12px] text-[#475569] mt-1">{turn.response.guideStep.instruction}</p>
                    </div>
                  )}
                  <div className="mt-3">
                    <SaathiSourceCards sources={turn.response.sources} />
                  </div>
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2 text-[13px] text-[#64748B]">
              <Loader2 size={15} className="animate-spin" /> Saathi is checking your care history
            </div>
          )}
          {error && (
            <div className="rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#B91C1C]">
              {error}
            </div>
          )}
          {backendError && !error && (
            <div className="rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#B91C1C]">
              {backendError}
            </div>
          )}
          {speech.error && (
            <div className="rounded-[10px] border border-[#FED7AA] bg-[#FFF7ED] px-3 py-2 text-[13px] text-[#9A3412]">
              <p>{speech.error}</p>
              <button
                type="button"
                onClick={focusTypedMode}
                className="mt-2 text-[12px] font-bold text-[#C2410C] underline underline-offset-2"
              >
                Try typed mode
              </button>
            </div>
          )}
          {speech.transcriptPreview && (
            <div className="rounded-[10px] border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-[13px] text-[#1D4ED8]">
              Heard: {speech.transcriptPreview}
            </div>
          )}
          {tts.lastError && (
            <div className="rounded-[10px] border border-[#DBEAFE] bg-[#F8FAFC] px-3 py-2 text-[13px] text-[#475569]">
              {tts.lastError}
            </div>
          )}
        </div>

        <div className="border-t border-[#E2E8F0] px-4 py-3 pb-5 bg-white">
          {speech.status !== 'idle' && speech.status !== 'error' && (
            <p className="mb-2 text-[12px] font-medium text-[#0F766E]">
              {speech.status === 'requesting_permission' && 'Requesting microphone permission...'}
              {speech.status === 'listening' && 'Listening... speak your question now.'}
              {speech.status === 'processing' && 'Processing your voice question...'}
            </p>
          )}
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={speech.isListening ? speech.stopListening : startVoice}
              disabled={loading || !speech.isSupported || speech.status === 'processing'}
              aria-label={speech.isListening ? 'Stop listening' : 'Start voice question'}
              data-testid="patient-saathi-voice"
              className={`h-11 w-11 rounded-full flex items-center justify-center text-white transition-all active:scale-95 disabled:opacity-60 ${
                speech.isListening ? 'bg-[#DC2626]' : 'bg-[#0D9488]'
              }`}
            >
              {speech.isListening ? <MicOff size={19} /> : <Mic size={19} />}
            </button>
            <div className="flex-1 rounded-[20px] border border-[#D8E4F3] bg-[#F8FAFC] px-3 py-2 focus-within:border-[#1B4FD8]">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    submitQuestion(input);
                  }
                }}
                placeholder="Ask Saathi..."
                rows={1}
                disabled={loading}
                data-testid="patient-saathi-input"
                className="w-full resize-none bg-transparent text-[14px] leading-relaxed text-[#0F1D3C] outline-none placeholder:text-[#64748B]"
              />
            </div>
            <button
              type="button"
              onClick={() => submitQuestion(input)}
              disabled={!input.trim() || loading}
              aria-label="Send Saathi question"
              data-testid="patient-saathi-send"
              className="h-11 w-11 rounded-full bg-[#1B4FD8] flex items-center justify-center text-white transition-all active:scale-95 disabled:bg-[#CBD5E1]"
            >
              <Send size={17} />
            </button>
            <button
              type="button"
              onClick={tts.isSpeaking ? tts.stop : () => latestResponse?.speakText && tts.speak(latestResponse.speakText)}
              disabled={!latestResponse?.speakText || !tts.voiceAvailable}
              aria-label={tts.isSpeaking ? 'Stop voice output' : 'Replay voice output'}
              data-testid="patient-saathi-replay"
              className="h-11 w-11 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#475569] transition-all active:scale-95 disabled:opacity-45"
            >
              {tts.isSpeaking ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

function isPatientTab(value: string): value is PatientTab {
  return ['tasks', 'visit', 'docs', 'ask', 'vitals'].includes(value);
}

function normalizeGuideTarget(value?: string) {
  if (!value) return undefined;
  return isPatientTab(value) ? `${value}_tab` : value;
}

function indexToTestId(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function isSaathiLanguage(value: unknown): value is SaathiLanguage {
  return ['english', 'hindi', 'hinglish', 'marathi', 'tamil', 'telugu', 'bengali'].includes(String(value));
}

function backendStatusToReadiness(status: BackendStatus): ReadinessStatus {
  if (status === 'ready') return 'ready';
  if (status === 'expired') return 'blocked';
  if (status === 'unavailable') return 'unavailable';
  return 'unknown';
}

function backendReadinessText(status: BackendStatus) {
  if (status === 'ready') return 'Ready';
  if (status === 'expired') return 'Session';
  if (status === 'unavailable') return 'Retry';
  return 'Checking';
}

function micReadinessText(status: ReadinessStatus) {
  if (status === 'ready') return 'Ready';
  if (status === 'unsupported') return 'Type';
  if (status === 'blocked') return 'Blocked';
  if (status === 'error') return 'Retry';
  return 'Checking';
}

function readinessText(status: ReadinessStatus) {
  if (status === 'ready') return 'Ready';
  if (status === 'unsupported') return 'Unavailable';
  if (status === 'blocked') return 'Blocked';
  if (status === 'error') return 'Retry';
  if (status === 'unavailable') return 'Text only';
  return 'Checking';
}

function ReadinessPill({ label, status, detail }: { label: string; status: ReadinessStatus; detail: string }) {
  const tone = readinessTone(status);
  return (
    <div className={`rounded-[10px] border px-2.5 py-2 ${tone}`} data-testid={`patient-saathi-readiness-${label.toLowerCase()}`}>
      <p className="text-[10px] font-bold uppercase tracking-[0.04em]">{label}</p>
      <p className="mt-0.5 truncate text-[11px] font-semibold">{detail}</p>
    </div>
  );
}

function readinessTone(status: ReadinessStatus) {
  if (status === 'ready') return 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]';
  if (status === 'unsupported' || status === 'unavailable') return 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]';
  if (status === 'blocked' || status === 'error') return 'border-[#FED7AA] bg-[#FFF7ED] text-[#9A3412]';
  return 'border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8]';
}
