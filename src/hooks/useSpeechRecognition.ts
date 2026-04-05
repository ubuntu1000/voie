"use client";

import { useState, useRef, useCallback, useEffect } from "react";

export type RecognitionStatus = "idle" | "listening" | "processing" | "error";

interface UseSpeechRecognitionReturn {
  transcript: string;
  status: RecognitionStatus;
  error: string | null;
  isSupported: boolean;
  startListening: () => void;
  stopListening: () => void;
  resetTranscript: () => void;
}

export function useSpeechRecognition(): UseSpeechRecognitionReturn {
  const [transcript, setTranscript] = useState("");
  const [status, setStatus] = useState<RecognitionStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  // Lazily initialize to avoid SSR mismatch
  const [isSupported] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return "SpeechRecognition" in window || "webkitSpeechRecognition" in window;
  });
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const statusRef = useRef<RecognitionStatus>("idle");

  // Keep statusRef in sync
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const startListening = useCallback(() => {
    if (!isSupported) {
      setError(
        "Speech recognition is not supported in this browser. Try Chrome or Edge."
      );
      setStatus("error");
      return;
    }

    const SpeechRecognitionAPI =
      (window as typeof window & { SpeechRecognition?: typeof SpeechRecognition; webkitSpeechRecognition?: typeof SpeechRecognition }).SpeechRecognition ||
      (window as typeof window & { webkitSpeechRecognition?: typeof SpeechRecognition }).webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setError("Speech recognition API not available.");
      setStatus("error");
      return;
    }

    const recognition = new SpeechRecognitionAPI();

    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setStatus("listening");
      setError(null);
      setTranscript("");
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let finalTranscript = "";
      let interimTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript;
        } else {
          interimTranscript += result[0].transcript;
        }
      }

      setTranscript(finalTranscript || interimTranscript);
      if (finalTranscript) {
        setStatus("processing");
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      let msg = "Speech recognition error.";
      switch (event.error) {
        case "no-speech":
          msg = "No speech detected. Please try again.";
          break;
        case "audio-capture":
          msg = "Microphone not found. Please check your microphone.";
          break;
        case "not-allowed":
          msg =
            "Microphone access denied. Please allow microphone access in your browser.";
          break;
        case "network":
          msg =
            "Speech recognition requires a network connection in this browser. Try enabling offline mode in Chrome or use a local speech engine.";
          break;
        case "aborted":
          msg = "";
          break;
        default:
          msg = `Speech error: ${event.error}`;
      }
      if (msg) setError(msg);
      setStatus("error");
    };

    recognition.onend = () => {
      if (statusRef.current !== "processing") {
        setStatus("idle");
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  }, [isSupported]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setStatus("idle");
  }, []);

  const resetTranscript = useCallback(() => {
    setTranscript("");
    setStatus("idle");
    setError(null);
  }, []);

  return {
    transcript,
    status,
    error,
    isSupported,
    startListening,
    stopListening,
    resetTranscript,
  };
}
