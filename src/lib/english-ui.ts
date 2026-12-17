/** Textos y helpers puros de la pantalla Inglés. */

export type WordStatus = "new" | "learning" | "mastered";
export type ReviewResult = "good" | "ok" | "bad";
export type UsageContext = "class" | "chat" | "work" | "other";

export interface VocabWord {
  id: string;
  term: string;
  kind: string;
  sourcePhrase: string | null;
  source: string | null;
  meaning: string | null;
  example: string | null;
  sentences: string[] | null;
  status: WordStatus;
  step: number;
  nextReviewDate: string | null;
  addedDate: string;
  classDate: string | null;
  audioTermUrl: string | null;
  audioPhraseUrl: string | null;
  realUses?: number;
  lastUsedDate?: string | null;
  due?: boolean;
}

export interface VocabStats {
  total: number;
  byStatus: { new: number; learning: number; mastered: number };
  dueToday: number;
  reviews: { total: number; good: number; ok: number; bad: number };
  recallPct: number | null;
  usedReal: number;
  realUsages: number;
  usedPct: number | null;
  perWeek: { weekStart: string; added: number }[];
  challengesDone: number;
  pronunciationAvg: number | null;
}

export interface SpeakingChallenge {
  id: string;
  weekStart: string;
  topic: string;
  words: string[];
  minutes: number | null;
  status: "pending" | "done";
  usedWords: string[] | null;
  notes: string | null;
}

export interface PronunciationResult {
  id: string;
  text: string;
  score: number;
  /** La grabación no se entendió: conviene repetirla, no corregirla. */
  unclear: boolean;
  words: { word: string; status: "ok" | "close" | "practice" }[];
  /** En castellano, escrito como se lee. Nunca símbolos fonéticos. */
  tips: PronunciationTip[];
}

export interface PronunciationTip {
  word: string;
  sounded: string | null;
  say: string;
  tip: string | null;
}

export interface Candidate {
  term: string;
  kind: string;
  phrase: string | null;
  meaning: string | null;
}

export interface VocabToday {
  due: VocabWord[];
  yesterday: { date: string; words: VocabWord[] };
  nextClass: { classDate: string | null; words: VocabWord[] };
  challenge: SpeakingChallenge;
  stats: VocabStats;
  settings: {
    habitId: string | null;
    voiceId: string | null;
    personalContext: string | null;
    audioEnabled: boolean;
  };
}

export const STATUS_LABEL: Record<WordStatus, string> = {
  new: "Nueva",
  learning: "Aprendiendo",
  mastered: "Dominada",
};

export const KIND_LABEL: Record<string, string> = {
  word: "palabra",
  phrase: "frase",
  phrasal_verb: "phrasal verb",
  idiom: "idiom",
  slang: "slang",
};

export const CONTEXTS: { value: UsageContext; label: string }[] = [
  { value: "class", label: "En clase" },
  { value: "chat", label: "En una charla" },
  { value: "work", label: "En el trabajo" },
  { value: "other", label: "Otro" },
];

export const RESULTS: { value: ReviewResult; label: string }[] = [
  { value: "bad", label: "Mal" },
  { value: "ok", label: "Más o menos" },
  { value: "good", label: "Bien" },
];

/** Frase que se escucha y se practica: el ejemplo propio, o donde la leyó. */
export function phraseOf(w: {
  example?: string | null;
  sentences?: string[] | null;
  sourcePhrase?: string | null;
}): string | null {
  return w.example || w.sentences?.[0] || w.sourcePhrase || null;
}

/** Aviso al guardar una palabra: muestra el significado (el tuyo o el de la IA). */
export function savedWordToast(
  created: boolean,
  word: { term: string; meaning: string | null },
): { title: string; description: string } {
  return {
    title: `${created ? "Guardada" : "Ya la tenías"}: ${word.term}`,
    description:
      word.meaning || "Sin significado por ahora: completalo desde la lista",
  };
}

export function scoreLabel(score: number): {
  text: string;
  tone: "good" | "mid" | "bad";
} {
  if (score >= 85) return { text: "Salió muy bien", tone: "good" };
  if (score >= 60) return { text: "Bien, hay algo para pulir", tone: "mid" };
  return { text: "Para practicar", tone: "bad" };
}

/** "2027-02-04" -> "jue 4 feb" */
export function fmtShortDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d)
    .toLocaleDateString("es-AR", {
      weekday: "short",
      day: "numeric",
      month: "short",
    })
    .replace(/[.,]/g, "");
}

export function challengeTime(minutes: number | null): string {
  if (!minutes) return "Sin reloj";
  return `${minutes} minuto${minutes === 1 ? "" : "s"}`;
}

// ── Audio: de la grabación a lo que espera el backend (PCM mono 16 kHz) ──

export const TARGET_RATE = 16000;

export function mixToMono(channels: Float32Array[]): Float32Array {
  if (channels.length === 1) return channels[0];
  const out = new Float32Array(channels[0].length);
  for (const ch of channels) {
    for (let i = 0; i < out.length; i++) out[i] += ch[i] / channels.length;
  }
  return out;
}

/** Remuestreo lineal: alcanza para voz, y no depende de OfflineAudioContext. */
export function resampleLinear(
  src: Float32Array,
  fromRate: number,
  toRate: number,
): Float32Array {
  if (fromRate === toRate) return src;
  const length = Math.floor((src.length * toRate) / fromRate);
  const out = new Float32Array(length);
  const ratio = fromRate / toRate;
  for (let i = 0; i < length; i++) {
    const pos = i * ratio;
    const i0 = Math.floor(pos);
    const i1 = Math.min(i0 + 1, src.length - 1);
    out[i] = src[i0] + (src[i1] - src[i0]) * (pos - i0);
  }
  return out;
}

/** Float32 little-endian en base64 (en tramos: un audio largo rompe la pila). */
export function floatToBase64(samples: Float32Array): string {
  const bytes = new Uint8Array(
    samples.buffer,
    samples.byteOffset,
    samples.byteLength,
  );
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

/** Blob grabado -> base64 de PCM mono 16 kHz. Solo en el navegador. */
export async function blobToPcmBase64(blob: Blob): Promise<string> {
  const Ctx: typeof AudioContext =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  const ctx = new Ctx();
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) =>
      decoded.getChannelData(i),
    );
    return floatToBase64(
      resampleLinear(mixToMono(channels), decoded.sampleRate, TARGET_RATE),
    );
  } finally {
    ctx.close().catch(() => undefined);
  }
}

/** Texto de la tarjeta de inglés en /hoy: lo que toca hacer primero. */
export function todaySummary(s: {
  due: number;
  yesterday: number;
  classWords: number;
  total: number;
}): { title: string; subtitle: string } {
  if (s.due > 0) {
    return {
      title: `${s.due} para repasar`,
      subtitle: s.yesterday
        ? `${s.yesterday} de ayer para armar frases`
        : "Te lleva un par de minutos",
    };
  }
  if (!s.total) {
    return {
      title: "Cargá tu primera palabra",
      subtitle: "Leé 15 minutos y anotá lo nuevo",
    };
  }
  return {
    title: "Repaso al día",
    subtitle: s.classWords
      ? `${s.classWords} preparadas para la clase`
      : `${s.total} guardadas · anotá las de hoy`,
  };
}

/** Intentos de pronunciación (del más nuevo al más viejo) -> evolución. */
export function scoreTrend(attempts: { score: number }[]): {
  scores: number[];
  delta: number | null;
} {
  const scores = attempts.map((a) => a.score).reverse();
  return {
    scores,
    delta: scores.length > 1 ? scores[scores.length - 1] - scores[0] : null,
  };
}

/** Blob grabado -> base64 del archivo tal cual (para transcribir). */
export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

export interface SpeakingResult {
  transcript: string;
  usedWords: string[];
  suggestions: { said: string; better: string }[];
  summary: string | null;
}

export interface VoiceNoteResult {
  transcript: string;
  marked: { term: string; note: string | null }[];
  usedReal: number | null;
}
