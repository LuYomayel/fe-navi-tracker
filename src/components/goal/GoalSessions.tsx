"use client";

import { useEffect, useState } from "react";
import { Check, Plus, Trash2, X } from "lucide-react";
import type { GoalAttendance, GoalSession, GoalSessionStatus } from "@/types";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ActionIconButton } from "@/components/ui/action-icon-button";
import { cn } from "@/lib/utils";
import { countSeries, fmtSessionWhen, todayKey } from "@/lib/goal-ui";
import { SecLabel } from "./GoalBits";

const DAY_LETTERS = ["L", "M", "X", "J", "V", "S", "D"];
const MAX_SERIES = 60;

interface Props {
  goalId: string;
  goalName: string;
  sessions: GoalSession[];
  attendance?: GoalAttendance;
  /** Solo en objetivos numéricos: si las "Fui" suman al avance (undefined = no aplica). */
  countsToProgress?: boolean;
  unit?: string | null;
  /** Corre una acción, avisa si falla y recarga el objetivo. */
  run: (fn: () => Promise<unknown>, okMsg?: string) => Promise<boolean>;
}

/**
 * Sesiones con día y hora de un objetivo: se cargan sueltas o en serie, van al
 * calendario (y a Google si está conectado) y se marca si fuiste o no.
 */
export default function GoalSessions({
  goalId,
  goalName,
  sessions,
  attendance,
  countsToProgress,
  unit,
  run,
}: Props) {
  const [open, setOpen] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const today = todayKey();

  const toMark = sessions.filter((s) => s.status === "planned" && s.date < today);
  const upcoming = sessions.filter((s) => s.status === "planned" && s.date >= today);
  const marked = sessions.filter((s) => s.status !== "planned").reverse();
  const visibleUpcoming = upcoming.slice(0, 5);

  const setStatus = (s: GoalSession, status: GoalSessionStatus) =>
    run(() => api.goals.updateSession(s.id, { status: s.status === status ? "planned" : status }));

  const row = (s: GoalSession) => (
    <div key={s.id} className="flex min-h-[52px] items-center gap-2 px-3 py-2">
      <div className="min-w-0 flex-1">
        <div
          className={cn(
            "truncate text-sm",
            s.status === "missed" && "text-muted-foreground line-through",
          )}
        >
          {s.title}
        </div>
        <div className="truncate text-xs text-muted-foreground">
          {fmtSessionWhen(s.date, s.time, today)}
          {s.location ? ` · ${s.location}` : ""}
        </div>
      </div>
      <button
        type="button"
        aria-pressed={s.status === "done"}
        aria-label={`Fui a ${s.title} del ${s.date}`}
        onClick={() => setStatus(s, "done")}
        className={cn(
          "flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors active:scale-95",
          s.status === "done"
            ? "border-success bg-success text-success-foreground"
            : "border-border text-muted-foreground",
        )}
      >
        <Check className="h-3.5 w-3.5" />
        Fui
      </button>
      <button
        type="button"
        aria-pressed={s.status === "missed"}
        aria-label={`No fui a ${s.title} del ${s.date}`}
        onClick={() => setStatus(s, "missed")}
        className={cn(
          "flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors active:scale-95",
          s.status === "missed"
            ? "border-destructive bg-destructive text-destructive-foreground"
            : "border-border text-muted-foreground",
        )}
      >
        <X className="h-3.5 w-3.5" />
        No fui
      </button>
      <ActionIconButton
        icon={Trash2}
        size="sm"
        aria-label={`Borrar sesión ${s.title} del ${s.date}`}
        onClick={() => run(() => api.goals.removeSession(s.id), "Sesión borrada")}
      />
    </div>
  );

  return (
    <div className="space-y-2">
      <SecLabel
        action={
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex min-h-[36px] items-center gap-1 px-2 text-sm font-semibold text-primary"
          >
            <Plus className="h-4 w-4" />
            Nueva
          </button>
        }
      >
        Sesiones
        {attendance && attendance.done + attendance.missed > 0
          ? ` · fuiste a ${attendance.done} de ${attendance.done + attendance.missed}`
          : ""}
      </SecLabel>

      {countsToProgress !== undefined && (
        <button
          type="button"
          role="switch"
          aria-checked={countsToProgress}
          aria-label="Cada Fui suma al avance"
          onClick={() =>
            run(
              () => api.goals.update(goalId, { sessionsCount: !countsToProgress }),
              countsToProgress ? "Las sesiones ya no suman al avance" : "Cada “Fui” suma al avance",
            )
          }
          className="flex w-full items-center justify-between gap-3 rounded-xl bg-muted/50 px-3 py-2.5 text-left text-sm"
        >
          <span>
            <span className="font-medium">Cada “Fui” suma al avance</span>
            <span className="block text-xs text-muted-foreground">
              El número del objetivo sube solo{unit ? ` (${unit})` : ""}.
            </span>
          </span>
          <span
            className={cn(
              "relative h-6 w-10 shrink-0 rounded-full transition-colors",
              countsToProgress ? "bg-primary" : "bg-muted-foreground/30",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all",
                countsToProgress ? "left-[18px]" : "left-0.5",
              )}
            />
          </span>
        </button>
      )}

      <Card className="divide-y divide-border/60 overflow-hidden">
        {sessions.length === 0 && (
          <p className="px-3 py-4 text-sm text-muted-foreground">
            Turnos con día y hora (kinesiología, una clase). Van a tu calendario y marcás si
            fuiste o no.
          </p>
        )}
        {toMark.length > 0 && (
          <div className="bg-warning/10 px-3 py-1.5 text-xs font-semibold text-foreground">
            Sin marcar · {toMark.length}
          </div>
        )}
        {toMark.map(row)}
        {visibleUpcoming.length > 0 && (
          <div className="bg-muted/50 px-3 py-1.5 text-xs font-semibold text-muted-foreground">
            Próximas{upcoming.length > visibleUpcoming.length ? ` · ${upcoming.length}` : ""}
          </div>
        )}
        {visibleUpcoming.map(row)}
        {marked.length > 0 && (
          <button
            type="button"
            onClick={() => setShowPast((v) => !v)}
            className="w-full bg-muted/50 px-3 py-2 text-left text-xs font-semibold text-muted-foreground"
          >
            {showPast ? "Ocultar" : "Ver"} las ya marcadas · {marked.length}
          </button>
        )}
        {showPast && marked.map(row)}
      </Card>

      <SessionDialog
        open={open}
        goalName={goalName}
        onClose={() => setOpen(false)}
        onSave={(data) =>
          run(
            () => api.goals.addSessions(goalId, data),
            data.weekdays?.length ? "Sesiones agendadas" : "Sesión agendada",
          )
        }
      />
    </div>
  );
}

function SessionDialog({
  open,
  goalName,
  onClose,
  onSave,
}: {
  open: boolean;
  goalName: string;
  onClose: () => void;
  onSave: (data: {
    title: string;
    date: string;
    time: string;
    durationMin: number;
    location?: string;
    weekdays?: number[];
    weeks?: number;
  }) => Promise<boolean>;
}) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(todayKey());
  const [time, setTime] = useState("18:00");
  const [duration, setDuration] = useState("60");
  const [location, setLocation] = useState("");
  const [repeat, setRepeat] = useState(false);
  const [days, setDays] = useState<boolean[]>(Array(7).fill(false));
  const [weeks, setWeeks] = useState("4");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setDate(todayKey());
    setTime("18:00");
    setDuration("60");
    setLocation("");
    setRepeat(false);
    setDays(Array(7).fill(false));
    setWeeks("4");
  }, [open]);

  const weekdays = days.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
  const nWeeks = Math.max(1, parseInt(weeks, 10) || 1);
  const count = repeat ? countSeries(date, weekdays, nWeeks) : 1;
  const valid =
    title.trim().length > 0 &&
    !!date &&
    !!time &&
    (!repeat || weekdays.length > 0) &&
    count > 0 &&
    count <= MAX_SERIES;

  const save = async () => {
    if (!valid || saving) return;
    setSaving(true);
    const ok = await onSave({
      title: title.trim(),
      date,
      time,
      durationMin: Math.max(5, parseInt(duration, 10) || 60),
      location: location.trim() || undefined,
      ...(repeat ? { weekdays, weeks: nWeeks } : {}),
    });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="pr-8 text-left">Nueva sesión</DialogTitle>
          <p className="text-left text-xs text-muted-foreground">
            De “{goalName}”. Aparece en tu agenda y en Google Calendar si está conectado.
          </p>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="session-title">Qué es *</Label>
            <Input
              id="session-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Kinesiología"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="session-date">{repeat ? "Desde" : "Día"} *</Label>
              <Input
                id="session-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="session-time">Hora *</Label>
              <Input
                id="session-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="session-duration">Duración (min)</Label>
              <Input
                id="session-duration"
                inputMode="numeric"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="session-location">Lugar</Label>
              <Input
                id="session-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Opcional"
              />
            </div>
          </div>

          <div>
            <button
              type="button"
              role="switch"
              aria-checked={repeat}
              onClick={() => setRepeat((v) => !v)}
              className="flex w-full items-center justify-between rounded-lg bg-muted/50 px-3 py-2.5 text-sm font-medium"
            >
              Se repite todas las semanas
              <span
                className={cn(
                  "relative h-6 w-10 rounded-full transition-colors",
                  repeat ? "bg-primary" : "bg-muted-foreground/30",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all",
                    repeat ? "left-[18px]" : "left-0.5",
                  )}
                />
              </span>
            </button>
            {repeat && (
              <div className="mt-3 space-y-3">
                <div className="flex gap-1.5">
                  {DAY_LETTERS.map((d, i) => (
                    <button
                      key={d + i}
                      type="button"
                      aria-pressed={days[i]}
                      aria-label={`Día ${d}`}
                      onClick={() => setDays(days.map((v, j) => (j === i ? !v : v)))}
                      className={cn(
                        "h-10 flex-1 rounded-lg text-sm font-semibold transition-all active:scale-95",
                        days[i]
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {d}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <Label htmlFor="session-weeks" className="shrink-0">
                    Durante
                  </Label>
                  <Input
                    id="session-weeks"
                    inputMode="numeric"
                    value={weeks}
                    onChange={(e) => setWeeks(e.target.value)}
                    className="w-20"
                  />
                  <span className="text-sm text-muted-foreground">semanas</span>
                </div>
                <p
                  className={cn(
                    "text-xs",
                    count > MAX_SERIES ? "font-semibold text-destructive" : "text-muted-foreground",
                  )}
                >
                  {weekdays.length === 0
                    ? "Elegí al menos un día."
                    : count > MAX_SERIES
                      ? `Son ${count} sesiones: cargá hasta ${MAX_SERIES} por vez.`
                      : `Se agendan ${count} sesiones.`}
                </p>
              </div>
            )}
          </div>

          <div className="flex gap-2">
            <Button onClick={save} className="flex-1" disabled={!valid || saving}>
              {saving ? "Agendando…" : count > 1 ? `Agendar ${count}` : "Agendar"}
            </Button>
            <Button variant="outline" onClick={onClose} className="flex-1">
              Cancelar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
