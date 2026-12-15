"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import { toast } from "@/lib/toast-helper";
import { cn } from "@/lib/utils";
import {
  blobToPcmBase64,
  scoreLabel,
  type PronunciationResult,
} from "@/lib/english-ui";
import AudioButton from "./AudioButton";

const MAX_MS = 15000;

const TONE: Record<string, string> = {
  good: "text-success",
  mid: "text-warning",
  bad: "text-destructive",
};

const WORD: Record<string, string> = {
  ok: "bg-success/15 text-success",
  close: "bg-warning/15 text-warning",
  practice: "bg-destructive/15 text-destructive",
};

/**
 * Escuchás cómo se dice, te grabás, te escuchás y comparás. Además la app
 * marca qué palabras salieron y explica en castellano cómo decir las otras.
 */
export default function PronunciationPractice({
  text,
  wordId,
  audioUrl,
  onScored,
}: {
  text: string;
  wordId?: string;
  audioUrl: string | null;
  /** Avisa que se guardó un intento nuevo (para refrescar la evolución). */
  onScored?: () => void;
}) {
  const [recording, setRecording] = useState(false);
  const [mine, setMine] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<PronunciationResult | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
      if (mine) URL.revokeObjectURL(mine);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const evaluate = async (blob: Blob) => {
    setChecking(true);
    try {
      const audio = await blobToPcmBase64(blob);
      const res = await api.vocab.pronunciation({ wordId, text, audio });
      setResult(res.data as PronunciationResult);
      onScored?.();
    } catch (e) {
      toast.error("No se pudo evaluar", (e as Error).message);
    } finally {
      setChecking(false);
    }
  };

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error("Este dispositivo no deja grabar desde acá");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        if (!blob.size) return;
        setMine((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
        evaluate(blob);
      };
      recorder.current = rec;
      setResult(null);
      rec.start();
      setRecording(true);
      timer.current = setTimeout(() => stop(), MAX_MS);
    } catch {
      toast.error("No pude usar el micrófono", "Revisá el permiso del navegador");
    }
  };

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
  };

  const label = result ? scoreLabel(result.score) : null;

  return (
    <div className="space-y-3 rounded-xl bg-muted/50 p-3">
      <div className="flex items-center gap-2">
        <AudioButton url={audioUrl} label="Escuchar cómo se dice" />
        <div lang="en" className="min-w-0 flex-1 break-words text-[15px] font-medium">
          {text}
        </div>
      </div>

      <div className="flex gap-2">
        <Button
          variant={recording ? "destructive" : "default"}
          className="h-11 flex-1"
          onClick={recording ? stop : start}
          disabled={checking}
        >
          {recording ? (
            <>
              <Square /> Parar
            </>
          ) : (
            <>
              <Mic /> {mine ? "Grabar de nuevo" : "Grabarme"}
            </>
          )}
        </Button>
        {mine && !recording && (
          <Button
            variant="outline"
            className="h-11"
            onClick={() => new Audio(mine).play().catch(() => undefined)}
          >
            <Play /> Escucharme
          </Button>
        )}
      </div>

      {checking && (
        <p className="text-[13px] text-muted-foreground">
          Escuchando cómo lo dijiste…
        </p>
      )}

      {result?.unclear && (
        <p className="text-[14px]">
          No se entendió bien la grabación. Probá de nuevo, más cerca del
          micrófono y sin ruido.
        </p>
      )}

      {result && label && !result.unclear && (
        <div className="space-y-3">
          <div className="flex items-baseline gap-2">
            <span className={cn("font-mono text-2xl font-bold tabular-nums", TONE[label.tone])}>
              {result.score}
            </span>
            <span className="text-[14px] font-medium">{label.text}</span>
          </div>

          <div>
            <div lang="en" className="flex flex-wrap gap-1">
              {result.words.map((w, i) => (
                <span
                  key={i}
                  className={cn("rounded-md px-1.5 py-0.5 text-[15px] font-medium", WORD[w.status])}
                >
                  {w.word}
                </span>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Verde: salió · Amarillo: casi · Rojo: a practicar
            </p>
          </div>

          {result.tips.map((t) => (
            <div key={t.word} className="space-y-1 rounded-lg bg-card p-3 text-[14px]">
              <div lang="en" className="font-semibold">
                {t.word}
              </div>
              {t.sounded && (
                <div className="text-muted-foreground">
                  Te salió parecido a “{t.sounded}”
                </div>
              )}
              <div>
                Decilo así: <span className="font-semibold">{t.say}</span>
              </div>
              {t.tip && <p>{t.tip}</p>}
            </div>
          ))}

          <p className="text-[11px] text-muted-foreground">
            Es una guía automática y puede equivocarse: comparate también de oído
            con el audio.
          </p>
        </div>
      )}
    </div>
  );
}
