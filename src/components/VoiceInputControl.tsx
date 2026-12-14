import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Mic, MicOff } from 'lucide-react';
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
  const [requesting, setRequesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [permissionBlocked, setPermissionBlocked] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const latestValueRef = useRef(currentValue);
  const permStateRef = useRef<'granted' | 'denied' | 'prompt' | 'unknown'>('unknown');
  latestValueRef.current = currentValue;

  const isSupported = Boolean(getSpeechRecognitionCtor());
  const isEmbedded =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  useEffect(() => {
    let active = true;
    let permStatus: PermissionStatus | null = null;

    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'microphone' as PermissionName })
        .then((status) => {
          if (!active) return;
          permStatus = status;
          permStateRef.current = status.state;
          status.onchange = () => {
            permStateRef.current = status.state;
            if (status.state === 'granted') {
              setPermissionBlocked(false);
              setStatusMsg(null);
            }
          };
        })
        .catch(() => {
          permStateRef.current = 'unknown';
        });
    }

    return () => {
      active = false;
      if (permStatus) {
        permStatus.onchange = null;
      }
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

  const startRecognitionSession = (Ctor: SpeechRecognitionCtor) => {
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
        setPermissionBlocked(true);
        setStatusMsg(xt.voicePermissionDenied);
      } else if (event.error === 'audio-capture') {
        setPermissionBlocked(false);
        setStatusMsg(xt.voiceNoMicDevice);
      } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
        setPermissionBlocked(false);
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

  const toggleListening = async () => {
    if (requesting) return;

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
    setPermissionBlocked(false);

    // If microphone permission is already granted, start speech recognition synchronously
    // to preserve user-activation gestures across desktop and mobile browsers.
    if (permStateRef.current === 'granted' || !navigator.mediaDevices?.getUserMedia) {
      startRecognitionSession(Ctor);
      return;
    }

    // Explicitly request mic access via getUserMedia first so the browser shows the
    // permission prompt cleanly, then release the audio track before SpeechRecognition uses it.
    setRequesting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      permStateRef.current = 'granted';
      setPermissionBlocked(false);
      setRequesting(false);
      startRecognitionSession(Ctor);
    } catch (err) {
      setRequesting(false);
      const errName = err instanceof DOMException ? err.name : '';
      if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setPermissionBlocked(false);
        setStatusMsg(xt.voiceNoMicDevice);
      } else {
        setPermissionBlocked(true);
        setStatusMsg(xt.voicePermissionDenied);
      }
    }
  };

  return (
    <div className="inline-flex flex-col items-end gap-1 max-w-full">
      <button
        type="button"
        onClick={toggleListening}
        disabled={requesting}
        aria-pressed={listening}
        title={xt.voiceHintOptional}
        className={`inline-flex items-center gap-1.5 rounded-lg border font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 ${
          compact ? 'px-2.5 py-1 text-[11px] min-h-[30px]' : 'px-3 py-1.5 text-xs min-h-[36px]'
        } ${
          listening
            ? 'bg-red-50 dark:bg-red-950/50 border-red-400 dark:border-red-700 text-red-800 dark:text-red-200 animate-pulse'
            : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-700/30 dark:border-emerald-600/40 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
        }`}
      >
        {listening ? (
          <>
            <MicOff className="w-3.5 h-3.5 shrink-0" />
            <span>{xt.voiceListening}</span>
          </>
        ) : (
          <>
            <Mic className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span>{xt.voiceSpeakBtn}</span>
          </>
        )}
      </button>
      {statusMsg && (
        <div className="flex flex-wrap items-center justify-end gap-2 text-right">
          <span className="text-[11px] text-amber-800 dark:text-amber-300">{statusMsg}</span>
          {permissionBlocked && isEmbedded && typeof window !== 'undefined' && (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 underline hover:text-emerald-900 dark:hover:text-emerald-200 whitespace-nowrap"
            >
              <ExternalLink className="w-3 h-3 shrink-0" />
              <span>{xt.voiceOpenNewTab}</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}
