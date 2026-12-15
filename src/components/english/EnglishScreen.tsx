"use client";

import { useCallback, useEffect, useState } from "react";
import { Languages } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { PillToggle } from "@/components/ui/pill-toggle";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api-client";
import { toast } from "@/lib/toast-helper";
import { fmtShortDate, type VocabToday, type VocabWord } from "@/lib/english-ui";
import AudioButton from "./AudioButton";
import ClassPrep from "./ClassPrep";
import QuickAddWord from "./QuickAddWord";
import ReviewDeck from "./ReviewDeck";
import SpeakingChallengeCard from "./SpeakingChallengeCard";
import VocabStatsView from "./VocabStatsView";
import WordDialog from "./WordDialog";
import WordList from "./WordList";

type Tab = "today" | "words" | "class" | "speak" | "stats";

// Sin iconos: son cinco y en el celu tienen que entrar sin scrollear.
const TABS: { value: Tab; label: string }[] = [
  { value: "today", label: "Hoy" },
  { value: "words", label: "Palabras" },
  { value: "class", label: "Clase" },
  { value: "speak", label: "Hablar" },
  { value: "stats", label: "Avance" },
];

/** /ingles: leer, anotar, repasar y, sobre todo, usar. */
export default function EnglishScreen() {
  const [tab, setTab] = useState<Tab>("today");
  const [data, setData] = useState<VocabToday | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<VocabWord | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.vocab.today();
      setData(res.data as VocabToday);
      setFailed(false);
    } catch (e) {
      setFailed(true);
      toast.error("No se pudo cargar Inglés", (e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Inglés"
        subtitle="Leer, anotar, repasar y usar"
        icon={Languages}
        metric={data ? data.stats.usedReal : undefined}
        metricLabel={data ? "usadas" : undefined}
      />

      <PillToggle
        fullWidth
        options={TABS}
        value={tab}
        onChange={setTab}
        aria-label="Secciones de inglés"
      />

      {!data ? (
        failed ? (
          <Card className="p-4 text-[14px] text-muted-foreground">
            No pude cargar tus palabras. Probá de nuevo en un rato.
          </Card>
        ) : (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        )
      ) : (
        <>
          {tab === "today" && (
            <div className="space-y-4">
              <QuickAddWord onAdded={load} />

              <section className="space-y-2">
                <h2 className="px-0.5 text-xs font-semibold uppercase tracking-[0.04em] text-muted-foreground">
                  Repaso de hoy
                  {data.due.length > 0 ? ` · ${data.due.length}` : ""}
                </h2>
                <ReviewDeck words={data.due} onChanged={load} />
              </section>

              {data.yesterday.words.length > 0 && (
                <section className="space-y-2">
                  <h2 className="px-0.5 text-xs font-semibold uppercase tracking-[0.04em] text-muted-foreground">
                    Las de ayer · {fmtShortDate(data.yesterday.date)}
                  </h2>
                  <p className="px-0.5 text-[13px] text-muted-foreground">
                    Releelas y armá una frase tuya con cada una.
                  </p>
                  {data.yesterday.words.map((w) => (
                    <Card key={w.id} className="flex items-start gap-2.5 p-3">
                      <button
                        type="button"
                        onClick={() => setSelected(w)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div lang="en" className="text-[16px] font-semibold">
                          {w.term}
                        </div>
                        {w.sourcePhrase && (
                          <div lang="en" className="text-[13px] italic text-muted-foreground">
                            “{w.sourcePhrase}”
                          </div>
                        )}
                        <div className="mt-0.5 text-[13px] text-muted-foreground">
                          {w.example
                            ? `Tu frase: ${w.example}`
                            : "Todavía sin frase tuya: tocá para escribirla"}
                        </div>
                      </button>
                      <AudioButton url={w.audioTermUrl} label={`Escuchar ${w.term}`} />
                    </Card>
                  ))}
                </section>
              )}

              {!data.settings.audioEnabled && (
                <p className="px-0.5 text-[12px] text-muted-foreground">
                  El audio está apagado en el servidor: las palabras se guardan igual.
                </p>
              )}
            </div>
          )}

          {tab === "words" && <WordList onChanged={load} />}

          {tab === "class" && (
            <ClassPrep
              nextClass={data.nextClass}
              personalContext={data.settings.personalContext}
              onChanged={load}
            />
          )}

          {tab === "speak" && (
            <SpeakingChallengeCard
              challenge={data.challenge}
              challengesDone={data.stats.challengesDone}
              onChanged={load}
            />
          )}

          {tab === "stats" && <VocabStatsView stats={data.stats} />}
        </>
      )}

      <WordDialog word={selected} onClose={() => setSelected(null)} onChanged={load} />
    </div>
  );
}
