import { describe, expect, it } from "vitest";
import {
  todaySummary,
  scoreTrend,
  floatToBase64,
  mixToMono,
  resampleLinear,
  scoreLabel,
  fmtShortDate,
  challengeTime,
  phraseOf,
  savedWordToast,
} from "./english-ui";

describe("savedWordToast", () => {
  it("palabra nueva: muestra el significado que se guardo", () => {
    expect(savedWordToast(true, { term: "albeit", meaning: "aunque, si bien" })).toEqual({
      title: "Guardada: albeit",
      description: "aunque, si bien",
    });
  });

  it("si no hubo significado avisa que se completa despues", () => {
    expect(savedWordToast(true, { term: "arvo", meaning: null })).toEqual({
      title: "Guardada: arvo",
      description: "Sin significado por ahora: completalo desde la lista",
    });
  });

  it("ya la tenia: lo dice y muestra el significado", () => {
    expect(savedWordToast(false, { term: "arvo", meaning: "la tarde" })).toEqual({
      title: "Ya la tenías: arvo",
      description: "la tarde",
    });
  });
});

describe("english-ui", () => {
  it("floatToBase64: Float32 little-endian, ida y vuelta", () => {
    const src = new Float32Array([0, 0.5, -1, 0.25]);
    const b64 = floatToBase64(src);
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    expect(bytes.length).toBe(16);
    const back = new Float32Array(bytes.buffer);
    expect(Array.from(back)).toEqual([0, 0.5, -1, 0.25]);
  });

  it("floatToBase64 aguanta audios largos sin romper la pila", () => {
    const b64 = floatToBase64(new Float32Array(16000 * 20));
    expect(b64.length).toBeGreaterThan(400000);
  });

  it("mixToMono promedia los canales", () => {
    const mono = mixToMono([
      new Float32Array([1, 0, -1]),
      new Float32Array([0, 0, 1]),
    ]);
    expect(Array.from(mono)).toEqual([0.5, 0, 0]);
  });

  it("resampleLinear: de 48k a 16k queda un tercio de las muestras", () => {
    const src = new Float32Array(48000).map((_, i) => i / 48000);
    const out = resampleLinear(src, 48000, 16000);
    expect(out.length).toBe(16000);
    expect(out[0]).toBeCloseTo(0);
    expect(out[8000]).toBeCloseTo(0.5, 3);
  });

  it("resampleLinear no toca lo que ya esta a 16k", () => {
    const src = new Float32Array([0.1, 0.2]);
    expect(resampleLinear(src, 16000, 16000)).toBe(src);
  });

  it("scoreLabel traduce el puntaje a algo accionable", () => {
    expect(scoreLabel(92).text).toBe("Salió muy bien");
    expect(scoreLabel(70).text).toBe("Bien, hay algo para pulir");
    expect(scoreLabel(30).text).toBe("Para practicar");
    expect(scoreLabel(92).tone).toBe("good");
    expect(scoreLabel(30).tone).toBe("bad");
  });

  it("fmtShortDate: 2027-02-04 -> jue 4 feb", () => {
    expect(fmtShortDate("2027-02-04")).toBe("jue 4 feb");
  });

  it("challengeTime", () => {
    expect(challengeTime(null)).toBe("Sin reloj");
    expect(challengeTime(1)).toBe("1 minuto");
    expect(challengeTime(3)).toBe("3 minutos");
  });

  it("phraseOf: el ejemplo propio, si no su frase, si no donde la leyo", () => {
    expect(phraseOf({ example: "Mine", sourcePhrase: "Book" })).toBe("Mine");
    expect(phraseOf({ sentences: ["Own"], sourcePhrase: "Book" })).toBe("Own");
    expect(phraseOf({ sourcePhrase: "Book" })).toBe("Book");
    expect(phraseOf({})).toBeNull();
  });
});

describe("todaySummary", () => {
  it("con repaso pendiente lo pone primero", () => {
    expect(todaySummary({ due: 3, yesterday: 2, classWords: 0, total: 10 })).toEqual({
      title: "3 para repasar",
      subtitle: "2 de ayer para armar frases",
    });
  });
  it("una sola palabra va en singular", () => {
    expect(todaySummary({ due: 1, yesterday: 0, classWords: 0, total: 4 }).title).toBe(
      "1 para repasar",
    );
  });
  it("sin repaso pero con clase preparada", () => {
    expect(todaySummary({ due: 0, yesterday: 0, classWords: 5, total: 9 })).toEqual({
      title: "Repaso al día",
      subtitle: "5 preparadas para la clase",
    });
  });
  it("sin nada cargado invita a empezar", () => {
    expect(todaySummary({ due: 0, yesterday: 0, classWords: 0, total: 0 })).toEqual({
      title: "Cargá tu primera palabra",
      subtitle: "Leé 15 minutos y anotá lo nuevo",
    });
  });
  it("todo al día", () => {
    expect(todaySummary({ due: 0, yesterday: 0, classWords: 0, total: 7 })).toEqual({
      title: "Repaso al día",
      subtitle: "7 guardadas · anotá las de hoy",
    });
  });
});

describe("scoreTrend", () => {
  it("ordena del más viejo al más nuevo y dice cuánto cambió", () => {
    expect(scoreTrend([{ score: 90 }, { score: 70 }, { score: 60 }])).toEqual({
      scores: [60, 70, 90],
      delta: 30,
    });
  });
  it("con un solo intento no hay cambio que mostrar", () => {
    expect(scoreTrend([{ score: 80 }])).toEqual({ scores: [80], delta: null });
  });
});
