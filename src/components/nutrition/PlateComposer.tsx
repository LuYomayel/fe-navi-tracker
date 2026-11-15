"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api-client";
import { toast } from "@/lib/toast-helper";
import { getDateKey } from "@/lib/utils";
import type { MealType, PlateComponent, SavedMeal } from "@/types";
import { ArrowLeft, Check, Loader2, Plus, Search, Sparkles, X } from "lucide-react";
import { MEAL_TYPE_LABELS } from "@/lib/meal-types";
import { cn } from "@/lib/utils";

/**
 * EL flujo de registrar comida: el plato redondo. Todo lo que elegís va al
 * plato y NADA se registra hasta tocar el único botón de abajo.
 *  - Cada zona muestra QUÉ tiene (nombre + kcal), no un contador.
 *  - El centro del plato muestra el total en vivo.
 *  - Tocar una zona abre su selector a pantalla completa (dentro del diálogo).
 *  - "Lo de siempre": tus guardadas, un toque las pone o las saca del plato.
 *  - "En tu plato": la lista explícita de lo que se va a registrar.
 */

const ZONES: {
  key: PlateComponent;
  label: string;
  emoji: string;
  colorVar: string;
}[] = [
  { key: "protein", label: "Proteína", emoji: "🥩", colorVar: "--chart-1" },
  { key: "carb", label: "Carbos", emoji: "🍚", colorVar: "--chart-4" },
  { key: "veggie", label: "Verduras", emoji: "🥗", colorVar: "--chart-2" },
];

const SIDES: { key: PlateComponent; label: string; emoji: string }[] = [
  { key: "drink", label: "Bebida", emoji: "☕" },
  { key: "fruit", label: "Fruta", emoji: "🍌" },
];

const COMPONENT_LABELS: Record<string, string> = {
  protein: "Proteína",
  carb: "Carbohidrato",
  veggie: "Verdura / Ensalada",
  drink: "Bebida",
  fruit: "Fruta",
  other: "Otro",
};

const MEAL_TYPES = [
  { value: "breakfast", label: "Desayuno" },
  { value: "lunch", label: "Almuerzo" },
  { value: "merienda", label: "Merienda" },
  { value: "dinner", label: "Cena" },
];

// Sectores del plato: 3 porciones de 120° (arranca arriba)
const sectorPath = (index: number, cx = 100, cy = 100, r = 92) => {
  const start = ((index * 120 - 90) * Math.PI) / 180;
  const end = (((index + 1) * 120 - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(start);
  const y1 = cy + r * Math.sin(start);
  const x2 = cx + r * Math.cos(end);
  const y2 = cy + r * Math.sin(end);
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`;
};

const sectorCenter = (index: number, cx = 100, cy = 100, r = 55) => {
  const mid = ((index * 120 + 60 - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(mid), y: cy + r * Math.sin(mid) };
};

export function PlateComposer({
  selectedDate,
  onLogged,
  composeMode = false,
  onCompose,
  initialMealType,
  mealType: controlledMealType,
  onPickerOpenChange,
}: {
  selectedDate?: Date;
  onLogged?: () => void;
  /** true = armar el plato SIN registrar: devuelve los componentes por onCompose (ej: meal prep) */
  composeMode?: boolean;
  onCompose?: (
    meals: SavedMeal[],
    totals: { kcal: number; protein: number; carbs: number; fat: number }
  ) => void;
  initialMealType?: string;
  /** Tipo de comida manejado por el padre: oculta los chips propios. */
  mealType?: string;
  /** Avisa cuando se abre/cierra el selector de una zona (el padre oculta lo demás). */
  onPickerOpenChange?: (open: boolean) => void;
}) {
  const [meals, setMeals] = useState<SavedMeal[]>([]);
  const [selected, setSelected] = useState<Record<string, SavedMeal[]>>({});
  const [pickerZone, setPickerZone] = useState<PlateComponent | null>(null);
  const [search, setSearch] = useState("");
  const [ownMealType, setMealType] = useState("lunch");
  const controlled = controlledMealType !== undefined;
  const mealType = controlledMealType ?? ownMealType;
  const [logging, setLogging] = useState(false);
  const [newText, setNewText] = useState("");
  const [showAllSaved, setShowAllSaved] = useState(false);
  // Componentes nuevos analizándose con IA: una request por componente, en
  // paralelo (podés seguir cargando otras zonas mientras tanto). Al resolver,
  // cada uno se guarda como comida individual y entra al plato.
  const [pending, setPending] = useState<
    { tempId: string; name: string; zone: PlateComponent }[]
  >([]);

  const analyzeNewComponent = (text: string, zone: PlateComponent) => {
    const name = text.trim();
    if (!name) return;
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setPending((prev) => [...prev, { tempId, name, zone }]);
    setNewText("");
    setPickerZone(null);

    // Fire-and-track: la request corre sola; mientras, se pueden cargar más zonas
    (async () => {
      try {
        const res = await api.analyzeFood.analyzeManualFood({
          ingredients: name,
          servings: 1,
          mealType: mealType as MealType,
        });
        const data = res.data as {
          foods: SavedMeal["foods"];
          totalCalories: number;
          macronutrients: SavedMeal["macronutrients"];
        };
        const created = await api.savedMeals.create({
          name,
          mealType,
          component: zone,
          foods: data.foods || [],
          totalCalories: Math.round(data.totalCalories || 0),
          macronutrients: data.macronutrients || {
            protein: 0,
            carbs: 0,
            fat: 0,
          },
        } as Omit<SavedMeal, "id" | "userId" | "timesUsed" | "lastUsedAt" | "createdAt" | "updatedAt">);
        const meal = created.data as SavedMeal;
        setMeals((prev) => [meal, ...prev]);
        setSelected((prev) => ({
          ...prev,
          [zone]: [...(prev[zone] || []), meal],
        }));
        toast.success(
          `"${name}": ${meal.totalCalories} kcal`,
          "Ya está en el plato y quedó guardada para la próxima"
        );
      } catch (error) {
        console.error("Error analizando componente nuevo:", error);
        toast.error("Error", `No se pudo analizar "${name}". Probá de nuevo.`);
      } finally {
        setPending((prev) => prev.filter((p) => p.tempId !== tempId));
      }
    })();
  };

  useEffect(() => {
    if (initialMealType) {
      setMealType(initialMealType);
    } else {
      const hour = new Date().getHours();
      setMealType(
        hour < 11
          ? "breakfast"
          : hour < 15
          ? "lunch"
          : hour < 19
          ? "merienda"
          : "dinner"
      );
    }
    api.savedMeals
      .getAll()
      .then((res) => setMeals((res.data as SavedMeal[]) || []))
      .catch(() => toast.error("Error", "No se pudieron cargar tus comidas"));
  }, []);

  const allSelected = useMemo(() => Object.values(selected).flat(), [selected]);

  const totals = useMemo(
    () =>
      allSelected.reduce(
        (acc, m) => ({
          kcal: acc.kcal + (m.totalCalories || 0),
          protein: acc.protein + (m.macronutrients?.protein || 0),
          carbs: acc.carbs + (m.macronutrients?.carbs || 0),
          fat: acc.fat + (m.macronutrients?.fat || 0),
        }),
        { kcal: 0, protein: 0, carbs: 0, fat: 0 }
      ),
    [allSelected]
  );

  // Lo de siempre: TODAS las guardadas, las más usadas primero.
  const savedByUse = useMemo(
    () => [...meals].sort((a, b) => (b.timesUsed || 0) - (a.timesUsed || 0)),
    [meals]
  );
  const selectedIds = useMemo(
    () => new Set(allSelected.map((m) => m.id)),
    [allSelected]
  );

  useEffect(() => {
    onPickerOpenChange?.(pickerZone !== null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickerZone]);

  const pickerMeals = useMemo(() => {
    if (!pickerZone) return { matching: [], unclassified: [], others: [] };
    const q = search.trim().toLowerCase();
    const bySearch = (m: SavedMeal) => !q || m.name.toLowerCase().includes(q);
    const chosen = new Set(allSelected.map((m) => m.id));
    const avail = meals.filter((m) => !chosen.has(m.id) && bySearch(m));
    return {
      matching: avail.filter((m) => m.component === pickerZone),
      unclassified: avail.filter((m) => !m.component),
      others:
        pickerZone === "other"
          ? []
          : avail.filter((m) => m.component === "other"),
    };
  }, [pickerZone, meals, search, allSelected]);

  const addToZone = async (meal: SavedMeal, zone: PlateComponent) => {
    setSelected((prev) => ({ ...prev, [zone]: [...(prev[zone] || []), meal] }));
    setPickerZone(null);
    setSearch("");
    // Auto-clasificación de las que no tenían segmento
    if (!meal.component) {
      try {
        await api.savedMeals.update(meal.id, { component: zone });
        setMeals((prev) =>
          prev.map((m) => (m.id === meal.id ? { ...m, component: zone } : m))
        );
        toast.success(
          "Componente clasificado",
          `"${meal.name}" quedó como ${COMPONENT_LABELS[zone]}`
        );
      } catch {
        // no crítico
      }
    }
  };

  // Un toque pone la guardada en su zona; otro toque la saca.
  const toggleSaved = (meal: SavedMeal) => {
    const zone = (meal.component || "other") as PlateComponent;
    setSelected((prev) => {
      const current = prev[zone] || [];
      return current.some((m) => m.id === meal.id)
        ? { ...prev, [zone]: current.filter((m) => m.id !== meal.id) }
        : { ...prev, [zone]: [...current, meal] };
    });
  };

  const removeFromZone = (mealId: string, zone: string) => {
    setSelected((prev) => ({
      ...prev,
      [zone]: (prev[zone] || []).filter((m) => m.id !== mealId),
    }));
  };

  const handleLog = async () => {
    if (allSelected.length === 0) return;
    // Modo componer: no registra nada, entrega los componentes al padre
    if (composeMode && onCompose) {
      onCompose(allSelected, totals);
      setSelected({});
      return;
    }
    setLogging(true);
    try {
      const res = await api.savedMeals.logPlate({
        componentIds: allSelected.map((m) => m.id),
        mealType,
        date: getDateKey(selectedDate || new Date()),
      });
      if (!res.success) throw new Error("No se pudo registrar");
      // El +15 XP lo otorga el backend al crear la comida.
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("nutrition-log"));
        // El XP ya lo otorgo el backend: pedimos refrescar el contador.
        window.dispatchEvent(new Event("xp-updated"));
      }
      toast.success(
        `Registrado: ${Math.round(totals.kcal)} kcal · +15 XP`,
        allSelected.map((m) => m.name).join(" + ")
      );
      setSelected({});
      onLogged?.();
    } catch (error) {
      console.error("Error registrando plato:", error);
      toast.error("Error", "No se pudo registrar el plato");
    } finally {
      setLogging(false);
    }
  };

  const zoneItems = (zone: string) => selected[zone] || [];
  const zonePending = (zone: string) => pending.filter((p) => p.zone === zone);
  const zoneKcal = (zone: string) =>
    Math.round(zoneItems(zone).reduce((s, m) => s + (m.totalCalories || 0), 0));
  const zoneEmoji = (zone: string) =>
    ZONES.find((z) => z.key === zone)?.emoji ||
    SIDES.find((x) => x.key === zone)?.emoji ||
    "🍽️";
  const openPicker = (zone: PlateComponent) => {
    setPickerZone(zone);
    setSearch("");
    setNewText("");
  };
  const mealLabel = (
    MEAL_TYPE_LABELS[mealType as MealType] || "comida"
  ).toLowerCase();
  const isEmpty = allSelected.length === 0 && pending.length === 0;

  // ── Selector de una zona: ocupa todo el lugar, con vuelta atrás clara ──
  if (pickerZone) {
    const nothing =
      pickerMeals.matching.length === 0 &&
      pickerMeals.unclassified.length === 0 &&
      pickerMeals.others.length === 0;
    return (
      <div className="space-y-3 text-left">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPickerZone(null)}
            className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Volver al plato"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="text-base font-semibold">
            {zoneEmoji(pickerZone)} {COMPONENT_LABELS[pickerZone]}
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label={`Buscar ${COMPONENT_LABELS[pickerZone].toLowerCase()}`}
            placeholder="Buscar en tus guardadas"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 pl-9 text-base"
          />
        </div>

        <div className="max-h-[42vh] space-y-1 overflow-y-auto">
          {pickerMeals.matching.map((m) => (
            <PickerRow key={m.id} meal={m} onPick={() => addToZone(m, pickerZone)} />
          ))}
          {pickerMeals.unclassified.length > 0 && (
            <>
              <div className="pt-1 text-[11px] font-semibold uppercase text-muted-foreground">
                Sin clasificar (quedan como{" "}
                {COMPONENT_LABELS[pickerZone].toLowerCase()})
              </div>
              {pickerMeals.unclassified.map((m) => (
                <PickerRow key={m.id} meal={m} onPick={() => addToZone(m, pickerZone)} />
              ))}
            </>
          )}
          {pickerMeals.others.length > 0 && (
            <>
              <div className="pt-1 text-[11px] font-semibold uppercase text-muted-foreground">
                Completas / mixtas
              </div>
              {pickerMeals.others.map((m) => (
                <PickerRow key={m.id} meal={m} onPick={() => addToZone(m, pickerZone)} />
              ))}
            </>
          )}
          {nothing && (
            <p className="py-3 text-center text-sm text-muted-foreground">
              No tenés nada guardado acá. Escribilo abajo y la IA lo calcula.
            </p>
          )}
        </div>

        {/* Algo nuevo: la IA saca los macros, va al plato y queda guardado */}
        <form
          className="space-y-1.5 border-t pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            analyzeNewComponent(newText, pickerZone);
          }}
        >
          <div className="text-xs font-semibold text-muted-foreground">
            No está? Escribilo y la IA lo calcula
          </div>
          <div className="flex gap-2">
            <Input
              aria-label="Componente nuevo"
              placeholder="Ej: 120g de fideos caseros"
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              className="h-11 flex-1 text-base"
            />
            <Button type="submit" disabled={!newText.trim()} className="h-11 shrink-0">
              <Sparkles className="mr-1.5 h-4 w-4" />
              Agregar
            </Button>
          </div>
        </form>
      </div>
    );
  }

  const visibleSaved = showAllSaved ? savedByUse : savedByUse.slice(0, 6);

  return (
    <div className="space-y-4 text-left">
      {/* Tipo de comida propio (solo cuando no lo maneja el padre) */}
      {!controlled && !composeMode && (
        <div className="flex gap-1.5 overflow-x-auto">
          {MEAL_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setMealType(t.value)}
              className={cn(
                "whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                mealType === t.value
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {/* El plato: cada zona muestra lo que tiene; el centro, el total */}
      <div className="relative mx-auto aspect-square w-full max-w-[17rem]">
        <svg viewBox="0 0 200 200" className="h-full w-full drop-shadow-sm">
          <circle
            cx="100"
            cy="100"
            r="98"
            fill="hsl(var(--card))"
            stroke="hsl(var(--border))"
            strokeWidth="2"
          />
          {ZONES.map((z, i) => {
            const has = zoneItems(z.key).length > 0;
            return (
              <path
                key={z.key}
                d={sectorPath(i)}
                fill={`hsl(var(${z.colorVar}) / ${has ? 0.38 : 0.1})`}
                stroke="hsl(var(--background))"
                strokeWidth="3"
                className="cursor-pointer outline-none transition-[fill,opacity] duration-300 hover:opacity-80 focus-visible:opacity-80"
                role="button"
                tabIndex={0}
                aria-label={
                  has
                    ? `${z.label}: ${zoneItems(z.key)
                        .map((m) => m.name)
                        .join(", ")}. Tocá para agregar otra`
                    : `Agregar ${z.label.toLowerCase()}`
                }
                onClick={() => openPicker(z.key)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openPicker(z.key);
                  }
                }}
              />
            );
          })}
        </svg>

        {/* Contenido de cada zona (HTML sobre el SVG: permite cortar texto) */}
        {ZONES.map((z, i) => {
          const items = zoneItems(z.key);
          const waiting = zonePending(z.key);
          const c = sectorCenter(i, 100, 100, 60);
          return (
            <div
              key={`c-${z.key}`}
              className="pointer-events-none absolute w-[36%] -translate-x-1/2 -translate-y-1/2 select-none text-center"
              style={{ left: `${c.x / 2}%`, top: `${c.y / 2}%` }}
            >
              {items.length > 0 ? (
                <>
                  <div className="line-clamp-2 text-[11px] font-semibold leading-tight">
                    {items[0].name}
                  </div>
                  <div className="font-mono text-[10px] tabular-nums text-muted-foreground">
                    {items.length > 1 && `+${items.length - 1} · `}
                    {zoneKcal(z.key)} kcal
                  </div>
                </>
              ) : waiting.length > 0 ? (
                <>
                  <Loader2 className="mx-auto h-4 w-4 animate-spin text-primary" />
                  <div className="line-clamp-1 text-[10px] text-muted-foreground">
                    {waiting[0].name}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xl leading-none">{z.emoji}</div>
                  <div className="mt-0.5 text-[11px] font-semibold">{z.label}</div>
                  <div className="text-[10px] text-muted-foreground">+ agregar</div>
                </>
              )}
            </div>
          );
        })}

        {/* Centro: total en vivo */}
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 flex aspect-square w-[23%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border bg-background shadow-sm"
          aria-live="polite"
        >
          <span className="font-mono text-sm font-bold tabular-nums leading-none">
            {Math.round(totals.kcal)}
          </span>
          <span className="text-[9px] leading-tight text-muted-foreground">kcal</span>
        </div>
      </div>

      {/* Bebida y fruta: al costado del plato, con lo que tienen */}
      <div className="grid grid-cols-2 gap-2">
        {SIDES.map((x) => {
          const items = zoneItems(x.key);
          const waiting = zonePending(x.key);
          const has = items.length > 0;
          return (
            <button
              key={x.key}
              type="button"
              onClick={() => openPicker(x.key)}
              aria-label={has ? `${x.label}: ${items[0].name}. Tocá para agregar otra` : `Agregar ${x.label.toLowerCase()}`}
              className={cn(
                "flex min-h-12 items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors",
                has
                  ? "border-success/50 bg-success/10"
                  : "border-dashed bg-muted/30 hover:bg-muted/60"
              )}
            >
              <span className="text-lg leading-none">{x.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold">
                  {has ? items[0].name : waiting.length > 0 ? waiting[0].name : x.label}
                </span>
                <span className="block text-[10px] text-muted-foreground">
                  {has
                    ? `${items.length > 1 ? `+${items.length - 1} · ` : ""}${zoneKcal(x.key)} kcal`
                    : waiting.length > 0
                    ? "Analizando…"
                    : "+ agregar"}
                </span>
              </span>
              {waiting.length > 0 && !has && (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
              )}
            </button>
          );
        })}
      </div>

      {/* Lo de siempre: un toque la pone en el plato, otro la saca */}
      {savedByUse.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-muted-foreground">
            Lo de siempre (va al plato)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {visibleSaved.map((m) => {
              const on = selectedIds.has(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleSaved(m)}
                  className={cn(
                    "flex max-w-full items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                    on
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-transparent bg-secondary/70 hover:bg-secondary"
                  )}
                >
                  {on ? (
                    <Check className="h-3 w-3 shrink-0" />
                  ) : (
                    <Plus className="h-3 w-3 shrink-0 text-muted-foreground" />
                  )}
                  <span className="truncate">{m.name}</span>
                  <span className={cn("shrink-0 font-mono tabular-nums", !on && "text-muted-foreground")}>
                    {Math.round(m.totalCalories)}
                  </span>
                </button>
              );
            })}
            {savedByUse.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllSaved((v) => !v)}
                className="rounded-full px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10"
              >
                {showAllSaved ? "ver menos" : `ver todas (${savedByUse.length})`}
              </button>
            )}
          </div>
        </div>
      )}

      {/* En tu plato: exactamente lo que se va a registrar */}
      {!isEmpty && (
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-muted-foreground">
            En tu plato
          </div>
          <ul className="divide-y rounded-lg border">
            {Object.entries(selected).flatMap(([zone, items]) =>
              items.map((m) => (
                <li key={m.id} className="flex items-center gap-2 px-3 py-1.5">
                  <span className="text-base leading-none">{zoneEmoji(zone)}</span>
                  <span className="min-w-0 flex-1 truncate text-sm">{m.name}</span>
                  <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                    {Math.round(m.totalCalories)} kcal
                  </span>
                  <button
                    type="button"
                    onClick={() => removeFromZone(m.id, zone)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label={`Quitar ${m.name}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))
            )}
            {pending.map((p) => (
              <li key={p.tempId} className="flex items-center gap-2 px-3 py-2.5 text-primary">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
                <span className="shrink-0 text-xs">Analizando…</span>
              </li>
            ))}
          </ul>
          <div className="text-right font-mono text-xs tabular-nums text-muted-foreground">
            P {Math.round(totals.protein)}g · HC {Math.round(totals.carbs)}g · G{" "}
            {Math.round(totals.fat)}g
          </div>
        </div>
      )}

      {/* Un solo botón registra. Hasta tocarlo no se guarda nada. */}
      {isEmpty ? (
        <p className="text-center text-xs text-muted-foreground">
          Tocá una zona del plato o algo de siempre. No se registra nada hasta
          que confirmes.
        </p>
      ) : (
        // Pegado abajo: el botón que registra siempre está a la vista.
        <div className="sticky bottom-0 z-10 -mx-1 bg-card px-1 pb-1 pt-2 sm:-bottom-6 sm:pb-7">
        <Button
          size="xl"
          className="w-full shadow-lg"
          disabled={allSelected.length === 0 || logging || pending.length > 0}
          onClick={handleLog}
        >
          {pending.length > 0
            ? "Esperando el análisis…"
            : logging
            ? "Registrando…"
            : composeMode
            ? `Poner en la comida · ${Math.round(totals.kcal)} kcal`
            : `Registrar ${mealLabel} · ${Math.round(totals.kcal)} kcal`}
        </Button>
        </div>
      )}
    </div>
  );
}

function PickerRow({ meal, onPick }: { meal: SavedMeal; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      className="flex min-h-11 w-full items-center justify-between rounded-md bg-card px-3 py-2.5 text-left transition-colors hover:bg-accent"
    >
      <span className="min-w-0 flex-1 truncate text-sm font-medium">
        {meal.name}
      </span>
      <span className="ml-2 shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
        {Math.round(meal.totalCalories)} kcal
      </span>
    </button>
  );
}
