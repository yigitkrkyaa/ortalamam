"use client";

import { memo, useEffect, useId, useRef, type KeyboardEvent } from "react";
import { GRADE_DESCRIPTIONS } from "@/lib/grade-scales";
import { findGrade, validateCredit } from "@/lib/gpa";
import type { Course, GradeEntry } from "@/lib/schemas";
import { CopyIcon, TrashIcon } from "./icons";

export interface CourseRowProps {
  course: Course;
  index: number;
  scale: GradeEntry[];
  creditLabel: string;
  isLast: boolean;
  autoFocus: boolean;
  /** Simülasyonda asıl verideki not (değiştiyse vurgulamak için). */
  originalGrade?: string;
  onChange: (courseId: string, patch: Partial<Omit<Course, "id">>) => void;
  onRemove: (courseId: string) => void;
  onDuplicate: (courseId: string) => void;
  onEnterLast: () => void;
  onFocused: () => void;
}

const CREDIT_ERRORS = {
  empty: "Kredi gir.",
  invalid: "Kredi bir sayı olmalı.",
  range: "Kredi 0'dan büyük, en fazla 30 olmalı.",
} as const;

function CourseRowInner({
  course,
  index,
  scale,
  creditLabel,
  isLast,
  autoFocus,
  originalGrade,
  onChange,
  onRemove,
  onDuplicate,
  onEnterLast,
  onFocused,
}: CourseRowProps) {
  const id = useId();
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus) {
      codeRef.current?.focus();
      onFocused();
    }
  }, [autoFocus, onFocused]);

  const touched = course.name.trim() !== "" || course.credit.trim() !== "" || course.grade !== "" || course.code.trim() !== "";
  const nameError = touched && course.name.trim() === "" ? "Ders adı boş olamaz." : null;
  const creditCode = touched ? validateCredit(course.credit) : null;
  const creditError = creditCode ? CREDIT_ERRORS[creditCode] : null;
  const gradeMissing = course.grade !== "" && !findGrade(scale, course.grade);
  const gradeError = gradeMissing
    ? `"${course.grade}" not tablosunda yok.`
    : touched && course.grade === ""
      ? "Not seç."
      : null;
  const simChanged = originalGrade !== undefined && originalGrade !== course.grade;

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (isLast) onEnterLast();
    }
  };

  const label = course.name.trim() || `${index + 1}. ders`;
  const labelCls = "mb-1 block text-xs font-medium text-slate-600 md:sr-only dark:text-slate-400";
  const errCls = "mt-1 text-xs text-rose-600 dark:text-rose-400";

  return (
    <li
      className={`grid grid-cols-6 gap-x-2 gap-y-2 rounded-xl border p-3 md:grid-cols-[7.5rem_minmax(0,1fr)_5.5rem_7.5rem_auto] md:items-start md:rounded-none md:border-0 md:border-t md:p-0 md:py-2 print:grid-cols-[7.5rem_minmax(0,1fr)_5.5rem_7.5rem] print:rounded-none print:border-0 print:border-t print:p-0 print:py-1 ${
        simChanged
          ? "border-amber-400 bg-amber-50 dark:border-amber-500 dark:bg-amber-950/40"
          : "border-slate-200 dark:border-slate-800"
      }`}
    >
      <div className="order-2 col-span-2 md:order-none md:col-span-1 print:col-span-1">
        <label htmlFor={`${id}-code`} className={labelCls}>
          Ders kodu
        </label>
        <input
          ref={codeRef}
          id={`${id}-code`}
          className="field uppercase"
          value={course.code}
          maxLength={32}
          placeholder="Opsiyonel"
          autoComplete="off"
          onChange={(e) => onChange(course.id, { code: e.target.value })}
          onKeyDown={onKeyDown}
        />
      </div>
      <div className="order-1 col-span-6 md:order-none md:col-span-1 print:col-span-1">
        <label htmlFor={`${id}-name`} className={labelCls}>
          Ders adı
        </label>
        <input
          id={`${id}-name`}
          className="field"
          value={course.name}
          maxLength={120}
          placeholder="Örn. Matematik I"
          autoComplete="off"
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? `${id}-name-err` : undefined}
          onChange={(e) => onChange(course.id, { name: e.target.value })}
          onKeyDown={onKeyDown}
        />
        {nameError && (
          <p id={`${id}-name-err`} className={errCls}>
            {nameError}
          </p>
        )}
      </div>
      <div className="order-3 col-span-2 md:order-none md:col-span-1 print:col-span-1">
        <label htmlFor={`${id}-credit`} className={labelCls}>
          {creditLabel}
        </label>
        <input
          id={`${id}-credit`}
          className="field"
          value={course.credit}
          inputMode="decimal"
          maxLength={10}
          placeholder="0"
          autoComplete="off"
          aria-invalid={creditError ? true : undefined}
          aria-describedby={creditError ? `${id}-credit-err` : undefined}
          onChange={(e) => onChange(course.id, { credit: e.target.value })}
          onKeyDown={onKeyDown}
        />
        {creditError && (
          <p id={`${id}-credit-err`} className={errCls}>
            {creditError}
          </p>
        )}
      </div>
      <div className="order-4 col-span-2 md:order-none md:col-span-1 print:col-span-1">
        <label htmlFor={`${id}-grade`} className={labelCls}>
          Harf notu
        </label>
        <select
          id={`${id}-grade`}
          className="field pr-7"
          value={course.grade}
          aria-invalid={gradeError ? true : undefined}
          aria-describedby={gradeError ? `${id}-grade-err` : simChanged ? `${id}-sim` : undefined}
          onChange={(e) => onChange(course.id, { grade: e.target.value })}
        >
          <option value="">Seç</option>
          {gradeMissing && <option value={course.grade}>{course.grade} (tabloda yok)</option>}
          {scale.map((g) => (
            <option key={g.letter} value={g.letter}>
              {g.letter}
              {g.inGpa ? ` (${g.points.toFixed(2)})` : GRADE_DESCRIPTIONS[g.letter] ? ` (${GRADE_DESCRIPTIONS[g.letter]})` : " (ortalamaya katılmaz)"}
            </option>
          ))}
        </select>
        {gradeError && (
          <p id={`${id}-grade-err`} className={errCls}>
            {gradeError}
          </p>
        )}
        {simChanged && !gradeError && (
          <p id={`${id}-sim`} className="mt-1 text-xs text-amber-800 dark:text-amber-300">
            Asıl not: {originalGrade || "yok"}
          </p>
        )}
      </div>
      <div className="order-5 col-span-6 flex justify-end gap-1 md:order-none md:col-span-1 md:pt-0.5 print:hidden">
        <button
          type="button"
          className="btn-icon"
          onClick={() => onDuplicate(course.id)}
          aria-label={`${label} dersini kopyala`}
          title="Kopyala"
        >
          <CopyIcon />
        </button>
        <button
          type="button"
          className="btn-icon hover:text-rose-600 dark:hover:text-rose-400"
          onClick={() => onRemove(course.id)}
          aria-label={`${label} dersini sil`}
          title="Sil"
        >
          <TrashIcon />
        </button>
      </div>
    </li>
  );
}

const CourseRow = memo(CourseRowInner);
export default CourseRow;
