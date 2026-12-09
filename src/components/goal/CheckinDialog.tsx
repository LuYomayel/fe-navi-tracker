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
import { todayKey } from "@/lib/goal-ui";

interface Props {
  open: boolean;
  onClose: () => void;
  onSave: (data: { value: number; note?: string; date: string }) => Promise<boolean>;
  unit?: string | null;
  current?: number | null;
  target?: number | null;
}

/** Registrar un avance de un objetivo numérico ("dominada lastrada: 25 kg"). */
export default function CheckinDialog({
  open,
  onClose,
  onSave,
  unit,
  current,
  target,
}: Props) {
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayKey());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setValue("");
    setNote("");
    setDate(todayKey());
  }, [open]);

  const n = parseFloat(value.replace(",", "."));
  const valid = Number.isFinite(n);

  const save = async () => {
    if (!valid || saving) return;
    setSaving(true);
    const ok = await onSave({ value: n, note: note.trim() || undefined, date });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-left">Registrar avance</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="checkin-value">
              En cuánto estás hoy{unit ? ` (${unit})` : ""}
            </Label>
            <Input
              id="checkin-value"
              inputMode="decimal"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={current != null ? String(current) : "0"}
            />
            {target != null && (
              <p className="mt-1 text-xs text-muted-foreground">
                Es el valor total, no lo que sumaste. Meta: {target}
                {unit ? ` ${unit}` : ""}.
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="checkin-note">Nota</Label>
            <Input
              id="checkin-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Opcional"
            />
          </div>
          <div>
            <Label htmlFor="checkin-date">Fecha</Label>
            <Input
              id="checkin-date"
              type="date"
              value={date}
              max={todayKey()}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <Button onClick={save} className="flex-1" disabled={!valid || saving}>
              Guardar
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
