import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SaathiLanguage } from '../lib/api';

const languageCodes: Record<SaathiLanguage, string[]> = {
  english: ['en-IN', 'en-US', 'en-GB'],
  hindi: ['hi-IN', 'hi'],
  hinglish: ['hi-IN', 'en-IN', 'en-US'],
  marathi: ['mr-IN', 'mr', 'hi-IN', 'en-IN'],
  tamil: ['ta-IN', 'ta', 'hi-IN', 'en-IN'],
  telugu: ['te-IN', 'te', 'hi-IN', 'en-IN'],
  bengali: ['bn-IN', 'bn', 'hi-IN', 'en-IN'],
};

const voiceFallbackMessage = 'Text answer ready, voice playback unavailable in this browser.';

export function useSpeechSynthesis(language: SaathiLanguage) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!isSupported) return undefined;

    let cancelled = false;
    const retryTimers: number[] = [];

    const loadVoices = () => {
      if (cancelled) return;
      const nextVoices = window.speechSynthesis.getVoices();
      setVoices(nextVoices);
    };

    loadVoices();
    retryTimers.push(window.setTimeout(loadVoices, 250));
    retryTimers.push(window.setTimeout(loadVoices, 1000));
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);

    return () => {
      cancelled = true;
      retryTimers.forEach((timer) => window.clearTimeout(timer));
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [isSupported]);

  const selectedVoice = useMemo(() => {
    const preferred = languageCodes[language] ?? languageCodes.hinglish;
    return (
      preferred
        .map((code) => {
          const normalized = code.toLowerCase();
          return (
            voices.find((voice) => voice.lang.toLowerCase() === normalized) ??
            voices.find((voice) => voice.lang.toLowerCase().startsWith(normalized.split('-')[0]))
          );
        })
        .find(Boolean) ??
      voices.find((voice) => voice.lang.toLowerCase().startsWith('hi')) ??
      voices.find((voice) => voice.lang.toLowerCase().startsWith('en'))
    );
  }, [language, voices]);

  const stop = useCallback(() => {
    if (!isSupported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, [isSupported]);

  const speak = useCallback((text: string) => {
    const speakText = text.trim();
    setLastError(null);

    if (!speakText) return;
    if (!isSupported) {
      setLastError(voiceFallbackMessage);
      return;
    }
    if (!selectedVoice) {
      setLastError(voiceFallbackMessage);
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(speakText);
      utterance.voice = selectedVoice;
      utterance.lang = selectedVoice.lang ?? languageCodes[language]?.[0] ?? 'hi-IN';
      utterance.rate = language === 'english' ? 0.95 : 0.88;
      utterance.pitch = 1;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => {
        setIsSpeaking(false);
        setLastError('Voice playback failed. Text answer is still available.');
      };
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      setIsSpeaking(false);
      setLastError(err instanceof Error ? `Voice playback failed: ${err.message}` : 'Voice playback failed. Text answer is still available.');
    }
  }, [isSupported, language, selectedVoice]);

  return {
    isSupported,
    isSpeaking,
    selectedVoice,
    voiceAvailable: Boolean(selectedVoice),
    voiceName: selectedVoice?.name ?? null,
    lastError,
    speak,
    stop,
  };
}
