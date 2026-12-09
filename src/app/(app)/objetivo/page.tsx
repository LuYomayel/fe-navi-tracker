"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import GoalsOverview from "@/components/goal/GoalsOverview";
import GoalDetail from "@/components/goal/GoalDetail";

/**
 * /objetivo             -> todos los objetivos + fechas + descarga
 * /objetivo?tab=dump    -> abre directo en la descarga (o tab=dates)
 * /objetivo?id=xyz      -> un objetivo (o una meta) con todo lo que cuelga de él
 * (query param y no ruta dinámica: la app móvil es un export estático)
 */
export default function ObjetivoPage() {
  return (
    <Suspense fallback={null}>
      <ObjetivoInner />
    </Suspense>
  );
}

function ObjetivoInner() {
  const params = useSearchParams();
  const id = params.get("id");
  const tab = params.get("tab");

  if (id) return <GoalDetail key={id} goalId={id} />;
  return (
    <GoalsOverview
      initialTab={tab === "dump" || tab === "dates" ? tab : undefined}
    />
  );
}
