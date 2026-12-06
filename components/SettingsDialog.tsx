"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { DataAction } from "@/lib/reducer";
import type { Settings, Thresholds } from "@/lib/schemas";
import { DEFAULT_THRESHOLDS } from "@/lib/grade-scales";
import GradeScaleEditor from "./GradeScaleEditor";
import { CloseIcon } from "./icons";

export interface SettingsDialogProps {
  open: boolean;
  settings: Settings;
  dispatch: (action: DataAction) => void;
  onClose: () => void;
}

const THRESHOLD_FIELDS: { key: keyof Thresholds; label: string }[] = [
  { key: "highHonor", label: "Yüksek Onur (en az)" },
  { key: "honor", label: "Onur (en az)" },
  { key: "pass", label: "Başarılı (en az)" },
];

export default function SettingsDialog({ open, settings, dispatch, onClose }: SettingsDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [thresholdDraft, setThresholdDraft] = useState<Record<keyof Thresholds, string>>(() => ({
    highHonor: String(settings.thresholds.highHonor),
    honor: String(settings.thresholds.honor),
    pass: String(settings.thresholds.pass),
  }));

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setThresholdDraft({
        highHonor: String(settings.thresholds.highHonor),
        honor: String(settings.thresholds.honor),
        pass: String(settings.thresholds.pass),
      });
      d.showModal();
    }
    if (!open && d.open) d.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const thresholdError = (key: keyof Thresholds): string | null => {
    const v = thresholdDraft[key];
    const n = Number(v.replace(",", "."));
    if (v.trim() === "" || !Number.isFinite(n) || n < 0 || n > 10) return "Geçerli bir sayı gir.";
    return null;
  };

  const setThreshold = (key: keyof Thresholds, value: string) => {
    const next = { ...thresholdDraft, [key]: value };
    setThresholdDraft(next);
    const parsed = Object.fromEntries(
      Object.entries(next).map(([k, v]) => [k, Number(v.replace(",", "."))]),
    ) as Thresholds;
    const valid = Object.values(next).every((v) => v.trim() !== "") &&
      Object.values(parsed).every((n) => Number.isFinite(n) && n >= 0 && n <= 10);
    if (valid) dispatch({ type: "updateSettings", patch: { thresholds: parsed } });
  };

  const legend = "mb-2 text-sm font-semibold";
  const radio = "flex items-center gap-2 text-sm";

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(40rem,calc(100%-1rem))] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    >
      {open && (
        <div>
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3 dark:border-slate-700 dark:bg-slate-900">
            <h2 id={`${id}-title`} className="text-lg font-semibold">
              Ayarlar
            </h2>
            <button type="button" className="btn-icon" onClick={onClose} aria-label="Ayarları kapat">
              <CloseIcon />
            </button>
          </div>
          <div className="space-y-6 p-5">
            <fieldset>
              <legend className={legend}>Kredi türü</legend>
              <div className="flex flex-wrap gap-4">
                <label className={radio}>
                  <input
                    type="radio"
                    name={`${id}-credit`}
                    className="accent-indigo-600"
                    checked={settings.creditType === "akts"}
                    onChange={() => dispatch({ type: "updateSettings", patch: { creditType: "akts" } })}
                  />
                  AKTS
                </label>
                <label className={radio}>
                  <input
                    type="radio"
                    name={`${id}-credit`}
                    className="accent-indigo-600"
                    checked={settings.creditType === "yerel"}
                    onChange={() => dispatch({ type: "updateSettings", patch: { creditType: "yerel" } })}
                  />
                  Yerel kredi
                </label>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Sadece etiket değişir; hesaplama aynıdır.</p>
            </fieldset>

            <fieldset>
              <legend className={legend}>Tekrar edilen dersler</legend>
              <div className="flex flex-col gap-2">
                <label className={radio}>
                  <input
                    type="radio"
                    name={`${id}-repeat`}
                    className="accent-indigo-600"
                    checked={settings.repeatPolicy === "latest"}
                    onChange={() => dispatch({ type: "updateSettings", patch: { repeatPolicy: "latest" } })}
                  />
                  Tekrar edilen derste son notu kullan (önerilen)
                </label>
                <label className={radio}>
                  <input
                    type="radio"
                    name={`${id}-repeat`}
                    className="accent-indigo-600"
                    checked={settings.repeatPolicy === "all"}
                    onChange={() => dispatch({ type: "updateSettings", patch: { repeatPolicy: "all" } })}
                  />
                  Tüm denemeleri say
                </label>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Farklı dönemlerde aynı ders kodu (kod yoksa aynı ders adı) varsa tekrar sayılır. Aynı dönemdeki dersler
                eşleşmez. &quot;Son&quot;, dönem sırasına göre belirlenir.
              </p>
            </fieldset>

            <fieldset>
              <legend className={legend}>Durum etiketi eşikleri (GANO)</legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {THRESHOLD_FIELDS.map((f) => {
                  const err = thresholdError(f.key);
                  return (
                    <div key={f.key}>
                      <label htmlFor={`${id}-${f.key}`} className="mb-1 block text-sm">
                        {f.label}
                      </label>
                      <input
                        id={`${id}-${f.key}`}
                        className="field"
                        inputMode="decimal"
                        value={thresholdDraft[f.key]}
                        aria-invalid={err ? true : undefined}
                        aria-describedby={err ? `${id}-${f.key}-err` : undefined}
                        onChange={(e) => setThreshold(f.key, e.target.value)}
                      />
                      {err && (
                        <p id={`${id}-${f.key}-err`} className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                          {err}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                className="btn mt-2"
                onClick={() => {
                  setThresholdDraft({
                    highHonor: String(DEFAULT_THRESHOLDS.highHonor),
                    honor: String(DEFAULT_THRESHOLDS.honor),
                    pass: String(DEFAULT_THRESHOLDS.pass),
                  });
                  dispatch({ type: "updateSettings", patch: { thresholds: { ...DEFAULT_THRESHOLDS } } });
                }}
              >
                Eşikleri sıfırla
              </button>
            </fieldset>

            <fieldset>
              <legend className={legend}>Not tablosu</legend>
              <GradeScaleEditor
                scale={settings.scale}
                scaleId={settings.scaleId}
                onChange={(scale) => dispatch({ type: "setScale", scale })}
                onPreset={(scaleId) => dispatch({ type: "applyPreset", scaleId })}
              />
            </fieldset>
          </div>
          <div className="sticky bottom-0 flex justify-end border-t border-slate-200 bg-white px-5 py-3 dark:border-slate-700 dark:bg-slate-900">
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Tamam
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
