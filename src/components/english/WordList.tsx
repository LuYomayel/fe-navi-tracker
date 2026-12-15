"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpen, Search } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PillToggle } from "@/components/ui/pill-toggle";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api-client";
import { toast } from "@/lib/toast-helper";
import { cn } from "@/lib/utils";
import { STATUS_LABEL, type VocabWord } from "@/lib/english-ui";
import AudioButton from "./AudioButton";
import WordDialog from "./WordDialog";

type Filter = "all" | "new" | "learning" | "mastered" | "used";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "new", label: "Nuevas" },
  { value: "learning", label: "Aprendiendo" },
  { value: "mastered", label: "Dominadas" },
  { value: "used", label: "Usadas" },
];

const STATUS_DOT: Record<string, string> = {
  new: "bg-muted-foreground/50",
  learning: "bg-warning",
  mastered: "bg-success",
};

export default function WordList({ onChanged }: { onChanged: () => void }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [words, setWords] = useState<VocabWord[] | null>(null);
  const [selected, setSelected] = useState<VocabWord | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.vocab.list({ filter });
      setWords((res.data as VocabWord[]) ?? []);
    } catch {
      setWords((w) => w ?? []);
      toast.error("No se pudieron cargar las palabras");
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const q = search.trim().toLowerCase();
  const shown = (words ?? []).filter(
    (w) =>
      !q ||
      w.term.toLowerCase().includes(q) ||
      (w.meaning ?? "").toLowerCase().includes(q),
  );

  return (
    <div className="space-y-3">
      <PillToggle
        fullWidth
        options={FILTERS}
        value={filter}
        onChange={setFilter}
        aria-label="Filtrar palabras"
      />
      <div className="relative">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar"
          className="h-11 pl-9 text-base"
        />
      </div>

      {words === null ? (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : shown.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={q ? "Nada con ese texto" : "Todavía no hay palabras acá"}
          description={
            q ? undefined : "Cargá la primera desde Hoy, o dictásela a Claude."
          }
        />
      ) : (
        <div className="space-y-2">
          {shown.map((w) => (
            <Card key={w.id} className="flex items-center gap-2.5 p-3">
              <button
                type="button"
                onClick={() => setSelected(w)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={cn("h-2 w-2 shrink-0 rounded-full", STATUS_DOT[w.status])}
                    aria-hidden
                  />
                  <span lang="en" className="truncate text-[16px] font-semibold">
                    {w.term}
                  </span>
                </div>
                <div className="mt-0.5 truncate text-[13px] text-muted-foreground">
                  {w.meaning || "Sin significado todavía"}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  {STATUS_LABEL[w.status]}
                  {w.realUses ? ` · usada ${w.realUses}×` : ""}
                  {w.due ? " · toca hoy" : ""}
                </div>
              </button>
              <AudioButton url={w.audioTermUrl} label={`Escuchar ${w.term}`} />
            </Card>
          ))}
        </div>
      )}

      <WordDialog
        word={selected}
        onClose={() => setSelected(null)}
        onChanged={() => {
          load();
          onChanged();
        }}
      />
    </div>
  );
}
