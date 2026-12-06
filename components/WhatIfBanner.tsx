"use client";

import { formatGpa } from "@/lib/gpa";

export interface SimChange {
  id: string;
  name: string;
  from: string;
  to: string;
}

export interface WhatIfBannerProps {
  originalGpa: number | null;
  simGpa: number | null;
  changes: SimChange[];
  otherChanges: string[];
  onApply: () => void;
  onCancel: () => void;
}

export default function WhatIfBanner({ originalGpa, simGpa, changes, otherChanges, onApply, onCancel }: WhatIfBannerProps) {
  return (
    <section
      role="region"
      aria-label="Simülasyon modu"
      className="rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 p-4 text-amber-950 dark:border-amber-500 dark:bg-amber-950/50 dark:text-amber-100 print:hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">Simülasyon modu: değişiklikler kaydedilmiyor</p>
          <p className="text-sm">
            Notları değiştir, GANO&apos;nun nasıl değiştiğini gör. GANO:{" "}
            <strong className="tabular-nums">
              {formatGpa(originalGpa)} → {formatGpa(simGpa)}
            </strong>
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn" onClick={onCancel}>
            İptal
          </button>
          <button type="button" className="btn btn-primary" onClick={onApply}>
            Değişiklikleri uygula
          </button>
        </div>
      </div>
      {(changes.length > 0 || otherChanges.length > 0) && (
        <ul className="mt-2 list-inside list-disc text-sm" aria-live="polite">
          {changes.map((c) => (
            <li key={c.id}>
              {c.name}: {c.from || "notsuz"} yerine {c.to || "notsuz"}
            </li>
          ))}
          {otherChanges.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
