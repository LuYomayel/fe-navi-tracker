"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, Clock, Pencil, RotateCcw, Trash2, X } from "lucide-react";
import type { BrainDumpItem, BrainDumpStatus, GoalInput } from "@/types";
import { api } from "@/lib/api-client";
import { toast } from "@/lib/toast-helper";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { PillToggle } from "@/components/ui/pill-toggle";
import { ActionIconButton } from "@/components/ui/action-icon-button";
import { ConfirmDialog, useConfirm } from "@/components/ui/confirm-dialog";
import GoalDialog from "./GoalDialog";

const TABS: { value: BrainDumpStatus; label: string }[] = [
  { value: "inbox", label: "Sin clasificar" },
  { value: "yes", label: "Sí" },
  { value: "later", label: "Más adelante" },
  { value: "no", label: "No" },
];

const EMPTY: Record<BrainDumpStatus, string> = {
  inbox: "Nada por clasificar. Escribí arriba todo lo que tengas en la cabeza.",
  yes: "Todavía no dijiste que sí a nada.",
  later: "Nada guardado para más adelante.",
  no: "Nada descartado.",
};

interface Props {
  /** Se llama cuando un ítem se convierte en objetivo, para refrescar la lista. */
  onGoalCreated: () => void;
}

/**
 * Descarga: escribir todo lo que quiero, sin filtro, y después clasificar cada
 * línea: sí (se vuelve objetivo), más adelante, o no. "No" no borra.
 */
export default function BrainDump({ onGoalCreated }: Props) {
  const [items, setItems] = useState<BrainDumpItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<BrainDumpStatus>("inbox");
  const [editing, setEditing] = useState<{ id: string; content: string } | null>(null);
  const [toGoal, setToGoal] = useState<BrainDumpItem | null>(null);
  const del = useConfirm<BrainDumpItem>();

  const load = useCallback(async () => {
    try {
      const res = await api.brainDump.list();
      setItems((res.data as BrainDumpItem[]) ?? []);
    } catch {
      toast.error("No se pudo cargar la descarga");
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c: Record<BrainDumpStatus, number> = { inbox: 0, yes: 0, later: 0, no: 0 };
    items.forEach((i) => (c[i.status] = (c[i.status] ?? 0) + 1));
    return c;
  }, [items]);

  const lines = text.split("\n").filter((l) => l.trim()).length;

  const add = async () => {
    if (!text.trim() || saving) return;
    setSaving(true);
    try {
      const res = await api.brainDump.add(text);
      const created = (res.data as BrainDumpItem[]) ?? [];
      setItems((prev) => [...created, ...prev]);
      setText("");
      setTab("inbox");
      toast.success(
        created.length === 1 ? "Guardado" : `${created.length} ideas guardadas`,
        "Ahora clasificalas: sí, más adelante o no.",
      );
    } catch (e) {
      toast.error("No se pudo guardar", e instanceof Error ? e.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const patch = async (
    id: string,
    data: { content?: string; status?: BrainDumpStatus; goalId?: string | null },
  ) => {
    const prev = items;
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...data } : x)));
    try {
      const res = await api.brainDump.update(id, data);
      if (res.data) {
        setItems((xs) => xs.map((x) => (x.id === id ? (res.data as BrainDumpItem) : x)));
      }
      return true;
    } catch (e) {
      setItems(prev);
      toast.error("No se pudo guardar", e instanceof Error ? e.message : undefined);
      return false;
    }
  };

  const remove = async (item: BrainDumpItem) => {
    if (!(await del.confirm(item))) return;
    const prev = items;
    setItems((xs) => xs.filter((x) => x.id !== item.id));
    try {
      await api.brainDump.remove(item.id);
    } catch {
      setItems(prev);
      toast.error("No se pudo borrar");
    }
  };

  /** "Sí": crea el objetivo y deja el ítem vinculado a él. */
  const createGoalFrom = async (data: GoalInput) => {
    if (!toGoal) return false;
    const res = await api.goals.create(data);
    const goal = res.data as { id: string } | undefined;
    if (!goal?.id) return false;
    await patch(toGoal.id, { goalId: goal.id });
    toast.success("Objetivo creado", data.name);
    onGoalCreated();
    return true;
  };

  const visible = items.filter((i) => i.status === tab);

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-4">
        <div>
          <h2 className="text-[15px] font-semibold">Descargá todo</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Lo que quieras, sin filtro. Una idea por línea. Después decidís qué sí,
            qué más adelante y qué no.
          </p>
        </div>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          placeholder={"Terminar la ingeniería en 5 años\nRecuperar la rodilla\nBajar a 78 kg\nQue me vaya bien en las entrevistas"}
          aria-label="Descarga"
          className="text-[15px] leading-relaxed"
        />
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            {lines === 0 ? "" : lines === 1 ? "1 idea" : `${lines} ideas`}
          </span>
          <Button onClick={add} disabled={!text.trim() || saving}>
            {saving ? "Guardando…" : "Guardar"}
          </Button>
        </div>
      </Card>

      <PillToggle
        fullWidth
        aria-label="Clasificación"
        value={tab}
        onChange={setTab}
        options={TABS.map((t) => ({
          value: t.value,
          label: counts[t.value] ? `${t.label} · ${counts[t.value]}` : t.label,
        }))}
      />

      <div className="space-y-2">
        {loaded && visible.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">{EMPTY[tab]}</p>
        )}
        {visible.map((item) => (
          <Card key={item.id} className="p-3">
            {editing?.id === item.id ? (
              <div className="space-y-2">
                <Textarea
                  value={editing.content}
                  onChange={(e) => setEditing({ id: item.id, content: e.target.value })}
                  rows={2}
                  aria-label="Editar idea"
                />
                <div className="flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => setEditing(null)}>
                    Cancelar
                  </Button>
                  <Button
                    size="sm"
                    disabled={!editing.content.trim()}
                    onClick={async () => {
                      if (await patch(item.id, { content: editing.content.trim() })) setEditing(null);
                    }}
                  >
                    Guardar
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-start gap-1">
                  <p className="min-w-0 flex-1 whitespace-pre-wrap break-words py-1.5 text-[15px] leading-snug">
                    {item.content}
                  </p>
                  <ActionIconButton
                    icon={Pencil}
                    size="sm"
                    aria-label="Editar idea"
                    onClick={() => setEditing({ id: item.id, content: item.content })}
                  />
                  <ActionIconButton
                    icon={Trash2}
                    size="sm"
                    variant="destructive"
                    aria-label="Borrar idea"
                    onClick={() => remove(item)}
                  />
                </div>

                {item.goal ? (
                  <Link
                    href={`/objetivo?id=${item.goal.id}`}
                    className="mt-1 inline-flex items-center gap-1 rounded-full bg-success/12 px-2.5 py-1 text-xs font-semibold text-success"
                  >
                    <Check className="h-3 w-3" />
                    Objetivo: {item.goal.emoji ? `${item.goal.emoji} ` : ""}
                    {item.goal.name}
                  </Link>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Button size="sm" onClick={() => setToGoal(item)}>
                      <Check /> Sí, es un objetivo
                    </Button>
                    {item.status !== "later" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => patch(item.id, { status: "later" })}
                      >
                        <Clock /> Más adelante
                      </Button>
                    )}
                    {item.status !== "no" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => patch(item.id, { status: "no" })}
                      >
                        <X /> No
                      </Button>
                    )}
                    {item.status !== "inbox" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => patch(item.id, { status: "inbox" })}
                      >
                        <RotateCcw /> Volver a pensar
                      </Button>
                    )}
                  </div>
                )}
              </>
            )}
          </Card>
        ))}
      </div>

      <GoalDialog
        open={!!toGoal}
        onClose={() => setToGoal(null)}
        onSave={createGoalFrom}
        defaults={toGoal ? { name: toGoal.content.slice(0, 190) } : undefined}
      />

      <ConfirmDialog
        open={del.open}
        onOpenChange={del.onOpenChange}
        onConfirm={del.onConfirm}
        title="Borrar esta idea?"
        description="Se borra de la descarga. Si ya es un objetivo, el objetivo queda."
        confirmLabel="Borrar"
        destructive
      />
    </div>
  );
}
