"use client";

import dynamic from "next/dynamic";
import { decompressFromEncodedURIComponent } from "lz-string";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { APP_NAME } from "@/lib/config";
import { calculateCumulative } from "@/lib/gpa";
import { appReducer, type DataAction } from "@/lib/reducer";
import { MAX_SEMESTERS, type AppData, type Semester } from "@/lib/schemas";
import {
  clearData,
  createDefaultData,
  createSampleData,
  createSemester,
  createCourse,
  loadData,
  saveData,
  validateAppData,
} from "@/lib/storage";
import ConfirmDialog from "./ConfirmDialog";
import { GitHubIcon, PlusIcon, SettingsIcon } from "./icons";
import ExamCalculator from "./ExamCalculator";
import ImportExport, { SHARE_HASH_PREFIX } from "./ImportExport";
import SemesterCard from "./SemesterCard";
import SettingsDialog from "./SettingsDialog";
import SummaryBar from "./SummaryBar";
import TargetCalculator from "./TargetCalculator";
import ThemeToggle from "./ThemeToggle";
import WhatIfBanner, { type SimChange } from "./WhatIfBanner";

const Charts = dynamic(() => import("./Charts"), {
  ssr: false,
  loading: () => <div className="card h-40 animate-pulse print:hidden" aria-hidden="true" />,
});

type Phase = "loading" | "onboarding" | "ready";
interface Notice {
  id: number;
  message: string;
  tone: "info" | "error";
}

function getStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export default function App() {
  const [state, dispatchApp] = useReducer(appReducer, undefined, () => ({ data: createDefaultData(), sim: null }));
  const [phase, setPhase] = useState<Phase>("loading");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<Semester | null>(null);
  const [sharedData, setSharedData] = useState<AppData | null>(null);
  const [focusCourseId, setFocusCourseId] = useState<string | null>(null);
  const noticeSeq = useRef(0);

  const showNotice = useCallback((message: string, tone: "info" | "error" = "info") => {
    setNotice({ id: ++noticeSeq.current, message, tone });
  }, []);

  useEffect(() => {
    const result = loadData(getStorage());
    dispatchApp({ type: "replace", data: result.data });
    setPhase(result.status === "empty" ? "onboarding" : "ready");
    if (result.status === "corrupt") {
      showNotice("Kayıtlı veri okunamadı, sıfırdan başlıyoruz. Eski veri 'ortalamam-backup' anahtarına yedeklendi.", "error");
    }

    const hash = window.location.hash;
    if (hash.startsWith(SHARE_HASH_PREFIX)) {
      const decompressed = decompressFromEncodedURIComponent(hash.slice(SHARE_HASH_PREFIX.length));
      let parsed: ReturnType<typeof validateAppData> = { kind: "error", message: "" };
      try {
        parsed = decompressed ? validateAppData(JSON.parse(decompressed)) : parsed;
      } catch {
        // geçersiz link
      }
      if (parsed.kind === "ok") setSharedData(parsed.data);
      else showNotice("Paylaşım linkindeki veri okunamadı.", "error");
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, [showNotice]);

  const pendingSave = useRef<AppData | null>(null);
  const flushSave = useCallback(() => {
    if (pendingSave.current === null) return;
    if (!saveData(getStorage(), pendingSave.current)) {
      showNotice("Değişiklikler kaydedilemedi. Verilerini dışa aktararak yedekle.", "error");
    }
    pendingSave.current = null;
  }, [showNotice]);

  useEffect(() => {
    if (phase !== "ready") return;
    pendingSave.current = state.data;
    const t = window.setTimeout(flushSave, 300);
    return () => window.clearTimeout(t);
  }, [state.data, phase, flushSave]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") flushSave();
    };
    window.addEventListener("pagehide", flushSave);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", flushSave);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [flushSave]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 8000);
    return () => window.clearTimeout(t);
  }, [notice]);

  const dispatch = useCallback((action: DataAction) => dispatchApp({ type: "data", action }), []);

  const active = state.sim ?? state.data;
  const { scale, repeatPolicy, thresholds, creditType } = active.settings;
  const creditLabel = creditType === "akts" ? "AKTS" : "Kredi";
  const maxPoints = Math.max(...scale.filter((g) => g.inGpa).map((g) => g.points), 0) || 4;

  const result = useMemo(() => calculateCumulative(active.semesters, scale, repeatPolicy), [active.semesters, scale, repeatPolicy]);
  const originalResult = useMemo(
    () =>
      state.sim
        ? calculateCumulative(state.data.semesters, state.data.settings.scale, state.data.settings.repeatPolicy)
        : null,
    [state.sim, state.data],
  );

  const { originalGrades, simChanges, otherSimChanges } = useMemo(() => {
    if (!state.sim) return { originalGrades: undefined, simChanges: [] as SimChange[], otherSimChanges: [] as string[] };
    const grades = new Map<string, string>();
    const originalCourses = new Map<string, { name: string; code: string; credit: string; grade: string }>();
    for (const s of state.data.semesters) for (const c of s.courses) {
      grades.set(c.id, c.grade);
      originalCourses.set(c.id, c);
    }
    const semName = (s: Semester, i: number) => s.name.trim() || `${i + 1}. Yarıyıl`;
    const changes: SimChange[] = [];
    const other: string[] = [];
    const originalSemesters = new Map(state.data.semesters.map((s, i) => [s.id, { s, i }]));
    const simSemesterIds = new Set(state.sim.semesters.map((s) => s.id));
    state.sim.semesters.forEach((s, i) => {
      const o = originalSemesters.get(s.id);
      if (!o) other.push(`"${semName(s, i)}" dönemi eklendi.`);
      else if (o.s.name !== s.name) other.push(`"${semName(o.s, o.i)}" dönemi "${semName(s, i)}" olarak yeniden adlandırıldı.`);
    });
    state.data.semesters.forEach((s, i) => {
      if (!simSemesterIds.has(s.id)) other.push(`"${semName(s, i)}" dönemi silindi.`);
    });
    if (state.sim.semesters.some((s, i) => originalSemesters.get(s.id)?.i !== i && originalSemesters.has(s.id))) {
      other.push("Dönemlerin sırası değişti.");
    }
    let added = 0;
    const seen = new Set<string>();
    for (const s of state.sim.semesters) for (const c of s.courses) {
      seen.add(c.id);
      const o = originalCourses.get(c.id);
      if (!o) {
        added++;
        continue;
      }
      const label = c.name || c.code || o.name || o.code || "Adsız ders";
      if (o.grade !== c.grade) changes.push({ id: c.id, name: label, from: o.grade, to: c.grade });
      if (o.name !== c.name || o.code !== c.code || o.credit !== c.credit) other.push(`${label}: ders bilgileri değişti.`);
    }
    const removed = [...originalCourses.keys()].filter((id) => !seen.has(id)).length;
    if (added > 0) other.push(`${added} ders eklendi.`);
    if (removed > 0) other.push(`${removed} ders silindi.`);
    if (JSON.stringify(state.sim.settings) !== JSON.stringify(state.data.settings)) other.push("Ayarlar değişti.");
    return { originalGrades: grades, simChanges: changes, otherSimChanges: other };
  }, [state.sim, state.data]);

  const startWith = (data: AppData) => {
    dispatchApp({ type: "replace", data });
    setPhase("ready");
  };

  const addSemester = () => {
    dispatch({ type: "addSemester" });
  };

  const onImport = (data: AppData) => {
    startWith(data);
    showNotice("Veriler içe aktarıldı.");
  };

  const onClearAll = () => {
    pendingSave.current = null;
    clearData(getStorage());
    dispatchApp({ type: "replace", data: createDefaultData() });
    setPhase("onboarding");
    showNotice("Tüm veriler silindi.");
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 pb-8">
      <a
        href="#icerik"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:shadow"
      >
        İçeriğe geç
      </a>
      <header className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{APP_NAME}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">GANO ve YANO hesaplama</p>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          {phase === "ready" && (
            <button type="button" className="btn" onClick={() => setSettingsOpen(true)}>
              <SettingsIcon />
              <span>Ayarlar</span>
            </button>
          )}
          <ThemeToggle />
        </div>
      </header>

      <div aria-live="polite" className="print:hidden">
        {notice && (
          <div
            key={notice.id}
            role={notice.tone === "error" ? "alert" : "status"}
            className={`mb-3 flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              notice.tone === "error"
                ? "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100"
                : "border-indigo-200 bg-indigo-50 text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-100"
            }`}
          >
            <span>{notice.message}</span>
            <button type="button" className="font-medium underline" onClick={() => setNotice(null)}>
              Kapat
            </button>
          </div>
        )}
      </div>

      <main id="icerik" className="flex-1">
        {phase === "loading" && (
          <div className="card h-40 animate-pulse" aria-busy="true" aria-label="Yükleniyor" />
        )}

        {phase === "onboarding" && (
          <section className="card mx-auto mt-6 max-w-xl p-6 text-center" aria-labelledby="welcome-title">
            <h2 id="welcome-title" className="text-xl font-semibold">
              Hoş geldin!
            </h2>
            <p className="mt-2 text-slate-600 dark:text-slate-300">
              Derslerini ve notlarını gir, YANO ve GANO&apos;nu anında gör. Verilerin sadece bu tarayıcıda saklanır.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button type="button" className="btn btn-primary" onClick={() => startWith(createSampleData())}>
                Örnek veriyle dene
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const data = createDefaultData();
                  const course = createCourse();
                  data.semesters = [createSemester("1. Yarıyıl", [course])];
                  startWith(data);
                  setFocusCourseId(course.id);
                }}
              >
                Boş başla
              </button>
            </div>
          </section>
        )}

        {phase === "ready" && (
          <div className="flex flex-col gap-4">
            <SummaryBar
              result={result}
              originalResult={originalResult ?? undefined}
              thresholds={thresholds}
              creditLabel={creditLabel}
            />

            <p className="hidden text-sm print:block">
              Transkript özeti – {new Date().toLocaleDateString("tr-TR")} · {APP_NAME}
            </p>

            {state.sim ? (
              <WhatIfBanner
                originalGpa={originalResult?.gpa ?? null}
                simGpa={result.gpa}
                changes={simChanges}
                otherChanges={otherSimChanges}
                onApply={() => {
                  dispatchApp({ type: "applySim" });
                  showNotice("Simülasyondaki değişiklikler uygulandı.");
                }}
                onCancel={() => dispatchApp({ type: "cancelSim" })}
              />
            ) : (
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <button type="button" className="btn" onClick={() => dispatchApp({ type: "startSim" })}>
                  &quot;Ya şöyle olsaydı?&quot; simülasyonu
                </button>
                <span className="text-sm text-slate-500 dark:text-slate-400">
                  Notları geçici olarak değiştirip GANO&apos;ya etkisini gör.
                </span>
              </div>
            )}

            {active.semesters.map((s, i) => (
              <SemesterCard
                key={s.id}
                semester={s}
                index={i}
                total={active.semesters.length}
                scale={scale}
                creditLabel={creditLabel}
                focusCourseId={focusCourseId}
                originalGrades={originalGrades}
                dispatch={dispatch}
                onRequestRemove={setRemoveTarget}
                onFocusCourse={setFocusCourseId}
              />
            ))}

            {active.semesters.length === 0 && (
              <p className="card p-6 text-center text-slate-500 dark:text-slate-400">Henüz dönem yok. İlk dönemini ekle.</p>
            )}

            <div className="flex flex-wrap items-center gap-3 print:hidden">
              <button
                type="button"
                className="btn"
                onClick={addSemester}
                disabled={active.semesters.length >= MAX_SEMESTERS}
              >
                <PlusIcon /> Dönem ekle
              </button>
              {active.semesters.length >= MAX_SEMESTERS && (
                <span className="text-sm text-slate-500 dark:text-slate-400">En fazla {MAX_SEMESTERS} dönem eklenebilir.</span>
              )}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <TargetCalculator result={result} maxPoints={maxPoints} creditLabel={creditLabel} />
              <ImportExport
                data={state.data}
                disabled={state.sim !== null}
                onImport={onImport}
                onClearAll={onClearAll}
                onNotice={showNotice}
              />
            </div>

            <ExamCalculator />

            <Charts semesters={active.semesters} scale={scale} repeatPolicy={repeatPolicy} />
          </div>
        )}
      </main>

      <footer className="mt-10 space-y-2 border-t border-slate-200 pt-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <p>Hesaplamalar bilgilendirme amaçlıdır. Kesin sonuç için üniversitenin öğrenci bilgi sistemini esas al.</p>
        <p className="mx-auto max-w-2xl">
          Notların yalnızca bu tarayıcının localStorage alanında saklanır, sunucuya gönderilmez; çerez ve analitik
          kullanılmaz. Paylaşım linki notlarını sıkıştırılmış olarak URL&apos;nin içinde taşır, bu yüzden linke sahip
          herkes notlarını görebilir.
        </p>
        <nav
          aria-label="Altbilgi bağlantıları"
          className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 print:hidden"
        >
          <a
            href="https://github.com/yigitkrkyaa/ortalamam/issues/new"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded py-1 font-medium text-indigo-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-indigo-300"
          >
            Geri bildirim gönder
          </a>
          <a
            href="https://github.com/yigitkrkyaa/ortalamam"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded py-1 font-medium text-indigo-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-indigo-300"
          >
            <GitHubIcon width={14} height={14} />
            Kaynak kodu
          </a>
        </nav>
      </footer>

      <SettingsDialog
        open={settingsOpen}
        settings={active.settings}
        dispatch={dispatch}
        onClose={() => setSettingsOpen(false)}
      />
      <ConfirmDialog
        open={removeTarget !== null}
        title="Dönem silinsin mi?"
        confirmLabel="Dönemi sil"
        danger
        onCancel={() => setRemoveTarget(null)}
        onConfirm={() => {
          if (removeTarget) dispatch({ type: "removeSemester", semesterId: removeTarget.id });
          setRemoveTarget(null);
        }}
      >
        &quot;{removeTarget?.name || "Adsız dönem"}&quot; ve içindeki {removeTarget?.courses.length ?? 0} ders silinecek.
      </ConfirmDialog>
      <ConfirmDialog
        open={sharedData !== null}
        title="Bu veriyi içe aktar?"
        confirmLabel="İçe aktar"
        onCancel={() => setSharedData(null)}
        onConfirm={() => {
          if (sharedData) onImport(sharedData);
          setSharedData(null);
        }}
      >
        Açtığın link {sharedData?.semesters.length ?? 0} dönemlik not verisi içeriyor.
        {phase === "ready" ? " Mevcut verilerinin üzerine yazılacak." : ""}
      </ConfirmDialog>
    </div>
  );
}
