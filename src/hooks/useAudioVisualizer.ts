"use client";

import { useRef, useEffect, useCallback, useState } from "react";

interface UseAudioVisualizerReturn {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  startVisualizer: () => Promise<void>;
  stopVisualizer: () => void;
  isActive: boolean;
  volume: number;
}

export function useAudioVisualizer(): UseAudioVisualizerReturn {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [volume, setVolume] = useState(0);

  const stopVisualizer = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    analyserRef.current = null;
    setIsActive(false);
    setVolume(0);

    // Clear canvas
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, []);

  const startVisualizer = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      streamRef.current = stream;

      const audioContext = new AudioContext();
      audioContextRef.current = audioContext;

      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);
      analyserRef.current = analyser;

      setIsActive(true);

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const draw = () => {
        const canvas = canvasRef.current;
        if (!canvas || !analyserRef.current) return;

        animationRef.current = requestAnimationFrame(draw);

        analyserRef.current.getByteFrequencyData(dataArray);

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const width = canvas.width;
        const height = canvas.height;

        ctx.clearRect(0, 0, width, height);

        // Calculate average volume
        const avg = dataArray.reduce((a, b) => a + b, 0) / bufferLength;
        setVolume(avg / 255);

        // Draw waveform bars
        const barWidth = (width / bufferLength) * 2.5;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
          const barHeight = (dataArray[i] / 255) * height * 0.85;

          // Color gradient based on frequency
          const hue = (i / bufferLength) * 200 + 180; // cyan to blue
          const alpha = 0.7 + (dataArray[i] / 255) * 0.3;
          ctx.fillStyle = `hsla(${hue}, 90%, 60%, ${alpha})`;

          ctx.beginPath();
          ctx.roundRect(x, height / 2 - barHeight / 2, barWidth - 1, barHeight, 2);
          ctx.fill();

          x += barWidth + 1;
        }
      };

      draw();
    } catch {
      // Permission denied or no microphone - visualizer stays inactive
      setIsActive(false);
    }
  }, []);

  useEffect(() => {
    return () => {
      stopVisualizer();
    };
  }, [stopVisualizer]);

  return { canvasRef, startVisualizer, stopVisualizer, isActive, volume };
}
