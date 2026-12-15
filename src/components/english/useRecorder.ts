"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Graba del micrófono y devuelve el audio al parar. `maxMs` corta sola la
 * grabación. `error` queda con el motivo si no se pudo usar el micrófono.
 */
export function useRecorder(onDone: (blob: Blob) => void, maxMs = 240000) {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    if (rec.current?.state === "recording") rec.current.stop();
  }, []);

  const start = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Este dispositivo no deja grabar desde acá");
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const blob = new Blob(chunks, { type: r.mimeType || "audio/webm" });
        if (blob.size) done.current(blob);
      };
      rec.current = r;
      r.start();
      setRecording(true);
      timer.current = setTimeout(stop, maxMs);
      return true;
    } catch {
      setError("No pude usar el micrófono: revisá el permiso");
      return false;
    }
  }, [maxMs, stop]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      rec.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  return { recording, error, start, stop };
}
