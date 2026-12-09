"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Flag, NotebookPen, Plus } from "lucide-react";
import type {
  GoalHorizon,
  GoalInput,
  GoalNode,
  GoalTimelineItem,
} from "@/types";
import { api } from "@/lib/api-client";
import { toast } from "@/lib/toast-helper";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PillToggle } from "@/components/ui/pill-toggle";
import { Skeleton } from "@/components/ui/skeleton";
import GoogleCalendarSync from "@/components/calendar/GoogleCalendarSync";
import { cn } from "@/lib/utils";
import { AREAS, HORIZONS } from "@/lib/goal-ui";
import { GoalCard, SecLabel } from "./GoalBits";
import GoalDialog from "./GoalDialog";
import GoalTimeline from "./GoalTimeline";
import BrainDump from "./BrainDump";

type Tab = "goals" | "dates" | "dump";
type StatusFilter = "active" | "paused" | "achieved" | "archived";

const TABS: { value: Tab; label: string; icon: typeof Flag }[] = [
  { value: "goals", label: "Objetivos", icon: Flag },
  { value: "dates", label: "Fechas", icon: CalendarDays },
  { value: "dump", label: "Descarga", icon: NotebookPen },
];

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: "active", label: "Activos" },
  { value: "paused", label: "Pausados" },
  { value: "achieved", label: "Logrados" },
  { value: "archived", label: "Archivados" },
];

function Stat({ value, label, className }: { value: number; label: string; className?: string }) {
  return (
    <div className="rounded-lg bg-muted/50 px-2 py-2.5 text-center">
      <div className={cn("font-mono text-lg font-bold tabular-nums", className)}>{value}</div>
      <div className="mt-0.5 text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}

/** /objetivo: todos los objetivos, sus fechas y la descarga. */
export default function GoalsOverview({ initialTab }: { initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab ?? "goals");
  const [tree, setTree] = useState<GoalNode[] | null>(null);
  const [timeline, setTimeline] = useState<GoalTimelineItem[] | null>(null);
  const [status, setStatus] = useState<StatusFilter>("active");
  const [horizon, setHorizon] = useState<GoalHorizon | "all">("all");
  const [showDialog, setShowDialog] = useState(false);

  const loadTree = useCallback(async () => {
    try {
      const res = await api.goals.tree(true);
      setTree((res.data as GoalNode[]) ?? []);
    } catch {
      setTree((t) => t ?? []);
      toast.error("No se pudieron cargar los objetivos");
    }
  }, []);

  const loadTimeline = useCallback(async () => {
    try {
      const res = await api.goals.timeline();
      setTimeline((res.data as GoalTimelineItem[]) ?? []);
    } catch {
      setTimeline((t) => t ?? []);
    }
  }, []);

  useEffect(() => {
    loadTree();
  }, [loadTree]);

  useEffect(() => {
    if (tab === "dates") loadTimeline();
  }, [tab, loadTimeline]);

  const create = async (data: GoalInput) => {
    await api.goals.create(data);
    toast.success("Objetivo creado", data.name);
    await loadTree();
    return true;
  };

  const all = useMemo(() => tree ?? [], [tree]);
  const active = all.filter((g) => g.status === "active");
  const stats = {
    active: active.length,
    onTrack: active.filter((g) => ["on_track", "ahead"].includes(g.pace.status)).length,
    late: active.filter((g) => ["behind", "overdue"].includes(g.pace.status)).length,
  };

  const byStatus = all.filter((g) => g.status === status);
  const visible =
    horizon === "all" ? byStatus : byStatus.filter((g) => g.horizons.includes(horizon));

  // Agrupar por área, en el orden de AREAS; "sin área" al final.
  const groups = useMemo(() => {
    const out: { key: string; label: string; goals: GoalNode[] }[] = [];
    for (const a of AREAS) {
      const goals = visible.filter((g) => g.area === a.value);
      if (goals.length) out.push({ key: a.value, label: `${a.emoji} ${a.label}`, goals });
    }
    const known = new Set(AREAS.map((a) => a.value));
    const rest = visible.filter((g) => !g.area || !known.has(g.area));
    if (rest.length) out.push({ key: "none", label: "Sin área", goals: rest });
    return out;
  }, [visible]);

  const countOf = (s: StatusFilter) => all.filter((g) => g.status === s).length;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Objetivos"
        subtitle="A dónde querés llegar y cómo venís"
        icon={Flag}
        action={
          <Button size="sm" onClick={() => setShowDialog(true)}>
            <Plus /> Nuevo
          </Button>
        }
      />

      <PillToggle
        fullWidth
        aria-label="Sección"
        value={tab}
        onChange={setTab}
        options={TABS}
      />

      {tab === "goals" && (
        <>
          {tree === null ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          ) : all.length === 0 ? (
            <Card>
              <EmptyState
                icon={Flag}
                title="Todavía no cargaste objetivos"
                description="Si no sabés por dónde empezar, andá a Descarga, escribí todo lo que querés y después elegí qué sí."
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button onClick={() => setShowDialog(true)}>
                      <Plus /> Nuevo objetivo
                    </Button>
                    <Button variant="outline" onClick={() => setTab("dump")}>
                      Ir a Descarga
                    </Button>
                  </div>
                }
              />
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2.5">
                <Stat value={stats.active} label="activos" />
                <Stat value={stats.onTrack} label="en ritmo" className="text-success" />
                <Stat
                  value={stats.late}
                  label="atrasados"
                  className={stats.late > 0 ? "text-destructive" : undefined}
                />
              </div>

              <div className="scrollbar-hide flex gap-1.5 overflow-x-auto pb-0.5">
                {[{ value: "all" as const, short: "Todos los plazos" }, ...HORIZONS].map((h) => (
                  <button
                    key={h.value}
                    type="button"
                    aria-pressed={horizon === h.value}
                    onClick={() => setHorizon(h.value)}
                    className={cn(
                      "shrink-0 rounded-full border px-3 py-1.5 text-[13px] font-medium transition-all active:scale-[0.97]",
                      horizon === h.value
                        ? "border-primary bg-primary/12 text-primary"
                        : "border-border bg-card text-muted-foreground",
                    )}
                  >
                    {h.short}
                  </button>
                ))}
              </div>

              {groups.length === 0 && (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                  No hay objetivos {STATUS_TABS.find((s) => s.value === status)?.label.toLowerCase()}
                  {horizon !== "all" ? " en ese plazo" : ""}.
                </p>
              )}

              {groups.map((group) => (
                <div key={group.key} className="space-y-2">
                  <SecLabel>{group.label}</SecLabel>
                  {group.goals.map((g) => (
                    <GoalCard key={g.id} goal={g} />
                  ))}
                </div>
              ))}

              {/* Los otros estados, solo si existen: no ocupan lugar si está todo activo. */}
              {(countOf("paused") > 0 || countOf("achieved") > 0 || countOf("archived") > 0 || status !== "active") && (
                <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 pt-2">
                  {STATUS_TABS.filter((s) => s.value === "active" || countOf(s.value) > 0).map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      aria-pressed={status === s.value}
                      onClick={() => setStatus(s.value)}
                      className={cn(
                        "min-h-[36px] text-[13px]",
                        status === s.value
                          ? "font-semibold text-foreground underline underline-offset-4"
                          : "text-muted-foreground",
                      )}
                    >
                      {s.label} ({countOf(s.value)})
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      {tab === "dates" && (
        <div className="space-y-4">
          {timeline === null ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <GoalTimeline items={timeline} />
          )}
          <div className="space-y-2">
            <SecLabel>Calendario</SecLabel>
            <p className="px-0.5 text-xs text-muted-foreground">
              Las fechas límite aparecen solas en tu agenda. Con Google Calendar
              conectado, también en tu calendario de Google como eventos de día
              completo.
            </p>
            <GoogleCalendarSync />
          </div>
        </div>
      )}

      {tab === "dump" && <BrainDump onGoalCreated={loadTree} />}

      <div className="h-1" />

      <GoalDialog open={showDialog} onClose={() => setShowDialog(false)} onSave={create} />
    </div>
  );
}
