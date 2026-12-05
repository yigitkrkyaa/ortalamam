"use client";

import { useEffect, useId, useState } from "react";
import { SCALE_PRESETS } from "@/lib/grade-scales";
import type { GradeEntry, ScaleId } from "@/lib/schemas";
import { PlusIcon, TrashIcon } from "./icons";

interface DraftRow {
  key: number;
  letter: string;
  points: string;
  inGpa: boolean;
  passing: boolean;
}

export interface GradeScaleEditorProps {
  scale: GradeEntry[];
  scaleId: ScaleId;
  onChange: (scale: GradeEntry[]) => void;
  onPreset: (id: Exclude<ScaleId, "custom">) => void;
}

let keySeq = 0;
const toDraft = (scale: GradeEntry[]): DraftRow[] =>
  scale.map((g) => ({ key: ++keySeq, letter: g.letter, points: String(g.points), inGpa: g.inGpa, passing: g.passing }));

function rowErrors(rows: DraftRow[]): Map<number, string> {
  const errors = new Map<number, string>();
  const seen = new Map<string, number>();
  for (const r of rows) {
    const letter = r.letter.trim();
    if (!letter) {
      errors.set(r.key, "Harf boş olamaz.");
      continue;
    }
    if (seen.has(letter)) errors.set(r.key, "Bu harf zaten var.");
    seen.set(letter, r.key);
    if (r.inGpa) {
      const n = Number(r.points.replace(",", "."));
      if (r.points.trim() === "" || !Number.isFinite(n) || n < 0 || n > 10) {
        errors.set(r.key, "Katsayı 0 ile 10 arasında olmalı.");
      }
    }
  }
  return errors;
}

export default function GradeScaleEditor({ scale, scaleId, onChange, onPreset }: GradeScaleEditorProps) {
  const id = useId();
  const [rows, setRows] = useState<DraftRow[]>(() => toDraft(scale));
  const [lastCommitted, setLastCommitted] = useState(scale);

  useEffect(() => {
    if (scale !== lastCommitted) {
      setRows(toDraft(scale));
      setLastCommitted(scale);
    }
  }, [scale, lastCommitted]);

  const errors = rowErrors(rows);

  const update = (next: DraftRow[]) => {
    setRows(next);
    if (next.length === 0 || rowErrors(next).size > 0) return;
    const committed: GradeEntry[] = next.map((r) => ({
      letter: r.letter.trim(),
      points: r.inGpa ? Number(r.points.replace(",", ".")) : 0,
      inGpa: r.inGpa,
      passing: r.passing,
    }));
    setLastCommitted(committed);
    onChange(committed);
  };

  const patch = (key: number, p: Partial<DraftRow>) => update(rows.map((r) => (r.key === key ? { ...r, ...p } : r)));

  return (
    <div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor={`${id}-preset`} className="mb-1 block text-sm font-medium">
            Hazır şablon
          </label>
          <select
            id={`${id}-preset`}
            className="field"
            value={scaleId}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "standard" || v === "plusminus") onPreset(v);
            }}
          >
            {Object.entries(SCALE_PRESETS).map(([key, p]) => (
              <option key={key} value={key}>
                {p.label}
              </option>
            ))}
            <option value="custom" disabled>
              Özel (düzenlendi)
            </option>
          </select>
        </div>
        <button type="button" className="btn" onClick={() => onPreset("standard")}>
          Varsayılana sıfırla
        </button>
      </div>

      <table className="mt-3 w-full text-sm">
        <caption className="sr-only">Not tablosu</caption>
        <thead>
          <tr className="text-left text-xs text-slate-500 dark:text-slate-400">
            <th scope="col" className="pb-1 font-medium">Harf</th>
            <th scope="col" className="pb-1 font-medium">Katsayı</th>
            <th scope="col" className="pb-1 text-center font-medium">Ortalamaya katılır</th>
            <th scope="col" className="pb-1 text-center font-medium">Geçer not</th>
            <th scope="col" className="pb-1">
              <span className="sr-only">İşlemler</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const err = errors.get(r.key);
            const name = r.letter.trim() || `${i + 1}. satır`;
            return (
              <tr key={r.key} className="align-top">
                <td className="py-1 pr-2">
                  <input
                    className="field w-20 uppercase"
                    aria-label={`${i + 1}. harf notu`}
                    value={r.letter}
                    maxLength={8}
                    aria-invalid={err ? true : undefined}
                    aria-describedby={err ? `${id}-err-${r.key}` : undefined}
                    onChange={(e) => patch(r.key, { letter: e.target.value.toLocaleUpperCase("tr-TR") })}
                  />
                  {err && (
                    <p id={`${id}-err-${r.key}`} className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                      {err}
                    </p>
                  )}
                </td>
                <td className="py-1 pr-2">
                  <input
                    className="field w-20"
                    aria-label={`${name} katsayısı`}
                    inputMode="decimal"
                    value={r.inGpa ? r.points : "–"}
                    disabled={!r.inGpa}
                    onChange={(e) => patch(r.key, { points: e.target.value })}
                  />
                </td>
                <td className="py-1 text-center">
                  <input
                    type="checkbox"
                    className="mt-2.5 h-4 w-4 accent-indigo-600"
                    aria-label={`${name} ortalamaya katılır`}
                    checked={r.inGpa}
                    onChange={(e) => patch(r.key, { inGpa: e.target.checked, points: r.points || "0" })}
                  />
                </td>
                <td className="py-1 text-center">
                  <input
                    type="checkbox"
                    className="mt-2.5 h-4 w-4 accent-indigo-600"
                    aria-label={`${name} geçer not (krediyi tamamlar)`}
                    checked={r.passing}
                    onChange={(e) => patch(r.key, { passing: e.target.checked })}
                  />
                </td>
                <td className="py-1 text-right">
                  <button
                    type="button"
                    className="btn-icon"
                    aria-label={`${name} harfini sil`}
                    disabled={rows.length <= 1}
                    onClick={() => update(rows.filter((x) => x.key !== r.key))}
                  >
                    <TrashIcon />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button
        type="button"
        className="btn mt-2"
        onClick={() => setRows([...rows, { key: ++keySeq, letter: "", points: "0", inGpa: true, passing: true }])}
      >
        <PlusIcon /> Harf ekle
      </button>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        &quot;Ortalamaya katılmaz&quot; notlar (ör. MU, G) geçer not ise tamamlanan krediye eklenir. Hatalı satır varken
        değişiklikler uygulanmaz.
      </p>
    </div>
  );
}
