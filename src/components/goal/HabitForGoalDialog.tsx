"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, getActivityColors } from "@/lib/utils";

export interface HabitFormData {
  name: string;
  days: boolean[];
  time?: string;
  color: string;
  description?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSave: (data: HabitFormData) => Promise<boolean>;
  goalName: string;
}

const DAY_LETTERS = ["L", "M", "X", "J", "V", "S", "D"];
const PRESETS: { label: string; days: boolean[] }[] = [
  { label: "Todos los días", days: [true, true, true, true, true, true, true] },
  { label: "Lun a vie", days: [true, true, true, true, true, false, false] },
  { label: "L · X · V", days: [true, false, true, false, true, false, false] },
  { label: "M · J", days: [false, true, false, true, false, false, false] },
];

/** Alta de un hábito que nace vinculado a un objetivo. */
export default function HabitForGoalDialog({
  open,
  onClose,
  onSave,
  goalName,
}: Props) {
  const colors = getActivityColors();
  const [name, setName] = useState("");
  const [days, setDays] = useState<boolean[]>(PRESETS[0].days);
  const [time, setTime] = useState("");
  const [color, setColor] = useState(colors[0]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName("");
    setDays(PRESETS[0].days);
    setTime("");
    setColor(colors[Math.floor(Math.random() * colors.length)]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const valid = name.trim().length > 0 && days.some(Boolean);

  const save = async () => {
    if (!valid || saving) return;
    setSaving(true);
    const ok = await onSave({
      name: name.trim(),
      days,
      time: time || undefined,
      color,
    });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="pr-8 text-left">Nuevo hábito</DialogTitle>
          <p className="text-left text-xs text-muted-foreground">
            Queda vinculado a “{goalName}” y aparece en Hábitos y en Hoy.
          </p>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="habit-name">Qué vas a hacer *</Label>
            <Input
              id="habit-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Estudiar 1 hora"
            />
          </div>

          <div>
            <Label>Qué días</Label>
            <div className="mt-1.5 flex gap-1.5">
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
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setDays(p.days)}
                  className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="habit-time">Hora (opcional)</Label>
              <Input
                id="habit-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
            <div>
              <Label>Color</Label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Color ${c}`}
                    aria-pressed={color === c}
                    onClick={() => setColor(c)}
                    className={cn(
                      "h-6 w-6 rounded-full transition-all",
                      color === c
                        ? "ring-2 ring-primary ring-offset-2 ring-offset-card"
                        : "opacity-70",
                    )}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <Button onClick={save} className="flex-1" disabled={!valid || saving}>
              Crear hábito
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
