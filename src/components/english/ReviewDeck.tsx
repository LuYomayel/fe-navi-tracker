"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api-client";
import { toast } from "@/lib/toast-helper";
import { cn } from "@/lib/utils";
import {
  KIND_LABEL,
  RESULTS,
  type ReviewResult,
  type VocabWord,
} from "@/lib/english-ui";
import AudioButton from "./AudioButton";

const RESULT_CLASS: Record<ReviewResult, string> = {
  bad: "border-destructive/40 text-destructive",
  ok: "border-warning/50 text-warning",
  good: "border-success/50 text-success",
};

/**
 * Repaso del día: una palabra por vez. Primero intentás acordarte (solo ves
 * la palabra y la frase donde la leíste), después destapás el significado y
 * decís cómo te fue. Eso define cuándo vuelve.
 */
export default function ReviewDeck({
  words,
  onChanged,
}: {
  words: VocabWord[];
  onChanged: () => void;
}) {
  const [queue, setQueue] = useState<VocabWord[]>(words);
  const [revealed, setRevealed] = useState(false);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(0);

  useEffect(() => {
    setQueue(words);
    setRevealed(false);
  }, [words]);

  const total = done + queue.length;
  const word = queue[0];

  if (!word) {
    return (
      <Card className="flex items-center gap-3 p-4">
        <CheckCircle2 className="shrink-0 text-success" size={22} />
        <div>
          <div className="text-[15px] font-semibold">
            {done ? "Repaso del día hecho" : "Nada para repasar hoy"}
          </div>
          <div className="text-[13px] text-muted-foreground">
            {done
              ? "El hábito de inglés quedó marcado."
              : "Las palabras nuevas aparecen acá al día siguiente."}
          </div>
        </div>
      </Card>
    );
  }

  const answer = async (result: ReviewResult) => {
    if (sending) return;
    setSending(true);
    try {
      await api.vocab.review(word.id, result);
      setDone((d) => d + 1);
      setQueue((q) => q.slice(1));
      setRevealed(false);
      if (queue.length === 1) onChanged();
    } catch (e) {
      toast.error("No se pudo guardar el repaso", (e as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Card className="space-y-3.5 p-4">
      <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
        <span>
          {done + 1} de {total}
        </span>
        {word.kind !== "word" && <span>{KIND_LABEL[word.kind] ?? word.kind}</span>}
      </div>

      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div lang="en" className="break-words text-[26px] font-semibold leading-tight">
            {word.term}
          </div>
          {word.sourcePhrase && (
            <p lang="en" className="mt-2 text-[15px] leading-snug text-muted-foreground">
              “{word.sourcePhrase}”
            </p>
          )}
        </div>
        <AudioButton url={word.audioTermUrl} label={`Escuchar ${word.term}`} />
      </div>

      {!revealed ? (
        <Button
          variant="tonal"
          size="xl"
          onClick={() => setRevealed(true)}
        >
          <Eye /> Ver significado
        </Button>
      ) : (
        <>
          <div className="space-y-1.5 rounded-xl bg-muted/50 p-3">
            <div className="text-[15px] font-medium">
              {word.meaning || "Todavía no le cargaste el significado."}
            </div>
            {word.example && (
              <div lang="en" className="flex items-center gap-2 text-[14px] text-muted-foreground">
                <span className="min-w-0 flex-1">{word.example}</span>
                <AudioButton
                  url={word.audioPhraseUrl}
                  label="Escuchar la frase"
                  className="h-9 w-9"
                />
              </div>
            )}
          </div>
          <div>
            <div className="mb-1.5 text-xs font-medium text-muted-foreground">
              Te la acordabas?
            </div>
            <div className="grid grid-cols-3 gap-2">
              {RESULTS.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  disabled={sending}
                  onClick={() => answer(r.value)}
                  className={cn(
                    "min-h-[48px] rounded-xl border bg-card px-2 text-[14px] font-semibold transition-transform active:scale-[0.97] disabled:opacity-50",
                    RESULT_CLASS[r.value],
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </Card>
  );
}
