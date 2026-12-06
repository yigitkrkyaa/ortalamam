"use client";

import { memo, useCallback, useId, useMemo } from "react";
import { calculateSemester, formatCredit, formatGpa, parseCredit } from "@/lib/gpa";
import type { DataAction } from "@/lib/reducer";
import { MAX_COURSES_PER_SEMESTER, type Course, type GradeEntry, type Semester } from "@/lib/schemas";
import { createCourse } from "@/lib/storage";
import CourseRow from "./CourseRow";
import { DownIcon, PlusIcon, TrashIcon, UpIcon } from "./icons";

export interface SemesterCardProps {
  semester: Semester;
  index: number;
  total: number;
  scale: GradeEntry[];
  creditLabel: string;
  focusCourseId: string | null;
  originalGrades?: Map<string, string>;
  dispatch: (action: DataAction) => void;
  onRequestRemove: (semester: Semester) => void;
  onFocusCourse: (courseId: string | null) => void;
}

function SemesterCardInner({
  semester,
  index,
  total,
  scale,
  creditLabel,
  focusCourseId,
  originalGrades,
  dispatch,
  onRequestRemove,
  onFocusCourse,
}: SemesterCardProps) {
  const id = useId();
  const result = useMemo(() => calculateSemester(semester.courses, scale), [semester.courses, scale]);
  const totalCredits = useMemo(
    () => semester.courses.reduce((s, c) => {
      const n = parseCredit(c.credit);
      return n === null ? s : s + n;
    }, 0),
    [semester.courses],
  );
  const sid = semester.id;
  const displayName = semester.name.trim() || `${index + 1}. Yarıyıl`;

  const onChange = useCallback(
    (courseId: string, patch: Partial<Omit<Course, "id">>) =>
      dispatch({ type: "updateCourse", semesterId: sid, courseId, patch }),
    [dispatch, sid],
  );
  const onRemove = useCallback(
    (courseId: string) => dispatch({ type: "removeCourse", semesterId: sid, courseId }),
    [dispatch, sid],
  );
  const onDuplicate = useCallback(
    (courseId: string) => dispatch({ type: "duplicateCourse", semesterId: sid, courseId }),
    [dispatch, sid],
  );
  const full = semester.courses.length >= MAX_COURSES_PER_SEMESTER;
  const addCourse = useCallback(() => {
    if (full) return;
    const course = createCourse();
    dispatch({ type: "addCourse", semesterId: sid, course });
    onFocusCourse(course.id);
  }, [dispatch, sid, onFocusCourse, full]);
  const clearFocus = useCallback(() => onFocusCourse(null), [onFocusCourse]);

  return (
    <section className="card overflow-hidden" aria-labelledby={`${id}-title`}>
      <header className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 sm:p-4 dark:border-slate-800">
        <h2 id={`${id}-title`} className="sr-only">
          {displayName}
        </h2>
        <div className="min-w-0 flex-1 basis-48">
          <label htmlFor={`${id}-name`} className="sr-only">
            Dönem adı
          </label>
          <input
            id={`${id}-name`}
            className="field border-transparent bg-transparent px-2 text-base font-semibold hover:border-slate-300 sm:text-base dark:border-transparent dark:bg-transparent dark:hover:border-slate-600"
            value={semester.name}
            maxLength={80}
            placeholder={`${index + 1}. Yarıyıl`}
            onChange={(e) => dispatch({ type: "renameSemester", semesterId: sid, name: e.target.value })}
          />
        </div>
        <dl className="flex items-baseline gap-4 text-sm">
          <div className="flex items-baseline gap-1.5">
            <dt className="text-slate-500 dark:text-slate-400">YANO</dt>
            <dd className="text-lg font-bold tabular-nums">{formatGpa(result.gpa)}</dd>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dt className="text-slate-500 dark:text-slate-400">{creditLabel}</dt>
            <dd className="font-semibold tabular-nums">{formatCredit(totalCredits)}</dd>
          </div>
        </dl>
        <div className="flex items-center gap-0.5 print:hidden">
          <button
            type="button"
            className="btn-icon"
            disabled={index === 0}
            onClick={() => dispatch({ type: "moveSemester", semesterId: sid, direction: -1 })}
            aria-label={`${displayName} dönemini yukarı taşı`}
            title="Yukarı taşı"
          >
            <UpIcon />
          </button>
          <button
            type="button"
            className="btn-icon"
            disabled={index === total - 1}
            onClick={() => dispatch({ type: "moveSemester", semesterId: sid, direction: 1 })}
            aria-label={`${displayName} dönemini aşağı taşı`}
            title="Aşağı taşı"
          >
            <DownIcon />
          </button>
          <button
            type="button"
            className="btn-icon hover:text-rose-600 dark:hover:text-rose-400"
            onClick={() => onRequestRemove(semester)}
            aria-label={`${displayName} dönemini sil`}
            title="Dönemi sil"
          >
            <TrashIcon />
          </button>
        </div>
      </header>

      <div className="p-3 sm:p-4">
        {semester.courses.length > 0 && (
          <div
            aria-hidden="true"
            className="hidden gap-x-2 pb-2 text-xs font-medium tracking-wide text-slate-500 uppercase md:grid md:grid-cols-[7.5rem_minmax(0,1fr)_5.5rem_7.5rem_auto] dark:text-slate-400 print:grid print:grid-cols-[7.5rem_minmax(0,1fr)_5.5rem_7.5rem]"
          >
            <span>Kod</span>
            <span>Ders adı</span>
            <span>{creditLabel}</span>
            <span>Not</span>
            <span className="w-[4.75rem] print:hidden" />
          </div>
        )}
        <ul className="flex flex-col gap-3 md:gap-0" aria-label={`${displayName} dersleri`}>
          {semester.courses.map((course, i) => (
            <CourseRow
              key={course.id}
              course={course}
              index={i}
              scale={scale}
              creditLabel={creditLabel}
              isLast={i === semester.courses.length - 1}
              autoFocus={focusCourseId === course.id}
              originalGrade={originalGrades?.has(course.id) ? originalGrades.get(course.id) : originalGrades ? "" : undefined}
              onChange={onChange}
              onRemove={onRemove}
              onDuplicate={onDuplicate}
              onEnterLast={addCourse}
              onFocused={clearFocus}
            />
          ))}
        </ul>
        {semester.courses.length === 0 && (
          <p className="py-2 text-sm text-slate-500 dark:text-slate-400">Bu dönemde henüz ders yok.</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3 print:hidden">
          <button type="button" className="btn" onClick={addCourse} disabled={full}>
            <PlusIcon /> Ders ekle
          </button>
          {full && (
            <span className="text-sm text-slate-500 dark:text-slate-400">
              Bir döneme en fazla {MAX_COURSES_PER_SEMESTER} ders eklenebilir.
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

const SemesterCard = memo(SemesterCardInner);
export default SemesterCard;
