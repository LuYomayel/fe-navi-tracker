"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowLeft,
  Check,
  FolderKanban,
  Link2,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import type {
  GoalDetail as GoalDetailT,
  GoalHorizon,
  GoalInput,
  GoalStatus,
  Task,
} from "@/types";
import { api } from "@/lib/api-client";
import { toast } from "@/lib/toast-helper";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CircularProgressRing } from "@/components/ui/circular-progress-ring";
import { ActionIconButton } from "@/components/ui/action-icon-button";
import { ConfirmDialog, useConfirm } from "@/components/ui/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import AddTaskDialog from "@/components/tasks/AddTaskDialog";
import { cn } from "@/lib/utils";
import {
  areaInfo,
  fmtDate,
  groupByHorizon,
  habitDays,
  horizonLabel,
  metricLine,
  todayKey,
} from "@/lib/goal-ui";
import type { Tone } from "@/components/ui/tone";
import { Chip, DeadlineLine, GoalCard, PaceChip, SecLabel, paceTone } from "./GoalBits";
import GoalDialog from "./GoalDialog";
import CheckinDialog from "./CheckinDialog";
import HabitForGoalDialog, { type HabitFormData } from "./HabitForGoalDialog";
import LinkExistingDialog, { type LinkKind } from "./LinkExistingDialog";
import GoalSessions from "./GoalSessions";
import AddContributionDialog from "./AddContributionDialog";
import GoalContributionsList from "./GoalContributionsList";

function AddButton({
  onClick,
  children,
  icon: Icon = Plus,
}: {
  onClick: () => void;
  children: React.ReactNode;
  icon?: typeof Plus;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-[32px] items-center gap-1 rounded-full px-2 text-xs font-semibold text-primary hover:bg-primary/10"
    >
      <Icon className="h-3.5 w-3.5" />
      {children}
    </button>
  );
}

function EmptyLine({ children }: { children: React.ReactNode }) {
  return <p className="px-3 py-3 text-sm text-muted-foreground">{children}</p>;
}

/** /objetivo?id=...: un objetivo (o una meta) con todo lo que cuelga de él. */
export default function GoalDetail({ goalId }: { goalId: string }) {
  const router = useRouter();
  const [goal, setGoal] = useState<GoalDetailT | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [metaHorizon, setMetaHorizon] = useState<GoalHorizon | null>(null);
  const [checkinOpen, setCheckinOpen] = useState(false);
  const [contribOpen, setContribOpen] = useState(false);
  const [habitOpen, setHabitOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [linkKind, setLinkKind] = useState<LinkKind | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const del = useConfirm();

  const load = useCallback(async () => {
    try {
      const res = await api.goals.detail(goalId);
      if (res.data) {
        setGoal(res.data as GoalDetailT);
        setNotFound(false);
      } else setNotFound(true);
    } catch {
      setNotFound(true);
    }
  }, [goalId]);

  useEffect(() => {
    setGoal(null);
    setNotFound(false);
    load();
  }, [load]);

  /** Corre una acción, avisa si falla y recarga. */
  const run = async (fn: () => Promise<unknown>, okMsg?: string) => {
    try {
      await fn();
      if (okMsg) toast.success(okMsg);
      await load();
      return true;
    } catch (e) {
      toast.error("No se pudo guardar", e instanceof Error ? e.message : undefined);
      return false;
    }
  };

  if (notFound) {
    return (
      <div className="space-y-4">
        <Link href="/objetivo" className="inline-flex items-center gap-1 text-sm text-muted-foreground">
          <ArrowLeft className="h-4 w-4" /> Objetivos
        </Link>
        <Card className="p-8 text-center text-sm text-muted-foreground">
          Este objetivo no existe o fue borrado.
        </Card>
      </div>
    );
  }

  if (!goal) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  const parent = goal.ancestors[goal.ancestors.length - 1];
  const backHref = parent ? `/objetivo?id=${parent.id}` : "/objetivo";
  const area = areaInfo(goal.area);
  const isActive = goal.status === "active";
  const tone: Tone =
    goal.status === "paused" || goal.status === "archived"
      ? "muted"
      : goal.pace.status === "no_date"
        ? "primary"
        : paceTone(goal.pace.status);

  const setStatus = (status: GoalStatus, msg: string) =>
    run(() => api.goals.update(goal.id, { status }), msg);

  const saveEdit = (data: GoalInput) => run(() => api.goals.update(goal.id, data), "Guardado");

  const createMeta = (data: GoalInput) =>
    run(() => api.goals.create({ ...data, parentId: goal.id }), "Meta creada");

  const createHabit = (data: HabitFormData) =>
    run(async () => {
      const res = await api.activities.create(data);
      const id = (res.data as { id?: string } | undefined)?.id;
      if (!id) throw new Error("No se pudo crear el hábito");
      await api.goals.link("habit", id, goal.id);
    }, "Hábito creado");

  const createTask = (data: Partial<Task>) =>
    run(async () => {
      const res = await api.tasks.create(data);
      const id = (res.data as { id?: string } | undefined)?.id;
      if (!id) throw new Error("No se pudo crear la tarea");
      await api.goals.link("task", id, goal.id);
    }, "Tarea creada");

  const toggleTask = async (taskId: string) => {
    // Optimista: el tilde responde al toque.
    setGoal((g) =>
      g
        ? { ...g, tasks: g.tasks.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t)) }
        : g,
    );
    await run(() => api.tasks.toggle(taskId));
  };

  const unlink = (kind: LinkKind, id: string) =>
    run(() => api.goals.link(kind, id, null));

  const remove = async () => {
    if (!(await del.confirm())) return;
    try {
      await api.goals.remove(goal.id);
      toast.success("Objetivo borrado");
      router.replace(backHref);
    } catch (e) {
      toast.error("No se pudo borrar", e instanceof Error ? e.message : undefined);
    }
  };

  const metaGroups = groupByHorizon(goal.children.filter((c) => c.status !== "archived"));
  const archivedMetas = goal.children.filter((c) => c.status === "archived");
  const today = todayKey();
  const pendingTasks = goal.tasks.filter((t) => !t.completed);
  const doneTasks = goal.tasks.filter((t) => t.completed);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={backHref}
          className="inline-flex min-h-[36px] min-w-0 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span className="truncate">
            {parent ? `${parent.emoji ? `${parent.emoji} ` : ""}${parent.name}` : "Objetivos"}
          </span>
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              aria-label="Más acciones"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setEditOpen(true)}>
              <Pencil className="mr-2 h-4 w-4" /> Editar
            </DropdownMenuItem>
            {goal.status === "active" && (
              <DropdownMenuItem onClick={() => setStatus("paused", "Pausado")}>
                <Pause className="mr-2 h-4 w-4" /> Pausar
              </DropdownMenuItem>
            )}
            {goal.status === "paused" && (
              <DropdownMenuItem onClick={() => setStatus("active", "Reanudado")}>
                <Play className="mr-2 h-4 w-4" /> Reanudar
              </DropdownMenuItem>
            )}
            {goal.status === "achieved" && (
              <DropdownMenuItem onClick={() => setStatus("active", "Reabierto")}>
                <RotateCcw className="mr-2 h-4 w-4" /> Reabrir
              </DropdownMenuItem>
            )}
            {goal.status !== "archived" ? (
              <DropdownMenuItem onClick={() => setStatus("archived", "Archivado")}>
                <Archive className="mr-2 h-4 w-4" /> Archivar
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={() => setStatus("active", "Restaurado")}>
                <RotateCcw className="mr-2 h-4 w-4" /> Restaurar
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={remove} className="text-destructive focus:text-destructive">
              <Trash2 className="mr-2 h-4 w-4" /> Borrar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Cabecera: qué es, cuánto llevo, cómo vengo */}
      <Card className="p-5">
        <div className="flex flex-col items-center gap-3 text-center">
          <CircularProgressRing
            value={goal.percent}
            goal={100}
            size={132}
            stroke={11}
            tone={tone}
            label={`${Math.round(goal.percent)}%`}
            sublabel={goal.emoji || area?.emoji || undefined}
          />
          <div className="space-y-1">
            <h1 className="text-xl font-semibold leading-tight">{goal.name}</h1>
            <p className="text-sm text-muted-foreground">{metricLine(goal)}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <PaceChip goal={goal} />
            {area && <Chip>{area.label}</Chip>}
            <Chip tone="primary">{horizonLabel(goal.horizon)}</Chip>
            <DeadlineLine goal={goal} />
          </div>
          {isActive &&
            goal.pace.expectedPercent != null &&
            goal.pace.expectedPercent >= 1 &&
            goal.metricType !== "habit" &&
            goal.pace.status !== "overdue" && (
              <p className="text-xs text-muted-foreground">
                Para llegar parejo a la fecha, hoy deberías ir en{" "}
                <span className="font-semibold text-foreground">
                  {Math.round(goal.pace.expectedPercent)}%
                </span>
                .
              </p>
            )}
          {goal.why && (
            <p className="max-w-prose whitespace-pre-wrap border-t border-border/60 pt-3 text-sm italic text-muted-foreground">
              {goal.why}
            </p>
          )}

          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {isActive && goal.metricType === "money" && (
              <Button onClick={() => setContribOpen(true)}>
                <Plus /> Sumar aporte
              </Button>
            )}
            {isActive && goal.metricType === "number" && (
              <Button onClick={() => setCheckinOpen(true)}>
                <Plus /> Registrar avance
              </Button>
            )}
            {isActive && goal.metricType === "weight" && (
              <Button asChild variant="outline">
                <Link href="/salud">Registrar peso</Link>
              </Button>
            )}
            {isActive && (
              <Button
                variant={["money", "number"].includes(goal.metricType) ? "outline" : "default"}
                onClick={() => setStatus("achieved", "Logrado. Bien ahí.")}
              >
                <Check /> Marcar logrado
              </Button>
            )}
            {goal.status === "achieved" && (
              <p className="text-sm font-semibold text-success">
                Logrado{goal.achievedAt ? ` el ${fmtDate(goal.achievedAt.slice(0, 10))}` : ""}
              </p>
            )}
          </div>
        </div>
      </Card>

      {/* Metas por plazo */}
      <div className="space-y-3">
        <SecLabel action={<AddButton onClick={() => setMetaHorizon("medium")}>Meta</AddButton>}>
          Metas por plazo
        </SecLabel>
        {goal.children.length === 0 ? (
          <Card>
            <EmptyLine>
              Partilo en metas: qué tiene que pasar en el corto, mediano y largo
              plazo para llegar. Cada meta tiene su fecha y su forma de medirse.
            </EmptyLine>
            <div className="flex flex-wrap gap-1.5 px-3 pb-3">
              {groupByHorizon([]).map((h) => (
                <Button
                  key={h.horizon}
                  size="sm"
                  variant="outline"
                  onClick={() => setMetaHorizon(h.horizon)}
                >
                  <Plus /> {h.label}
                </Button>
              ))}
            </div>
          </Card>
        ) : (
          metaGroups.map((group) => (
            <div key={group.horizon} className="space-y-2">
              <div className="flex min-h-[28px] items-center justify-between px-0.5">
                <span className="text-[13px] font-semibold">
                  {group.label}
                  <span className="ml-1.5 font-normal text-muted-foreground">
                    {group.items.length > 0
                      ? `${group.items.filter((i) => i.status === "achieved").length}/${group.items.length}`
                      : ""}
                  </span>
                </span>
                <AddButton onClick={() => setMetaHorizon(group.horizon)}>Agregar</AddButton>
              </div>
              {group.items.map((meta) => (
                <GoalCard key={meta.id} goal={meta} compact />
              ))}
            </div>
          ))
        )}
        {archivedMetas.length > 0 && (
          <details className="px-0.5 text-sm text-muted-foreground">
            <summary className="min-h-[32px] cursor-pointer">
              {archivedMetas.length} archivada{archivedMetas.length === 1 ? "" : "s"}
            </summary>
            <div className="mt-2 space-y-2">
              {archivedMetas.map((meta) => (
                <GoalCard key={meta.id} goal={meta} compact />
              ))}
            </div>
          </details>
        )}
      </div>

      {/* Hábitos */}
      <div className="space-y-2">
        <SecLabel
          action={
            <span className="flex">
              <AddButton icon={Link2} onClick={() => setLinkKind("habit")}>
                Vincular
              </AddButton>
              <AddButton onClick={() => setHabitOpen(true)}>Nuevo</AddButton>
            </span>
          }
        >
          Hábitos
        </SecLabel>
        <Card className="divide-y divide-border/60 overflow-hidden">
          {goal.habits.length === 0 && (
            <EmptyLine>Lo que vas a hacer todas las semanas para acercarte.</EmptyLine>
          )}
          {goal.habits.map((h) => (
            <div key={h.id} className="flex min-h-[52px] items-center gap-3 px-3 py-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: h.color }} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{h.name}</div>
                <div className="text-xs text-muted-foreground">
                  {habitDays(h.days)}
                  {h.time ? ` · ${h.time}` : ""}
                  {h.doneToday ? " · hecho hoy" : ""}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div
                  className={cn(
                    "font-mono text-sm font-bold tabular-nums",
                    h.adherence == null
                      ? "text-muted-foreground"
                      : h.adherence >= 70
                        ? "text-success"
                        : h.adherence >= 40
                          ? "text-warning-foreground dark:text-warning"
                          : "text-destructive",
                  )}
                >
                  {h.adherence == null ? "—" : `${Math.round(h.adherence)}%`}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {h.scheduled > 0 ? `${h.done}/${h.scheduled} en 30 días` : "sin datos"}
                </div>
              </div>
              <ActionIconButton
                icon={X}
                size="sm"
                aria-label={`Desvincular hábito ${h.name}`}
                onClick={() => unlink("habit", h.id)}
              />
            </div>
          ))}
        </Card>
      </div>

      {/* Sesiones con día y hora (kinesiología, clases) */}
      <GoalSessions
        goalId={goal.id}
        goalName={goal.name}
        sessions={goal.sessions ?? []}
        attendance={goal.attendance}
        countsToProgress={goal.metricType === "number" ? !!goal.sessionsCount : undefined}
        unit={goal.unit}
        run={run}
      />

      {/* Tareas */}
      <div className="space-y-2">
        <SecLabel
          action={
            <span className="flex">
              <AddButton icon={Link2} onClick={() => setLinkKind("task")}>
                Vincular
              </AddButton>
              <AddButton onClick={() => setTaskOpen(true)}>Nueva</AddButton>
            </span>
          }
        >
          Tareas{goal.tasks.length > 0 ? ` · ${doneTasks.length}/${goal.tasks.length}` : ""}
        </SecLabel>
        <Card className="divide-y divide-border/60 overflow-hidden">
          {goal.tasks.length === 0 && (
            <EmptyLine>Los pasos concretos, con fecha. Aparecen también en Tareas.</EmptyLine>
          )}
          {[...pendingTasks, ...doneTasks].map((t) => (
            <div key={t.id} className="flex min-h-[48px] items-center gap-2 px-3 py-1.5">
              <button
                type="button"
                role="checkbox"
                aria-checked={t.completed}
                aria-label={`${t.completed ? "Desmarcar" : "Completar"} ${t.title}`}
                onClick={() => toggleTask(t.id)}
                className="flex h-9 w-9 shrink-0 items-center justify-center"
              >
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-md border-2 transition-colors",
                    t.completed
                      ? "border-success bg-success text-success-foreground"
                      : "border-muted-foreground/40",
                  )}
                >
                  {t.completed && <Check className="h-3.5 w-3.5" />}
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <div
                  className={cn(
                    "truncate text-sm",
                    t.completed && "text-muted-foreground line-through",
                  )}
                >
                  {t.title}
                </div>
                {t.dueDate && (
                  <div
                    className={cn(
                      "text-xs text-muted-foreground",
                      !t.completed && t.dueDate < today && "font-semibold text-destructive",
                    )}
                  >
                    {fmtDate(t.dueDate)}
                    {!t.completed && t.dueDate < today ? " · vencida" : ""}
                  </div>
                )}
              </div>
              <ActionIconButton
                icon={X}
                size="sm"
                aria-label={`Desvincular tarea ${t.title}`}
                onClick={() => unlink("task", t.id)}
              />
            </div>
          ))}
        </Card>
      </div>

      {/* Proyectos */}
      <div className="space-y-2">
        <SecLabel
          action={
            <AddButton icon={Link2} onClick={() => setLinkKind("project")}>
              Vincular
            </AddButton>
          }
        >
          Proyectos
        </SecLabel>
        <Card className="divide-y divide-border/60 overflow-hidden">
          {goal.projects.length === 0 && (
            <EmptyLine>Si ya tenés un proyecto que empuja este objetivo, vinculalo.</EmptyLine>
          )}
          {goal.projects.map((p) => (
            <div key={p.id} className="flex min-h-[52px] items-center gap-3 px-3 py-2">
              <FolderKanban className="h-4 w-4 shrink-0 text-muted-foreground" />
              <Link href={`/proyectos?id=${p.id}`} className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">
                  {p.emoji ? `${p.emoji} ` : ""}
                  {p.name}
                </div>
                <div className="text-xs text-muted-foreground">
                  {p.tasksDone}/{p.tasksTotal} tareas hechas
                  {p.status !== "active" ? ` · ${p.status === "paused" ? "pausado" : "archivado"}` : ""}
                </div>
              </Link>
              <ActionIconButton
                icon={X}
                size="sm"
                aria-label={`Desvincular proyecto ${p.name}`}
                onClick={() => unlink("project", p.id)}
              />
            </div>
          ))}
        </Card>
      </div>

      {/* Historial */}
      {goal.metricType === "number" && (
        <div className="space-y-2">
          <SecLabel>Registros</SecLabel>
          <Card className="divide-y divide-border/60 overflow-hidden">
            {goal.checkins.length === 0 && (
              <EmptyLine>Todavía no registraste avances.</EmptyLine>
            )}
            {goal.checkins.map((c) => (
              <div key={c.id} className="flex min-h-[48px] items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm">
                    <span className="font-mono font-bold tabular-nums">{c.value}</span>
                    {goal.unit ? ` ${goal.unit}` : ""}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {fmtDate(c.date)}
                    {c.note ? ` · ${c.note}` : ""}
                  </div>
                </div>
                <ActionIconButton
                  icon={Trash2}
                  size="sm"
                  variant="destructive"
                  aria-label="Borrar registro"
                  onClick={() => run(() => api.goals.removeCheckin(c.id))}
                />
              </div>
            ))}
          </Card>
        </div>
      )}

      {goal.metricType === "money" && (
        <div className="space-y-2">
          <SecLabel>Movimientos</SecLabel>
          <GoalContributionsList contributions={goal.contributions} />
        </div>
      )}

      <div className="h-1" />

      <GoalDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSave={saveEdit}
        editing={goal}
      />
      <GoalDialog
        open={metaHorizon != null}
        onClose={() => setMetaHorizon(null)}
        onSave={createMeta}
        parent={{ id: goal.id, name: goal.name, area: goal.area }}
        defaults={metaHorizon ? { horizon: metaHorizon } : undefined}
      />
      <CheckinDialog
        open={checkinOpen}
        onClose={() => setCheckinOpen(false)}
        unit={goal.unit}
        current={goal.currentValue}
        target={goal.targetValue}
        onSave={(data) => run(() => api.goals.checkin(goal.id, data), "Avance registrado")}
      />
      <AddContributionDialog
        open={contribOpen}
        onOpenChange={setContribOpen}
        isSubmitting={submitting}
        onSubmit={async (amountUsd, description, date) => {
          setSubmitting(true);
          await run(
            () => api.goals.contribute(goal.id, { amountUsd, description: description || undefined, date }),
            amountUsd >= 0 ? "Aporte registrado" : "Gasto registrado",
          );
          setSubmitting(false);
        }}
      />
      <HabitForGoalDialog
        open={habitOpen}
        onClose={() => setHabitOpen(false)}
        onSave={createHabit}
        goalName={goal.name}
      />
      <AddTaskDialog
        isOpen={taskOpen}
        onClose={() => setTaskOpen(false)}
        onSave={createTask}
        defaultDate={undefined}
      />
      {linkKind && (
        <LinkExistingDialog
          open
          kind={linkKind}
          goalId={goal.id}
          onClose={() => setLinkKind(null)}
          onChanged={load}
        />
      )}
      <ConfirmDialog
        open={del.open}
        onOpenChange={del.onOpenChange}
        onConfirm={del.onConfirm}
        title={`Borrar "${goal.name}"?`}
        description={
          goal.children.length > 0
            ? `Se borra con sus ${goal.children.length} meta${goal.children.length === 1 ? "" : "s"}. Los hábitos, tareas y proyectos vinculados no se borran: quedan sueltos. Si solo querés sacarlo de la vista, archivalo.`
            : "Los hábitos, tareas y proyectos vinculados no se borran: quedan sueltos. Si solo querés sacarlo de la vista, archivalo."
        }
        confirmLabel="Borrar"
        destructive
      />
    </div>
  );
}
