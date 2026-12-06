import { z } from "zod";
import { EXAM_KEY } from "./config";
import { parseDecimal } from "./gpa";
import { createId, type StorageLike } from "./storage";

export interface ExamComponentInput {
  weight: number;
  score: number | null;
  isFinal: boolean;
}

export interface LetterCutoff {
  letter: string;
  min: number;
}

export type RequirementStatus = "needed" | "guaranteed" | "impossible";

export interface LetterRequirement {
  letter: string;
  min: number;
  status: RequirementStatus;
  /** Finalden alınması gereken en düşük puan (yuvarlanmamış). */
  required: number;
}

export type ExamInvalidReason = "weights" | "final" | "missing" | "score" | "cutoffs" | "finalMin";

export type ExamResult =
  | { kind: "invalid"; reason: ExamInvalidReason; weightSum: number }
  | {
      kind: "ok";
      /** Final dışındaki bileşenlerin toplam puana katkısı. */
      known: number;
      finalWeight: number;
      requirements: LetterRequirement[];
      /** Final puanı girildiyse dönem sonu başarı puanı. */
      total: number | null;
      letter: string | null;
      /** Final barajının altında kalındığı için harf notu en düşük nota düştüyse true. */
      belowFinalMin: boolean;
    };

export const DEFAULT_CUTOFFS: LetterCutoff[] = [
  { letter: "AA", min: 90 },
  { letter: "BA", min: 85 },
  { letter: "BB", min: 80 },
  { letter: "CB", min: 75 },
  { letter: "CC", min: 70 },
  { letter: "DC", min: 65 },
  { letter: "DD", min: 60 },
  { letter: "FD", min: 50 },
  { letter: "FF", min: 0 },
];

const EPS = 1e-9;
const validScore = (n: number) => Number.isFinite(n) && n >= 0 && n <= 100;

function letterFor(total: number, cutoffs: LetterCutoff[]): string | null {
  return cutoffs.find((c) => total + EPS >= c.min)?.letter ?? null;
}

export function calculateExam(params: {
  components: ExamComponentInput[];
  cutoffs: LetterCutoff[];
  finalMin?: number | null;
}): ExamResult {
  const { components, finalMin = null } = params;
  const weightSum = components.reduce((s, c) => s + (Number.isFinite(c.weight) ? c.weight : NaN), 0);
  const invalid = (reason: ExamInvalidReason): ExamResult => ({ kind: "invalid", reason, weightSum });

  if (components.some((c) => !Number.isFinite(c.weight) || c.weight <= 0) || Math.abs(weightSum - 100) > 1e-6) {
    return invalid("weights");
  }
  const finals = components.filter((c) => c.isFinal);
  const final = finals[0];
  if (finals.length !== 1 || !final) return invalid("final");

  const others = components.filter((c) => !c.isFinal);
  if (others.some((c) => c.score === null)) return invalid("missing");
  if (components.some((c) => c.score !== null && !validScore(c.score))) return invalid("score");
  if (finalMin !== null && !validScore(finalMin)) return invalid("finalMin");

  const cutoffs = [...params.cutoffs].sort((a, b) => b.min - a.min);
  if (cutoffs.length === 0 || cutoffs.some((c) => !c.letter.trim() || !validScore(c.min))) return invalid("cutoffs");

  const known = others.reduce((s, c) => s + (c.weight * (c.score ?? 0)) / 100, 0);
  const fw = final.weight / 100;
  const lowest = cutoffs[cutoffs.length - 1]!;

  const requirements: LetterRequirement[] = cutoffs
    .filter((c) => c !== lowest || c.min > 0)
    .map((c) => {
      let required = (c.min - known) / fw;
      if (finalMin !== null) required = Math.max(required, finalMin);
      const status: RequirementStatus =
        required > 100 + EPS ? "impossible" : required <= EPS ? "guaranteed" : "needed";
      return { letter: c.letter, min: c.min, status, required: Math.max(required, 0) };
    });

  let total: number | null = null;
  let letter: string | null = null;
  let belowFinalMin = false;
  if (final.score !== null) {
    total = known + fw * final.score;
    belowFinalMin = finalMin !== null && final.score + EPS < finalMin;
    letter = belowFinalMin ? lowest.letter : letterFor(total, cutoffs);
  }

  return { kind: "ok", known, finalWeight: final.weight, requirements, total, letter, belowFinalMin };
}

/** Gerekli puanı, sınav puanları tam sayı varsayımıyla yukarı yuvarlar. */
export function ceilScore(n: number): number {
  return Math.ceil(n - EPS);
}

const draftComponentSchema = z.object({
  id: z.string(),
  name: z.string(),
  weight: z.string(),
  score: z.string(),
  isFinal: z.boolean(),
});

export const examDraftSchema = z.object({
  components: z.array(draftComponentSchema).min(1),
  cutoffs: z.array(z.object({ letter: z.string(), min: z.string() })).min(1),
  finalMin: z.string(),
});

export type ExamDraft = z.infer<typeof examDraftSchema>;
export type ExamDraftComponent = z.infer<typeof draftComponentSchema>;

export function createExamComponent(partial: Partial<Omit<ExamDraftComponent, "id">> = {}): ExamDraftComponent {
  return { id: createId(), name: "", weight: "", score: "", isFinal: false, ...partial };
}

export function createDefaultExamDraft(): ExamDraft {
  return {
    components: [
      createExamComponent({ name: "Vize", weight: "40" }),
      createExamComponent({ name: "Final", weight: "60", isFinal: true }),
    ],
    cutoffs: DEFAULT_CUTOFFS.map((c) => ({ letter: c.letter, min: String(c.min) })),
    finalMin: "",
  };
}

export function parseNumber(v: string): number {
  return parseDecimal(v);
}

export function evaluateDraft(draft: ExamDraft): ExamResult {
  return calculateExam({
    components: draft.components.map((c) => ({
      weight: parseNumber(c.weight),
      score: c.score.trim() === "" ? null : parseNumber(c.score),
      isFinal: c.isFinal,
    })),
    cutoffs: draft.cutoffs.map((c) => ({ letter: c.letter, min: parseNumber(c.min) })),
    finalMin: draft.finalMin.trim() === "" ? null : parseNumber(draft.finalMin),
  });
}

export function loadExamDraft(storage: StorageLike | undefined): ExamDraft {
  try {
    const raw = storage?.getItem(EXAM_KEY);
    if (raw) {
      const parsed = examDraftSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
    }
  } catch {
    // Bozuk veya erişilemeyen kayıt: varsayılana dön.
  }
  return createDefaultExamDraft();
}

export function saveExamDraft(storage: StorageLike | undefined, draft: ExamDraft): void {
  try {
    storage?.setItem(EXAM_KEY, JSON.stringify(draft));
  } catch {
    // Depolama dolu veya kapalı olabilir; hesaplayıcı yine de çalışır.
  }
}
