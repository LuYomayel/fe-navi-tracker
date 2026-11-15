import { MealType, type DetectedFood, type Macronutrients } from "../types";

/**
 * Cuentas de una comida en el cliente: corregir los gramos de un alimento
 * recalcula calorias y macros al instante, sin volver a llamar a la IA.
 */

const round1 = (n: number) => Math.round(n * 10) / 10;

const ZERO_MACROS: Macronutrients = {
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
  sugar: 0,
  sodium: 0,
};

function scaleMacros(m: Macronutrients | undefined, f: number): Macronutrients {
  const s = m ?? ZERO_MACROS;
  return {
    protein: round1((s.protein || 0) * f),
    carbs: round1((s.carbs || 0) * f),
    fat: round1((s.fat || 0) * f),
    fiber: round1((s.fiber || 0) * f),
    sugar: round1((s.sugar || 0) * f),
    sodium: Math.round((s.sodium || 0) * f),
  };
}

/**
 * Gramos de un alimento. Las comidas nuevas los traen; en las viejas se
 * intentan leer de la cantidad ("150g", "200 ml"). null = no esta en gramos.
 */
export function gramsOf(food: DetectedFood): number | null {
  if (typeof food.grams === "number" && food.grams >= 0) return food.grams;
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*(g|gr|grs|gramos|ml|cc)\b/i.exec(
    food.quantity || ""
  );
  return m ? parseFloat(m[1].replace(",", ".")) : null;
}

/** Cambia los gramos de un alimento y recalcula calorias y macros. */
export function setFoodGrams(food: DetectedFood, grams: number): DetectedFood {
  const g = Number.isFinite(grams) && grams > 0 ? grams : 0;
  const base = { ...food, grams: g, quantity: `${round1(g)} g` };

  if (food.per100g) {
    const f = g / 100;
    return {
      ...base,
      calories: Math.round(food.per100g.calories * f),
      macronutrients: scaleMacros(food.per100g, f),
    };
  }

  // Sin valores por 100 g: se derivan una sola vez de los gramos actuales y
  // se guardan, para que editar varias veces no acumule redondeo.
  const prev = gramsOf(food);
  if (!prev) return base;
  const per100g = {
    calories: (food.calories / prev) * 100,
    protein: ((food.macronutrients?.protein || 0) / prev) * 100,
    carbs: ((food.macronutrients?.carbs || 0) / prev) * 100,
    fat: ((food.macronutrients?.fat || 0) / prev) * 100,
    fiber: ((food.macronutrients?.fiber || 0) / prev) * 100,
    sugar: ((food.macronutrients?.sugar || 0) / prev) * 100,
    sodium: ((food.macronutrients?.sodium || 0) / prev) * 100,
  };
  return setFoodGrams({ ...food, per100g }, g);
}

/**
 * Para alimentos sin gramos ("1 taza"): se corrigen las calorias y los macros
 * acompañan en la misma proporcion.
 */
export function setFoodCalories(
  food: DetectedFood,
  calories: number
): DetectedFood {
  const kcal = Number.isFinite(calories) && calories > 0 ? calories : 0;
  if (!food.calories) return { ...food, calories: Math.round(kcal) };
  return {
    ...food,
    calories: Math.round(kcal),
    macronutrients: scaleMacros(food.macronutrients, kcal / food.calories),
  };
}

/** Multiplica la porcion de un alimento (media porcion, doble, etc). */
export function scaleFood(food: DetectedFood, factor: number): DetectedFood {
  const g = gramsOf(food);
  if (g !== null) return setFoodGrams(food, round1(g * factor));
  return {
    ...food,
    calories: Math.round(food.calories * factor),
    macronutrients: scaleMacros(food.macronutrients, factor),
  };
}

export function sumFoods(foods: DetectedFood[]): {
  totalCalories: number;
  macronutrients: Macronutrients;
} {
  const t = { ...ZERO_MACROS };
  let kcal = 0;
  for (const f of foods) {
    kcal += f.calories || 0;
    const m = f.macronutrients ?? ZERO_MACROS;
    t.protein += m.protein || 0;
    t.carbs += m.carbs || 0;
    t.fat += m.fat || 0;
    t.fiber += m.fiber || 0;
    t.sugar += m.sugar || 0;
    t.sodium += m.sodium || 0;
  }
  return {
    totalCalories: Math.round(kcal),
    macronutrients: {
      protein: round1(t.protein),
      carbs: round1(t.carbs),
      fat: round1(t.fat),
      fiber: round1(t.fiber),
      sugar: round1(t.sugar),
      sodium: Math.round(t.sodium),
    },
  };
}

/** Tipo de comida que se propone por defecto segun la hora local. */
export function mealTypeForHour(hour: number): MealType {
  if (hour >= 5 && hour < 11) return MealType.BREAKFAST;
  if (hour >= 11 && hour < 16) return MealType.LUNCH;
  if (hour >= 16 && hour < 20) return MealType.MERIENDA;
  return MealType.DINNER;
}

/**
 * Contexto para re-analizar con una correccion del usuario: le pasa a la IA
 * lo que habia estimado, para que cambie solo lo corregido.
 */
export function buildCorrectionContext(
  foods: DetectedFood[],
  correction: string,
  previousContext?: string
): string {
  const list = foods
    .map((f) => {
      const g = gramsOf(f);
      return `- ${f.name}: ${g !== null ? `${g} g` : f.quantity}`;
    })
    .join("\n");
  return [
    previousContext?.trim(),
    `Análisis anterior:\n${list}`,
    `Corrección del usuario sobre ese análisis: ${correction.trim()}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}
