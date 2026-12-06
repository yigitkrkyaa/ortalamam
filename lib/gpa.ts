import type { GradeEntry, RepeatPolicy, Thresholds } from "./schemas";

export const MIN_CREDIT_EXCLUSIVE = 0;
export const MAX_CREDIT = 30;

export interface CourseInput {
  id?: string;
  code?: string;
  name?: string;
  credit: number | string | null;
  grade: string;
}

export interface SemesterInput {
  id?: string;
  name?: string;
  courses: CourseInput[];
}

export interface GpaResult {
  /** Ortalamaya katılan derslerin ağırlıklı ortalaması; hiç ders yoksa null. */
  gpa: number | null;
  /** Σ(kredi × katsayı) */
  totalPoints: number;
  /** Ortalamaya katılan toplam kredi */
  gpaCredits: number;
  /** Geçilen derslerin kredisi (MU/G/YT dahil) */
  completedCredits: number;
  /** Hesaba katılan (geçerli kredi ve notu olan) ders sayısı */
  courseCount: number;
}

export type CreditError = "empty" | "invalid" | "range";

const DECIMAL_RE = /^-?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/;

/** Ondalık sayıyı (virgül veya nokta) katı biçimde okur; "0xA", "1e3" gibi gösterimleri reddeder. */
export function parseDecimal(value: string): number {
  const trimmed = value.trim();
  if (!DECIMAL_RE.test(trimmed)) return NaN;
  return Number(trimmed.replace(",", "."));
}

export function parseCredit(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const n = typeof value === "number" ? value : parseDecimal(value);
  if (!Number.isFinite(n) || n <= MIN_CREDIT_EXCLUSIVE || n > MAX_CREDIT) return null;
  return n;
}

export function validateCredit(value: string): CreditError | null {
  const trimmed = value.trim();
  if (trimmed === "") return "empty";
  const n = parseDecimal(trimmed);
  if (!Number.isFinite(n)) return "invalid";
  if (n <= MIN_CREDIT_EXCLUSIVE || n > MAX_CREDIT) return "range";
  return null;
}

export function findGrade(scale: GradeEntry[], letter: string): GradeEntry | undefined {
  if (!letter) return undefined;
  return scale.find((e) => e.letter === letter);
}

interface ResolvedCourse {
  index: number;
  credit: number;
  entry: GradeEntry;
  course: CourseInput;
}

function resolve(course: CourseInput, scale: GradeEntry[], index: number): ResolvedCourse | null {
  const credit = parseCredit(course.credit);
  const entry = findGrade(scale, course.grade);
  if (credit === null || !entry) return null;
  return { index, credit, entry, course };
}

function summarize(resolved: ResolvedCourse[], completedCredits: number): GpaResult {
  let totalPoints = 0;
  let gpaCredits = 0;
  for (const r of resolved) {
    if (!r.entry.inGpa) continue;
    totalPoints += r.credit * r.entry.points;
    gpaCredits += r.credit;
  }
  return {
    gpa: gpaCredits > 0 ? totalPoints / gpaCredits : null,
    totalPoints,
    gpaCredits,
    completedCredits,
    courseCount: resolved.length,
  };
}

/** YANO: sadece verilen dönemin dersleri. */
export function calculateSemester(courses: CourseInput[], scale: GradeEntry[]): GpaResult {
  const resolved = courses
    .map((c, i) => resolve(c, scale, i))
    .filter((r): r is ResolvedCourse => r !== null);
  const completed = resolved.filter((r) => r.entry.passing).reduce((s, r) => s + r.credit, 0);
  return summarize(resolved, completed);
}

export function normalizeCode(code: string | undefined): string {
  return (code ?? "").toLocaleUpperCase("tr-TR").replace(/İ/g, "I").replace(/\s+/g, "");
}

export function normalizeName(name: string | undefined): string {
  return (name ?? "").toLocaleLowerCase("tr-TR").replace(/ı/g, "i").trim().replace(/\s+/g, " ");
}

/**
 * Farklı dönemlerde aynı ders kodunu (kod yoksa aynı ders adını) taşıyan dersleri gruplar.
 * Kodları farklı olan dersler adları aynı olsa da eşleşmez; aynı dönemdeki dersler hiç eşleşmez.
 * `semesterOf` verilmezse her ders ayrı dönemde sayılır.
 * Dönüş: her dersin (düz listede) grup kimliği.
 */
export function groupRepeatedCourses(courses: CourseInput[], semesterOf?: number[]): number[] {
  const parent = courses.map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]!]!;
      i = parent[i]!;
    }
    return i;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
  };
  const sem = (i: number) => semesterOf?.[i] ?? i;
  const codes = courses.map((c) => normalizeCode(c.code));
  const groupCode = codes.slice();
  const unionByName = (a: number, b: number) => {
    const ca = groupCode[find(a)];
    const cb = groupCode[find(b)];
    if (ca && cb && ca !== cb) return;
    union(a, b);
    groupCode[find(a)] = ca || cb || "";
  };
  const byCode = new Map<string, number[]>();
  const byName = new Map<string, number[]>();
  courses.forEach((c, i) => {
    const code = codes[i]!;
    const name = normalizeName(c.name);
    if (code) {
      const prev = byCode.get(code) ?? [];
      for (const j of prev) if (sem(j) !== sem(i)) union(j, i);
      byCode.set(code, [...prev, i]);
    }
    if (name) {
      const prev = byName.get(name) ?? [];
      for (const j of prev) if (sem(j) !== sem(i) && (!code || !codes[j])) unionByName(j, i);
      byName.set(name, [...prev, i]);
    }
  });
  return courses.map((_, i) => find(i));
}

/** GANO: tüm dönemler, tekrar edilen ders kuralına göre. Dönem sırası = alınma sırası. */
export function calculateCumulative(
  semesters: SemesterInput[],
  scale: GradeEntry[],
  repeatPolicy: RepeatPolicy = "latest",
): GpaResult {
  const flat = semesters.flatMap((s) => s.courses);
  const semesterIndex = semesters.flatMap((s, si) => s.courses.map(() => si));
  const resolved = flat
    .map((c, i) => resolve(c, scale, i))
    .filter((r): r is ResolvedCourse => r !== null);
  const groups = groupRepeatedCourses(
    resolved.map((r) => r.course),
    resolved.map((r) => semesterIndex[r.index]!),
  );

  const latestByGroup = new Map<number, ResolvedCourse>();
  const latestPassingByGroup = new Map<number, ResolvedCourse>();
  resolved.forEach((r, i) => {
    const gid = groups[i]!;
    latestByGroup.set(gid, r);
    if (r.entry.passing) latestPassingByGroup.set(gid, r);
  });

  const completed = [...latestPassingByGroup.values()].reduce((s, r) => s + r.credit, 0);
  const counted = repeatPolicy === "latest" ? [...latestByGroup.values()] : resolved;
  return summarize(counted, completed);
}

/** Kümülatif GANO'nun dönem dönem gelişimi. */
export function cumulativeProgression(
  semesters: SemesterInput[],
  scale: GradeEntry[],
  repeatPolicy: RepeatPolicy = "latest",
): { yano: number | null; gano: number | null }[] {
  return semesters.map((s, i) => ({
    yano: calculateSemester(s.courses, scale).gpa,
    gano: calculateCumulative(semesters.slice(0, i + 1), scale, repeatPolicy).gpa,
  }));
}

/** Normal yuvarlama (yarım yukarı), kayan nokta hatalarına dayanıklı. */
export function roundTo(value: number, digits = 2): number {
  const factor = 10 ** digits;
  const shifted = Number((value * factor).toPrecision(12));
  return Math.round(shifted) / factor;
}

export function formatGpa(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "–";
  return roundTo(value, 2).toFixed(2);
}

export function formatCredit(value: number): string {
  return Number.isInteger(value) ? String(value) : String(roundTo(value, 2));
}

export type TargetResult =
  | { kind: "invalid"; reason: "target" | "credits" }
  | { kind: "guaranteed" }
  | { kind: "normal"; required: number }
  | { kind: "exceeds"; required: number; termsNeeded: number | null };

/**
 * Hedef GANO için gelecek dönemde gereken ortalama.
 * termsNeeded: her biri `nextCredits` kredilik, tam `maxPoints` ile geçen dönem sayısı (null = ulaşılamaz).
 */
export function calculateTarget(params: {
  currentPoints: number;
  currentCredits: number;
  target: number;
  nextCredits: number;
  maxPoints?: number;
}): TargetResult {
  const { currentPoints, currentCredits, target, nextCredits } = params;
  const maxPoints = params.maxPoints ?? 4;
  if (!Number.isFinite(target) || target < 0 || target > maxPoints) {
    return { kind: "invalid", reason: "target" };
  }
  if (!Number.isFinite(nextCredits) || nextCredits <= 0) {
    return { kind: "invalid", reason: "credits" };
  }
  const required = (target * (currentCredits + nextCredits) - currentPoints) / nextCredits;
  const eps = 1e-9;
  if (required <= eps) return { kind: "guaranteed" };
  if (required <= maxPoints + eps) return { kind: "normal", required };

  if (target >= maxPoints - eps) return { kind: "exceeds", required, termsNeeded: null };
  const deficit = target * currentCredits - currentPoints;
  const perTerm = nextCredits * (maxPoints - target);
  const termsNeeded = Math.ceil(deficit / perTerm - eps);
  return { kind: "exceeds", required, termsNeeded };
}

export type StandingLevel = "high-honor" | "honor" | "pass" | "warning";

export function getStanding(gpa: number | null, thresholds: Thresholds): StandingLevel | null {
  if (gpa === null) return null;
  const v = roundTo(gpa, 2);
  if (v >= thresholds.highHonor) return "high-honor";
  if (v >= thresholds.honor) return "honor";
  if (v >= thresholds.pass) return "pass";
  return "warning";
}

export function gradeDistribution(
  semesters: SemesterInput[],
  scale: GradeEntry[],
): { letter: string; count: number }[] {
  const counts = new Map<string, number>(scale.map((e) => [e.letter, 0]));
  for (const s of semesters) {
    for (const c of s.courses) {
      if (counts.has(c.grade)) counts.set(c.grade, counts.get(c.grade)! + 1);
    }
  }
  return scale.map((e) => ({ letter: e.letter, count: counts.get(e.letter) ?? 0 }));
}
