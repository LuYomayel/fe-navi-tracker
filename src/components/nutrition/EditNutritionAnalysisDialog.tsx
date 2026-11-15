"use client";

import React, { useState, useEffect } from "react";
import { ChevronDown, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DetectedFood, NutritionAnalysis, Macronutrients } from "@/types";
import { useNaviTrackerStore } from "@/store";
import { sumFoods } from "@/lib/food-math";
import { cn } from "@/lib/utils";
import { FoodItemsEditor, MealTotals, MealTypeChips } from "./FoodItemsEditor";

interface EditNutritionAnalysisDialogProps {
  isOpen: boolean;
  onClose: () => void;
  analysis: NutritionAnalysis | null;
  onAnalysisUpdated: () => void;
}

const MACRO_FIELDS: { key: keyof Macronutrients; label: string }[] = [
  { key: "protein", label: "Proteína (g)" },
  { key: "carbs", label: "Carbohidratos (g)" },
  { key: "fat", label: "Grasas (g)" },
  { key: "fiber", label: "Fibra (g)" },
  { key: "sugar", label: "Azúcares (g)" },
  { key: "sodium", label: "Sodio (mg)" },
];

/**
 * Editar una comida ya cargada. Si tiene alimentos, se corrigen sus gramos
 * (o se quitan) y los totales se recalculan solos. Los totales a mano quedan
 * como opción aparte, y son el único camino para comidas sin alimentos.
 */
export function EditNutritionAnalysisDialog({
  isOpen,
  onClose,
  analysis,
  onAnalysisUpdated,
}: EditNutritionAnalysisDialogProps) {
  const [editable, setEditable] = useState<NutritionAnalysis | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showManual, setShowManual] = useState(false);

  const { updateNutritionAnalysis } = useNaviTrackerStore();

  useEffect(() => {
    if (analysis && isOpen) {
      setEditable({ ...analysis });
      // Sin alimentos no hay nada que recalcular: se editan los totales.
      setShowManual(!analysis.foods?.length);
    } else {
      setEditable(null);
    }
  }, [analysis, isOpen]);

  if (!editable) {
    return null;
  }

  const foods = editable.foods ?? [];
  const patch = (changes: Partial<NutritionAnalysis>) =>
    setEditable((prev) => (prev ? { ...prev, ...changes } : null));

  // Cambiar un alimento manda sobre los totales: se recalculan desde la lista.
  const handleFoodsChange = (next: DetectedFood[]) =>
    patch({ foods: next, ...sumFoods(next) });

  const handleSave = async () => {
    setIsLoading(true);
    try {
      // UNA sola llamada: la acción del store pega a la API con el análisis
      // completo (incluidos foods) y refresca el estado local.
      await updateNutritionAnalysis(editable.id, {
        ...editable,
        updatedAt: new Date(),
      });
      onAnalysisUpdated();
      onClose();
    } catch (error) {
      // El toast de error ya lo muestra el store; acá solo evitamos cerrar
      // el diálogo para no perder lo que el usuario venía editando.
      console.error("Error actualizando comida:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setEditable(null);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-2xl sm:max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Edit className="h-5 w-5" />
            Editar comida
            <span className="text-sm font-normal text-muted-foreground">
              {/* date es YYYY-MM-DD: se arma a mano para no correrla de día por UTC */}
              {editable.date.split("-").reverse().join("/")}
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <MealTotals
            totalCalories={editable.totalCalories}
            protein={editable.macronutrients.protein}
            carbs={editable.macronutrients.carbs}
            fat={editable.macronutrients.fat}
          />

          <MealTypeChips
            value={editable.mealType}
            onChange={(mealType) => patch({ mealType })}
          />

          {foods.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                Corregí los gramos o quitá lo que no comiste: los totales se
                actualizan solos.
              </p>
              <FoodItemsEditor foods={foods} onChange={handleFoodsChange} />
            </div>
          )}

          <div className="rounded-lg border">
            <button
              type="button"
              onClick={() => setShowManual((v) => !v)}
              aria-expanded={showManual}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm font-medium"
            >
              Editar totales a mano
              <ChevronDown
                className={cn(
                  "h-4 w-4 text-muted-foreground transition-transform",
                  showManual && "rotate-180"
                )}
              />
            </button>
            {showManual && (
              <div className="space-y-3 border-t p-3">
                {foods.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Si después cambiás un alimento de la lista, los totales se
                    vuelven a calcular.
                  </p>
                )}
                <div>
                  <Label htmlFor="totalCalories">Calorías totales</Label>
                  <Input
                    id="totalCalories"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    className="text-base"
                    value={editable.totalCalories}
                    onChange={(e) =>
                      patch({ totalCalories: parseInt(e.target.value) || 0 })
                    }
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {MACRO_FIELDS.map(({ key, label }) => (
                    <div key={key}>
                      <Label htmlFor={key}>{label}</Label>
                      <Input
                        id={key}
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.1"
                        className="text-base"
                        value={editable.macronutrients[key]}
                        onChange={(e) =>
                          patch({
                            macronutrients: {
                              ...editable.macronutrients,
                              [key]: parseFloat(e.target.value) || 0,
                            },
                          })
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-2 pt-4">
          <Button
            variant="outline"
            onClick={handleClose}
            className="flex-1"
            disabled={isLoading}
          >
            Cancelar
          </Button>
          <Button onClick={handleSave} className="flex-1" disabled={isLoading}>
            {isLoading ? "Guardando…" : "Guardar cambios"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
