// import { EachMonthOfIntervalOptions } from "date-fns";

import { User } from "@/modules/auth/types";

export interface Activity {
  id: string;
  name: string;
  description?: string;
  time?: string;
  days: boolean[]; // [L, M, X, J, V, S, D]
  color: string;
  category?: string;
  archived?: boolean;
  archivedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  completions?: DailyCompletion[];
  userId: string;
  user: User;
}

export interface DailyCompletion {
  id: string;
  activityId: string;
  date: string; // YYYY-MM-DD
  completed: boolean;
  notes?: string;
  createdAt: Date;
}

export interface WeeklyProgress {
  weekStart: string; // YYYY-MM-DD
  activities: Activity[];
  completions: DailyCompletion[];
  stats: {
    totalActivities: number;
    completedActivities: number;
    completionRate: number;
    bestActivity: {
      activity: Activity;
      rate: number;
    } | null;
    streak: number;
  };
}

export interface DailyNote {
  id: string;
  date: string; // YYYY-MM-DD
  content: string;
  mood?: number; // 1-5
  predefinedComments?: string[]; // IDs de comentarios predefinidos seleccionados
  customComment?: string; // Comentario personalizado del usuario
  aiAnalysis?: {
    patterns: string[];
    suggestions: string[];
    analyzedAt: Date;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface PredefinedComment {
  id: string;
  text: string;
  category: CommentCategory;
  keywords: string[]; // Para análisis de IA
  triggers?: string[]; // Patrones que pueden activar sugerencias
}

export enum CommentCategory {
  SLEEP = "sleep",
  MENTAL = "mental",
  ENERGY = "energy",
  HABITS = "habits",
  READING = "reading",
  NUTRITION = "nutrition",
  CUSTOM = "custom",
}

export interface CommentAnalysis {
  date: string;
  selectedComments: PredefinedComment[];
  customComment?: string;
  detectedPatterns: string[];
  suggestions: AISuggestion[];
  moodTrend?: {
    current: number;
    trend: "up" | "down" | "stable";
    weekAverage: number;
  };
}

export interface AISuggestion {
  id: string;
  type: "habit" | "routine" | "reminder" | "goal";
  title: string;
  description: string;
  priority: "low" | "medium" | "high";
  basedOn: string[]; // IDs de comentarios que generaron esta sugerencia
  actions?: {
    label: string;
    type: "add_activity" | "modify_routine" | "set_reminder";
    data?: Record<string, unknown>;
  }[];
  createdAt: Date;
  dismissedAt?: Date;
}

export interface AIResponse {
  message: string;
  suggestions?: string[];
  activities?: ParsedActivity[];
  extractedActivities?: Array<{
    name: string;
    frequency?: string;
    time?: string;
    category?: string;
    days: boolean[];
  }>;
  activitiesDetected?: boolean;
  needsValidation?: boolean;
  validationQuestions?: string[];
}

export interface UserPreferences {
  darkMode: boolean;
  weekStartsOnMonday: boolean;
  notifications: boolean;
  language: "es" | "en";

  // Objetivos nutricionales
  dailyCalorieGoal?: number;
  proteinGoal?: number; // gramos
  carbsGoal?: number; // gramos
  fatGoal?: number; // gramos

  // Objetivos corporales
  bodyFatGoal?: number; // porcentaje
  muscleMassGoal?: number; // kg
  targetWeight?: number; // kg

  // Datos personales para cálculos
  height?: number; // cm
  currentWeight?: number; // kg
  age?: number;
  gender?: "male" | "female" | "other";
  activityLevel?: ActivityLevel;
  fitnessGoals?: string[]; // ["lose_weight", "gain_muscle", etc.]
}

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Domingo, 6 = Sábado

export interface CalendarData {
  weekStart: Date;
  activities: Activity[];
  completions: Map<string, boolean>; // "activityId-YYYY-MM-DD" -> completed
}

// Tipos para análisis nutricional
export interface NutritionAnalysis {
  id: string;
  userId: string;
  date: string;
  mealType: string;
  foods: DetectedFood[];
  totalCalories: number;
  macronutrients: Macronutrients;
  imageUrl?: string;
  aiConfidence: number;
  userAdjustments?: UserNutritionAdjustments;
  context?: string;
  aiCostUsd?: number;
  savedMealId?: string;
  dietCompliance?: "on_diet" | "off_diet" | null;
  complianceNote?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ComplianceStats {
  from: string;
  to: string;
  total: number;
  onDiet: number;
  offDiet: number;
  unmarked: number;
  adherencePct: number | null;
  offDietMeals: {
    id: string;
    date: string;
    mealType: string;
    note: string | null;
  }[];
}

export enum MealType {
  BREAKFAST = "breakfast",
  LUNCH = "lunch",
  MERIENDA = "merienda",
  DINNER = "dinner",
  SNACK = "snack",
  OTHER = "other",
}

export interface DetectedFood {
  name: string;
  quantity: string; // "1 taza", "150g", etc.
  /** Peso tal como se come. Las comidas viejas no lo tienen (ver gramsOf). */
  grams?: number;
  /** Valores por 100 g: permiten recalcular al corregir los gramos. */
  per100g?: Macronutrients & { calories: number };
  calories: number;
  confidence: number; // 0-1
  macronutrients: Macronutrients;
  category: FoodCategory;
}

export interface Macronutrients {
  protein: number; // gramos
  carbs: number; // gramos
  fat: number; // gramos
  fiber: number; // gramos
  sugar: number; // gramos
  sodium: number; // miligramos
}

export enum FoodCategory {
  PROTEIN = "protein",
  CARBS = "carbs",
  VEGETABLES = "vegetables",
  FRUITS = "fruits",
  DAIRY = "dairy",
  FATS = "fats",
  BEVERAGES = "beverages",
  PROCESSED = "processed",
  OTHER = "other",
}

export interface FoodAnalysisResponse {
  foods: DetectedFood[];
  totalCalories: number;
  macronutrients: Macronutrients;
  confidence: number;
  mealType: MealType;
  /** Supuestos de la IA que mas mueven el numero, para corregirlos. */
  assumptions?: string[];
  aiCostUsd?: number | null;
}

export interface UserNutritionAdjustments {
  adjustedCalories?: number;
  adjustedFoods?: DetectedFood[];
  notes?: string;
  correctedMealType?: MealType;
}

// Tipos para análisis de tipo corporal
export interface BodyAnalysis {
  id?: string;
  bodyType: BodyType;
  measurements?: {
    bodyFat?: number;
    muscleMass?: number;
    bmi?: number;
    height?: number;
    weight?: number;
  };
  bodyComposition: BodyComposition;
  recommendations?: NutritionRecommendations;
  progress: {
    strengths: string[];
    areasToImprove: string[];
    generalAdvice: string;
  };
  disclaimer: string;
  confidence: number;
  createdAt?: Date;
  updatedAt?: Date;
  // Agregar toda la información completa de la API
  fullAnalysisData?: {
    measurements: BodyMeasurements;
    bodyComposition: BodyComposition;
    recommendations: NutritionRecommendations;
    progress: {
      strengths: string[];
      areasToImprove: string[];
      generalAdvice: string;
    };
    disclaimer: string;
    insights?: string[];
  };
  insights?: string[];
}

export interface BodyMeasurements {
  estimatedBodyFat?: number;
  bodyFatPercentage?: number;
  muscleDefinition: "low" | "moderate" | "high" | "very_high";
  posture: "needs_attention" | "fair" | "good" | "excellent";
  symmetry: "needs_attention" | "fair" | "good" | "excellent";
  overallFitness: "beginner" | "intermediate" | "advanced" | "athlete";
  age?: number;
  gender?: "male" | "female" | "other";
  activityLevel?: ActivityLevel;
  goals?: string[];
  height?: number;
  weight?: number;
  waist?: number;
  chest?: number;
  hips?: number;
}

export enum ActivityLevel {
  SEDENTARY = "sedentary", // Poco o ningún ejercicio
  LIGHT = "light", // Ejercicio ligero 1-3 días/semana
  MODERATE = "moderate", // Ejercicio moderado 3-5 días/semana
  ACTIVE = "active", // Ejercicio intenso 6-7 días/semana
  VERY_ACTIVE = "very_active", // Ejercicio muy intenso o trabajo físico
}

export enum BodyType {
  ECTOMORPH = "ectomorph", // Delgado, dificultad para ganar peso
  MESOMORPH = "mesomorph", // Atlético, gana músculo fácilmente
  ENDOMORPH = "endomorph", // Tendencia a acumular grasa, metabolismo lento
}

export interface BodyComposition {
  estimatedBMI?: number;
  bodyType: BodyType;
  muscleMass: "low" | "medium" | "high";
  bodyFat: "low" | "medium" | "high";
  metabolism: "slow" | "medium" | "fast";
  boneDensity: "light" | "medium" | "heavy";
  muscleGroups: Array<{
    name: string;
    development:
      | "underdeveloped"
      | "developing"
      | "well_developed"
      | "good"
      | "excellent"
      | "highly_developed";
    recommendations: string[];
  }>;
}

export interface NutritionRecommendations {
  nutrition: string[];
  priority:
    | "cardio"
    | "strength"
    | "flexibility"
    | "balance"
    | "general_fitness";
  dailyCalories?: number;
  macroSplit?: {
    protein: number; // %
    carbs: number; // %
    fat: number; // %
  };
  //mealTiming: MealTiming[];
  supplements?: string[];
  restrictions?: string[];
  goals: string[]; // Cambiar de NutritionGoal[] a string[] para coincidir con la API
}

export interface MealTiming {
  mealType: MealType;
  timeWindow: string; // "7:00-9:00", "12:00-14:00"
  caloriePercentage: number; // % del total diario
  macroFocus: "protein" | "carbs" | "balanced";
}

export enum NutritionGoal {
  LOSE_FAT = "lose_fat",
  GAIN_MUSCLE = "gain_muscle",
  MAINTAIN_WEIGHT = "maintain_weight",
  IMPROVE_HEALTH = "improve_health",
  INCREASE_ENERGY = "increase_energy",
  BETTER_SLEEP = "better_sleep",
}

export interface BodyAnalysisApiResponse {
  bodyType: BodyType;
  bodyComposition: BodyComposition;
  measurements: BodyMeasurements;
  recommendations: NutritionRecommendations;
  progress: {
    strengths: string[];
    areasToImprove: string[];
    generalAdvice: string;
  };
  confidence: number;
  disclaimer: string;
  insights?: string[];
}

// Tipos para seguimiento nutricional diario
export interface DailyNutritionLog {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  meals: NutritionAnalysis[];
  dailyTotals: Macronutrients & { calories: number };
  waterIntake: number; // litros
  goals: NutritionGoal[];
  adherenceScore: number; // 0-100
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface NutritionInsight {
  id: string;
  type: "deficiency" | "excess" | "trend" | "achievement";
  title: string;
  description: string;
  metric: string; // "protein", "calories", "water", etc.
  value: number;
  target: number;
  timeframe: "daily" | "weekly" | "monthly";
  severity: "low" | "medium" | "high";
  recommendations: string[];
  createdAt: Date;
}

export interface ParsedActivity {
  name: string;
  days: boolean[];
  category?: string;
  time?: string;
  description?: string;
}

export interface Analysis {
  id: string;
  date: string; // YYYY-MM-DD
  detectedPatterns: string[];
  mood: number; // 1-5 scale
  notes?: string;
  createdAt: Date;
}

// Api Response Types

// Body Analysis Request
export interface BodyAnalysisRequest {
  image: string; // Base64 encoded image
  currentWeight?: number;
  targetWeight?: number;
  height?: number;
  age?: number;
  gender?: "male" | "female" | "other";
  activityLevel?: "sedentary" | "light" | "moderate" | "active" | "very_active";
  goals?: string[];
  allowGeneric?: boolean;
}

// Body Analysis Response
export interface BodyAnalysisResponse {
  bodyType: BodyType;
  bodyComposition: {
    estimatedBMI?: number;
    bodyType: BodyType;
    muscleMass: "low" | "medium" | "high";
    bodyFat: "low" | "medium" | "high";
    metabolism: "slow" | "medium" | "fast";
    boneDensity: "light" | "medium" | "heavy";
    muscleGroups: Array<{
      name: string;
      development:
        | "underdeveloped"
        | "developing"
        | "well_developed"
        | "good"
        | "excellent"
        | "highly_developed";
      recommendations: string[];
    }>;
  };
  measurements: {
    estimatedBodyFat?: number;
    bodyFatPercentage?: number;
    muscleDefinition: "low" | "moderate" | "high" | "very_high";
    posture: "needs_attention" | "fair" | "good" | "excellent";
    symmetry: "needs_attention" | "fair" | "good" | "excellent";
    overallFitness: "beginner" | "intermediate" | "advanced" | "athlete";
    height?: number;
    weight?: number;
    waist?: number;
    chest?: number;
    hips?: number;
  };

  recommendations: {
    nutrition: string[];
    priority:
      | "cardio"
      | "strength"
      | "flexibility"
      | "balance"
      | "general_fitness";
    dailyCalories?: number;
    macroSplit?: {
      protein: number;
      carbs: number;
      fat: number;
    };
    supplements?: string[];
  };
  progress: {
    strengths: string[];
    areasToImprove: string[];
    generalAdvice: string;
  };
  confidence: number;
  disclaimer: string;
  insights?: string[];
}

// Re-export skinfold types
export * from "./skinFold";

export interface NutritionGoals {
  dailyCalories: number;
  protein: number; // gramos
  carbs: number; // gramos
  fat: number; // gramos
  fiber?: number; // gramos
  sugar?: number; // gramos
  sodium?: number; // miligramos
}

export interface PersonalBodyData {
  height: number; // cm
  currentWeight: number; // kg
  targetWeight?: number; // kg
  age: number;
  gender: "male" | "female" | "other";
  activityLevel: ActivityLevel;
  fitnessGoals: string[];
}

export interface BodyAnalysisWithGoals extends BodyAnalysis {
  personalData?: PersonalBodyData;
  calculatedGoals?: NutritionGoals;
}

export interface SetGoalsRequest {
  // Datos personales del form
  height: number;
  currentWeight: number;
  targetWeight: number;
  age: number;
  gender: "male" | "female" | "other";
  activityLevel: "sedentary" | "light" | "moderate" | "active" | "very_active";
  fitnessGoal: string;

  // Objetivos ajustados por el usuario (los que vienen de adjustableGoals)
  finalGoals: {
    dailyCalories: number;
    protein: number;
    carbs: number;
    fat: number;
  };

  // Opcional: ID del body analysis usado como base
  bodyAnalysisId?: string;
}

export interface CurrentGoals {
  dailyCalories: number;
  protein: number;
  carbs: number;
  fat: number;
}

// Tipos XP
export * from "./xp";

// Tipos Meal Prep
export * from "./mealPrep";

// Tipos para actividad física
export interface PhysicalActivity {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  steps?: number;
  distanceKm?: number;
  activeEnergyKcal?: number;
  exerciseMinutes?: number;
  standHours?: number;
  screenshotUrl?: string;
  source: string;
  aiConfidence?: number;
  context?: string; // qué actividad fue (existe en el modelo Prisma)
  createdAt: Date;
  updatedAt: Date;
}

export interface CreatePhysicalActivityDto {
  date: string;
  steps?: number;
  distanceKm?: number;
  activeEnergyKcal?: number;
  exerciseMinutes?: number;
  standHours?: number;
  screenshotUrl?: string;
  source: string;
  aiConfidence?: number;
  context?: string;
}

// Tipos para balance nutricional diario
export interface DailyNutritionBalance {
  consumed: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  };
  burned: {
    calories: number;
    steps: number;
    distanceKm: number;
    exerciseMinutes: number;
  };
  netCalories: number;
  goals: {
    dailyCalorieGoal: number;
    proteinGoal: number;
    carbsGoal: number;
    fatGoal: number;
    fiberGoal: number;
  };
  nutritionAnalyses: NutritionAnalysis[];
  physicalActivities: PhysicalActivity[];
}

// Tipos para seguimiento de peso
export interface WeightEntry {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  weight: number; // kg
  bodyFatPercentage?: number; // %
  muscleMassPercentage?: number; // %
  bodyWaterPercentage?: number; // %
  bmi?: number;
  bfr?: number; // Body Fat Rate
  score?: number; // Score general de la balanza
  imageUrl?: string; // Foto de la balanza (opcional)
  source: "manual" | "photo" | "scale"; // Cómo se registró
  aiConfidence?: number; // Si se usó AI para detectar desde foto
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface WeightAnalysis {
  currentWeight: number;
  previousWeight?: number;
  weightChange?: number; // kg
  weightChangePercentage?: number; // %
  bmiChange?: number;
  bfrChange?: number;
  trend: "increasing" | "decreasing" | "stable";
  period: "day" | "week" | "month";
  classification: "underweight" | "normal" | "overweight" | "obese";
  targetWeight?: number;
  progressToTarget?: number; // %
}

export interface WeightStats {
  totalEntries: number;
  averageWeight: number;
  minWeight: number;
  maxWeight: number;
  weightRange: number;
  averageBMI?: number;
  averageBFR?: number;
  timeframe: "week" | "month" | "year";
  trend?: "increasing" | "decreasing" | "stable";
  weightChange?: number;
  weightChangePercentage?: number;
}

export interface CreateWeightEntryDto {
  date: string;
  weight: number;
  bodyFatPercentage?: number;
  muscleMassPercentage?: number;
  bodyWaterPercentage?: number;
  bmi?: number;
  bfr?: number;
  score?: number;
  imageUrl?: string;
  source: "manual" | "photo" | "scale";
  aiConfidence?: number;
  notes?: string;
}

export interface BodyAnalysisTaskResponse {
  taskId: string;
  status: string;
  message: string;
}

export interface CreateWeightEntryManualDto {
  date: string;
  weight: number;
  bodyFatPercentage?: number;
  muscleMassPercentage?: number;
  bodyWaterPercentage?: number;
  bmi?: number;
  bfr?: number;
  score?: number;
  source: "manual";
  notes?: string;
}

// Saved Meal template
export type PlateComponent =
  | "protein"
  | "carb"
  | "veggie"
  | "drink"
  | "fruit"
  | "other";

export interface SavedMeal {
  id: string;
  userId: string;
  name: string;
  description?: string;
  mealType: string;
  component?: PlateComponent | null;
  foods: DetectedFood[];
  totalCalories: number;
  macronutrients: Macronutrients;
  timesUsed: number;
  lastUsedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

// ==========================================
// TASKS
// ==========================================
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type TaskStatus = "pending" | "in_progress" | "completed";
export type TaskCategory =
  | "work"
  | "personal"
  | "health"
  | "finance"
  | "study"
  | "other"
  | "nz";

export type ProjectStatus = "active" | "paused" | "archived";

export interface ProjectStats {
  total: number;
  done: number;
  pending: number;
  overdue: number;
  nextDue: string | null;
  progress: number;
}

export interface Milestone {
  id: string;
  projectId: string;
  name: string;
  dueDate?: string | null;
  done: boolean;
  order: number;
  stats: ProjectStats;
}

export interface Project {
  id: string;
  name: string;
  emoji?: string | null;
  color?: string | null;
  description?: string | null;
  status: ProjectStatus;
  order: number;
  stats: ProjectStats;
  milestones: Milestone[];
}

export interface Task {
  id: string;
  userId: string;
  title: string;
  description?: string;
  dueDate?: string;
  dueTime?: string;
  priority: TaskPriority;
  status: TaskStatus;
  completed: boolean;
  completedAt?: string;
  category?: TaskCategory;
  /** Nombre del proyecto (EaseTrain, Stampia...). */
  project?: string | null;
  projectId?: string | null;
  projectStatus?: ProjectStatus | null;
  milestoneId?: string | null;
  milestone?: { id: string; name: string } | null;
  tags?: string[];
  order: number;
  isRecurring: boolean;
  recurrenceRule?: {
    frequency: "daily" | "weekly" | "monthly";
    days?: boolean[];
    endDate?: string;
  };
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// CALENDAR EVENTS
// ==========================================
export interface CalendarEvent {
  id: string;
  userId: string;
  googleEventId?: string;
  title: string;
  description?: string;
  location?: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  color?: string;
  source: "manual" | "google" | "goal" | "session";
  /** source "goal": el objetivo cuya fecha límite es este evento. */
  goalId?: string | null;
  syncedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GoogleCalendarStatus {
  connected: boolean;
  syncEnabled: boolean;
  lastSyncAt?: string;
  calendarId?: string;
  /** El backend tiene las credenciales de Google cargadas. */
  configured?: boolean;
  lastSyncError?: string | null;
  /** El permiso venció o se revocó: hay que volver a conectar. */
  needsReconnect?: boolean;
}

// ==========================================
// DAY SCORE
// ==========================================
export type DayStatus = "won" | "partial" | "lost" | "no_data" | "future";

export interface DayScore {
  id?: string;
  date: string;
  totalItems: number;
  completedItems: number;
  percentage: number;
  status: DayStatus;
  habitsTotal: number;
  habitsCompleted: number;
  tasksTotal: number;
  tasksCompleted: number;
  nutritionLogged: boolean;
  exerciseLogged: boolean;
  reflectionLogged: boolean;
  hydrationLogged?: boolean;
  sleepLogged?: boolean;
  sleepTracked?: boolean;
}

export interface MonthlyStats {
  month: string;
  totalDays: number;
  won: number;
  partial: number;
  lost: number;
  avgPercentage: number;
  bestDay?: DayScore;
  worstDay?: DayScore;
}

export interface WinStreak {
  currentStreak: number;
  bestStreak: number;
  lastWonDate?: string;
}

// ==========================================
// HYDRATION
// ==========================================
export interface HydrationLog {
  id?: string;
  userId: string;
  date: string;
  glassesConsumed: number;
  mlConsumed: number;
  goalReachedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface HydrationGoal {
  goalGlasses: number;
  mlPerGlass: number;
}

// ==========================================
// SHOPPING LIST
// ==========================================
export type ShoppingCategory =
  | "produce"
  | "protein"
  | "dairy"
  | "grains"
  | "pantry"
  | "frozen"
  | "other";

export interface ShoppingList {
  id: string;
  userId: string;
  name: string;
  source: "manual" | "ai_generated" | "meal_prep";
  mealPrepId?: string;
  status: "active" | "archived";
  notes?: string;
  aiCostUsd?: number;
  items?: ShoppingItem[];
  _count?: { items: number };
  createdAt: string;
  updatedAt: string;
}

export interface ShoppingItem {
  id: string;
  shoppingListId: string;
  name: string;
  quantity?: string;
  category: ShoppingCategory;
  checked: boolean;
  checkedAt?: string;
  notes?: string;
  order: number;
  createdAt: string;
  updatedAt: string;
}

// AI Cost tracking
export interface AICostStats {
  totalCost: number;
  monthlyCost: number;
  totalCalls: number;
  byService: Array<{
    service: string;
    calls: number;
    cost: number;
  }>;
  recentLogs: Array<{
    id: string;
    service: string;
    model: string;
    costUsd: number;
    createdAt: Date;
  }>;
}

// ==========================================
// GOALS (Fondo de ahorro — ej: Objetivo NZ)
// ==========================================
export interface GoalContribution {
  id: string;
  goalId: string;
  amountUsd: number; // negativo = gasto/corrección
  description?: string | null;
  date: string; // YYYY-MM-DD
  createdAt?: string;
}

export type GoalStatus = "active" | "paused" | "achieved" | "archived";
export type GoalHorizon = "short" | "medium" | "long" | "life";
export type GoalMetricType =
  | "money" // fondo en USD, con aportes
  | "number" // un número que cargo a mano (kg levantados, materias)
  | "weight" // sale solo del último peso registrado
  | "checklist" // metas cumplidas + tareas hechas
  | "habit" // constancia de los hábitos vinculados
  | "boolean"; // hecho / no hecho
export type GoalPaceStatus =
  | "achieved"
  | "overdue"
  | "behind"
  | "on_track"
  | "ahead"
  | "no_date";

export interface Goal {
  id: string;
  userId: string;
  name: string;
  description?: string | null;
  targetUsd: number;
  currentUsd: number;
  startDate?: string | null; // YYYY-MM-DD
  targetDate?: string | null; // YYYY-MM-DD
  status: GoalStatus;
  contributions?: GoalContribution[];
  createdAt?: string;
  updatedAt?: string;
  // Objetivos generales (opcionales: la app vieja solo conocía el fondo)
  parentId?: string | null;
  area?: string | null;
  horizon?: GoalHorizon;
  emoji?: string | null;
  why?: string | null;
  metricType?: GoalMetricType;
  unit?: string | null;
  startValue?: number | null;
  targetValue?: number | null;
  currentValue?: number | null;
  calendarSync?: boolean;
  /** Objetivo numérico: el valor sube solo con las sesiones marcadas "Fui". */
  sessionsCount?: boolean;
  achievedAt?: string | null;
}

/** Objetivo con el avance ya calculado por el backend y sus metas adentro. */
export interface GoalNode extends Goal {
  horizon: GoalHorizon;
  metricType: GoalMetricType;
  percent: number; // 0-100
  pace: {
    status: GoalPaceStatus;
    expectedPercent: number | null;
    daysRemaining: number | null;
  };
  adherence: number | null;
  horizons: GoalHorizon[]; // el propio + los de sus metas
  children: GoalNode[];
  counts: {
    children: number;
    childrenDone: number;
    tasks: number;
    tasksDone: number;
    habits: number;
    projects: number;
  };
}

export interface GoalCheckin {
  id: string;
  goalId: string;
  value: number;
  note?: string | null;
  date: string;
}

export interface GoalHabit {
  id: string;
  name: string;
  color: string;
  days: boolean[];
  time?: string | null;
  adherence: number | null; // % de los últimos 30 días
  scheduled: number;
  done: number;
  doneToday: boolean;
}

export interface GoalTask {
  id: string;
  title: string;
  dueDate?: string | null;
  priority: string;
  status: string;
  completed: boolean;
  projectId?: string | null;
}

export interface GoalProject {
  id: string;
  name: string;
  emoji?: string | null;
  color?: string | null;
  status: string;
  tasksTotal: number;
  tasksDone: number;
}

export interface GoalDetail extends GoalNode {
  ancestors: { id: string; name: string; emoji: string | null }[];
  tasks: GoalTask[];
  habits: GoalHabit[];
  projects: GoalProject[];
  checkins: GoalCheckin[];
  contributions: GoalContribution[];
  sessions: GoalSession[];
  attendance: GoalAttendance;
}

export type GoalSessionStatus = "planned" | "done" | "missed";

/** Sesión con día y hora de un objetivo (kinesiología, una clase). */
export interface GoalSession {
  id: string;
  goalId: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  durationMin: number;
  location: string | null;
  status: GoalSessionStatus;
  note: string | null;
}

export interface GoalAttendance {
  total: number;
  done: number;
  missed: number;
  unmarked: number;
  upcoming: number;
  percent: number | null;
}

export interface GoalSessionInput {
  title: string;
  date: string;
  time: string;
  durationMin?: number;
  location?: string;
  /** 0 = lunes … 6 = domingo. Vacío = una sola sesión. */
  weekdays?: number[];
  weeks?: number;
}

export interface GoalTimelineItem {
  kind: "goal" | "meta" | "task";
  id: string;
  goalId: string;
  rootId: string;
  rootName: string;
  title: string;
  emoji: string | null;
  date: string;
  horizon: GoalHorizon;
  percent: number | null;
  paceStatus: GoalPaceStatus;
}

export interface GoalLinkables {
  habits: { id: string; name: string; color: string; goalId: string | null }[];
  tasks: { id: string; title: string; dueDate: string | null; goalId: string | null }[];
  projects: { id: string; name: string; emoji: string | null; goalId: string | null }[];
}

export type BrainDumpStatus = "inbox" | "yes" | "later" | "no";

export interface BrainDumpItem {
  id: string;
  content: string;
  status: BrainDumpStatus;
  goalId?: string | null;
  goal?: { id: string; name: string; emoji: string | null } | null;
  createdAt: string;
}

/** Lo que manda el form de alta/edición de un objetivo. */
export interface GoalInput {
  name: string;
  emoji?: string | null;
  area?: string | null;
  horizon?: GoalHorizon;
  parentId?: string | null;
  metricType?: GoalMetricType;
  unit?: string | null;
  startValue?: number | null;
  targetValue?: number | null;
  targetUsd?: number;
  startDate?: string | null;
  targetDate?: string | null;
  why?: string | null;
  description?: string | null;
  calendarSync?: boolean;
  /** Objetivo numérico: el valor sube solo con las sesiones marcadas "Fui". */
  sessionsCount?: boolean;
  status?: GoalStatus;
}

export interface GoalProgress {
  goal: Goal;
  percentage: number; // 0-100 (cap)
  remainingUsd: number;
  daysRemaining: number | null;
}
