"use client";

import Link from "next/link";
import { CheckSquare } from "lucide-react";
import type { GoalTimelineItem } from "@/types";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  PACE,
  daysBetween,
  fmtRemaining,
  horizonShort,
  monthTitle,
  todayKey,
} from "@/lib/goal-ui";
import { toneText } from "@/components/ui/tone";
import { Chip, SecLabel } from "./GoalBits";

/** Todo lo que tiene fecha, en orden: fechas límite de objetivos y metas + tareas vinculadas. */
export default function GoalTimeline({ items }: { items: GoalTimelineItem[] }) {
  const today = todayKey();

  if (items.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-sm text-muted-foreground">
        Ningún objetivo tiene fecha todavía. Ponele fecha límite a un objetivo o a
        una meta y aparece acá y en el calendario.
      </p>
    );
  }

  const overdue = items.filter((i) => i.date < today);
  const upcoming = items.filter((i) => i.date >= today);
  const months = new Map<string, GoalTimelineItem[]>();
  for (const i of upcoming) {
    const key = i.date.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), i]);
  }

  const Row = ({ item }: { item: GoalTimelineItem }) => {
    const days = daysBetween(today, item.date);
    const late = days < 0;
    return (
      <Link
        href={`/objetivo?id=${item.goalId}`}
        className="flex min-h-[52px] items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/50"
      >
        <div className="w-10 shrink-0 text-center">
          <div className="font-mono text-lg font-bold leading-none tabular-nums">
            {+item.date.slice(8, 10)}
          </div>
          <div className="mt-0.5 text-[10px] uppercase text-muted-foreground">
            {monthTitle(item.date.slice(0, 7)).slice(0, 3)}
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-sm font-medium">
            {item.kind === "task" ? (
              <CheckSquare className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            ) : (
              <span className="shrink-0">{item.emoji || "🎯"}</span>
            )}
            <span className="truncate">{item.title}</span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
            <span className={cn(late && "font-semibold text-destructive")}>
              {fmtRemaining(days)}
            </span>
            {item.rootId !== item.id && <span className="truncate">· {item.rootName}</span>}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Chip tone={item.kind === "task" ? "muted" : "primary"}>
            {item.kind === "task" ? "Tarea" : horizonShort(item.horizon)}
          </Chip>
          {item.percent != null && (
            <span
              className={cn(
                "font-mono text-xs font-semibold tabular-nums",
                toneText[PACE[item.paceStatus].tone],
              )}
            >
              {Math.round(item.percent)}%
            </span>
          )}
        </div>
      </Link>
    );
  };

  return (
    <div className="space-y-4">
      {overdue.length > 0 && (
        <div className="space-y-2">
          <SecLabel>Vencidas</SecLabel>
          <Card className="divide-y divide-border/60 overflow-hidden">
            {overdue.map((i) => (
              <Row key={`${i.kind}-${i.id}`} item={i} />
            ))}
          </Card>
        </div>
      )}
      {[...months.entries()].map(([key, list]) => (
        <div key={key} className="space-y-2">
          <SecLabel>{monthTitle(key)}</SecLabel>
          <Card className="divide-y divide-border/60 overflow-hidden">
            {list.map((i) => (
              <Row key={`${i.kind}-${i.id}`} item={i} />
            ))}
          </Card>
        </div>
      ))}
    </div>
  );
}
