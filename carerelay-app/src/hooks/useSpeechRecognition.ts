import { useCallback, useRef, useState } from 'react';
import type { SaathiLanguage } from '../lib/api';

export type SpeechRecognitionStatus = 'idle' | 'requesting_permission' | 'listening' | 'processing' | 'error';
export type MicrophonePermissionState = 'unknown' | 'granted' | 'denied' | 'prompt';

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal?: boolean;
    0: { transcript: string };
  }>;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

const NO_SPEECH_TIMEOUT_MS = 11000;

const languageCodes: Record<SaathiLanguage, string> = {
  english: 'en-IN',
  hindi: 'hi-IN',
  hinglish: 'hi-IN',
  marathi: 'mr-IN',
  tamil: 'ta-IN',
  telugu: 'te-IN',
  bengali: 'bn-IN',
};

const errorMessages: Record<string, string> = {
  'not-allowed': 'Microphone blocked. Allow microphone access, then try again.',
  'service-not-allowed': 'Microphone blocked by the browser. Use typed mode or allow speech permissions.',
  'audio-capture': 'No microphone was found. Check your mic, or type your question.',
  network: 'Voice recognition needs the browser speech service. Please try again or use typed mode.',
  'no-speech': 'I did not hear anything. Try speaking again, or type your question.',
  aborted: 'Voice listening stopped. You can try again or type your question.',
};

export function useSpeechRecognition(language: SaathiLanguage) {
  const [status, setStatus] = useState<SpeechRecognitionStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [permissionState, setPermissionState] = useState<MicrophonePermissionState>('unknown');
  const [transcriptPreview, setTranscriptPreview] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const timeoutRef = useRef<ReturnType<typeof window.setTimeout> | null>(null);
  const resultReceivedRef = useRef(false);

  const isSupported = typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const isListening = status === 'requesting_permission' || status === 'listening';

  const clearNoSpeechTimer = useCallback(() => {
    if (timeoutRef.current) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    clearNoSpeechTimer();
    try {
      recognitionRef.current?.stop();
    } catch {
      recognitionRef.current?.abort?.();
    }
    recognitionRef.current = null;
    setStatus('idle');
  }, [clearNoSpeechTimer]);

  const startListening = useCallback(async (onTranscript: (text: string) => void) => {
    setError(null);
    setTranscriptPreview('');
    resultReceivedRef.current = false;

    if (!isSupported) {
      setStatus('error');
      setError('Voice input is not supported in this browser. You can type your question instead.');
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      try {
        const permission = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        setPermissionState(permission.state as MicrophonePermissionState);
        if (permission.state === 'denied') {
          setStatus('error');
          setError('Microphone blocked. Allow microphone access, then try again.');
          return;
        }
      } catch {
        setPermissionState('unknown');
      }
    }

    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return;

    clearNoSpeechTimer();
    recognitionRef.current?.abort?.();

    const recognition = new Recognition();
    recognition.lang = languageCodes[language] ?? 'hi-IN';
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      clearNoSpeechTimer();
      const transcript = Array.from(event.results)
        .filter((result) => result.isFinal !== false)
        .map((result) => result[0]?.transcript ?? '')
        .join(' ')
        .trim();

      if (!transcript) {
        setStatus('error');
        setError('I did not hear anything. Try speaking again, or type your question.');
        return;
      }

      resultReceivedRef.current = true;
      setTranscriptPreview(transcript);
      setStatus('processing');
      onTranscript(transcript);
    };

    recognition.onerror = (event) => {
      clearNoSpeechTimer();
      const code = event.error ?? 'unknown';
      if (code === 'not-allowed' || code === 'service-not-allowed') setPermissionState('denied');
      setError(errorMessages[code] ?? 'Voice input failed. Please try again or use typed mode.');
      setStatus('error');
    };

    recognition.onend = () => {
      clearNoSpeechTimer();
      recognitionRef.current = null;
      setStatus((current) => {
        if (current === 'processing' || current === 'error') return current;
        return 'idle';
      });
    };

    recognitionRef.current = recognition;
    setStatus('requesting_permission');

    try {
      recognition.start();
      setPermissionState((current) => current === 'unknown' ? 'prompt' : current);
      setStatus('listening');
      timeoutRef.current = window.setTimeout(() => {
        if (resultReceivedRef.current) return;
        try {
          recognition.stop();
        } catch {
          recognition.abort?.();
        }
        setStatus('error');
        setError('I did not hear anything. Try speaking again, or type your question.');
      }, NO_SPEECH_TIMEOUT_MS);
    } catch (err) {
      clearNoSpeechTimer();
      recognitionRef.current = null;
      setStatus('error');
      setError(err instanceof Error ? `Voice input could not start: ${err.message}` : 'Voice input could not start. Please use typed mode.');
    }
  }, [clearNoSpeechTimer, isSupported, language]);

  return {
    isListening,
    isSupported,
    status,
    error,
    permissionState,
    transcriptPreview,
    startListening,
    stopListening,
  };
}
