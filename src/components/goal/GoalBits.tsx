"use client";

import Link from "next/link";
import { CalendarDays, ChevronRight } from "lucide-react";
import type { GoalNode, GoalPaceStatus } from "@/types";
import { cn } from "@/lib/utils";
import { toneBgSoft, toneText, type Tone } from "@/components/ui/tone";
import {
  PACE,
  STATUS_LABEL,
  areaInfo,
  fmtDate,
  fmtRemaining,
  horizonShort,
  metricLine,
} from "@/lib/goal-ui";

const BAR: Record<Tone, string> = {
  primary: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  info: "bg-info",
  destructive: "bg-destructive",
  muted: "bg-muted-foreground/50",
};

export function paceTone(status: GoalPaceStatus): Tone {
  return PACE[status].tone;
}

export function SecLabel({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[28px] items-center justify-between gap-2 px-0.5">
      <div className="text-xs font-semibold uppercase tracking-[0.04em] text-muted-foreground">
        {children}
      </div>
      {action}
    </div>
  );
}

export function Chip({
  children,
  tone = "muted",
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold",
        toneBgSoft[tone],
        toneText[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Chip de ritmo: En ritmo / Atrasado / Vencido / Logrado. Pausado y archivado pisan el ritmo. */
export function PaceChip({ goal }: { goal: GoalNode }) {
  if (goal.status === "paused" || goal.status === "archived") {
    return <Chip>{STATUS_LABEL[goal.status]}</Chip>;
  }
  const status = goal.pace.status;
  if (status === "no_date") return null;
  return <Chip tone={PACE[status].tone}>{PACE[status].label}</Chip>;
}

export function GoalBar({ goal }: { goal: GoalNode }) {
  const tone: Tone =
    goal.status === "paused" || goal.status === "archived"
      ? "muted"
      : goal.pace.status === "no_date"
        ? "primary"
        : paceTone(goal.pace.status);
  const expected = goal.pace.expectedPercent;
  return (
    <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
      <div
        className={cn("h-full rounded-full transition-all", BAR[tone])}
        style={{ width: `${Math.min(100, Math.max(0, goal.percent))}%` }}
      />
      {/* Marca de dónde debería estar hoy si avanzara parejo. */}
      {expected != null && expected > 0 && expected < 100 && goal.metricType !== "habit" && (
        <div
          aria-hidden
          className="absolute top-0 h-full w-0.5 bg-foreground/45"
          style={{ left: `${expected}%` }}
        />
      )}
    </div>
  );
}

export function DeadlineLine({ goal }: { goal: GoalNode }) {
  if (!goal.targetDate) return null;
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <CalendarDays className="h-3 w-3 shrink-0" />
      {fmtDate(goal.targetDate)}
      {goal.status === "active" && goal.pace.daysRemaining != null && (
        <> · {fmtRemaining(goal.pace.daysRemaining)}</>
      )}
    </span>
  );
}

/** Tarjeta de un objetivo (lista principal) o de una meta (compact, adentro del detalle). */
export function GoalCard({
  goal,
  compact,
}: {
  goal: GoalNode;
  compact?: boolean;
}) {
  const area = areaInfo(goal.area);
  const nextMeta = goal.children
    .filter((c) => c.status === "active" && c.targetDate)
    .sort((a, b) => a.targetDate!.localeCompare(b.targetDate!))[0];

  return (
    <Link
      href={`/objetivo?id=${goal.id}`}
      className={cn(
        "block rounded-2xl bg-card shadow-sm transition-transform active:scale-[0.99]",
        compact ? "p-3" : "p-4",
        (goal.status === "paused" || goal.status === "archived") && "opacity-70",
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "flex shrink-0 items-center justify-center rounded-xl bg-muted",
            compact ? "h-9 w-9 text-lg" : "h-11 w-11 text-2xl",
          )}
        >
          {goal.emoji || area?.emoji || "🎯"}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <h3
              className={cn(
                "min-w-0 flex-1 font-semibold leading-snug",
                compact ? "text-sm" : "text-[15px]",
                goal.status === "achieved" && "text-muted-foreground line-through",
              )}
            >
              {goal.name}
            </h3>
            <span className="shrink-0 font-mono text-sm font-bold tabular-nums">
              {Math.round(goal.percent)}%
            </span>
          </div>

          <div className="mt-2">
            <GoalBar goal={goal} />
          </div>

          <p className="mt-1.5 text-xs text-muted-foreground">{metricLine(goal)}</p>

          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <PaceChip goal={goal} />
            {!compact && area && <Chip>{area.label}</Chip>}
            {!compact &&
              goal.horizons.map((h) => (
                <Chip key={h} tone="primary">
                  {horizonShort(h)}
                </Chip>
              ))}
            <DeadlineLine goal={goal} />
          </div>

          {!compact && nextMeta && (
            <p className="mt-2 truncate border-t border-border/60 pt-2 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Próxima meta:</span>{" "}
              {nextMeta.name} · {fmtDate(nextMeta.targetDate!)}
            </p>
          )}
        </div>
        <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
      </div>
    </Link>
  );
}
