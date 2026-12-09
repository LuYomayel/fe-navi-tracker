"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Flag } from "lucide-react";
import type { GoalNode } from "@/types";
import { api } from "@/lib/api-client";
import { Card } from "@/components/ui/card";
import { fmtDate, fmtRemaining } from "@/lib/goal-ui";

/** Aplana el árbol: el objetivo y todas sus metas. */
function flatten(nodes: GoalNode[]): GoalNode[] {
  return nodes.flatMap((n) => [n, ...flatten(n.children)]);
}

/**
 * Resumen de objetivos para /hoy: cuántos hay activos, cuántos vienen
 * atrasados y cuál es la próxima fecha. No muestra el fondo (ya tiene su
 * propio widget). Sin objetivos cargados, invita a hacer la descarga.
 */
export default function GoalsSummaryWidget() {
  const [tree, setTree] = useState<GoalNode[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.goals
      .tree()
      .then((res) => {
        if (!cancelled) setTree((res.data as GoalNode[]) ?? []);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (tree === null) return null;

  const active = tree.filter((g) => g.status === "active" && g.metricType !== "money");

  if (active.length === 0) {
    return (
      <Link href="/objetivo?tab=dump" className="block">
        <Card className="flex items-center gap-3 p-4 transition-transform active:scale-[0.99]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
            <Flag className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-semibold">Bajá a tierra tus objetivos</div>
            <p className="text-xs text-muted-foreground">
              Escribí todo lo que querés y elegí qué sí.
            </p>
          </div>
          <ChevronRight className="h-[18px] w-[18px] shrink-0 text-muted-foreground" />
        </Card>
      </Link>
    );
  }

  const late = active.filter((g) => ["behind", "overdue"].includes(g.pace.status)).length;
  const next = flatten(active)
    .filter((g) => g.status === "active" && g.targetDate && (g.pace.daysRemaining ?? -1) >= 0)
    .sort((a, b) => a.targetDate!.localeCompare(b.targetDate!))[0];

  return (
    <Link href="/objetivo" className="block">
      <Card className="flex items-center gap-3 p-4 transition-transform active:scale-[0.99]">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
          <Flag className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold">
            {active.length} objetivo{active.length === 1 ? "" : "s"}
            {late > 0 && (
              <span className="font-normal text-destructive">
                {" "}
                · {late} atrasado{late === 1 ? "" : "s"}
              </span>
            )}
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {next
              ? `Próxima fecha: ${next.name} · ${fmtDate(next.targetDate!)} (${fmtRemaining(next.pace.daysRemaining)})`
              : "Ninguno tiene fecha límite todavía"}
          </p>
        </div>
        <ChevronRight className="h-[18px] w-[18px] shrink-0 text-muted-foreground" />
      </Card>
    </Link>
  );
}
