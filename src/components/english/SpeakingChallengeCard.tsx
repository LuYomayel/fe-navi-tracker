"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api-client";
import { toast } from "@/lib/toast-helper";
import { cn } from "@/lib/utils";
import {
  blobToBase64,
  challengeTime,
  fmtShortDate,
  type SpeakingChallenge,
  type SpeakingResult,
} from "@/lib/english-ui";
import { useRecorder } from "./useRecorder";

const mmss = (s: number) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Sin reloj igual hay un tope, para que la grabación no quede abierta. */
const NO_CLOCK_MAX_S = 300;

/**
 * Desafío de hablar de la semana: un tema, palabras guardadas para meter y un
 * tiempo que va bajando. Te grabás y la app te dice qué palabras usaste y qué
 * sonaría más natural.
 */
export default function SpeakingChallengeCard({
  challenge,
  challengesDone,
  onChanged,
}: {
  challenge: SpeakingChallenge;
  challengesDone: number;
  onChanged: () => void;
}) {
  const limit = challenge.minutes ? challenge.minutes * 60 : null;
  const [seconds, setSeconds] = useState(0);
  const [working, setWorking] = useState(false);
  const [result, setResult] = useState<SpeakingResult | null>(null);
  const [manual, setManual] = useState(false);
  const [used, setUsed] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);

  const analyze = async (blob: Blob) => {
    setWorking(true);
    try {
      const res = await api.vocab.challengeAudio({
        audio: await blobToBase64(blob),
        mime: blob.type || "audio/webm",
      });
      setResult(res.data as SpeakingResult);
      onChanged();
    } catch (e) {
      toast.error("No se pudo analizar la grabación", (e as Error).message);
    } finally {
      setWorking(false);
    }
  };

  const { recording, error, start, stop } = useRecorder(
    analyze,
    (limit ?? NO_CLOCK_MAX_S) * 1000,
  );

  useEffect(() => {
    if (!recording) return;
    tick.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => {
      if (tick.current) clearInterval(tick.current);
    };
  }, [recording]);

  useEffect(() => {
    if (error) toast.error(error);
  }, [error]);

  const begin = async () => {
    setSeconds(0);
    setResult(null);
    await start();
  };

  const done = challenge.status === "done";
  const toggle = (w: string) =>
    setUsed((u) => (u.includes(w) ? u.filter((x) => x !== w) : [...u, w]));

  const finishManual = async () => {
    setWorking(true);
    try {
      await api.vocab.challengeDone({ usedWords: used, notes });
      toast.success("Desafío hecho");
      setManual(false);
      onChanged();
    } catch (e) {
      toast.error("No se pudo guardar", (e as Error).message);
    } finally {
      setWorking(false);
    }
  };

  const usedShown = result?.usedWords ?? challenge.usedWords ?? [];

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-4">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span>Semana del {fmtShortDate(challenge.weekStart)}</span>
          <span>{challengeTime(challenge.minutes)}</span>
        </div>
        <p className="text-[19px] font-semibold leading-snug">{challenge.topic}</p>

        {challenge.words.length > 0 ? (
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-muted-foreground">
              {done || result
                ? "En verde, las que usaste"
                : manual
                  ? "Tocá las que usaste"
                  : "Metelas en la historia"}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {challenge.words.map((w) => {
                const on =
                  done || result ? usedShown.includes(w) : used.includes(w);
                return (
                  <button
                    key={w}
                    type="button"
                    lang="en"
                    disabled={!manual || done}
                    aria-pressed={on}
                    onClick={() => toggle(w)}
                    className={cn(
                      "min-h-[36px] rounded-full border px-3 text-[14px] font-medium",
                      on
                        ? "border-success bg-success/15 text-success"
                        : "border-border bg-card",
                    )}
                  >
                    {w}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-muted-foreground">
            Todavía no hay palabras guardadas sin usar: hablá libre.
          </p>
        )}

        {result && (
          <div className="space-y-3 rounded-xl bg-muted/50 p-3">
            {result.summary && (
              <p className="text-[14px] font-medium">{result.summary}</p>
            )}
            {usedShown.length > 0 && (
              <p className="text-[13px] text-muted-foreground">
                Usaste: <span lang="en">{usedShown.join(", ")}</span>
              </p>
            )}
            {result.suggestions.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-[0.04em] text-muted-foreground">
                  Más natural
                </div>
                {result.suggestions.map((s, i) => (
                  <div key={i} lang="en" className="text-[14px]">
                    <div className="text-muted-foreground line-through">{s.said}</div>
                    <div className="font-medium">{s.better}</div>
                  </div>
                ))}
              </div>
            )}
            <details className="text-[13px] text-muted-foreground">
              <summary className="cursor-pointer py-1 font-medium">
                Lo que dijiste
              </summary>
              <p lang="en" className="mt-1 whitespace-pre-wrap">
                {result.transcript}
              </p>
            </details>
          </div>
        )}

        {done && !result && (
          <div className="flex items-start gap-2 rounded-xl bg-muted/50 p-3">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" />
            <div className="min-w-0 text-[14px]">
              <div className="font-semibold">Hecho esta semana</div>
              {challenge.notes && (
                <div className="mt-1 whitespace-pre-wrap text-muted-foreground">
                  {challenge.notes}
                </div>
              )}
            </div>
          </div>
        )}

        {!manual && (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 p-3">
            <div>
              <div className="font-mono text-3xl font-bold tabular-nums">
                {mmss(limit ? Math.max(0, limit - seconds) : seconds)}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {working
                  ? "Escuchando lo que dijiste…"
                  : recording
                    ? "Grabando"
                    : limit
                      ? "Tu tiempo"
                      : "Sin apuro"}
              </div>
            </div>
            <Button
              className="h-11"
              variant={recording ? "destructive" : "default"}
              disabled={working}
              onClick={recording ? stop : begin}
            >
              {recording ? (
                <>
                  <Square /> Terminé
                </>
              ) : (
                <>
                  <Mic /> {done || result ? "Hacerlo de nuevo" : "Grabarme"}
                </>
              )}
            </Button>
          </div>
        )}

        {manual && (
          <>
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Qué podrías haber dicho más natural (opcional)"
              className="text-base"
            />
            <div className="flex gap-2">
              <Button variant="outline" className="h-11" onClick={() => setManual(false)}>
                Volver
              </Button>
              <Button className="h-11 flex-1" onClick={finishManual} disabled={working}>
                <CheckCircle2 /> Lo hice
              </Button>
            </div>
          </>
        )}

        {!manual && !done && !result && !recording && !working && (
          <button
            type="button"
            onClick={() => setManual(true)}
            className="min-h-[36px] text-[13px] font-medium text-primary"
          >
            Lo hice sin grabar (por ejemplo, hablando con Claude)
          </button>
        )}
      </Card>
      <p className="px-0.5 text-[13px] text-muted-foreground">
        Llevás {challengesDone} desafío{challengesDone === 1 ? "" : "s"}. Los
        primeros tres son sin reloj; después 3, 2 y 1 minuto.
      </p>
    </div>
  );
}
