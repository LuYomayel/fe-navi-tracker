import { describe, expect, it } from "vitest";
import { FoodCategory, MealType, type DetectedFood } from "../types";
import {
  buildCorrectionContext,
  gramsOf,
  mealTypeForHour,
  scaleFood,
  setFoodCalories,
  setFoodGrams,
  sumFoods,
} from "./food-math";

const rice = (over: Partial<DetectedFood> = {}): DetectedFood => ({
  name: "Arroz blanco cocido",
  quantity: "1 taza",
  grams: 150,
  per100g: {
    calories: 130,
    protein: 2.7,
    carbs: 28,
    fat: 0.3,
    fiber: 0.4,
    sugar: 0.1,
    sodium: 1,
  },
  calories: 195,
  confidence: 0.9,
  macronutrients: {
    protein: 4.1,
    carbs: 42,
    fat: 0.5,
    fiber: 0.6,
    sugar: 0.2,
    sodium: 2,
  },
  category: FoodCategory.CARBS,
  ...over,
});

// Comida vieja, cargada antes de que la IA devolviera gramos y valores/100 g
const legacy = (over: Partial<DetectedFood> = {}): DetectedFood => ({
  name: "Pollo a la plancha",
  quantity: "150g",
  calories: 240,
  confidence: 0.8,
  macronutrients: { protein: 45, carbs: 0, fat: 6, fiber: 0, sugar: 0, sodium: 90 },
  category: FoodCategory.PROTEIN,
  ...over,
});

describe("gramsOf", () => {
  it("usa los gramos del alimento si los tiene", () => {
    expect(gramsOf(rice())).toBe(150);
  });
  it("los saca del texto de cantidad en comidas viejas", () => {
    expect(gramsOf(legacy())).toBe(150);
    expect(gramsOf(legacy({ quantity: "200 g" }))).toBe(200);
    expect(gramsOf(legacy({ quantity: "250 ml" }))).toBe(250);
    expect(gramsOf(legacy({ quantity: "120,5 gramos" }))).toBe(120.5);
  });
  it("devuelve null cuando la cantidad no esta en gramos", () => {
    expect(gramsOf(legacy({ quantity: "1 taza" }))).toBeNull();
    expect(gramsOf(legacy({ quantity: "2 unidades" }))).toBeNull();
  });
});

describe("setFoodGrams", () => {
  it("recalcula desde los valores por 100 g", () => {
    const f = setFoodGrams(rice(), 300);
    expect(f.grams).toBe(300);
    expect(f.calories).toBe(390);
    expect(f.macronutrients.carbs).toBe(84);
    expect(f.quantity).toBe("300 g");
  });
  it("sin valores por 100 g escala en proporcion a los gramos anteriores", () => {
    const f = setFoodGrams(legacy(), 300);
    expect(f.calories).toBe(480);
    expect(f.macronutrients.protein).toBe(90);
    expect(f.grams).toBe(300);
  });
  it("no acumula error de redondeo al editar varias veces", () => {
    let f = rice();
    for (const g of [137, 61, 299, 150]) f = setFoodGrams(f, g);
    expect(f.calories).toBe(195);
    expect(f.macronutrients.carbs).toBe(42);
  });
  it("gramos invalidos o negativos quedan en 0", () => {
    expect(setFoodGrams(rice(), -5).calories).toBe(0);
    expect(setFoodGrams(rice(), NaN).grams).toBe(0);
  });
});

describe("setFoodCalories", () => {
  it("escala los macros en la misma proporcion que las calorias", () => {
    const f = setFoodCalories(legacy({ quantity: "1 porción" }), 120);
    expect(f.calories).toBe(120);
    expect(f.macronutrients.protein).toBe(22.5);
    expect(f.macronutrients.sodium).toBe(45);
  });
  it("si el alimento tenia 0 kcal solo cambia las calorias", () => {
    const f = setFoodCalories(legacy({ calories: 0 }), 50);
    expect(f.calories).toBe(50);
    expect(f.macronutrients.protein).toBe(45);
  });
});

describe("scaleFood", () => {
  it("multiplica la porcion (gramos, calorias y macros)", () => {
    const f = scaleFood(rice(), 0.5);
    expect(f.grams).toBe(75);
    expect(f.calories).toBe(98); // 130 * 0.75 = 97.5
    expect(f.quantity).toBe("75 g");
  });
  it("en comidas sin gramos escala calorias y macros y deja la cantidad", () => {
    const f = scaleFood(legacy({ quantity: "1 taza" }), 2);
    expect(f.calories).toBe(480);
    expect(f.quantity).toBe("1 taza");
  });
});

describe("sumFoods", () => {
  it("suma calorias y macros", () => {
    const t = sumFoods([rice(), legacy()]);
    expect(t.totalCalories).toBe(435);
    expect(t.macronutrients.protein).toBe(49.1);
    expect(t.macronutrients.sodium).toBe(92);
  });
  it("lista vacia da ceros", () => {
    expect(sumFoods([]).totalCalories).toBe(0);
  });
  it("tolera alimentos viejos sin macronutrientes", () => {
    const t = sumFoods([legacy({ macronutrients: undefined as never })]);
    expect(t.totalCalories).toBe(240);
    expect(t.macronutrients.protein).toBe(0);
  });
});

describe("mealTypeForHour", () => {
  it("propone el tipo de comida segun la hora", () => {
    expect(mealTypeForHour(8)).toBe(MealType.BREAKFAST);
    expect(mealTypeForHour(13)).toBe(MealType.LUNCH);
    expect(mealTypeForHour(17)).toBe(MealType.MERIENDA);
    expect(mealTypeForHour(21)).toBe(MealType.DINNER);
    expect(mealTypeForHour(1)).toBe(MealType.DINNER);
  });
});

describe("buildCorrectionContext", () => {
  it("arma el contexto con el analisis anterior y la correccion", () => {
    const ctx = buildCorrectionContext([rice()], "era el doble de arroz", "con aceite");
    expect(ctx).toContain("con aceite");
    expect(ctx).toContain("Arroz blanco cocido: 150 g");
    expect(ctx).toContain("era el doble de arroz");
  });
});
