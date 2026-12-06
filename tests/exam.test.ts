import { describe, expect, it } from "vitest";
import {
  calculateExam,
  ceilScore,
  createDefaultExamDraft,
  DEFAULT_CUTOFFS,
  evaluateDraft,
  loadExamDraft,
  saveExamDraft,
  type ExamResult,
} from "@/lib/exam";
import { EXAM_KEY } from "@/lib/config";
import type { StorageLike } from "@/lib/storage";

const vizeFinal = (vize: number | null, final: number | null = null, finalMin: number | null = null) =>
  calculateExam({
    components: [
      { weight: 40, score: vize, isFinal: false },
      { weight: 60, score: final, isFinal: true },
    ],
    cutoffs: DEFAULT_CUTOFFS,
    finalMin,
  });

function ok(r: ExamResult) {
  if (r.kind !== "ok") throw new Error(`beklenmeyen sonuç: ${r.kind}`);
  return r;
}

const req = (r: ExamResult, letter: string) => ok(r).requirements.find((x) => x.letter === letter)!;

describe("calculateExam", () => {
  it("vize 50 iken her harf için gereken finali hesaplar", () => {
    const r = vizeFinal(50);
    expect(ok(r).known).toBeCloseTo(20);
    expect(req(r, "AA").required).toBeCloseTo(116.67, 2);
    expect(req(r, "AA").status).toBe("impossible");
    expect(req(r, "CC").required).toBeCloseTo(83.33, 2);
    expect(req(r, "CC").status).toBe("needed");
    expect(ceilScore(req(r, "CC").required)).toBe(84);
    expect(req(r, "DD").required).toBeCloseTo(66.67, 2);
    expect(ok(r).requirements.some((x) => x.letter === "FF")).toBe(false);
  });

  it("vize çok yüksekse düşük harfler garanti olur", () => {
    const r = vizeFinal(100);
    expect(req(r, "FD").required).toBeCloseTo(16.67, 2);
    const r2 = calculateExam({
      components: [
        { weight: 70, score: 100, isFinal: false },
        { weight: 30, score: null, isFinal: true },
      ],
      cutoffs: DEFAULT_CUTOFFS,
    });
    expect(req(r2, "CC").status).toBe("guaranteed");
    expect(req(r2, "CC").required).toBe(0);
    expect(req(r2, "DD").status).toBe("guaranteed");
    expect(req(r2, "BB").required).toBeCloseTo(33.33, 2);
    expect(req(r2, "AA").required).toBeCloseTo(66.67, 2);
  });

  it("final barajı gereken puanın alt sınırı olur", () => {
    const r = vizeFinal(100, null, 50);
    expect(req(r, "FD").required).toBe(50);
    expect(req(r, "FD").status).toBe("needed");
    expect(req(r, "AA").required).toBeCloseTo(83.33, 2);
  });

  it("final girildiyse ortalama ve harf notunu verir", () => {
    const r = ok(vizeFinal(60, 85));
    expect(r.total).toBeCloseTo(75);
    expect(r.letter).toBe("CB");
    expect(r.belowFinalMin).toBe(false);
  });

  it("final barajının altında kalınca en düşük harfi verir", () => {
    const r = ok(vizeFinal(100, 45, 50));
    expect(r.total).toBeCloseTo(67);
    expect(r.letter).toBe("FF");
    expect(r.belowFinalMin).toBe(true);
  });

  it("birden fazla bileşen ve ondalıklı puanlarla çalışır", () => {
    const r = calculateExam({
      components: [
        { weight: 30, score: 72.5, isFinal: false },
        { weight: 20, score: 90, isFinal: false },
        { weight: 50, score: null, isFinal: true },
      ],
      cutoffs: DEFAULT_CUTOFFS,
    });
    expect(ok(r).known).toBeCloseTo(39.75);
    expect(req(r, "BB").required).toBeCloseTo(80.5);
    expect(ceilScore(req(r, "BB").required)).toBe(81);
  });

  it("geçersiz girdileri reddeder", () => {
    expect(
      calculateExam({
        components: [
          { weight: 40, score: 50, isFinal: false },
          { weight: 50, score: null, isFinal: true },
        ],
        cutoffs: DEFAULT_CUTOFFS,
      }),
    ).toEqual({ kind: "invalid", reason: "weights", weightSum: 90 });
    expect(
      calculateExam({
        components: [
          { weight: 40, score: 50, isFinal: false },
          { weight: 60, score: null, isFinal: false },
        ],
        cutoffs: DEFAULT_CUTOFFS,
      }).kind === "invalid",
    ).toBe(true);
    expect(vizeFinal(null)).toMatchObject({ kind: "invalid", reason: "missing" });
    expect(vizeFinal(120)).toMatchObject({ kind: "invalid", reason: "score" });
    expect(vizeFinal(50, null, 150)).toMatchObject({ kind: "invalid", reason: "finalMin" });
    expect(
      calculateExam({ components: [{ weight: 100, score: null, isFinal: true }], cutoffs: [{ letter: "AA", min: NaN }] }),
    ).toMatchObject({ kind: "invalid", reason: "cutoffs" });
  });

  it("final tek bileşense gerekenler doğrudan harf sınırlarıdır", () => {
    const r = calculateExam({ components: [{ weight: 100, score: null, isFinal: true }], cutoffs: DEFAULT_CUTOFFS });
    expect(req(r, "AA").required).toBe(90);
    expect(req(r, "FD").required).toBe(50);
  });
});

describe("exam taslağı", () => {
  function memoryStorage(initial: Record<string, string> = {}): StorageLike & { map: Map<string, string> } {
    const map = new Map(Object.entries(initial));
    return {
      map,
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => void map.set(k, v),
      removeItem: (k) => void map.delete(k),
    };
  }

  it("varsayılan taslak vize %40 + final %60", () => {
    const d = createDefaultExamDraft();
    expect(d.components.map((c) => [c.name, c.weight, c.isFinal])).toEqual([
      ["Vize", "40", false],
      ["Final", "60", true],
    ]);
    expect(evaluateDraft(d)).toMatchObject({ kind: "invalid", reason: "missing" });
    d.components[0]!.score = "50,5";
    expect(evaluateDraft(d)).toMatchObject({ kind: "ok", known: 20.2 });
  });

  it("kaydeder, geri yükler ve bozuk veride varsayılana döner", () => {
    const s = memoryStorage();
    const d = createDefaultExamDraft();
    d.finalMin = "50";
    saveExamDraft(s, d);
    expect(loadExamDraft(s)).toEqual(d);
    expect(loadExamDraft(memoryStorage({ [EXAM_KEY]: "{bozuk" })).components).toHaveLength(2);
    expect(loadExamDraft(memoryStorage({ [EXAM_KEY]: '{"components":[]}' })).finalMin).toBe("");
    const throwing: StorageLike = {
      getItem: () => {
        throw new Error("erişim yok");
      },
      setItem: () => {
        throw new Error("dolu");
      },
      removeItem: () => {},
    };
    expect(loadExamDraft(throwing).components).toHaveLength(2);
    expect(() => saveExamDraft(throwing, d)).not.toThrow();
  });
});
