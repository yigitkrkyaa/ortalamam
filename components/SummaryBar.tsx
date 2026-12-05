"use client";

import { formatCredit, formatGpa, getStanding, type GpaResult, type StandingLevel } from "@/lib/gpa";
import type { Thresholds } from "@/lib/schemas";
import { toHundredScale, YOK_TABLE_IS_APPROXIMATE } from "@/lib/yok-table";

const STANDING: Record<StandingLevel, { label: string; icon: string; cls: string; hint?: string }> = {
  "high-honor": {
    label: "Yüksek Onur",
    icon: "🏅",
    cls: "bg-emerald-100 text-emerald-900 ring-emerald-300 dark:bg-emerald-950 dark:text-emerald-200 dark:ring-emerald-800",
  },
  honor: {
    label: "Onur",
    icon: "🎖️",
    cls: "bg-sky-100 text-sky-900 ring-sky-300 dark:bg-sky-950 dark:text-sky-200 dark:ring-sky-800",
  },
  pass: {
    label: "Başarılı",
    icon: "",
    cls: "bg-slate-100 text-slate-800 ring-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-600",
  },
  warning: {
    label: "Akademik uyarı riski",
    icon: "",
    cls: "bg-amber-100 text-amber-900 ring-amber-300 dark:bg-amber-950 dark:text-amber-200 dark:ring-amber-800",
    hint: "Endişelenme, toparlamak mümkün. Danışmanınla konuşmak iyi bir başlangıç olabilir.",
  },
};

export interface SummaryBarProps {
  result: GpaResult;
  /** Simülasyondaysa asıl (kayıtlı) sonuç */
  originalResult?: GpaResult;
  thresholds: Thresholds;
  creditLabel: string;
}

export default function SummaryBar({ result, originalResult, thresholds, creditLabel }: SummaryBarProps) {
  const standing = getStanding(result.gpa, thresholds);
  const info = standing ? STANDING[standing] : null;
  const hundred = toHundredScale(result.gpa === null ? null : Math.round(result.gpa * 100) / 100);
  const showDiff = originalResult && formatGpa(originalResult.gpa) !== formatGpa(result.gpa);

  return (
    <section
      aria-label="Genel özet"
      className="sticky top-0 z-20 -mx-4 border-b border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-b-2xl sm:border-x dark:border-slate-800 dark:bg-slate-950/95 print:static print:mx-0 print:border-0 print:bg-white"
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium text-slate-500 dark:text-slate-400">GANO</span>
          <span className="text-3xl font-bold tabular-nums" aria-live="polite">
            {showDiff && (
              <span className="mr-1 text-lg font-medium text-slate-400 line-through dark:text-slate-500">
                {formatGpa(originalResult.gpa)}
              </span>
            )}
            {formatGpa(result.gpa)}
          </span>
          {hundred !== null && (
            <span className="text-sm text-slate-500 dark:text-slate-400" title="YÖK dönüşüm tablosuna göre 100'lük karşılık">
              ≈ {hundred.toFixed(2)}/100{YOK_TABLE_IS_APPROXIMATE ? " (yaklaşık)" : ""}
            </span>
          )}
        </div>
        {info && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold ring-1 ${info.cls}`}
            title={info.hint}
          >
            {info.icon && <span aria-hidden="true">{info.icon}</span>}
            {info.label}
          </span>
        )}
        <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <div className="flex gap-1.5">
            <dt className="text-slate-500 dark:text-slate-400">Toplam {creditLabel}</dt>
            <dd className="font-semibold tabular-nums">{formatCredit(result.gpaCredits)}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="text-slate-500 dark:text-slate-400">Tamamlanan</dt>
            <dd className="font-semibold tabular-nums">{formatCredit(result.completedCredits)}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="text-slate-500 dark:text-slate-400">Ders</dt>
            <dd className="font-semibold tabular-nums">{result.courseCount}</dd>
          </div>
        </dl>
      </div>
      {info?.hint && <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">{info.hint}</p>}
    </section>
  );
}
