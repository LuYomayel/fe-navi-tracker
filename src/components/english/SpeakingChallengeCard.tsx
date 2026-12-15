"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Mic, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api-client";
import { toast } from "@/lib/toast-helper";
import { cn } from "@/lib/utils";
import {
  challengeTime,
  fmtShortDate,
  type SpeakingChallenge,
} from "@/lib/english-ui";

const mmss = (s: number) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/**
 * Desafío de hablar de la semana: un tema, palabras guardadas para meter y un
 * tiempo que va bajando a medida que hacés desafíos.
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
  const [running, setRunning] = useState(false);
  const [used, setUsed] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!running) return;
    tick.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => {
      if (tick.current) clearInterval(tick.current);
    };
  }, [running]);

  useEffect(() => {
    if (limit && seconds >= limit) setRunning(false);
  }, [seconds, limit]);

  const done = challenge.status === "done";
  const toggle = (w: string) =>
    setUsed((u) => (u.includes(w) ? u.filter((x) => x !== w) : [...u, w]));

  const finish = async () => {
    setSaving(true);
    try {
      await api.vocab.challengeDone({ usedWords: used, notes });
      toast.success("Desafío hecho");
      onChanged();
    } catch (e) {
      toast.error("No se pudo guardar", (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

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
              {done ? "Las que usaste" : "Metelas en la historia. Tocá las que usaste."}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {challenge.words.map((w) => {
                const on = done ? (challenge.usedWords ?? []).includes(w) : used.includes(w);
                return (
                  <button
                    key={w}
                    type="button"
                    lang="en"
                    disabled={done}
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

        {done ? (
          <div className="flex items-start gap-2 rounded-xl bg-muted/50 p-3">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" />
            <div className="text-[14px]">
              <div className="font-semibold">Hecho esta semana</div>
              {challenge.notes && (
                <div className="mt-1 whitespace-pre-wrap text-muted-foreground">
                  {challenge.notes}
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between rounded-xl bg-muted/50 p-3">
              <div>
                <div
                  className={cn(
                    "font-mono text-3xl font-bold tabular-nums",
                    limit && seconds >= limit && "text-success",
                  )}
                >
                  {mmss(limit ? Math.max(0, limit - seconds) : seconds)}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {limit
                    ? seconds >= limit
                      ? "Tiempo"
                      : "Te queda"
                    : "Sin apuro: lo que te lleve"}
                </div>
              </div>
              <div className="flex gap-2">
                {seconds > 0 && !running && (
                  <Button
                    size="icon"
                    variant="outline"
                    aria-label="Reiniciar"
                    className="h-11 w-11"
                    onClick={() => setSeconds(0)}
                  >
                    <RotateCcw />
                  </Button>
                )}
                <Button
                  className="h-11"
                  variant={running ? "outline" : "default"}
                  onClick={() => setRunning((r) => !r)}
                  disabled={!!limit && seconds >= limit}
                >
                  {running ? (
                    <>
                      <Pause /> Pausar
                    </>
                  ) : seconds > 0 ? (
                    <>
                      <Play /> Seguir
                    </>
                  ) : (
                    <>
                      <Mic /> Empezar a hablar
                    </>
                  )}
                </Button>
              </div>
            </div>
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Qué podrías haber dicho más natural (opcional)"
              className="text-base"
            />
            <Button size="xl" onClick={finish} disabled={saving}>
              <CheckCircle2 /> Lo hice
            </Button>
          </>
        )}
      </Card>
      <p className="px-0.5 text-[13px] text-muted-foreground">
        Llevás {challengesDone} desafío{challengesDone === 1 ? "" : "s"}. Los
        primeros tres son sin reloj; después 3, 2 y 1 minuto. Si lo hacés
        hablando con Claude, te dice qué palabras usaste y cómo sonar más natural.
      </p>
    </div>
  );
}
