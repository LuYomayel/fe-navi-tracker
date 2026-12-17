"use client";

import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api-client";
import { toast } from "@/lib/toast-helper";
import { cn } from "@/lib/utils";
import { savedWordToast } from "@/lib/english-ui";

const EMPTY = { term: "", sourcePhrase: "", source: "", meaning: "", example: "" };

/**
 * Carga rápida: alcanza con la palabra. Si no le ponés significado lo
 * completa la IA (según la frase, si la pusiste) y aparece en el aviso.
 */
export default function QuickAddWord({ onAdded }: { onAdded: () => void }) {
  const [form, setForm] = useState(EMPTY);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof EMPTY, v: string) =>
    setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.term.trim() || saving) return;
    setSaving(true);
    try {
      const res = await api.vocab.add(form);
      const { created, word } = res.data as {
        created: boolean;
        word: { term: string; meaning: string | null };
      };
      const msg = savedWordToast(created, word);
      toast.success(msg.title, msg.description);
      // La fuente se queda: en una misma lectura se cargan varias seguidas.
      setForm({ ...EMPTY, source: form.source });
      onAdded();
    } catch (e) {
      toast.error("No se pudo guardar", (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="space-y-2.5 p-3.5">
      <div className="flex gap-2">
        <Input
          value={form.term}
          onChange={(e) => set("term", e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !open && save()}
          placeholder="Palabra nueva"
          aria-label="Palabra o expresión nueva"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          lang="en"
          className="h-11 text-base"
        />
        <Button
          onClick={save}
          disabled={!form.term.trim() || saving}
          className="h-11 shrink-0"
        >
          <Plus /> {saving ? "Guardando…" : "Guardar"}
        </Button>
      </div>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-[32px] items-center gap-1 text-[13px] font-medium text-muted-foreground"
      >
        <ChevronDown
          size={15}
          className={cn("transition-transform", open && "rotate-180")}
        />
        {open ? "Solo la palabra" : "Agregar frase, significado y ejemplo"}
      </button>

      {open && (
        <div className="space-y-2">
          <Textarea
            value={form.sourcePhrase}
            onChange={(e) => set("sourcePhrase", e.target.value)}
            placeholder="Frase exacta donde la leíste"
            rows={2}
            lang="en"
            className="text-base"
          />
          <Input
            value={form.source}
            onChange={(e) => set("source", e.target.value)}
            placeholder="De qué lectura salió"
            className="text-base"
          />
          <Input
            value={form.meaning}
            onChange={(e) => set("meaning", e.target.value)}
            placeholder="Qué significa (vacío = lo completa la IA)"
            className="text-base"
          />
          <Textarea
            value={form.example}
            onChange={(e) => set("example", e.target.value)}
            placeholder="Un ejemplo tuyo, en inglés"
            rows={2}
            lang="en"
            className="text-base"
          />
        </div>
      )}
    </Card>
  );
}
