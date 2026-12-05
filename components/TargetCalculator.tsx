"use client";

import { useId, useState } from "react";
import { calculateTarget, formatCredit, formatGpa, type GpaResult } from "@/lib/gpa";

export interface TargetCalculatorProps {
  result: GpaResult;
  maxPoints: number;
  creditLabel: string;
}

function parse(v: string): number {
  return v.trim() === "" ? NaN : Number(v.replace(",", "."));
}

export default function TargetCalculator({ result, maxPoints, creditLabel }: TargetCalculatorProps) {
  const id = useId();
  const [target, setTarget] = useState("");
  const [credits, setCredits] = useState("30");

  const t = parse(target);
  const c = parse(credits);
  const filled = target.trim() !== "" && credits.trim() !== "";
  const outcome = filled
    ? calculateTarget({
        currentPoints: result.totalPoints,
        currentCredits: result.gpaCredits,
        target: t,
        nextCredits: c,
        maxPoints,
      })
    : null;

  const max = maxPoints.toFixed(2);
  let message: string | null = null;
  let tone = "text-slate-700 dark:text-slate-200";
  if (outcome) {
    switch (outcome.kind) {
      case "invalid":
        message =
          outcome.reason === "target"
            ? `Hedef GANO 0 ile ${max} arasında olmalı.`
            : `${creditLabel} 0'dan büyük bir sayı olmalı.`;
        tone = "text-rose-600 dark:text-rose-400";
        break;
      case "guaranteed":
        message = "Hedefin zaten garanti! Bu dönem notların ne olursa olsun GANO'n hedefin altına düşmez.";
        tone = "text-emerald-700 dark:text-emerald-300";
        break;
      case "normal":
        message = `Hedefine ulaşmak için bu dönem en az ${formatGpa(Math.ceil(outcome.required * 100 - 1e-9) / 100)} ortalama yapman gerekiyor.`;
        break;
      case "exceeds":
        message =
          outcome.termsNeeded === null
            ? `Bu hedefe ulaşmak matematiksel olarak mümkün değil: GANO'n ${max} olabilmesi için tüm notların ${max} olmalı.`
            : `Bu dönem tek başına yetmiyor (gereken ortalama ${formatGpa(outcome.required)}). Her biri ${formatCredit(c)} ${creditLabel} olan en az ${outcome.termsNeeded} dönem tam ${max} gerekir.`;
        tone = "text-amber-800 dark:text-amber-300";
        break;
    }
  }

  return (
    <section className="card p-4 print:hidden" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="text-base font-semibold">
        Hedef GANO hesaplayıcı
      </h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Şu anki GANO: <strong className="tabular-nums">{formatGpa(result.gpa)}</strong> ({formatCredit(result.gpaCredits)}{" "}
        {creditLabel})
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${id}-target`} className="mb-1 block text-sm font-medium">
            Hedef GANO
          </label>
          <input
            id={`${id}-target`}
            className="field"
            inputMode="decimal"
            placeholder="Örn. 3.00"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor={`${id}-credits`} className="mb-1 block text-sm font-medium">
            Gelecek dönem {creditLabel}
          </label>
          <input
            id={`${id}-credits`}
            className="field"
            inputMode="decimal"
            value={credits}
            onChange={(e) => setCredits(e.target.value)}
          />
        </div>
      </div>
      <p className={`mt-3 min-h-[1.25rem] text-sm font-medium ${tone}`} aria-live="polite">
        {message}
      </p>
    </section>
  );
}
