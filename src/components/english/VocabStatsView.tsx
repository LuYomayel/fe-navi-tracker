"use client";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { VocabStats } from "@/lib/english-ui";

function Stat({
  value,
  label,
  className,
}: {
  value: string | number;
  label: string;
  className?: string;
}) {
  return (
    <div className="rounded-xl bg-muted/50 px-2 py-3 text-center">
      <div className={cn("font-mono text-xl font-bold tabular-nums", className)}>
        {value}
      </div>
      <div className="mt-0.5 text-[11px] leading-tight text-muted-foreground">
        {label}
      </div>
    </div>
  );
}

/** Cómo venís: lo que importa es cuántas llegaste a usar de verdad. */
export default function VocabStatsView({ stats }: { stats: VocabStats }) {
  const max = Math.max(1, ...stats.perWeek.map((w) => w.added));

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-4">
        <div>
          <div className="font-mono text-4xl font-bold tabular-nums text-success">
            {stats.usedReal}
          </div>
          <div className="text-[14px] font-medium">
            palabras usadas en contexto real
          </div>
          <div className="text-[13px] text-muted-foreground">
            {stats.total
              ? `${stats.usedPct ?? 0}% de las ${stats.total} guardadas · ${stats.realUsages} usos en total`
              : "Es la métrica que más importa para sonar natural."}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Stat value={stats.total} label="guardadas" />
          <Stat
            value={stats.recallPct === null ? "—" : `${stats.recallPct}%`}
            label="recordadas"
          />
          <Stat value={stats.byStatus.mastered} label="dominadas" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Stat value={stats.reviews.total} label="repasos" />
          <Stat value={stats.challengesDone} label="desafíos" />
          <Stat
            value={stats.pronunciationAvg === null ? "—" : stats.pronunciationAvg}
            label="pronunciación"
          />
        </div>
      </Card>

      <Card className="space-y-3 p-4">
        <div className="text-[15px] font-semibold">Palabras por semana</div>
        <div className="flex h-32 items-end gap-1.5" role="img" aria-label="Palabras cargadas por semana">
          {stats.perWeek.map((w) => (
            <div key={w.weekStart} className="flex flex-1 flex-col items-center gap-1">
              <div className="text-[11px] font-medium tabular-nums text-muted-foreground">
                {w.added || ""}
              </div>
              <div
                className={cn(
                  "w-full rounded-t-md",
                  w.added ? "bg-primary" : "bg-muted",
                )}
                style={{ height: `${Math.max(4, (w.added / max) * 84)}px` }}
              />
              <div className="text-[10px] tabular-nums text-muted-foreground">
                {w.weekStart.slice(8)}/{w.weekStart.slice(5, 7)}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
