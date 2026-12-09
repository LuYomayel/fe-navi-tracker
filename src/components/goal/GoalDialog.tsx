"use client";

import { useEffect, useState } from "react";
import type { Goal, GoalHorizon, GoalInput, GoalMetricType } from "@/types";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  AREAS,
  GOAL_EMOJIS,
  HORIZONS,
  METRICS,
  addMonths,
  suggestHorizon,
  todayKey,
} from "@/lib/goal-ui";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Devuelve false si no se pudo guardar (el diálogo queda abierto). */
  onSave: (data: GoalInput) => Promise<boolean>;
  editing?: Goal | null;
  /** Al crear una meta: el objetivo del que cuelga. */
  parent?: { id: string; name: string; area?: string | null } | null;
  /** Valores iniciales al crear (ej: el texto de un ítem de la descarga). */
  defaults?: Partial<GoalInput>;
}

const chip = (on: boolean) =>
  cn(
    "rounded-full border px-3 py-1.5 text-[13px] font-medium transition-all active:scale-[0.97]",
    on
      ? "border-primary bg-primary/12 text-primary"
      : "border-border bg-background text-muted-foreground hover:text-foreground",
  );

const QUICK_DATES = [
  { label: "1 mes", months: 1 },
  { label: "3 meses", months: 3 },
  { label: "6 meses", months: 6 },
  { label: "1 año", months: 12 },
  { label: "5 años", months: 60 },
];

export default function GoalDialog({
  open,
  onClose,
  onSave,
  editing,
  parent,
  defaults,
}: Props) {
  const today = todayKey();
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("");
  const [area, setArea] = useState<string>("");
  const [horizon, setHorizon] = useState<GoalHorizon>("long");
  const [horizonTouched, setHorizonTouched] = useState(false);
  const [targetDate, setTargetDate] = useState("");
  const [metricType, setMetricType] = useState<GoalMetricType>("boolean");
  const [unit, setUnit] = useState("");
  const [startValue, setStartValue] = useState("");
  const [targetValue, setTargetValue] = useState("");
  const [targetUsd, setTargetUsd] = useState("");
  const [why, setWhy] = useState("");
  const [calendarSync, setCalendarSync] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Poblar el form cada vez que se abre (Radix no avisa cuando abre por prop).
  useEffect(() => {
    if (!open) return;
    const src: Partial<Goal & GoalInput> = editing ?? defaults ?? {};
    setName(src.name ?? "");
    setEmoji(src.emoji ?? "");
    setArea(src.area ?? parent?.area ?? "");
    setHorizon(src.horizon ?? (parent ? "medium" : "long"));
    setHorizonTouched(!!editing || !!defaults?.horizon);
    setTargetDate(src.targetDate ?? "");
    setMetricType(src.metricType ?? "boolean");
    setUnit(src.unit ?? "");
    setStartValue(src.startValue != null ? String(src.startValue) : "");
    setTargetValue(src.targetValue != null ? String(src.targetValue) : "");
    setTargetUsd(src.targetUsd ? String(src.targetUsd) : "");
    setWhy(src.why ?? "");
    setCalendarSync(src.calendarSync ?? true);
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const pickDate = (date: string) => {
    setTargetDate(date);
    // Mientras no haya elegido un plazo a mano, se acomoda solo a la fecha.
    if (!horizonTouched) setHorizon(suggestHorizon(today, date || null));
  };

  const toNum = (v: string) => {
    const n = parseFloat(v.replace(",", "."));
    return Number.isFinite(n) ? n : null;
  };

  const needsTarget = metricType === "number" || metricType === "weight";
  const valid =
    name.trim().length > 0 &&
    (!needsTarget || toNum(targetValue) != null) &&
    (metricType !== "money" || (toNum(targetUsd) ?? 0) > 0);

  const save = async () => {
    if (!valid || saving) return;
    setSaving(true);
    setError("");
    const data: GoalInput = {
      name: name.trim(),
      emoji: emoji.trim() || null,
      area: area || null,
      horizon,
      targetDate: targetDate || null,
      metricType,
      why: why.trim() || null,
      calendarSync,
    };
    if (!editing && parent) data.parentId = parent.id;
    if (metricType === "number") {
      data.unit = unit.trim() || null;
      data.startValue = toNum(startValue) ?? 0;
      data.targetValue = toNum(targetValue);
    }
    if (metricType === "weight") {
      data.unit = "kg";
      // Vacío = arranca del último peso registrado (lo resuelve el backend).
      if (toNum(startValue) != null) data.startValue = toNum(startValue);
      data.targetValue = toNum(targetValue);
    }
    if (metricType === "money") data.targetUsd = toNum(targetUsd) ?? 0;

    try {
      const ok = await onSave(data);
      if (ok) onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  };

  const title = editing
    ? "Editar"
    : parent
      ? `Nueva meta de "${parent.name}"`
      : "Nuevo objetivo";

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="pr-8 text-left">{title}</DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          <div>
            <Label htmlFor="goal-name">Qué querés lograr *</Label>
            <Input
              id="goal-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                parent ? "Ej: Aprobar 8 materias en 2027" : "Ej: Terminar ingeniería"
              }
              maxLength={190}
            />
          </div>

          <div>
            <Label>Emoji</Label>
            <div className="scrollbar-hide mt-1 flex items-center gap-1.5 overflow-x-auto pb-1">
              <Input
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
                className="h-9 w-14 shrink-0 text-center text-lg"
                maxLength={8}
                aria-label="Emoji del objetivo"
              />
              {GOAL_EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEmoji(emoji === e ? "" : e)}
                  className={cn(
                    "h-9 w-9 shrink-0 rounded-md text-lg transition-all",
                    emoji === e
                      ? "bg-primary/15 ring-2 ring-primary"
                      : "bg-muted hover:bg-muted/70",
                  )}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label>Área</Label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {AREAS.map((a) => (
                <button
                  key={a.value}
                  type="button"
                  aria-pressed={area === a.value}
                  onClick={() => setArea(area === a.value ? "" : a.value)}
                  className={chip(area === a.value)}
                >
                  {a.emoji} {a.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label htmlFor="goal-date">Fecha límite</Label>
            <Input
              id="goal-date"
              type="date"
              value={targetDate}
              onChange={(e) => pickDate(e.target.value)}
              className="mt-1"
            />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {QUICK_DATES.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => pickDate(addMonths(today, q.months))}
                  className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  +{q.label}
                </button>
              ))}
              {targetDate && (
                <button
                  type="button"
                  onClick={() => pickDate("")}
                  className="rounded-full px-2.5 py-1 text-xs font-medium text-muted-foreground underline"
                >
                  sin fecha
                </button>
              )}
            </div>
          </div>

          <div>
            <Label>Plazo</Label>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {HORIZONS.map((h) => (
                <button
                  key={h.value}
                  type="button"
                  aria-pressed={horizon === h.value}
                  onClick={() => {
                    setHorizon(h.value);
                    setHorizonTouched(true);
                  }}
                  className={cn(
                    "rounded-lg border px-2 py-2 text-left transition-all active:scale-[0.98]",
                    horizon === h.value
                      ? "border-primary bg-primary/12"
                      : "border-border bg-background",
                  )}
                >
                  <div
                    className={cn(
                      "text-[13px] font-semibold",
                      horizon === h.value && "text-primary",
                    )}
                  >
                    {h.short}
                  </div>
                  <div className="text-[11px] text-muted-foreground">{h.hint}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label>Cómo se mide</Label>
            <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {METRICS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  aria-pressed={metricType === m.value}
                  onClick={() => setMetricType(m.value)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-left transition-all active:scale-[0.98]",
                    metricType === m.value
                      ? "border-primary bg-primary/12"
                      : "border-border bg-background",
                  )}
                >
                  <div
                    className={cn(
                      "text-[13px] font-semibold",
                      metricType === m.value && "text-primary",
                    )}
                  >
                    {m.label}
                  </div>
                  <div className="text-[11px] text-muted-foreground">{m.hint}</div>
                </button>
              ))}
            </div>
          </div>

          {metricType === "number" && (
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label htmlFor="goal-start">Hoy estoy en</Label>
                <Input
                  id="goal-start"
                  inputMode="decimal"
                  value={startValue}
                  onChange={(e) => setStartValue(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div>
                <Label htmlFor="goal-target">Quiero llegar a *</Label>
                <Input
                  id="goal-target"
                  inputMode="decimal"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  placeholder="45"
                />
              </div>
              <div>
                <Label htmlFor="goal-unit">Unidad</Label>
                <Input
                  id="goal-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="materias"
                  maxLength={20}
                />
              </div>
            </div>
          )}

          {metricType === "weight" && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="goal-wstart">Arranco en (kg)</Label>
                <Input
                  id="goal-wstart"
                  inputMode="decimal"
                  value={startValue}
                  onChange={(e) => setStartValue(e.target.value)}
                  placeholder="último peso"
                />
              </div>
              <div>
                <Label htmlFor="goal-wtarget">Quiero llegar a (kg) *</Label>
                <Input
                  id="goal-wtarget"
                  inputMode="decimal"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  placeholder="78"
                />
              </div>
            </div>
          )}

          {metricType === "money" && (
            <div>
              <Label htmlFor="goal-usd">Monto objetivo (USD) *</Label>
              <Input
                id="goal-usd"
                inputMode="decimal"
                value={targetUsd}
                onChange={(e) => setTargetUsd(e.target.value)}
                placeholder="8000"
              />
            </div>
          )}

          <div>
            <Label htmlFor="goal-why">Para qué lo quiero</Label>
            <Textarea
              id="goal-why"
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              placeholder="Lo que te va a hacer volver a esto cuando cueste"
              rows={2}
            />
          </div>

          <label className="flex items-center justify-between gap-3">
            <span className="text-sm">
              Mostrar la fecha límite en el calendario
            </span>
            <Switch checked={calendarSync} onCheckedChange={setCalendarSync} />
          </label>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex gap-2">
            <Button onClick={save} className="flex-1" disabled={!valid || saving}>
              {saving ? "Guardando…" : editing ? "Guardar" : "Crear"}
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
