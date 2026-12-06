import { z } from "zod";

export const CURRENT_VERSION = 1;
export const MAX_SEMESTERS = 30;
export const MAX_COURSES_PER_SEMESTER = 100;

export const gradeEntrySchema = z.object({
  letter: z.string().trim().min(1).max(8),
  points: z.number().min(0).max(10),
  inGpa: z.boolean(),
  passing: z.boolean(),
});

export const courseSchema = z.object({
  id: z.string().min(1),
  code: z.string().max(32).default(""),
  name: z.string().max(120).default(""),
  credit: z.string().max(10).default(""),
  grade: z.string().max(8).default(""),
});

export const semesterSchema = z.object({
  id: z.string().min(1),
  name: z.string().max(80),
  courses: z.array(courseSchema).max(MAX_COURSES_PER_SEMESTER),
});

export const thresholdsSchema = z.object({
  highHonor: z.number().min(0).max(10),
  honor: z.number().min(0).max(10),
  pass: z.number().min(0).max(10),
});

export const scaleIdSchema = z.enum(["standard", "plusminus", "custom"]);

export const settingsSchema = z.object({
  scaleId: scaleIdSchema,
  scale: z.array(gradeEntrySchema).min(1).max(40),
  creditType: z.enum(["akts", "yerel"]),
  repeatPolicy: z.enum(["latest", "all"]),
  thresholds: thresholdsSchema,
});

export const appDataSchema = z.object({
  version: z.literal(CURRENT_VERSION),
  semesters: z.array(semesterSchema).max(MAX_SEMESTERS),
  settings: settingsSchema,
});

export type GradeEntry = z.infer<typeof gradeEntrySchema>;
export type Course = z.infer<typeof courseSchema>;
export type Semester = z.infer<typeof semesterSchema>;
export type Thresholds = z.infer<typeof thresholdsSchema>;
export type ScaleId = z.infer<typeof scaleIdSchema>;
export type Settings = z.infer<typeof settingsSchema>;
export type AppData = z.infer<typeof appDataSchema>;
export type RepeatPolicy = Settings["repeatPolicy"];
export type CreditType = Settings["creditType"];
