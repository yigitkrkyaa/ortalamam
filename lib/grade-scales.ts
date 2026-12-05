import type { GradeEntry, ScaleId, Thresholds } from "./schemas";

const g = (letter: string, points: number, passing = true): GradeEntry => ({
  letter,
  points,
  inGpa: true,
  passing,
});

const nonGpa = (letter: string, passing: boolean): GradeEntry => ({
  letter,
  points: 0,
  inGpa: false,
  passing,
});

const NON_GPA_GRADES: GradeEntry[] = [
  nonGpa("MU", true),
  nonGpa("G", true),
  nonGpa("P", true),
  nonGpa("YT", true),
  nonGpa("YZ", false),
];

export const STANDARD_SCALE: GradeEntry[] = [
  g("AA", 4),
  g("BA", 3.5),
  g("BB", 3),
  g("CB", 2.5),
  g("CC", 2),
  g("DC", 1.5),
  g("DD", 1),
  g("FD", 0.5, false),
  g("FF", 0, false),
  g("DZ", 0, false),
  ...NON_GPA_GRADES,
];

export const PLUS_MINUS_SCALE: GradeEntry[] = [
  g("A", 4),
  g("A-", 3.7),
  g("B+", 3.3),
  g("B", 3),
  g("B-", 2.7),
  g("C+", 2.3),
  g("C", 2),
  g("C-", 1.7),
  g("D+", 1.3),
  g("D", 1),
  g("F", 0, false),
  g("DZ", 0, false),
  ...NON_GPA_GRADES,
];

export const SCALE_PRESETS: Record<Exclude<ScaleId, "custom">, { label: string; scale: GradeEntry[] }> = {
  standard: { label: "Standart (AA–FF)", scale: STANDARD_SCALE },
  plusminus: { label: "Artılı/eksili (A, A-, B+, B, ...)", scale: PLUS_MINUS_SCALE },
};

export const GRADE_DESCRIPTIONS: Record<string, string> = {
  DZ: "devamsız",
  MU: "muaf",
  G: "geçti",
  P: "geçti",
  YT: "yeterli",
  YZ: "yetersiz",
};

export const DEFAULT_THRESHOLDS: Thresholds = { highHonor: 3.5, honor: 3, pass: 2 };

export function cloneScale(scale: GradeEntry[]): GradeEntry[] {
  return scale.map((e) => ({ ...e }));
}
