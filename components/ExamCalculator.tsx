"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  ceilScore,
  createDefaultExamDraft,
  createExamComponent,
  evaluateDraft,
  loadExamDraft,
  parseNumber,
  saveExamDraft,
  type ExamDraft,
  type ExamDraftComponent,
  type ExamInvalidReason,
} from "@/lib/exam";
import { PlusIcon, TrashIcon } from "./icons";

const fmt = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });

function invalidMessage(reason: ExamInvalidReason, weightSum: number): string {
  switch (reason) {
    case "weights":
      return Number.isFinite(weightSum)
        ? `Ağırlıkların toplamı %100 olmalı (şu an %${fmt(weightSum)}).`
        : "Her bileşenin ağırlığı 0'dan büyük bir sayı olmalı.";
    case "final":
      return "Finali (bilinmeyen sınavı) seç.";
    case "missing":
      return "Final dışındaki bileşenlerin puanlarını gir.";
    case "score":
      return "Puanlar 0 ile 100 arasında olmalı.";
    case "finalMin":
      return "Final barajı 0 ile 100 arasında olmalı.";
    case "cutoffs":
      return "Harf aralıklarındaki alt sınırlar 0 ile 100 arasında olmalı.";
  }
}

export default function ExamCalculator() {
  const id = useId();
  const [draft, setDraft] = useState<ExamDraft>(createDefaultExamDraft);
  const loaded = useRef(false);

  useEffect(() => {
    setDraft(loadExamDraft(window.localStorage));
    loaded.current = true;
  }, []);

  const pending = useRef<ExamDraft | null>(null);
  useEffect(() => {
    if (!loaded.current) return;
    pending.current = draft;
    const t = window.setTimeout(() => {
      saveExamDraft(window.localStorage, draft);
      pending.current = null;
    }, 300);
    return () => window.clearTimeout(t);
  }, [draft]);

  useEffect(() => {
    const flush = () => {
      if (pending.current === null) return;
      saveExamDraft(window.localStorage, pending.current);
      pending.current = null;
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);

  const patchComponent = (cid: string, patch: Partial<ExamDraftComponent>) =>
    setDraft((d) => ({ ...d, components: d.components.map((c) => (c.id === cid ? { ...c, ...patch } : c)) }));

  const setFinal = (cid: string) =>
    setDraft((d) => ({ ...d, components: d.components.map((c) => ({ ...c, isFinal: c.id === cid })) }));

  const removeComponent = (cid: string) =>
    setDraft((d) => {
      const removed = d.components.find((c) => c.id === cid);
      let components = d.components.filter((c) => c.id !== cid);
      if (removed?.isFinal && components.length > 0) {
        components = components.map((c, i) => ({ ...c, isFinal: i === components.length - 1 }));
      }
      return { ...d, components };
    });

  const addComponent = () =>
    setDraft((d) => {
      const finalIndex = d.components.findIndex((c) => c.isFinal);
      const next = createExamComponent({ name: "Ödev" });
      const components = [...d.components];
      components.splice(finalIndex === -1 ? components.length : finalIndex, 0, next);
      return { ...d, components };
    });

  const result = evaluateDraft(draft);
  const weightSum = draft.components.reduce((s, c) => s + (parseNumber(c.weight) || 0), 0);
  const finalComponent = draft.components.find((c) => c.isFinal);
  const finalName = finalComponent?.name.trim() || "Final";

  return (
    <section className="card p-4 print:hidden" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="text-base font-semibold">
        Vize/final hesaplayıcı
      </h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Bildiğin puanları gir; her harf notu için {finalName.toLocaleLowerCase("tr-TR")} sınavından kaç alman
        gerektiğini gör.
      </p>

      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div>
          <div className="hidden grid-cols-[1fr_5rem_5rem_3rem_2.25rem] gap-2 px-0.5 pb-1 text-xs font-medium uppercase tracking-wide text-slate-500 sm:grid dark:text-slate-400">
            <span>Bileşen</span>
            <span>Ağırlık %</span>
            <span>Puan</span>
            <span className="text-center">Final</span>
            <span />
          </div>
          <ul className="flex flex-col gap-2">
            {draft.components.map((c, i) => {
              const label = c.name.trim() || `${i + 1}. bileşen`;
              return (
                <li
                  key={c.id}
                  className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 rounded-lg border border-slate-200 p-2 sm:grid-cols-[1fr_5rem_5rem_3rem_2.25rem] sm:border-0 sm:p-0 dark:border-slate-700"
                >
                  <input
                    className="field order-1 col-span-2 sm:col-span-1"
                    aria-label={`${i + 1}. bileşen adı`}
                    placeholder="Ör. Vize"
                    value={c.name}
                    onChange={(e) => patchComponent(c.id, { name: e.target.value })}
                  />
                  <label className="order-3 sm:order-2 block">
                    <span className="mb-1 block text-xs text-slate-500 sm:hidden dark:text-slate-400">Ağırlık %</span>
                    <input
                      className="field"
                      aria-label={`${label} ağırlığı (%)`}
                      inputMode="decimal"
                      placeholder="%"
                      value={c.weight}
                      onChange={(e) => patchComponent(c.id, { weight: e.target.value })}
                    />
                  </label>
                  <label className="order-4 sm:order-3 block">
                    <span className="mb-1 block text-xs text-slate-500 sm:hidden dark:text-slate-400">Puan</span>
                    <input
                      className="field"
                      aria-label={`${label} puanı`}
                      inputMode="decimal"
                      placeholder={c.isFinal ? "?" : "0–100"}
                      value={c.score}
                      onChange={(e) => patchComponent(c.id, { score: e.target.value })}
                    />
                  </label>
                  <label className="order-5 flex items-center justify-center gap-1.5 self-end pb-2.5 text-sm sm:order-4 sm:self-center sm:pb-0">
                    <input
                      type="radio"
                      name={`${id}-final`}
                      className="h-4 w-4 accent-indigo-600"
                      aria-label={`${label} final sınavı`}
                      checked={c.isFinal}
                      onChange={() => setFinal(c.id)}
                    />
                    <span className="sm:sr-only" aria-hidden="true">
                      Final
                    </span>
                  </label>
                  <button
                    type="button"
                    className="btn-icon order-2 justify-self-end sm:order-5"
                    aria-label={`${label} bileşenini sil`}
                    disabled={draft.components.length <= 1}
                    onClick={() => removeComponent(c.id)}
                  >
                    <TrashIcon />
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button type="button" className="btn" onClick={addComponent}>
              <PlusIcon /> Bileşen ekle
            </button>
            <span
              className={`text-sm tabular-nums ${Math.abs(weightSum - 100) > 1e-6 ? "text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400"}`}
            >
              Toplam ağırlık: %{fmt(weightSum)}
            </span>
          </div>

          <div className="mt-3 max-w-[12rem]">
            <label htmlFor={`${id}-finalmin`} className="mb-1 block text-sm font-medium">
              Final barajı (isteğe bağlı)
            </label>
            <input
              id={`${id}-finalmin`}
              className="field"
              inputMode="decimal"
              placeholder="Ör. 50"
              value={draft.finalMin}
              onChange={(e) => setDraft((d) => ({ ...d, finalMin: e.target.value }))}
            />
          </div>

          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-medium">Harf aralıkları (alt sınırlar)</summary>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {draft.cutoffs.map((c, i) => (
                <label key={c.letter} className="text-sm">
                  <span className="mb-1 block font-medium">{c.letter}</span>
                  <input
                    className="field"
                    aria-label={`${c.letter} alt sınırı`}
                    inputMode="decimal"
                    value={c.min}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        cutoffs: d.cutoffs.map((x, j) => (j === i ? { ...x, min: e.target.value } : x)),
                      }))
                    }
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              className="btn mt-2"
              onClick={() => setDraft((d) => ({ ...d, cutoffs: createDefaultExamDraft().cutoffs }))}
            >
              Varsayılana sıfırla
            </button>
          </details>
        </div>

        <div aria-live="polite">
          {result.kind === "invalid" ? (
            <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
              {invalidMessage(result.reason, result.weightSum)}
            </p>
          ) : (
            <>
              {result.total !== null ? (
                <p className="text-sm">
                  Başarı puanın: <strong className="text-lg tabular-nums">{fmt(result.total)}</strong>
                  {result.letter && (
                    <>
                      {" "}
                      → harf notu <strong>{result.letter}</strong>
                    </>
                  )}
                  {result.belowFinalMin && (
                    <span className="block text-rose-600 dark:text-rose-400">
                      {finalName} barajının altında kaldığın için ortalaman ne olursa olsun bu not verilir.
                    </span>
                  )}
                </p>
              ) : (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {finalName} öncesi katkın: <strong className="tabular-nums">{fmt(result.known)}</strong> puan.{" "}
                  {finalName} %{fmt(result.finalWeight)} etkili.
                </p>
              )}
              <table className="mt-2 w-full text-sm">
                <caption className="sr-only">Harf notlarına göre {finalName} sınavından gereken puan</caption>
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    <th scope="col" className="py-1 font-medium">
                      Harf
                    </th>
                    <th scope="col" className="py-1 font-medium">
                      Ortalama
                    </th>
                    <th scope="col" className="py-1 font-medium">
                      Gereken {finalName.toLocaleLowerCase("tr-TR")} puanı
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {result.requirements.map((r) => (
                    <tr key={r.letter} className="border-t border-slate-100 dark:border-slate-800">
                      <th scope="row" className="py-1.5 text-left font-semibold">
                        {r.letter}
                      </th>
                      <td className="py-1.5 tabular-nums text-slate-500 dark:text-slate-400">≥ {fmt(r.min)}</td>
                      <td className="py-1.5 tabular-nums">
                        {r.status === "impossible" ? (
                          <span className="text-rose-600 dark:text-rose-400">Mümkün değil</span>
                        ) : r.status === "guaranteed" ? (
                          <span className="text-emerald-700 dark:text-emerald-300">Garanti</span>
                        ) : (
                          <strong>{ceilScore(r.required)}</strong>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Gereken puanlar tam sayıya yukarı yuvarlanmıştır. Bağıl değerlendirme (çan eğrisi) uygulanan derslerde
                harf aralıkları sınıf ortalamasına göre değişir; sonuçlar yalnızca tahmindir.
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
