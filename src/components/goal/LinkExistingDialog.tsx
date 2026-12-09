"use client";

import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import type { GoalLinkables } from "@/types";
import { api } from "@/lib/api-client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { fmtDate } from "@/lib/goal-ui";

export type LinkKind = "habit" | "task" | "project";

interface Props {
  open: boolean;
  kind: LinkKind;
  goalId: string;
  onClose: () => void;
  /** Se llama después de cada vínculo que cambió, para refrescar el detalle. */
  onChanged: () => void;
}

const TITLE: Record<LinkKind, string> = {
  habit: "Vincular hábitos",
  task: "Vincular tareas",
  project: "Vincular proyectos",
};
const EMPTY: Record<LinkKind, string> = {
  habit: "No tenés hábitos activos.",
  task: "No tenés tareas pendientes.",
  project: "No tenés proyectos.",
};

interface Row {
  id: string;
  label: string;
  sub?: string;
  goalId: string | null;
}

/** Elegir hábitos, tareas o proyectos que YA existen para colgarlos de un objetivo. */
export default function LinkExistingDialog({
  open,
  kind,
  goalId,
  onClose,
  onChanged,
}: Props) {
  const [data, setData] = useState<GoalLinkables | null>(null);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setData(null);
    api.goals
      .linkables()
      .then((res) => setData((res.data as GoalLinkables) ?? null))
      .catch(() => setData({ habits: [], tasks: [], projects: [] }));
  }, [open]);

  const rows: Row[] = useMemo(() => {
    if (!data) return [];
    const all: Row[] =
      kind === "habit"
        ? data.habits.map((h) => ({ id: h.id, label: h.name, goalId: h.goalId }))
        : kind === "task"
          ? data.tasks.map((t) => ({
              id: t.id,
              label: t.title,
              sub: t.dueDate ? fmtDate(t.dueDate) : undefined,
              goalId: t.goalId,
            }))
          : data.projects.map((p) => ({
              id: p.id,
              label: `${p.emoji ? `${p.emoji} ` : ""}${p.name}`,
              goalId: p.goalId,
            }));
    const q = query.trim().toLowerCase();
    return q ? all.filter((r) => r.label.toLowerCase().includes(q)) : all;
  }, [data, kind, query]);

  const toggle = async (row: Row) => {
    if (busy) return;
    const linkedHere = row.goalId === goalId;
    setBusy(row.id);
    try {
      await api.goals.link(kind, row.id, linkedHere ? null : goalId);
      const next = linkedHere ? null : goalId;
      setData((d) => {
        if (!d) return d;
        const patch = <T extends { id: string; goalId: string | null }>(xs: T[]) =>
          xs.map((x) => (x.id === row.id ? { ...x, goalId: next } : x));
        return {
          habits: kind === "habit" ? patch(d.habits) : d.habits,
          tasks: kind === "task" ? patch(d.tasks) : d.tasks,
          projects: kind === "project" ? patch(d.projects) : d.projects,
        };
      });
      onChanged();
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-left">{TITLE[kind]}</DialogTitle>
        </DialogHeader>
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar…"
          aria-label="Buscar"
        />
        <div className="-mx-1 max-h-[50dvh] space-y-1 overflow-y-auto px-1">
          {!data && (
            <p className="py-6 text-center text-sm text-muted-foreground">Cargando…</p>
          )}
          {data && rows.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {query ? "Nada coincide con la búsqueda." : EMPTY[kind]}
            </p>
          )}
          {rows.map((row) => {
            const here = row.goalId === goalId;
            const elsewhere = !!row.goalId && !here;
            return (
              <button
                key={row.id}
                type="button"
                disabled={busy === row.id}
                aria-pressed={here}
                onClick={() => toggle(row)}
                className={cn(
                  "flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                  here ? "bg-primary/12" : "hover:bg-muted",
                )}
              >
                <span
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
                    here ? "border-primary bg-primary text-primary-foreground" : "border-border",
                  )}
                >
                  {here && <Check className="h-3.5 w-3.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{row.label}</span>
                  {(row.sub || elsewhere) && (
                    <span className="block truncate text-xs text-muted-foreground">
                      {[row.sub, elsewhere ? "ya está en otro objetivo (se mueve acá)" : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
