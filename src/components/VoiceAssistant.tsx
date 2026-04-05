"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { useAudioVisualizer } from "@/hooks/useAudioVisualizer";
import { processCommand } from "@/lib/assistantBrain";

interface Message {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: Date;
  type?: "info" | "answer" | "error" | "greeting";
}

export default function VoiceAssistant() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Hello! I'm your offline voice assistant. Click the microphone button and speak to me. I can tell time, do math, convert units, tell jokes, and more — all without internet!",
      timestamp: new Date(),
      type: "greeting",
    },
  ]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [textInput, setTextInput] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const hasProcessedRef = useRef<string>("");

  const { transcript, status: sttStatus, error: sttError, isSupported: sttSupported, startListening, stopListening, resetTranscript } = useSpeechRecognition();
  const { speak, stop: stopSpeaking, status: ttsStatus, isSupported: ttsSupported, voices, selectedVoice, setVoice, rate, setRate, pitch, setPitch } = useSpeechSynthesis();
  const { canvasRef, startVisualizer, stopVisualizer, isActive: vizActive } = useAudioVisualizer();

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Process transcript when STT finishes
  useEffect(() => {
    if (sttStatus === "processing" && transcript && transcript !== hasProcessedRef.current) {
      hasProcessedRef.current = transcript;
      handleUserInput(transcript);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sttStatus, transcript]);

  // Handle STT errors
  useEffect(() => {
    if (sttError) {
      addMessage("assistant", sttError, "error");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sttError]);

  const addMessage = useCallback((role: "user" | "assistant", text: string, type?: Message["type"]) => {
    setMessages((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        role,
        text,
        timestamp: new Date(),
        type,
      },
    ]);
  }, []);

  const handleUserInput = useCallback(
    (input: string) => {
      if (!input.trim()) return;

      addMessage("user", input);
      setIsProcessing(true);

      // Small delay for UX
      setTimeout(() => {
        const response = processCommand(input);
        addMessage("assistant", response.text, response.type);
        setIsProcessing(false);
        resetTranscript();

        if (ttsSupported && response.text) {
          speak(response.text);
        }
      }, 300);
    },
    [addMessage, resetTranscript, speak, ttsSupported]
  );

  const handleMicClick = useCallback(async () => {
    if (sttStatus === "listening") {
      stopListening();
      stopVisualizer();
    } else {
      hasProcessedRef.current = "";
      await startVisualizer();
      startListening();
    }
  }, [sttStatus, startListening, stopListening, startVisualizer, stopVisualizer]);

  const handleTextSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!textInput.trim()) return;
      const input = textInput;
      setTextInput("");
      handleUserInput(input);
    },
    [textInput, handleUserInput]
  );

  const handleStopSpeaking = useCallback(() => {
    stopSpeaking();
  }, [stopSpeaking]);

  const isListening = sttStatus === "listening";
  const isSpeaking = ttsStatus === "speaking";
  const isActive = isListening || isProcessing || isSpeaking;

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-3 h-3 rounded-full transition-all duration-300 ${isActive ? "bg-cyan-400 shadow-[0_0_8px_2px_rgba(34,211,238,0.5)] animate-pulse" : "bg-gray-600"}`} />
            <h1 className="text-xl font-semibold tracking-tight">
              <span className="text-cyan-400">Voice</span> Assistant
            </h1>
            <span className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded-full">Offline</span>
          </div>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="p-2 text-gray-400 hover:text-gray-200 rounded-lg hover:bg-gray-800 transition-colors"
            title="Settings"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
        </div>
      </header>

      {/* Settings Panel */}
      {showSettings && (
        <div className="border-b border-gray-800 bg-gray-900/60 backdrop-blur-sm">
          <div className="max-w-3xl mx-auto px-4 py-4 space-y-4">
            <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider">Voice Settings</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Voice selector */}
              <div>
                <label className="block text-xs text-gray-400 mb-1">Voice</label>
                <select
                  value={selectedVoice?.name || ""}
                  onChange={(e) => {
                    const v = voices.find((v) => v.name === e.target.value);
                    if (v) setVoice(v);
                  }}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                >
                  {voices.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name} ({v.lang}){v.localService ? " ●" : ""}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">● = local/offline voice</p>
              </div>

              {/* Rate */}
              <div>
                <label className="block text-xs text-gray-400 mb-1">Speaking Rate: {rate.toFixed(1)}x</label>
                <input
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.1"
                  value={rate}
                  onChange={(e) => setRate(parseFloat(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>

              {/* Pitch */}
              <div>
                <label className="block text-xs text-gray-400 mb-1">Pitch: {pitch.toFixed(1)}</label>
                <input
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.1"
                  value={pitch}
                  onChange={(e) => setPitch(parseFloat(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>
            </div>

            {/* Support status */}
            <div className="flex gap-4 text-xs">
              <span className={`flex items-center gap-1 ${sttSupported ? "text-green-400" : "text-red-400"}`}>
                <span>{sttSupported ? "✓" : "✗"}</span> Speech Recognition
              </span>
              <span className={`flex items-center gap-1 ${ttsSupported ? "text-green-400" : "text-red-400"}`}>
                <span>{ttsSupported ? "✓" : "✗"}</span> Text-to-Speech
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-6 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}
            >
              {/* Avatar */}
              <div
                className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-sm font-medium ${
                  msg.role === "user"
                    ? "bg-cyan-600/30 text-cyan-300 border border-cyan-600/40"
                    : "bg-violet-600/30 text-violet-300 border border-violet-600/40"
                }`}
              >
                {msg.role === "user" ? "U" : "A"}
              </div>

              {/* Bubble */}
              <div
                className={`max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-cyan-900/50 border border-cyan-800/50 text-cyan-50 rounded-tr-sm"
                    : msg.type === "error"
                    ? "bg-red-900/40 border border-red-800/50 text-red-200 rounded-tl-sm"
                    : "bg-gray-800/80 border border-gray-700/50 text-gray-100 rounded-tl-sm"
                }`}
              >
                <p>{msg.text}</p>
                <p className="text-xs text-gray-500 mt-1.5">
                  {msg.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
            </div>
          ))}

          {/* Processing indicator */}
          {isProcessing && (
            <div className="flex gap-3 flex-row">
              <div className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center bg-violet-600/30 text-violet-300 border border-violet-600/40 text-sm font-medium">
                A
              </div>
              <div className="bg-gray-800/80 border border-gray-700/50 rounded-2xl rounded-tl-sm px-4 py-3">
                <div className="flex gap-1 items-center h-5">
                  <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce [animation-delay:0ms]" />
                  <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce [animation-delay:150ms]" />
                  <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce [animation-delay:300ms]" />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="border-t border-gray-800 bg-gray-900/80 backdrop-blur-sm">
        <div className="max-w-3xl mx-auto px-4 py-4 space-y-3">
          {/* Visualizer */}
          <div className={`rounded-xl overflow-hidden transition-all duration-300 ${isListening ? "h-20 opacity-100" : "h-0 opacity-0"}`}>
            <canvas ref={canvasRef} width={600} height={80} className="w-full h-full bg-gray-900/60 rounded-xl" />
          </div>

          {/* Live transcript */}
          {(isListening || sttStatus === "processing") && transcript && (
            <div className="text-center text-sm text-cyan-300/80 italic px-2 truncate">&ldquo;{transcript}&rdquo;</div>
          )}

          {/* Status text */}
          <div className="text-center text-xs text-gray-500 h-4">
            {isListening && "Listening... speak now"}
            {sttStatus === "processing" && "Processing..."}
            {isSpeaking && "Speaking..."}
            {!isActive && !sttError && ""}
          </div>

          {/* Text input row */}
          <form onSubmit={handleTextSubmit} className="flex gap-2">
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Or type a message..."
              className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 focus:border-transparent"
            />
            <button
              type="submit"
              disabled={!textInput.trim()}
              className="px-4 py-3 bg-gray-700 text-gray-300 rounded-xl hover:bg-gray-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </form>

          {/* Mic and stop buttons */}
          <div className="flex items-center justify-center gap-4">
            {/* Stop speaking */}
            {isSpeaking && (
              <button
                onClick={handleStopSpeaking}
                className="p-3 bg-gray-700 text-gray-300 rounded-full hover:bg-gray-600 transition-colors"
                title="Stop speaking"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <rect x="6" y="6" width="12" height="12" rx="2" />
                </svg>
              </button>
            )}

            {/* Main mic button */}
            <button
              onClick={handleMicClick}
              disabled={isProcessing}
              className={`relative w-16 h-16 rounded-full flex items-center justify-center transition-all duration-200 disabled:cursor-not-allowed ${
                isListening
                  ? "bg-red-500 hover:bg-red-600 shadow-[0_0_20px_4px_rgba(239,68,68,0.4)]"
                  : "bg-cyan-500 hover:bg-cyan-400 shadow-[0_0_16px_2px_rgba(34,211,238,0.3)] disabled:opacity-50"
              }`}
              title={isListening ? "Stop listening" : "Start listening"}
            >
              {isListening ? (
                // Stop icon when listening
                <svg xmlns="http://www.w3.org/2000/svg" className="w-7 h-7 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <rect x="6" y="6" width="12" height="12" rx="2" />
                </svg>
              ) : (
                // Mic icon
                <svg xmlns="http://www.w3.org/2000/svg" className="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
              )}

              {/* Pulse ring when listening */}
              {isListening && (
                <>
                  <span className="absolute inset-0 rounded-full bg-red-400 opacity-30 animate-ping" />
                  <span className="absolute -inset-2 rounded-full border-2 border-red-400/30 animate-pulse" />
                </>
              )}
            </button>
          </div>

          {/* Capability hints */}
          <div className="flex flex-wrap justify-center gap-2 pb-1">
            {["What time is it?", "What is 15 × 8?", "Tell me a joke", "20°C to Fahrenheit", "Fun fact"].map((hint) => (
              <button
                key={hint}
                onClick={() => handleUserInput(hint)}
                className="text-xs text-gray-500 hover:text-gray-300 bg-gray-800/60 hover:bg-gray-700/60 border border-gray-700/50 rounded-full px-3 py-1 transition-colors"
              >
                {hint}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!vizActive && isListening && (
        <div className="fixed bottom-48 left-1/2 -translate-x-1/2 text-xs text-yellow-400/80 bg-gray-900/90 px-3 py-1.5 rounded-full border border-yellow-800/40">
          Microphone access needed for visualizer
        </div>
      )}
    </div>
  );
}
