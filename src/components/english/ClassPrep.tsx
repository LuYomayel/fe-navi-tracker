"use client";

import { useRef, useState } from "react";
import { Check, FileUp, GraduationCap, Mic, Sparkles, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api-client";
import { toast } from "@/lib/toast-helper";
import { cn } from "@/lib/utils";
import {
  KIND_LABEL,
  blobToBase64,
  fmtShortDate,
  type Candidate,
  type VoiceNoteResult,
  type VocabWord,
} from "@/lib/english-ui";
import { useRecorder } from "./useRecorder";
import AudioButton from "./AudioButton";
import WordDialog from "./WordDialog";

const PICK = 5;
const MAX_PAGES = 12;

type Draft = Candidate & { sentences: string[] };

/** PDF -> una imagen por página (mismo molde que los otros importadores). */
async function pdfToImages(file: File): Promise<string[]> {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  const images: string[] = [];
  for (let n = 1; n <= Math.min(pdf.numPages, MAX_PAGES); n++) {
    const page = await pdf.getPage(n);
    const viewport = page.getViewport({ scale: 1.6 });
    const canvas = document.createElement("canvas");
    canvas.height = viewport.height;
    canvas.width = viewport.width;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    await page.render({ canvas, canvasContext: ctx, viewport } as Parameters<
      typeof page.render
    >[0]).promise;
    images.push(canvas.toDataURL("image/jpeg", 0.8));
  }
  return images;
}

/**
 * Antes de cada clase: al menos 5 palabras del material de la academia, con
 * frases propias. Se suben desde el PDF (la IA lista, vos elegís cinco y
 * propone frases con tu contexto) y quedan marcadas para la clase.
 */
export default function ClassPrep({
  nextClass,
  personalContext,
  onChanged,
}: {
  nextClass: { classDate: string | null; words: VocabWord[] };
  personalContext: string | null;
  onChanged: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [classDate, setClassDate] = useState(nextClass.classDate ?? "");
  const [sourceName, setSourceName] = useState("");
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [context, setContext] = useState(personalContext ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [selected, setSelected] = useState<VocabWord | null>(null);

  const [note, setNote] = useState<VoiceNoteResult | null>(null);
  const [noting, setNoting] = useState(false);
  const [justUsed, setJustUsed] = useState<string[]>([]);

  // Después de la clase: una nota de voz corta marca lo que usaste.
  const sendNote = async (blob: Blob) => {
    setNoting(true);
    try {
      const res = await api.vocab.voiceNote({
        audio: await blobToBase64(blob),
        mime: blob.type || "audio/webm",
        context: "class",
      });
      const data = res.data as VoiceNoteResult;
      setNote(data);
      if (data.marked.length) onChanged();
    } catch (e) {
      toast.error("No se pudo escuchar la nota", (e as Error).message);
    } finally {
      setNoting(false);
    }
  };
  const recorder = useRecorder(sendNote, 120000);

  const markUsed = async (w: VocabWord) => {
    try {
      await api.vocab.used(w.id, { context: "class" });
      setJustUsed((u) => [...u, w.id]);
      toast.success(`Anotada: ${w.term}`);
      onChanged();
    } catch (e) {
      toast.error("No se pudo anotar", (e as Error).message);
    }
  };

  const reset = () => {
    setCandidates(null);
    setPicked([]);
    setDrafts(null);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy("Leyendo el PDF…");
    reset();
    try {
      const images = await pdfToImages(file);
      if (!images.length) throw new Error("No pude leer ninguna página");
      setBusy("Buscando vocabulario…");
      const res = await api.vocab.extract({ images });
      const list = (res.data as Candidate[]) ?? [];
      if (!list.length) throw new Error("No encontré vocabulario en ese PDF");
      setSourceName(file.name.replace(/\.pdf$/i, ""));
      setCandidates(list);
    } catch (e) {
      toast.error("No se pudo leer el PDF", (e as Error).message);
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const toggle = (term: string) =>
    setPicked((p) => (p.includes(term) ? p.filter((t) => t !== term) : [...p, term]));

  const generate = async () => {
    if (!candidates) return;
    setBusy("Armando frases…");
    try {
      if (context.trim() !== (personalContext ?? "")) {
        await api.vocab.saveSettings({ personalContext: context });
      }
      const res = await api.vocab.sentences(picked, context || undefined);
      const byTerm = new Map(
        ((res.data as { term: string; sentences: string[] }[]) ?? []).map((r) => [
          r.term,
          r.sentences,
        ]),
      );
      setDrafts(
        candidates
          .filter((c) => picked.includes(c.term))
          .map((c) => ({ ...c, sentences: byTerm.get(c.term) ?? [] })),
      );
    } catch (e) {
      toast.error("No se pudieron armar las frases", (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (!drafts) return;
    setBusy("Guardando…");
    try {
      await api.vocab.saveClass({
        classDate: classDate || null,
        source: sourceName || "English by Annie",
        words: drafts.map((d) => ({
          ...d,
          sentences: d.sentences.map((s) => s.trim()).filter(Boolean),
        })),
      });
      toast.success("Listas para la clase");
      reset();
      onChanged();
    } catch (e) {
      toast.error("No se pudieron guardar", (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const editSentence = (term: string, i: number, value: string) =>
    setDrafts(
      (d) =>
        d?.map((x) =>
          x.term === term
            ? { ...x, sentences: x.sentences.map((s, j) => (j === i ? value : s)) }
            : x,
        ) ?? null,
    );

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-4">
        <div className="space-y-1">
          <Label htmlFor="class-date">Próxima clase</Label>
          <Input
            id="class-date"
            type="date"
            value={classDate}
            onChange={(e) => setClassDate(e.target.value)}
            className="h-11 text-base"
          />
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        <Button
          size="xl"
          variant="tonal"
          disabled={!!busy}
          onClick={() => fileRef.current?.click()}
        >
          <FileUp /> {busy ?? "Subir el PDF de la academia"}
        </Button>
      </Card>

      {candidates && !drafts && (
        <Card className="space-y-3 p-4">
          <div>
            <div className="text-[15px] font-semibold">
              Elegí {PICK} ({picked.length} elegidas)
            </div>
            <div className="text-[13px] text-muted-foreground">
              Encontré {candidates.length} en el material.
            </div>
          </div>
          <div className="space-y-1.5">
            {candidates.map((c) => {
              const on = picked.includes(c.term);
              return (
                <button
                  key={c.term}
                  type="button"
                  onClick={() => toggle(c.term)}
                  aria-pressed={on}
                  className={cn(
                    "w-full rounded-xl border p-3 text-left",
                    on ? "border-primary bg-accent" : "border-border bg-card",
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span lang="en" className="text-[15px] font-semibold">
                      {c.term}
                    </span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {KIND_LABEL[c.kind] ?? c.kind}
                    </span>
                  </div>
                  {c.meaning && (
                    <div className="text-[13px] text-muted-foreground">{c.meaning}</div>
                  )}
                  {c.phrase && (
                    <div lang="en" className="mt-1 text-[13px] italic text-muted-foreground">
                      “{c.phrase}”
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          <div className="space-y-1">
            <Label htmlFor="ctx">Tu contexto, para las frases</Label>
            <Textarea
              id="ctx"
              rows={2}
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Trabajo, calistenia, Nueva Zelanda, lo que estés viviendo"
              className="text-base"
            />
          </div>
          <Button size="xl" disabled={!picked.length || !!busy} onClick={generate}>
            <Sparkles /> {busy ?? `Armar frases con ${picked.length}`}
          </Button>
        </Card>
      )}

      {drafts && (
        <Card className="space-y-3 p-4">
          <div>
            <div className="text-[15px] font-semibold">Frases para la clase</div>
            <div className="text-[13px] text-muted-foreground">
              Son un punto de partida: cambialas por las tuyas, que así se aprende.
            </div>
          </div>
          {drafts.map((d) => (
            <div key={d.term} className="space-y-1.5">
              <div lang="en" className="text-[15px] font-semibold">
                {d.term}
              </div>
              {d.sentences.map((s, i) => (
                <Textarea
                  key={i}
                  lang="en"
                  rows={3}
                  value={s}
                  onChange={(e) => editSentence(d.term, i, e.target.value)}
                  className="text-base"
                />
              ))}
            </div>
          ))}
          <div className="flex gap-2">
            <Button variant="outline" className="h-11" onClick={() => setDrafts(null)} disabled={!!busy}>
              Volver
            </Button>
            <Button className="h-11 flex-1" onClick={save} disabled={!!busy}>
              {busy ?? "Guardar para la clase"}
            </Button>
          </div>
        </Card>
      )}

      {nextClass.words.length > 0 && (
        <Card className="space-y-3 p-4">
          <div>
            <div className="text-[15px] font-semibold">Después de la clase</div>
            <div className="text-[13px] text-muted-foreground">
              Contá en una nota de voz cuáles usaste y cómo, o tocá “La usé” en
              cada una.
            </div>
          </div>
          <Button
            size="xl"
            variant={recorder.recording ? "destructive" : "tonal"}
            disabled={noting}
            onClick={recorder.recording ? recorder.stop : recorder.start}
          >
            {recorder.recording ? (
              <>
                <Square /> Listo
              </>
            ) : (
              <>
                <Mic /> {noting ? "Escuchando…" : "Contar por voz qué usé"}
              </>
            )}
          </Button>
          {recorder.error && (
            <p className="text-[13px] text-destructive">{recorder.error}</p>
          )}
          {note && (
            <div className="space-y-1 rounded-xl bg-muted/50 p-3 text-[14px]">
              {note.marked.length ? (
                <>
                  <div className="font-semibold">
                    Anotadas como usadas: {note.marked.length}
                  </div>
                  {note.marked.map((m) => (
                    <div key={m.term} lang="en">
                      <span className="font-medium">{m.term}</span>
                      {m.note ? (
                        <span className="text-muted-foreground"> · {m.note}</span>
                      ) : null}
                    </div>
                  ))}
                </>
              ) : (
                <div className="text-muted-foreground">
                  No reconocí ninguna de tus palabras guardadas en la nota.
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      <div className="space-y-2">
        <div className="px-0.5 text-xs font-semibold uppercase tracking-[0.04em] text-muted-foreground">
          {nextClass.classDate
            ? `Para la clase del ${fmtShortDate(nextClass.classDate)} · ${nextClass.words.length} de ${PICK}`
            : "Preparadas"}
        </div>
        {nextClass.words.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="Nada preparado todavía"
            description="Subí el PDF de la academia y elegí cinco para usar en la clase."
          />
        ) : (
          nextClass.words.map((w) => (
            <Card key={w.id} className="flex items-start gap-2.5 p-3">
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={() => setSelected(w)}
              >
                <div lang="en" className="text-[16px] font-semibold">
                  {w.term}
                </div>
                {w.meaning && (
                  <div className="text-[13px] text-muted-foreground">{w.meaning}</div>
                )}
                {(w.sentences ?? []).map((s, i) => (
                  <div key={i} lang="en" className="mt-1 text-[14px]">
                    • {s}
                  </div>
                ))}
              </button>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <AudioButton
                  url={w.audioPhraseUrl ?? w.audioTermUrl}
                  label={`Escuchar ${w.term}`}
                />
                <Button
                  size="sm"
                  variant={justUsed.includes(w.id) || w.realUses ? "tonal" : "outline"}
                  onClick={() => markUsed(w)}
                  aria-label={`Marcar ${w.term} como usada`}
                >
                  <Check />
                  {w.realUses ? `${w.realUses}×` : "La usé"}
                </Button>
              </div>
            </Card>
          ))
        )}
      </div>

      <WordDialog
        word={selected}
        onClose={() => setSelected(null)}
        onChanged={onChanged}
      />
    </div>
  );
}
