import { describe, expect, it } from "vitest";
import type { GoalNode } from "@/types";
import {
  addMonths,
  countSeries,
  daysBetween,
  fmtDate,
  fmtRemaining,
  fmtSessionWhen,
  groupByHorizon,
  habitDays,
  metricLine,
  monthTitle,
  suggestHorizon,
} from "./goal-ui";

const node = (over: Partial<GoalNode>): GoalNode =>
  ({
    id: "g",
    userId: "u",
    name: "x",
    targetUsd: 0,
    currentUsd: 0,
    status: "active",
    horizon: "long",
    metricType: "boolean",
    percent: 0,
    pace: { status: "no_date", expectedPercent: null, daysRemaining: null },
    adherence: null,
    horizons: ["long"],
    children: [],
    counts: { children: 0, childrenDone: 0, tasks: 0, tasksDone: 0, habits: 0, projects: 0 },
    ...over,
  }) as GoalNode;

describe("goal-ui", () => {
  it("suggestHorizon elige el plazo por cuánto falta", () => {
    const today = "2026-12-08";
    expect(suggestHorizon(today, "2027-02-01")).toBe("short");
    expect(suggestHorizon(today, "2027-10-01")).toBe("medium");
    expect(suggestHorizon(today, "2031-12-20")).toBe("long");
    expect(suggestHorizon(today, "2040-01-01")).toBe("life");
    expect(suggestHorizon(today, null)).toBe("life");
  });

  it("addMonths no se pasa de mes (31 ene + 1 mes = 28 feb)", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2026-12-08", 3)).toBe("2027-03-08");
    expect(addMonths("2026-12-08", 60)).toBe("2031-12-08");
  });

  it("daysBetween cruza el año", () => {
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
  });

  it("fmtDate omite el año en curso", () => {
    expect(fmtDate("2026-12-20", "2026-12-08")).toBe("20 dic");
    expect(fmtDate("2031-12-20", "2026-12-08")).toBe("20 dic 2031");
  });

  it("fmtRemaining habla en la unidad que sirve", () => {
    expect(fmtRemaining(0)).toBe("vence hoy");
    expect(fmtRemaining(1)).toBe("falta 1 día");
    expect(fmtRemaining(5)).toBe("faltan 5 días");
    expect(fmtRemaining(21)).toBe("faltan 3 semanas");
    expect(fmtRemaining(31 * 3)).toBe("faltan 3 meses");
    expect(fmtRemaining(365)).toBe("falta 1 año");
    expect(fmtRemaining(1838)).toBe("faltan 5 años");
    expect(fmtRemaining(365 * 4 + 62)).toBe("faltan 4 años y 2 meses");
    expect(fmtRemaining(-5)).toBe("venció hace 5 días");
    expect(fmtRemaining(null)).toBe("");
  });

  describe("metricLine", () => {
    it("plata", () => {
      expect(metricLine(node({ metricType: "money", currentUsd: 2000, targetUsd: 8000 }))).toBe(
        "USD 2.000 de 8.000",
      );
    });
    it("número con unidad", () => {
      expect(
        metricLine(node({ metricType: "number", currentValue: 9, targetValue: 45, unit: "materias" })),
      ).toBe("9 de 45 materias");
    });
    it("peso: dice cuánto sobra", () => {
      expect(metricLine(node({ metricType: "weight", currentValue: 83.4, targetValue: 78 }))).toBe(
        "83,4 kg → 78 kg · sobran 5,4 kg",
      );
    });
    it("peso sin registros no inventa un valor", () => {
      expect(metricLine(node({ metricType: "weight", currentValue: null, targetValue: 78 }))).toContain(
        "sin registros",
      );
    });
    it("metas y tareas", () => {
      expect(
        metricLine(
          node({
            metricType: "checklist",
            counts: { children: 2, childrenDone: 1, tasks: 3, tasksDone: 1, habits: 0, projects: 0 },
          }),
        ),
      ).toBe("2 de 5 pasos");
      expect(metricLine(node({ metricType: "checklist" }))).toContain("Sumale");
    });
    it("constancia", () => {
      expect(
        metricLine(
          node({
            metricType: "habit",
            adherence: 66.7,
            counts: { children: 0, childrenDone: 0, tasks: 0, tasksDone: 0, habits: 1, projects: 0 },
          }),
        ),
      ).toBe("Constancia 66,7% en 30 días");
      expect(metricLine(node({ metricType: "habit" }))).toContain("Vinculale");
    });
    it("hecho / no hecho", () => {
      expect(metricLine(node({}))).toBe("Pendiente");
      expect(metricLine(node({ status: "achieved" }))).toBe("Hecho");
    });
  });

  it("habitDays resume los días", () => {
    expect(habitDays([true, true, true, true, true, true, true])).toBe("Todos los días");
    expect(habitDays([true, false, true, false, true, false, false])).toBe("L X V");
    expect(habitDays([])).toBe("Sin días");
  });

  it("groupByHorizon ordena corto → vida y conserva los vacíos", () => {
    const groups = groupByHorizon([
      { id: "a", horizon: "long" as const },
      { id: "b", horizon: "short" as const },
    ]);
    expect(groups.map((g) => [g.horizon, g.items.length])).toEqual([
      ["short", 1],
      ["medium", 0],
      ["long", 1],
      ["life", 0],
    ]);
  });

  it("monthTitle", () => {
    expect(monthTitle("2027-02")).toBe("Febrero 2027");
  });

  it("fmtSessionWhen muestra día de la semana, fecha y hora", () => {
    expect(fmtSessionWhen("2026-12-15", "18:00", "2026-12-09")).toBe("mar 15 dic · 18:00");
  });

  it("countSeries cuenta las sesiones de una serie", () => {
    expect(countSeries("2026-12-15", [], 4)).toBe(1);
    expect(countSeries("2026-12-15", [1, 3], 3)).toBe(6);
    expect(countSeries("2026-12-16", [1], 1)).toBe(1);
  });
});
