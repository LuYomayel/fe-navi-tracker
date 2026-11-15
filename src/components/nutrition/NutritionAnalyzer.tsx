"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  BarChart3,
  Bookmark,
  Camera,
  Loader2,
  PenLine,
  Plus,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { isNative } from "@/lib/native/platform";
import { pickPhoto } from "@/lib/native/camera";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  MealType,
  DetectedFood,
  FoodAnalysisResponse,
  NutritionAnalysis,
  SavedMeal,
} from "@/types";

import { api } from "@/lib/api-client";
import { getDateKey } from "@/lib/utils";
import {
  buildCorrectionContext,
  mealTypeForHour,
  scaleFood,
  sumFoods,
} from "@/lib/food-math";
import { resizeDataUrl } from "@/lib/image-resize";
import { PlateComposer } from "./PlateComposer";
import { FoodItemsEditor, MealTotals, MealTypeChips } from "./FoodItemsEditor";
import { toast } from "@/lib/toast-helper";

// Normaliza texto para búsqueda sin acentos ni mayúsculas ("cafe" == "Café").
const normalizeText = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

interface FoodAnalyzerProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDate: Date;
  onAnalysisSaved?: () => void;
}

/**
 * home      → armar plato / repetir guardada / comida nueva (foto o texto)
 * compose   → la foto o la descripción + tipo de comida
 * analyzing → esperando a la IA
 * review    → UNA pantalla: alimentos con gramos editables, totales en vivo,
 *             corregir con IA, agregar alimento y guardar
 */
type Step = "home" | "compose" | "analyzing" | "review";
type Mode = "photo" | "text";

const PORTIONS = [
  { label: "Media porción", factor: 0.5 },
  { label: "Porción y media", factor: 1.5 },
  { label: "Doble", factor: 2 },
];

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message && !error.message.startsWith("HTTP")
    ? error.message
    : fallback;

export function FoodAnalyzer({
  isOpen,
  onClose,
  selectedDate,
  onAnalysisSaved,
}: FoodAnalyzerProps) {
  const [step, setStep] = useState<Step>("home");
  const [mode, setMode] = useState<Mode>("photo");
  const [image, setImage] = useState("");
  const [description, setDescription] = useState("");
  const [contextText, setContextText] = useState("");
  const [mealType, setMealType] = useState<string>(MealType.LUNCH);

  // Resultado de la IA, ya editable
  const [foods, setFoods] = useState<DetectedFood[]>([]);
  const [originalFoods, setOriginalFoods] = useState<DetectedFood[]>([]);
  const [assumptions, setAssumptions] = useState<string[]>([]);
  const [confidence, setConfidence] = useState(0);
  const [aiCostUsd, setAiCostUsd] = useState(0);

  const [correction, setCorrection] = useState("");
  const [correcting, setCorrecting] = useState(false);
  const [extraFood, setExtraFood] = useState("");
  const [addingFood, setAddingFood] = useState(false);
  const [saving, setSaving] = useState(false);

  // Saved meals
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [savedQuery, setSavedQuery] = useState("");

  // Más usadas primero (la comida que consumís siempre queda arriba),
  // con lastUsedAt como desempate. Se muestran TODAS.
  const orderedSavedMeals = useMemo(
    () =>
      [...savedMeals].sort(
        (a, b) =>
          (b.timesUsed ?? 0) - (a.timesUsed ?? 0) ||
          new Date(b.lastUsedAt ?? 0).getTime() -
            new Date(a.lastUsedAt ?? 0).getTime()
      ),
    [savedMeals]
  );
  const filteredSavedMeals = useMemo(() => {
    const q = normalizeText(savedQuery);
    if (!q) return orderedSavedMeals;
    return orderedSavedMeals.filter((m) => normalizeText(m.name).includes(q));
  }, [orderedSavedMeals, savedQuery]);

  const totals = useMemo(() => sumFoods(foods), [foods]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Al abrir: comidas guardadas + tipo de comida según la hora.
  React.useEffect(() => {
    if (isOpen) {
      loadSavedMeals();
      setMealType(mealTypeForHour(new Date().getHours()));
    }
  }, [isOpen]);

  const loadSavedMeals = async () => {
    try {
      const response = await api.savedMeals.getAll();
      if (response.success) {
        setSavedMeals(response.data as SavedMeal[]);
      }
    } catch (error) {
      console.error("Error loading saved meals:", error);
    }
  };

  const notifyLogged = () => {
    // El +15 XP lo otorga el backend al crear la comida.
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("nutrition-log"));
      window.dispatchEvent(new Event("xp-updated"));
    }
  };

  const handleReset = () => {
    setStep("home");
    setMode("photo");
    setImage("");
    setDescription("");
    setContextText("");
    setFoods([]);
    setOriginalFoods([]);
    setAssumptions([]);
    setConfidence(0);
    setAiCostUsd(0);
    setCorrection("");
    setExtraFood("");
    setSaveAsTemplate(false);
    setTemplateName("");
    setSavedQuery("");
  };

  const finish = () => {
    handleReset();
    onClose();
    onAnalysisSaved?.();
  };

  const handleQuickAddSavedMeal = async (meal: SavedMeal) => {
    try {
      const data: NutritionAnalysis = {
        id: "default",
        userId: "default",
        date: getDateKey(selectedDate),
        mealType: meal.mealType,
        foods: meal.foods,
        totalCalories: meal.totalCalories,
        macronutrients: meal.macronutrients,
        aiConfidence: 1.0,
        savedMealId: meal.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const apiResponse = await api.nutrition.createAnalysis(data);
      if (!apiResponse.success) {
        throw Error(apiResponse.message || "Error al guardar");
      }

      await api.savedMeals.use(meal.id);
      notifyLogged();
      toast.success(`${meal.name} agregada correctamente`);
      finish();
    } catch (error) {
      console.error("Error adding saved meal:", error);
      toast.error("Error", errorMessage(error, "No se pudo agregar la comida"));
    }
  };

  // ── Foto ────────────────────────────────────────────────────────────
  const acceptPhoto = async (dataUrl: string) => {
    // Achicar antes de subir: una foto de celular pesa varios MB.
    setImage(await resizeDataUrl(dataUrl));
    setMode("photo");
    setStep("compose");
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // permite volver a elegir la misma foto
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => acceptPhoto(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const openCamera = async () => {
    if (isNative()) {
      const dataUrl = await pickPhoto("camera");
      if (dataUrl) await acceptPhoto(dataUrl);
      return;
    }
    cameraInputRef.current?.click();
  };

  const openGallery = async () => {
    if (isNative()) {
      const dataUrl = await pickPhoto("photos");
      if (dataUrl) await acceptPhoto(dataUrl);
      return;
    }
    fileInputRef.current?.click();
  };

  // ── IA ──────────────────────────────────────────────────────────────
  const requestAnalysis = async (
    context?: string
  ): Promise<FoodAnalysisResponse> => {
    const ctx = context?.trim();
    const response =
      mode === "photo"
        ? await api.analyzeFood.analyzeImage({
            image,
            mealType: mealType as MealType,
            ...(ctx && { context: ctx }),
          })
        : await api.analyzeFood.analyzeManualFood({
            ingredients: description,
            servings: 1,
            mealType: mealType as MealType,
            ...(ctx && { context: ctx }),
          });
    const data = response.data as FoodAnalysisResponse | undefined;
    if (!data?.foods?.length) {
      throw new Error("No pude identificar comida. Probá de nuevo.");
    }
    return data;
  };

  const applyAnalysis = (data: FoodAnalysisResponse) => {
    setFoods(data.foods);
    setOriginalFoods(data.foods);
    setAssumptions(data.assumptions ?? []);
    setConfidence(data.confidence ?? 0);
    setAiCostUsd((prev) => prev + (data.aiCostUsd ?? 0));
  };

  const handleAnalyze = async () => {
    if (mode === "photo" ? !image : !description.trim()) {
      toast.error("Falta la comida", "Contame qué comiste");
      return;
    }
    setStep("analyzing");
    try {
      applyAnalysis(await requestAnalysis(contextText));
      setStep("review");
    } catch (error) {
      console.error("Error analizando comida:", error);
      toast.error(
        "No se pudo analizar",
        errorMessage(error, "Probá de nuevo en un momento.")
      );
      setStep("compose");
    }
  };

  // "Era el doble de arroz", "sin aceite": la IA rehace solo lo corregido.
  const handleCorrect = async () => {
    if (!correction.trim() || correcting) return;
    setCorrecting(true);
    try {
      const context = buildCorrectionContext(foods, correction, contextText);
      applyAnalysis(await requestAnalysis(context));
      setContextText(context);
      setCorrection("");
    } catch (error) {
      toast.error(
        "No se pudo corregir",
        errorMessage(error, "Probá de nuevo en un momento.")
      );
    } finally {
      setCorrecting(false);
    }
  };

  // Algo que la IA no vio o que te olvidaste: se analiza solo eso y se suma.
  const handleAddFood = async () => {
    if (!extraFood.trim() || addingFood) return;
    setAddingFood(true);
    try {
      const response = await api.analyzeFood.analyzeManualFood({
        ingredients: extraFood.trim(),
        servings: 1,
        mealType: mealType as MealType,
      });
      const data = response.data as FoodAnalysisResponse | undefined;
      if (!data?.foods?.length) throw new Error("No reconocí ese alimento.");
      setFoods((prev) => [...prev, ...data.foods]);
      setAiCostUsd((prev) => prev + (data.aiCostUsd ?? 0));
      setExtraFood("");
    } catch (error) {
      toast.error(
        "No se pudo agregar",
        errorMessage(error, "Probá de nuevo en un momento.")
      );
    } finally {
      setAddingFood(false);
    }
  };

  const handleSave = async () => {
    if (!foods.length || saving) return;
    setSaving(true);
    try {
      const data: NutritionAnalysis = {
        id: "default",
        userId: "default",
        date: getDateKey(selectedDate),
        mealType,
        foods,
        totalCalories: totals.totalCalories,
        macronutrients: totals.macronutrients,
        imageUrl: "", // No guardamos la imagen para evitar QuotaExceededError
        aiConfidence: confidence,
        // Lo que escribiste queda guardado junto a la comida.
        context:
          [mode === "text" ? description.trim() : "", contextText.trim()]
            .filter(Boolean)
            .join("\n\n") || undefined,
        aiCostUsd: aiCostUsd || undefined,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const apiResponse = await api.nutrition.createAnalysis(data);
      if (!apiResponse.success) {
        throw Error(apiResponse.message || "Error al guardar");
      }

      if (saveAsTemplate && templateName.trim()) {
        try {
          await api.savedMeals.create({
            name: templateName.trim(),
            mealType: mealType as MealType,
            foods,
            totalCalories: totals.totalCalories,
            macronutrients: totals.macronutrients,
          });
          toast.success("Comida guardada para repetirla");
        } catch (err) {
          console.error("Error saving meal template:", err);
        }
      }

      notifyLogged();
      finish();
    } catch (error) {
      console.error("Error guardando comida:", error);
      toast.error("Error", errorMessage(error, "No se pudo guardar la comida"));
    } finally {
      setSaving(false);
    }
  };

  const busy = correcting || addingFood || saving;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl sm:max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Registrar comida · {selectedDate.toLocaleDateString("es-ES")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {step === "home" && (
            <div className="space-y-5 text-center">
              {/* EL flujo principal: armar el plato con tus componentes
                  guardados (proteína + carbo + verdura + bebida/fruta) y
                  registrarlo todo junto de una. */}
              <PlateComposer selectedDate={selectedDate} onLogged={finish} />

              {/* Repetir algo ya cargado: 1 tap y queda registrado. Es el
                  camino más corto y por eso va antes del alta de comida nueva. */}
              {savedMeals.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <div className="h-px flex-1 bg-border" />
                    <span className="text-xs text-muted-foreground">
                      o repetí una que ya cargaste
                    </span>
                    <div className="h-px flex-1 bg-border" />
                  </div>

                  {savedMeals.length > 6 && (
                    <Input
                      value={savedQuery}
                      onChange={(e) => setSavedQuery(e.target.value)}
                      placeholder="Buscar comida guardada…"
                      className="h-9"
                    />
                  )}

                  <div className="max-h-52 space-y-1.5 overflow-y-auto text-left">
                    {filteredSavedMeals.map((meal) => (
                      <button
                        key={meal.id}
                        onClick={() => handleQuickAddSavedMeal(meal)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors hover:bg-muted/60 active:scale-[0.99]"
                      >
                        <span className="min-w-0 flex-1 truncate text-sm">
                          {meal.name}
                        </span>
                        <span className="whitespace-nowrap text-xs text-muted-foreground">
                          {Math.round(meal.totalCalories)} kcal
                        </span>
                      </button>
                    ))}
                    {filteredSavedMeals.length === 0 && (
                      <p className="py-2 text-center text-xs text-muted-foreground">
                        No hay comidas con ese nombre
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                {savedMeals.length > 0 && (
                  <div className="flex items-center gap-3">
                    <div className="h-px flex-1 bg-border" />
                    <span className="text-xs text-muted-foreground">
                      Comida nueva?
                    </span>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                )}
                {/* Un tap abre la cámara: sin pantalla intermedia. */}
                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    onClick={openCamera}
                    className="flex h-auto w-full flex-col items-center gap-1.5 whitespace-normal p-4"
                    variant="outline"
                  >
                    <Camera className="h-6 w-6" />
                    <div className="font-medium">Sacarle foto</div>
                    <div className="text-xs font-normal text-muted-foreground">
                      Plato, receta o etiqueta
                    </div>
                  </Button>

                  <Button
                    onClick={() => {
                      setMode("text");
                      setStep("compose");
                    }}
                    className="flex h-auto w-full flex-col items-center gap-1.5 whitespace-normal p-4"
                    variant="outline"
                  >
                    <PenLine className="h-6 w-6" />
                    <div className="font-medium">Describirla</div>
                    <div className="text-xs font-normal text-muted-foreground">
                      La IA calcula los macros
                    </div>
                  </Button>
                </div>
                <button
                  type="button"
                  onClick={openGallery}
                  className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
                >
                  o elegí una foto de la galería
                </button>
              </div>
            </div>
          )}

          {step === "compose" && (
            <div className="space-y-4">
              {mode === "photo" ? (
                <>
                  <img
                    src={image}
                    alt="Foto de la comida"
                    className="mx-auto max-h-64 w-full rounded-lg border object-cover"
                  />
                  <div>
                    <Textarea
                      aria-label="Aclaraciones para la IA"
                      placeholder="Algo que no se vea en la foto? Ej: son 2 huevos, al horno sin aceite, comí la mitad"
                      value={contextText}
                      onChange={(e) => setContextText(e.target.value)}
                      rows={2}
                      className="resize-none text-base"
                    />
                    <p className="mt-1 text-xs text-muted-foreground">
                      Opcional. Lo que escribas manda sobre lo que se ve.
                    </p>
                  </div>
                </>
              ) : (
                <div>
                  <Textarea
                    aria-label="Qué comiste"
                    autoFocus
                    placeholder="Qué comiste? Ej: milanesa con puré y una coca"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={4}
                    className="resize-none text-base"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Si sabés cantidades o cómo se cocinó, ponelo: la IA lo
                    respeta. Si no, estima una porción normal y después la
                    corregís.
                  </p>
                </div>
              )}

              <MealTypeChips value={mealType} onChange={setMealType} />

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={handleReset}
                  className="flex-1"
                >
                  Volver
                </Button>
                <Button onClick={handleAnalyze} className="flex-1">
                  <Sparkles className="mr-2 h-4 w-4" />
                  Analizar
                </Button>
              </div>
            </div>
          )}

          {step === "analyzing" && (
            <div className="space-y-4 py-10 text-center">
              <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
              <div>
                <h3 className="font-medium">Analizando tu comida…</h3>
                <p className="text-sm text-muted-foreground">
                  Tarda unos 10 segundos.
                </p>
              </div>
            </div>
          )}

          {step === "review" && (
            <div className="space-y-4">
              <MealTotals
                totalCalories={totals.totalCalories}
                protein={totals.macronutrients.protein}
                carbs={totals.macronutrients.carbs}
                fat={totals.macronutrients.fat}
              />

              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Corregí los gramos de lo que no coincida: los totales se
                  actualizan solos.
                </p>
                {foods.length > 0 ? (
                  <FoodItemsEditor foods={foods} onChange={setFoods} />
                ) : (
                  <p className="rounded-lg border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">
                    Quitaste todos los alimentos. Agregá uno abajo.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  {PORTIONS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() =>
                        setFoods((prev) =>
                          prev.map((f) => scaleFood(f, p.factor))
                        )
                      }
                      className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted"
                    >
                      {p.label}
                    </button>
                  ))}
                  {foods !== originalFoods && (
                    <button
                      type="button"
                      onClick={() => setFoods(originalFoods)}
                      className="px-1 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
                    >
                      Deshacer cambios
                    </button>
                  )}
                </div>
              </div>

              {/* Agregar algo que faltó */}
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAddFood();
                }}
              >
                <Input
                  aria-label="Agregar un alimento"
                  value={extraFood}
                  onChange={(e) => setExtraFood(e.target.value)}
                  placeholder="Faltó algo? Ej: 1 banana"
                  className="h-10 text-base"
                  disabled={busy}
                />
                <Button
                  type="submit"
                  variant="outline"
                  disabled={busy || !extraFood.trim()}
                  aria-label="Agregar alimento"
                  className="shrink-0"
                >
                  {addingFood ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  <span className="ml-1.5 hidden sm:inline">Agregar</span>
                </Button>
              </form>

              {/* Lo que supuso la IA + corregirla en palabras */}
              <div className="space-y-2 rounded-lg bg-muted/50 p-3">
                {assumptions.length > 0 && (
                  <div>
                    <div className="text-xs font-medium">La IA supuso:</div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
                      {assumptions.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleCorrect();
                  }}
                >
                  <Input
                    aria-label="Corregir el análisis"
                    value={correction}
                    onChange={(e) => setCorrection(e.target.value)}
                    placeholder="Algo está mal? Ej: fue al horno"
                    className="h-10 bg-background text-base"
                    disabled={busy}
                  />
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={busy || !correction.trim()}
                    aria-label="Corregir con IA"
                    className="shrink-0"
                  >
                    {correcting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    <span className="ml-1.5 hidden sm:inline">Corregir</span>
                  </Button>
                </form>
              </div>

              <MealTypeChips value={mealType} onChange={setMealType} />

              <div>
                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={saveAsTemplate}
                    onChange={(e) => setSaveAsTemplate(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  <Bookmark className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">
                    Guardarla para repetirla con un tap
                  </span>
                </label>
                {saveAsTemplate && (
                  <Input
                    aria-label="Nombre de la comida guardada"
                    placeholder="Nombre (ej: Desayuno clásico)"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    className="mt-2 h-10 text-base"
                  />
                )}
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={handleReset}
                  className="flex-1"
                  disabled={busy}
                >
                  Descartar
                </Button>
                <Button
                  onClick={handleSave}
                  className="flex-1"
                  disabled={busy || foods.length === 0}
                >
                  {saving ? "Guardando…" : "Guardar comida"}
                </Button>
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="hidden"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleImageUpload}
            className="hidden"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
