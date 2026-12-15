"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Languages } from "lucide-react";
import { api } from "@/lib/api-client";
import { Card } from "@/components/ui/card";
import { todaySummary, type VocabToday } from "@/lib/english-ui";

/**
 * Inglés en /hoy: cuántas palabras tocan repasar y un toque para ir.
 * Si el pedido falla no muestra nada (no rompe la pantalla de hoy).
 */
export default function EnglishTodayWidget() {
  const [data, setData] = useState<VocabToday | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.vocab
      .today()
      .then((res) => {
        if (!cancelled) setData(res.data as VocabToday);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!data) return null;
  const { title, subtitle } = todaySummary({
    due: data.due.length,
    yesterday: data.yesterday.words.length,
    classWords: data.nextClass.words.length,
    total: data.stats.total,
  });
  const pending = data.due.length > 0;

  return (
    <Link href="/ingles" className="block">
      <Card className="flex items-center gap-3 p-4 transition-transform active:scale-[0.99]">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
          <Languages className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-muted-foreground">Inglés</div>
          <div className="text-[15px] font-semibold">{title}</div>
          <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
        </div>
        {pending && (
          <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-primary px-2 text-xs font-bold tabular-nums text-primary-foreground">
            {data.due.length}
          </span>
        )}
        <ChevronRight className="h-[18px] w-[18px] shrink-0 text-muted-foreground" />
      </Card>
    </Link>
  );
}
