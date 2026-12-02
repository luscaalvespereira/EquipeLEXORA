'use client';

import { Mic, MicOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Locale } from '@/lib/i18n';

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const SPEECH_LANG: Record<Locale, string> = {
  'pt-BR': 'pt-BR',
  en: 'en-US',
  es: 'es-ES'
};

const LABELS: Record<Locale, { idle: string; listening: string; unsupported: string }> = {
  'pt-BR': {
    idle: 'Falar (PT/EN/ES)',
    listening: 'Ouvindo… clique para parar',
    unsupported: 'Voz indisponível neste navegador'
  },
  en: {
    idle: 'Speak (PT/EN/ES)',
    listening: 'Listening… click to stop',
    unsupported: 'Voice unavailable in this browser'
  },
  es: {
    idle: 'Hablar (PT/EN/ES)',
    listening: 'Escuchando… clic para detener',
    unsupported: 'Voz no disponible en este navegador'
  }
};

export default function VoiceInput({
  locale,
  onTranscript
}: {
  locale: Locale;
  onTranscript: (text: string) => void;
}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  function toggleVoice() {
    if (typeof window === 'undefined') return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) return;

    const rec = new Ctor();
    rec.lang = SPEECH_LANG[locale];
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        onTranscript(transcript);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }

  const label = LABELS[locale];

  return (
    <button
      type="button"
      className={`tool-chip ${listening ? 'tool-chip-active' : ''}`}
      onClick={toggleVoice}
      disabled={!supported}
      title={supported ? label.idle : label.unsupported}
      aria-pressed={listening}
    >
      {listening ? <MicOff size={15} /> : <Mic size={15} />}
      <span>{listening ? label.listening : label.idle}</span>
    </button>
  );
}
