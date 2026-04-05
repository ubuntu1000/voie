"use client";

import { useState, useCallback, useRef, useEffect } from "react";

export type SpeechStatus = "idle" | "speaking";

interface UseSpeechSynthesisReturn {
  speak: (text: string) => void;
  stop: () => void;
  status: SpeechStatus;
  isSupported: boolean;
  voices: SpeechSynthesisVoice[];
  selectedVoice: SpeechSynthesisVoice | null;
  setVoice: (voice: SpeechSynthesisVoice) => void;
  rate: number;
  setRate: (rate: number) => void;
  pitch: number;
  setPitch: (pitch: number) => void;
}

export function useSpeechSynthesis(): UseSpeechSynthesisReturn {
  const [status, setStatus] = useState<SpeechStatus>("idle");
  // Lazily initialize to avoid SSR mismatch
  const [isSupported] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return "speechSynthesis" in window;
  });
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (!isSupported) return;

    const loadVoices = () => {
      const availableVoices = window.speechSynthesis.getVoices();
      setVoices(availableVoices);

      // Try to pick a good English voice by default
      const englishVoice =
        availableVoices.find((v) => v.lang.startsWith("en") && v.localService) ||
        availableVoices.find((v) => v.lang.startsWith("en")) ||
        availableVoices[0] ||
        null;
      setSelectedVoice((prev) => prev ?? englishVoice);
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }, [isSupported]);

  const speak = useCallback(
    (text: string) => {
      if (!isSupported) return;

      // Cancel any ongoing speech
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.volume = 1;

      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }

      utterance.onstart = () => setStatus("speaking");
      utterance.onend = () => setStatus("idle");
      utterance.onerror = () => setStatus("idle");

      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    },
    [isSupported, selectedVoice, rate, pitch]
  );

  const stop = useCallback(() => {
    if (!isSupported) return;
    window.speechSynthesis.cancel();
    setStatus("idle");
  }, [isSupported]);

  return {
    speak,
    stop,
    status,
    isSupported,
    voices,
    selectedVoice,
    setVoice: setSelectedVoice,
    rate,
    setRate,
    pitch,
    setPitch,
  };
}
