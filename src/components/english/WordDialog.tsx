"use client";

import { useEffect, useState } from "react";
import { Check, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/api-client";
import { toast } from "@/lib/toast-helper";
import { cn } from "@/lib/utils";
import {
  CONTEXTS,
  STATUS_LABEL,
  fmtShortDate,
  phraseOf,
  scoreTrend,
  type UsageContext,
  type VocabWord,
} from "@/lib/english-ui";
import PronunciationPractice from "./PronunciationPractice";

/** Una palabra entera: practicarla, marcar que la usaste y editarla. */
export default function WordDialog({
  word,
  onClose,
  onChanged,
}: {
  word: VocabWord | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [form, setForm] = useState({
    term: "",
    sourcePhrase: "",
    source: "",
    meaning: "",
    example: "",
    classDate: "",
  });
  const [current, setCurrent] = useState<VocabWord | null>(word);
  const [context, setContext] = useState<UsageContext>("class");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [trend, setTrend] = useState<{ scores: number[]; delta: number | null } | null>(
    null,
  );

  useEffect(() => {
    setCurrent(word);
    setConfirmDelete(false);
    setNote("");
    if (word) {
      setForm({
        term: word.term,
        sourcePhrase: word.sourcePhrase ?? "",
        source: word.source ?? "",
        meaning: word.meaning ?? "",
        example: word.example ?? "",
        classDate: word.classDate ?? "",
      });
    }
  }, [word]);

  // Evolución de la pronunciación de la palabra sola (los intentos con la
  // frase entera no se comparan con los de la palabra).
  const wordId = word?.id;
  const term = word?.term;
  const [trendTick, setTrendTick] = useState(0);
  useEffect(() => {
    if (!wordId) {
      setTrend(null);
      return;
    }
    let cancelled = false;
    api.vocab
      .pronunciationHistory(wordId)
      .then((res) => {
        if (cancelled) return;
        const all = (res.data as { score: number; text: string }[]) ?? [];
        const same = all.filter(
          (a) => a.text.trim().toLowerCase() === term?.trim().toLowerCase(),
        );
        setTrend(scoreTrend(same.slice(0, 12)));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [wordId, term, trendTick]);

  if (!current) return null;
  const set = (k: keyof typeof form, v: string) =>
    setForm((f) => ({ ...f, [k]: v }));
  const phrase = phraseOf(current);

  const run = async (fn: () => Promise<void>, error: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.error(error, (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(async () => {
      const res = await api.vocab.update(current.id, form);
      setCurrent({ ...current, ...(res.data as VocabWord) });
      toast.success("Guardado");
      onChanged();
    }, "No se pudo guardar");

  const markUsed = () =>
    run(async () => {
      await api.vocab.used(current.id, { context, note });
      setCurrent({ ...current, realUses: (current.realUses ?? 0) + 1 });
      setNote("");
      toast.success("Anotado", "Suma al avance del objetivo");
      onChanged();
    }, "No se pudo anotar");

  const remove = () =>
    run(async () => {
      await api.vocab.remove(current.id);
      toast.success("Borrada");
      onChanged();
      onClose();
    }, "No se pudo borrar");

  return (
    <Dialog open={!!word} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle lang="en" className="break-words pr-6 text-left text-xl">
            {current.term}
          </DialogTitle>
          <DialogDescription className="text-left text-[13px]">
            {STATUS_LABEL[current.status]}
            {current.nextReviewDate
              ? ` · repaso ${fmtShortDate(current.nextReviewDate)}`
              : ""}
            {current.realUses ? ` · usada ${current.realUses}×` : " · todavía sin usar"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.04em] text-muted-foreground">
              Pronunciación
            </h3>
            <PronunciationPractice
              key={`${current.id}-term`}
              text={current.term}
              wordId={current.id}
              audioUrl={current.audioTermUrl}
              onScored={() => setTrendTick((t) => t + 1)}
            />
            {phrase && (
              <PronunciationPractice
                key={`${current.id}-phrase`}
                text={phrase}
                wordId={current.id}
                audioUrl={current.audioPhraseUrl}
              />
            )}
            {trend && trend.scores.length > 0 && (
              <div className="rounded-xl bg-muted/50 p-3">
                <div className="flex items-baseline justify-between text-[13px]">
                  <span className="font-medium">Tus intentos con la palabra</span>
                  {trend.delta !== null && trend.delta !== 0 && (
                    <span
                      className={cn(
                        "font-semibold tabular-nums",
                        trend.delta >= 0 ? "text-success" : "text-destructive",
                      )}
                    >
                      {trend.delta >= 0 ? "+" : ""}
                      {trend.delta} desde el primero
                    </span>
                  )}
                </div>
                <div className="mt-2 flex h-12 items-end gap-1" role="img" aria-label={`Puntajes: ${trend.scores.join(", ")}`}>
                  {trend.scores.map((sc, i) => (
                    <div key={i} className="flex flex-1 flex-col items-center gap-0.5">
                      <div
                        className={cn(
                          "w-full rounded-t-sm",
                          sc >= 85 ? "bg-success" : sc >= 60 ? "bg-warning" : "bg-destructive",
                        )}
                        style={{ height: `${Math.max(3, (sc / 100) * 34)}px` }}
                      />
                      <span className="text-[9px] tabular-nums text-muted-foreground">{sc}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.04em] text-muted-foreground">
              La usé
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {CONTEXTS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setContext(c.value)}
                  className={cn(
                    "min-h-[36px] rounded-full border px-3 text-[13px] font-medium",
                    context === c.value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card",
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Qué dijiste (opcional)"
                className="h-11 text-base"
              />
              <Button onClick={markUsed} disabled={busy} className="h-11 shrink-0">
                <Check /> La usé
              </Button>
            </div>
          </section>

          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-[0.04em] text-muted-foreground">
              Datos
            </h3>
            <div className="space-y-1">
              <Label htmlFor="w-term">Palabra o expresión</Label>
              <Input id="w-term" lang="en" value={form.term} onChange={(e) => set("term", e.target.value)} className="text-base" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="w-meaning">Significado, en tus palabras</Label>
              <Input id="w-meaning" value={form.meaning} onChange={(e) => set("meaning", e.target.value)} className="text-base" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="w-example">Tu ejemplo</Label>
              <Textarea id="w-example" lang="en" rows={2} value={form.example} onChange={(e) => set("example", e.target.value)} className="text-base" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="w-phrase">Frase donde la leíste</Label>
              <Textarea id="w-phrase" lang="en" rows={2} value={form.sourcePhrase} onChange={(e) => set("sourcePhrase", e.target.value)} className="text-base" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="w-source">Lectura</Label>
                <Input id="w-source" value={form.source} onChange={(e) => set("source", e.target.value)} className="text-base" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="w-class">Para la clase del</Label>
                <Input id="w-class" type="date" value={form.classDate} onChange={(e) => set("classDate", e.target.value)} className="text-base" />
              </div>
            </div>
            {current.sentences && current.sentences.length > 0 && (
              <div className="space-y-1">
                <Label>Frases para la clase</Label>
                <ul lang="en" className="space-y-1 text-[14px] text-muted-foreground">
                  {current.sentences.map((s, i) => (
                    <li key={i}>• {s}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <div className="flex items-center justify-between gap-2 pt-1">
            {confirmDelete ? (
              <Button variant="destructive" onClick={remove} disabled={busy}>
                Sí, borrar
              </Button>
            ) : (
              <Button
                variant="ghost"
                onClick={() => setConfirmDelete(true)}
                className="text-destructive"
              >
                <Trash2 /> Borrar
              </Button>
            )}
            <Button onClick={save} disabled={busy || !form.term.trim()}>
              Guardar cambios
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
