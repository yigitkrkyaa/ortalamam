"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cumulativeProgression, formatGpa, gradeDistribution } from "@/lib/gpa";
import type { GradeEntry, RepeatPolicy, Semester } from "@/lib/schemas";

export interface ChartsProps {
  semesters: Semester[];
  scale: GradeEntry[];
  repeatPolicy: RepeatPolicy;
}

const tooltipStyle = {
  backgroundColor: "var(--tooltip-bg, #fff)",
  border: "1px solid #cbd5e1",
  borderRadius: 8,
  color: "#0f172a",
};

export default function Charts({ semesters, scale, repeatPolicy }: ChartsProps) {
  const maxPoints = Math.max(4, ...scale.filter((g) => g.inGpa).map((g) => g.points));
  const progression = useMemo(() => {
    const p = cumulativeProgression(semesters, scale, repeatPolicy);
    return semesters.map((s, i) => ({
      label: `${i + 1}`,
      name: s.name || `${i + 1}. Yarıyıl`,
      YANO: p[i]?.yano === null || p[i]?.yano === undefined ? null : Number(formatGpa(p[i]!.yano)),
      GANO: p[i]?.gano === null || p[i]?.gano === undefined ? null : Number(formatGpa(p[i]!.gano)),
    }));
  }, [semesters, scale, repeatPolicy]);
  const distribution = useMemo(
    () => gradeDistribution(semesters, scale).filter((d) => d.count > 0 || scale.find((g) => g.letter === d.letter)?.inGpa),
    [semesters, scale],
  );
  const hasProgress = progression.some((p) => p.YANO !== null);
  const hasGrades = distribution.some((d) => d.count > 0);

  return (
    <section className="card p-4 print:hidden" aria-labelledby="charts-title">
      <h2 id="charts-title" className="text-base font-semibold">
        Grafikler
      </h2>
      <div className="mt-3 grid gap-6 lg:grid-cols-2">
        <figure>
          <figcaption className="mb-2 text-sm font-medium text-slate-600 dark:text-slate-300">
            Dönemlere göre YANO ve GANO
          </figcaption>
          {hasProgress ? (
            <div className="h-60" role="img" aria-label={progression.map((p) => `${p.name}: YANO ${p.YANO ?? "–"}, GANO ${p.GANO ?? "–"}`).join("; ")}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={progression} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.3} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: "currentColor" }} />
                  <YAxis domain={[0, maxPoints]} tick={{ fontSize: 12, fill: "currentColor" }} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.name ?? ""}
                    formatter={(v: number) => (typeof v === "number" ? v.toFixed(2) : v)}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="YANO" stroke="#6366f1" strokeWidth={2} dot={{ r: 4 }} connectNulls />
                  <Line type="monotone" dataKey="GANO" stroke="#10b981" strokeWidth={2} strokeDasharray="6 3" dot={{ r: 4, strokeWidth: 2 }} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">Grafik için not girilmiş ders ekle.</p>
          )}
        </figure>
        <figure>
          <figcaption className="mb-2 text-sm font-medium text-slate-600 dark:text-slate-300">Not dağılımı</figcaption>
          {hasGrades ? (
            <div className="h-60" role="img" aria-label={distribution.filter((d) => d.count > 0).map((d) => `${d.letter}: ${d.count}`).join(", ")}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={distribution} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.3} vertical={false} />
                  <XAxis dataKey="letter" tick={{ fontSize: 12, fill: "currentColor" }} interval={0} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "currentColor" }} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fillOpacity: 0.1 }} formatter={(v: number) => [`${v} ders`, "Adet"]} />
                  <Bar dataKey="count" name="Ders sayısı" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">Henüz not girilmedi.</p>
          )}
        </figure>
      </div>
    </section>
  );
}
