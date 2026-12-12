import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { EXTRA_TRANSLATIONS } from '../data/extraTranslations';
import { PreferredLanguage } from '../types/marketplace';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const SPEECH_LANG_MAP: Record<PreferredLanguage, string> = {
  English: 'en-IN',
  Kannada: 'kn-IN',
  Hindi: 'hi-IN',
  Telugu: 'te-IN',
};

interface VoiceMicButtonProps {
  language: PreferredLanguage;
  currentValue: string;
  onTextChange: (nextText: string) => void;
  maxLength?: number;
  compact?: boolean;
}

/**
 * Strictly optional browser-native Speech-to-Text typing helper.
 * Allows farmers or providers to tap the mic and dictate into any description/notes field.
 */
export function VoiceMicButton({
  language,
  currentValue,
  onTextChange,
  maxLength,
  compact = false,
}: VoiceMicButtonProps) {
  const xt = EXTRA_TRANSLATIONS[language];
  const [listening, setListening] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const latestValueRef = useRef(currentValue);
  latestValueRef.current = currentValue;

  const isSupported = Boolean(getSpeechRecognitionCtor());

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore cleanup errors
      }
      recognitionRef.current = null;
    };
  }, []);

  if (!isSupported) {
    return null;
  }

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop errors
    }
    recognitionRef.current = null;
    setListening(false);
  };

  const toggleListening = () => {
    if (listening) {
      stopListening();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setStatusMsg(xt.voiceUnsupported);
      return;
    }

    setStatusMsg(null);
    const recognition = new Ctor();
    recognition.lang = SPEECH_LANG_MAP[language] || 'en-IN';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      const parts: string[] = [];
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        if (res && res.isFinal && res[0]?.transcript) {
          parts.push(res[0].transcript.trim());
        }
      }
      const spoken = parts.join(' ').trim();
      if (!spoken) return;

      const base = latestValueRef.current.trim();
      const joined = base ? `${base} ${spoken}` : spoken;
      const clamped = maxLength ? joined.slice(0, maxLength) : joined;
      onTextChange(clamped);
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setStatusMsg(xt.voicePermissionDenied);
      } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
        setStatusMsg(xt.voiceUnsupported);
      }
      setListening(false);
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      recognitionRef.current = null;
      setStatusMsg(xt.voiceUnsupported);
    }
  };

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={toggleListening}
        aria-pressed={listening}
        title={xt.voiceHintOptional}
        className={`inline-flex items-center gap-1.5 rounded-lg border font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-1 text-[11px] min-h-[30px]' : 'px-3 py-1.5 text-xs min-h-[36px]'
        } ${
          listening
            ? 'bg-red-50 border-red-400 text-red-800 animate-pulse'
            : 'bg-emerald-50 border-emerald-700/30 text-emerald-900 hover:bg-emerald-100'
        }`}
      >
        {listening ? (
          <>
            <MicOff className="w-3.5 h-3.5 shrink-0" />
            <span>{xt.voiceListening}</span>
          </>
        ) : (
          <>
            <Mic className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>{xt.voiceSpeakBtn}</span>
          </>
        )}
      </button>
      {statusMsg && <span className="text-[11px] text-amber-800">{statusMsg}</span>}
    </div>
  );
}
