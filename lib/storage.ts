import { z } from "zod";
import { BACKUP_KEY, EXAM_KEY, STORAGE_KEY } from "./config";
import { DEFAULT_THRESHOLDS, STANDARD_SCALE, cloneScale } from "./grade-scales";
import {
  CURRENT_VERSION,
  appDataSchema,
  courseSchema,
  type AppData,
  type Course,
  type Semester,
} from "./schemas";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function createDefaultData(): AppData {
  return {
    version: CURRENT_VERSION,
    semesters: [],
    settings: {
      scaleId: "standard",
      scale: cloneScale(STANDARD_SCALE),
      creditType: "akts",
      repeatPolicy: "latest",
      thresholds: { ...DEFAULT_THRESHOLDS },
    },
  };
}

export function createCourse(partial: Partial<Omit<Course, "id">> = {}): Course {
  return { id: createId(), code: "", name: "", credit: "", grade: "", ...partial };
}

export function createSemester(name: string, courses: Course[] = []): Semester {
  return { id: createId(), name, courses };
}

/** Sürüm 0: `version` alanı ve ayarları olmayan, kredisi sayı olarak saklanan ilk biçim. */
const v0Schema = z.object({
  version: z.literal(0).optional(),
  semesters: z.array(
    z.object({
      id: z.string().optional(),
      name: z.string(),
      courses: z.array(
        z.object({
          id: z.string().optional(),
          code: z.string().optional(),
          name: z.string().optional(),
          credit: z.union([z.number(), z.string()]).optional(),
          grade: z.string().optional(),
        }),
      ),
    }),
  ),
});

export function migrate(input: unknown): unknown {
  if (typeof input !== "object" || input === null) return input;
  const version = (input as { version?: unknown }).version;
  if (version === undefined || version === 0) {
    const parsed = v0Schema.safeParse(input);
    if (!parsed.success) return input;
    const base = createDefaultData();
    return {
      ...base,
      semesters: parsed.data.semesters.map((s) => ({
        id: s.id ?? createId(),
        name: s.name,
        courses: s.courses.map((c) =>
          courseSchema.parse({
            id: c.id ?? createId(),
            code: c.code ?? "",
            name: c.name ?? "",
            credit: c.credit === undefined ? "" : String(c.credit),
            grade: c.grade ?? "",
          }),
        ),
      })),
    };
  }
  return input;
}

export type ParseResult =
  | { kind: "empty" }
  | { kind: "ok"; data: AppData; migrated: boolean }
  | { kind: "error"; message: string };

/** Ham JSON metnini doğrular, gerekirse eski sürümden taşır. Asla hata fırlatmaz. */
export function parseAppData(raw: string | null | undefined): ParseResult {
  if (raw === null || raw === undefined || raw.trim() === "") return { kind: "empty" };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { kind: "error", message: "Geçersiz JSON" };
  }
  return validateAppData(json);
}

export function validateAppData(json: unknown): ParseResult {
  const originalVersion =
    typeof json === "object" && json !== null ? (json as { version?: unknown }).version : undefined;
  const migrated = migrate(json);
  const result = appDataSchema.safeParse(migrated);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue?.path.join(".") || "kök";
    return { kind: "error", message: `${path}: ${issue?.message ?? "geçersiz veri"}` };
  }
  return { kind: "ok", data: result.data, migrated: originalVersion !== CURRENT_VERSION };
}

export type LoadResult =
  | { status: "empty"; data: AppData }
  | { status: "ok"; data: AppData }
  | { status: "corrupt"; data: AppData; message: string };

export function loadData(storage: StorageLike | null | undefined): LoadResult {
  if (!storage) return { status: "empty", data: createDefaultData() };
  let raw: string | null = null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { status: "empty", data: createDefaultData() };
  }
  const parsed = parseAppData(raw);
  if (parsed.kind === "empty") return { status: "empty", data: createDefaultData() };
  if (parsed.kind === "ok") return { status: "ok", data: parsed.data };
  try {
    storage.setItem(BACKUP_KEY, raw ?? "");
    storage.removeItem(STORAGE_KEY);
  } catch {
    // depolama dolu veya erişilemiyor olabilir; uygulama yine de açılmalı
  }
  return { status: "corrupt", data: createDefaultData(), message: parsed.message };
}

export function saveData(storage: StorageLike | null | undefined, data: AppData): boolean {
  if (!storage || !appDataSchema.safeParse(data).success) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearData(storage: StorageLike | null | undefined): void {
  try {
    storage?.removeItem(STORAGE_KEY);
    storage?.removeItem(EXAM_KEY);
  } catch {
    // yok say
  }
}

export function serializeForExport(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

export function createSampleData(): AppData {
  const data = createDefaultData();
  const c = (code: string, name: string, credit: string, grade: string) =>
    createCourse({ code, name, credit, grade });
  data.semesters = [
    createSemester("1. Yarıyıl (Güz 2024)", [
      c("MAT101", "Matematik I", "6", "CB"),
      c("FIZ101", "Fizik I", "5", "FF"),
      c("BIL101", "Bilgisayar Mühendisliğine Giriş", "4", "AA"),
      c("TDL101", "Türk Dili I", "2", "BA"),
      c("ING101", "İngilizce I", "3", "MU"),
    ]),
    createSemester("2. Yarıyıl (Bahar 2025)", [
      c("MAT102", "Matematik II", "6", "BB"),
      c("FIZ102", "Fizik II", "5", "CC"),
      c("BIL102", "Programlamaya Giriş", "6", "BA"),
      c("TDL102", "Türk Dili II", "2", "AA"),
    ]),
    createSemester("3. Yarıyıl (Güz 2025)", [
      c("FIZ101", "Fizik I", "5", "CB"),
      c("BIL201", "Veri Yapıları", "6", "BB"),
      c("MAT201", "Lineer Cebir", "5", "DC"),
      c("BIL203", "Ayrık Matematik", "5", "BA"),
      c("STJ200", "Staj I", "3", "G"),
    ]),
  ];
  return data;
}
