import type {
  GoalHorizon,
  GoalMetricType,
  GoalNode,
  GoalPaceStatus,
  GoalStatus,
} from "@/types";
import type { Tone } from "@/components/ui/tone";
import { fmtNumber } from "./utils";

/**
 * Textos y formato de la sección Objetivos. Lógica pura (sin React) para poder
 * testearla: qué dice cada plazo, cómo se muestra cada forma de medir, cuánto
 * falta para una fecha.
 */

export const HORIZONS: {
  value: GoalHorizon;
  label: string;
  short: string;
  hint: string;
}[] = [
  { value: "short", label: "Corto plazo", short: "Corto", hint: "hasta 3 meses" },
  { value: "medium", label: "Mediano plazo", short: "Mediano", hint: "3 a 12 meses" },
  { value: "long", label: "Largo plazo", short: "Largo", hint: "1 a 5 años" },
  { value: "life", label: "De vida", short: "Vida", hint: "más de 5 años o sin fecha" },
];

export const horizonLabel = (h?: string | null) =>
  HORIZONS.find((x) => x.value === h)?.label ?? "Largo plazo";
export const horizonShort = (h?: string | null) =>
  HORIZONS.find((x) => x.value === h)?.short ?? "Largo";

export const AREAS: { value: string; label: string; emoji: string }[] = [
  { value: "salud", label: "Salud", emoji: "💪" },
  { value: "carrera", label: "Carrera", emoji: "💼" },
  { value: "estudio", label: "Estudio", emoji: "🎓" },
  { value: "finanzas", label: "Finanzas", emoji: "💰" },
  { value: "negocio", label: "Negocio", emoji: "🚀" },
  { value: "personal", label: "Personal", emoji: "🌱" },
  { value: "relaciones", label: "Relaciones", emoji: "🤝" },
  { value: "otro", label: "Otro", emoji: "✨" },
];

export const areaInfo = (area?: string | null) =>
  AREAS.find((a) => a.value === area) ?? null;

export const METRICS: {
  value: GoalMetricType;
  label: string;
  hint: string;
}[] = [
  { value: "boolean", label: "Hecho / no hecho", hint: "Se cumple o no se cumple" },
  { value: "number", label: "Un número", hint: "Lo cargás vos: kilos, materias, entrevistas" },
  { value: "checklist", label: "Metas y tareas", hint: "Avanza al cumplir sus metas y tareas" },
  { value: "habit", label: "Constancia", hint: "% de cumplimiento de sus hábitos (30 días)" },
  { value: "weight", label: "Peso", hint: "Se actualiza solo con tus registros de peso" },
  { value: "money", label: "Plata (USD)", hint: "Un fondo con aportes" },
];

export const GOAL_EMOJIS = ["🎯", "🎓", "💪", "🦵", "🏋️", "⚖️", "💼", "💰", "✈️", "🚀", "📚", "🧠", "❤️", "🏠"];

export const STATUS_LABEL: Record<GoalStatus, string> = {
  active: "Activo",
  paused: "Pausado",
  achieved: "Logrado",
  archived: "Archivado",
};

export const PACE: Record<GoalPaceStatus, { label: string; tone: Tone }> = {
  achieved: { label: "Logrado", tone: "success" },
  ahead: { label: "Adelantado", tone: "success" },
  on_track: { label: "En ritmo", tone: "info" },
  behind: { label: "Atrasado", tone: "warning" },
  overdue: { label: "Vencido", tone: "destructive" },
  no_date: { label: "Sin fecha", tone: "muted" },
};

/** YYYY-MM-DD de hoy en hora local. */
export function todayKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parse(date: string): Date {
  return new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10), 12);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 86_400_000);
}

/** Suma meses a una fecha YYYY-MM-DD (para los atajos "+3 meses", "+1 año"). */
export function addMonths(date: string, months: number): string {
  const d = parse(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  // 31 ene + 1 mes = 28/29 feb, no 3 mar.
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return todayKey(d);
}

/** Plazo que le corresponde a una fecha límite, mirando cuánto falta. */
export function suggestHorizon(today: string, targetDate?: string | null): GoalHorizon {
  if (!targetDate) return "life";
  const days = daysBetween(today, targetDate);
  if (days <= 92) return "short";
  if (days <= 366) return "medium";
  // 5 años y medio: "terminar la carrera en 5 años" con fecha a fin de año sigue siendo largo plazo.
  if (days <= 2010) return "long";
  return "life";
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** "20 dic 2031" (sin año si es el año en curso). */
export function fmtDate(date: string, today: string = todayKey()): string {
  const d = `${+date.slice(8, 10)} ${MONTHS[+date.slice(5, 7) - 1]}`;
  return date.slice(0, 4) === today.slice(0, 4) ? d : `${d} ${date.slice(0, 4)}`;
}

/** "faltan 3 días", "falta 1 mes", "faltan 4 años y 2 meses", "venció hace 5 días", "hoy". */
export function fmtRemaining(days: number | null | undefined): string {
  if (days == null) return "";
  if (days === 0) return "vence hoy";
  const abs = Math.abs(days);
  let text: string;
  if (abs < 14) text = abs === 1 ? "1 día" : `${abs} días`;
  else if (abs < 60) text = `${Math.round(abs / 7)} semanas`;
  else {
    // Todo en meses redondeados: 365 días = 12 meses = "1 año" (no "0 años").
    const months = Math.round(abs / 30.4375);
    const y = Math.floor(months / 12);
    const m = months % 12;
    const monthsText = m === 1 ? "1 mes" : `${m} meses`;
    if (y === 0) text = monthsText;
    else {
      const years = y === 1 ? "1 año" : `${y} años`;
      text = m > 0 ? `${years} y ${monthsText}` : years;
    }
  }
  if (days < 0) return `venció hace ${text}`;
  return `${/^1 /.test(text) ? "falta" : "faltan"} ${text}`;
}

const num = (n: number) => fmtNumber(n, { maximumFractionDigits: 1 });

/** La línea que cuenta el avance en las unidades del objetivo. */
export function metricLine(g: GoalNode): string {
  const unit = g.unit ? ` ${g.unit}` : "";
  switch (g.metricType) {
    case "money":
      return `USD ${num(Math.round(g.currentUsd))} de ${num(Math.round(g.targetUsd))}`;
    case "number":
      if (g.targetValue == null) return "";
      return `${num(g.currentValue ?? g.startValue ?? 0)} de ${num(g.targetValue)}${unit}`;
    case "weight": {
      if (g.targetValue == null) return "";
      if (g.currentValue == null) return `Meta ${num(g.targetValue)} kg · sin registros de peso`;
      const diff = Math.round((g.currentValue - g.targetValue) * 10) / 10;
      const gap =
        diff === 0 ? "en la meta" : `${diff > 0 ? "sobran" : "faltan"} ${num(Math.abs(diff))} kg`;
      return `${num(g.currentValue)} kg → ${num(g.targetValue)} kg · ${gap}`;
    }
    case "checklist": {
      const total = g.counts.children + g.counts.tasks;
      if (total === 0) return "Sumale metas o tareas para medir el avance";
      const done = g.counts.childrenDone + g.counts.tasksDone;
      return `${done} de ${total} ${total === 1 ? "paso" : "pasos"}`;
    }
    case "habit":
      if (g.counts.habits === 0) return "Vinculale un hábito para medir la constancia";
      return g.adherence == null
        ? "Todavía sin días programados"
        : `Constancia ${num(g.adherence)}% en 30 días`;
    default:
      return g.status === "achieved" ? "Hecho" : "Pendiente";
  }
}

/** Días programados de un hábito: "Todos los días", "L M X J V", "L X V". */
export function habitDays(days: boolean[]): string {
  const letters = ["L", "M", "X", "J", "V", "S", "D"];
  const on = letters.filter((_, i) => days?.[i]);
  if (on.length === 7) return "Todos los días";
  if (on.length === 0) return "Sin días";
  return on.join(" ");
}

/** Agrupa las metas de un objetivo por plazo, en orden corto → vida. */
export function groupByHorizon<T extends { horizon: GoalHorizon }>(
  items: T[],
): { horizon: GoalHorizon; label: string; items: T[] }[] {
  return HORIZONS.map((h) => ({
    horizon: h.value,
    label: h.label,
    items: items.filter((i) => i.horizon === h.value),
  }));
}

/** Clave "2027-02" → "Febrero 2027" para agrupar las fechas. */
export function monthTitle(key: string): string {
  const full = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  return `${full[+key.slice(5, 7) - 1]} ${key.slice(0, 4)}`;
}

const WEEKDAYS_SHORT = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/** "mar 15 dic · 18:00" (suma el año si no es el actual). */
export function fmtSessionWhen(date: string, time: string, today: string = todayKey()): string {
  const wd = WEEKDAYS_SHORT[new Date(`${date}T12:00:00Z`).getUTCDay()];
  return `${wd} ${fmtDate(date, today)} · ${time}`;
}

/** Cuántas sesiones crea una serie: los días elegidos, desde `start`, por `weeks` semanas. */
export function countSeries(start: string, weekdays: number[], weeks: number): number {
  if (weekdays.length === 0) return 1;
  let n = 0;
  const base = Date.UTC(+start.slice(0, 4), +start.slice(5, 7) - 1, +start.slice(8, 10));
  for (let i = 0; i < Math.max(1, weeks) * 7; i++) {
    const js = new Date(base + i * 86_400_000).getUTCDay();
    if (weekdays.includes((js + 6) % 7)) n++;
  }
  return n;
}
