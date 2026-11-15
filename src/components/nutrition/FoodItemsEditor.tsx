"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { DetectedFood } from "@/types";
import { MEAL_TYPE_OPTIONS } from "@/lib/meal-types";
import { gramsOf, setFoodCalories, setFoodGrams } from "@/lib/food-math";
import { cn } from "@/lib/utils";

/**
 * Input numerico que solo confirma valores validos: mientras el campo esta
 * vacio o a medio tipear no pisa el dato (y al salir vuelve al ultimo valor).
 * text-base evita el zoom de iOS al enfocar.
 */
function NumberField({
  value,
  onCommit,
  label,
  className,
}: {
  value: number;
  onCommit: (n: number) => void;
  label: string;
  className?: string;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={label}
      value={draft}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const text = e.target.value.replace(",", ".");
        setDraft(text);
        const n = parseFloat(text);
        if (Number.isFinite(n) && n > 0) onCommit(n);
      }}
      onBlur={() => setDraft(String(value))}
      className={cn(
        "h-9 w-[4.5rem] rounded-md border bg-background px-2 text-right font-mono text-base tabular-nums focus:outline-none focus:ring-2 focus:ring-ring",
        className
      )}
    />
  );
}

/**
 * Lista editable de los alimentos de una comida. Corregir los gramos (o las
 * kcal, si el alimento no esta en gramos) recalcula sus macros al instante.
 * La usan el alta con IA y la edicion de una comida ya cargada.
 */
export function FoodItemsEditor({
  foods,
  onChange,
}: {
  foods: DetectedFood[];
  onChange: (foods: DetectedFood[]) => void;
}) {
  const update = (i: number, next: DetectedFood) =>
    onChange(foods.map((f, idx) => (idx === i ? next : f)));

  return (
    <ul className="divide-y rounded-lg border">
      {foods.map((food, i) => {
        const grams = gramsOf(food);
        const doubtful = food.confidence > 0 && food.confidence < 0.6;
        return (
          <li key={i} className="flex items-center gap-2 px-3 py-2">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{food.name}</div>
              <div className="truncate text-xs text-muted-foreground">
                {grams !== null ? (
                  <>
                    <span className="font-mono tabular-nums">
                      {Math.round(food.calories)}
                    </span>{" "}
                    kcal
                  </>
                ) : (
                  food.quantity
                )}
                {doubtful && (
                  <span className="ml-1.5 text-amber-600 dark:text-amber-400">
                    · revisá la cantidad
                  </span>
                )}
              </div>
            </div>

            {grams !== null ? (
              <label className="flex items-center gap-1 text-xs text-muted-foreground">
                <NumberField
                  value={grams}
                  label={`Gramos de ${food.name}`}
                  onCommit={(n) => update(i, setFoodGrams(food, n))}
                />
                g
              </label>
            ) : (
              <label className="flex items-center gap-1 text-xs text-muted-foreground">
                <NumberField
                  value={Math.round(food.calories)}
                  label={`Calorías de ${food.name}`}
                  onCommit={(n) => update(i, setFoodCalories(food, n))}
                />
                kcal
              </label>
            )}

            <button
              type="button"
              aria-label={`Quitar ${food.name}`}
              onClick={() => onChange(foods.filter((_, idx) => idx !== i))}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Chips de tipo de comida (mismo estilo que el armador de plato). */
export function MealTypeChips({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex gap-1.5 overflow-x-auto" role="radiogroup" aria-label="Tipo de comida">
      {MEAL_TYPE_OPTIONS.map((t) => (
        <button
          key={t.value}
          type="button"
          role="radio"
          aria-checked={value === t.value}
          onClick={() => onChange(t.value)}
          className={cn(
            "whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
            value === t.value
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-muted-foreground hover:bg-muted/80"
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Cabecera de totales: kcal grandes + macros. */
export function MealTotals({
  totalCalories,
  protein,
  carbs,
  fat,
}: {
  totalCalories: number;
  protein: number;
  carbs: number;
  fat: number;
}) {
  return (
    <div className="flex items-end justify-between rounded-lg bg-muted/50 px-4 py-3">
      <div className="font-mono text-3xl font-bold tabular-nums leading-none">
        {Math.round(totalCalories)}
        <span className="ml-1 text-sm font-normal text-muted-foreground">
          kcal
        </span>
      </div>
      <div className="font-mono text-sm tabular-nums text-muted-foreground">
        P {Math.round(protein)}g · HC {Math.round(carbs)}g · G {Math.round(fat)}g
      </div>
    </div>
  );
}
