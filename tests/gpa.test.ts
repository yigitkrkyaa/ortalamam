import { describe, expect, it } from "vitest";
import {
  calculateCumulative,
  calculateSemester,
  calculateTarget,
  formatGpa,
  getStanding,
  groupRepeatedCourses,
  parseCredit,
  roundTo,
  validateCredit,
} from "@/lib/gpa";
import { DEFAULT_THRESHOLDS, PLUS_MINUS_SCALE, STANDARD_SCALE } from "@/lib/grade-scales";
import type { GradeEntry } from "@/lib/schemas";
import { toHundredScale } from "@/lib/yok-table";

const S = STANDARD_SCALE;

describe("YANO", () => {
  it("3 kredi AA + 2 kredi CC = 3.20", () => {
    const r = calculateSemester(
      [
        { name: "A", credit: 3, grade: "AA" },
        { name: "B", credit: 2, grade: "CC" },
      ],
      S,
    );
    expect(r.gpa).toBeCloseTo(3.2, 10);
    expect(formatGpa(r.gpa)).toBe("3.20");
    expect(r.gpaCredits).toBe(5);
    expect(r.totalPoints).toBe(16);
  });

  it("ondalıklı kredi", () => {
    const r = calculateSemester(
      [
        { name: "A", credit: 2.5, grade: "BA" },
        { name: "B", credit: "1,5", grade: "DD" },
      ],
      S,
    );
    // (2.5*3.5 + 1.5*1) / 4 = 10.25 / 4 = 2.5625
    expect(r.gpa).toBeCloseTo(2.5625, 10);
    expect(formatGpa(r.gpa)).toBe("2.56");
    expect(r.gpaCredits).toBe(4);
  });

  it("geçersiz kredi veya notu olmayan dersler hesaba katılmaz", () => {
    const r = calculateSemester(
      [
        { name: "A", credit: 3, grade: "AA" },
        { name: "B", credit: "", grade: "FF" },
        { name: "C", credit: 31, grade: "FF" },
        { name: "D", credit: 3, grade: "" },
      ],
      S,
    );
    expect(r.gpa).toBe(4);
    expect(r.courseCount).toBe(1);
  });
});

describe("GANO", () => {
  it("birden fazla dönem", () => {
    const r = calculateCumulative(
      [
        { courses: [{ name: "A", credit: 3, grade: "AA" }, { name: "B", credit: 2, grade: "CC" }] },
        { courses: [{ name: "C", credit: 4, grade: "BB" }, { name: "D", credit: 1, grade: "FF" }] },
      ],
      S,
    );
    // (12 + 4 + 12 + 0) / 10
    expect(r.gpa).toBeCloseTo(2.8, 10);
    expect(r.gpaCredits).toBe(10);
    expect(r.completedCredits).toBe(9);
  });

  it("MU / G / YT ortalamaya katılmaz ama tamamlanan krediye eklenir; YZ hiçbirine eklenmez", () => {
    const r = calculateCumulative(
      [
        {
          courses: [
            { name: "A", credit: 3, grade: "AA" },
            { name: "B", credit: 2, grade: "CC" },
            { name: "C", credit: 4, grade: "MU" },
            { name: "D", credit: 2, grade: "G" },
            { name: "E", credit: 1, grade: "YT" },
            { name: "F", credit: 5, grade: "YZ" },
          ],
        },
      ],
      S,
    );
    expect(r.gpa).toBeCloseTo(3.2, 10);
    expect(r.gpaCredits).toBe(5);
    expect(r.completedCredits).toBe(5 + 4 + 2 + 1);
    expect(calculateSemester([{ name: "A", credit: 3, grade: "MU" }], S).gpa).toBeNull();
  });

  const repeated = [
    { courses: [{ code: "FIZ101", name: "Fizik I", credit: 5, grade: "FF" }, { name: "Mat", credit: 5, grade: "AA" }] },
    { courses: [{ code: "fiz 101", name: "Fizik 1 (tekrar)", credit: 5, grade: "CB" }] },
  ];

  it("tekrar edilen derste son not kullanılır", () => {
    const r = calculateCumulative(repeated, S, "latest");
    // (5*2.5 + 5*4) / 10
    expect(r.gpa).toBeCloseTo(3.25, 10);
    expect(r.gpaCredits).toBe(10);
    expect(r.completedCredits).toBe(10);
    expect(r.courseCount).toBe(2);
  });

  it("ayar 'tüm denemeler' iken hepsi sayılır", () => {
    const r = calculateCumulative(repeated, S, "all");
    // (0 + 20 + 12.5) / 15
    expect(r.gpa).toBeCloseTo(32.5 / 15, 10);
    expect(r.gpaCredits).toBe(15);
    expect(r.completedCredits).toBe(10);
  });

  it("aynı ders adıyla da eşleşir (Türkçe büyük/küçük harf duyarsız)", () => {
    const groups = groupRepeatedCourses([
      { name: "İstatistik", credit: 3, grade: "FF" },
      { name: "  istatistik ", credit: 3, grade: "BB" },
      { name: "Kimya", credit: 3, grade: "BB" },
    ]);
    expect(groups[0]).toBe(groups[1]);
    expect(groups[2]).not.toBe(groups[0]);
  });

  it("hiç ders yokken '–' döner", () => {
    expect(calculateCumulative([], S).gpa).toBeNull();
    expect(formatGpa(calculateCumulative([{ courses: [] }], S).gpa)).toBe("–");
    expect(formatGpa(calculateSemester([], S).gpa)).toBe("–");
  });

  it("özel not tablosuyla hesaplama", () => {
    const custom: GradeEntry[] = [
      { letter: "A1", points: 4, inGpa: true, passing: true },
      { letter: "B2", points: 2.75, inGpa: true, passing: true },
      { letter: "X", points: 0, inGpa: false, passing: true },
    ];
    const r = calculateCumulative(
      [
        {
          courses: [
            { name: "a", credit: 2, grade: "A1" },
            { name: "b", credit: 4, grade: "B2" },
            { name: "c", credit: 3, grade: "X" },
            { name: "d", credit: 3, grade: "AA" },
          ],
        },
      ],
      custom,
    );
    expect(r.gpa).toBeCloseTo(19 / 6, 10);
    expect(r.completedCredits).toBe(9);
  });

  it("artılı/eksili tablo", () => {
    const r = calculateSemester(
      [
        { name: "a", credit: 3, grade: "A-" },
        { name: "b", credit: 3, grade: "B+" },
      ],
      PLUS_MINUS_SCALE,
    );
    expect(formatGpa(r.gpa)).toBe("3.50");
  });
});

describe("hedef GANO", () => {
  it("normal durum", () => {
    // mevcut: 60 kredi, GANO 2.50 (150 puan); hedef 2.80, gelecek dönem 30 kredi
    const r = calculateTarget({ currentPoints: 150, currentCredits: 60, target: 2.8, nextCredits: 30 });
    expect(r.kind).toBe("normal");
    if (r.kind === "normal") expect(r.required).toBeCloseTo(3.4, 10);
  });

  it("4.00'ı aşan durum", () => {
    // 60 kredi, GANO 2.00 (120 puan); hedef 3.00, dönem 30 kredi
    const r = calculateTarget({ currentPoints: 120, currentCredits: 60, target: 3, nextCredits: 30 });
    expect(r.kind).toBe("exceeds");
    if (r.kind === "exceeds") {
      expect(r.required).toBeCloseTo(5, 10);
      // (120 + n*30*4) / (60 + n*30) >= 3  ->  n >= 2
      expect(r.termsNeeded).toBe(2);
    }
  });

  it("hedef 4.00 ve mevcut ortalama düşükse ulaşılamaz", () => {
    const r = calculateTarget({ currentPoints: 100, currentCredits: 30, target: 4, nextCredits: 30 });
    expect(r).toMatchObject({ kind: "exceeds", termsNeeded: null });
  });

  it("zaten garanti durum", () => {
    const r = calculateTarget({ currentPoints: 350, currentCredits: 100, target: 2, nextCredits: 30 });
    expect(r.kind).toBe("guaranteed");
  });

  it("hiç ders yokken gereken ortalama hedefin kendisi", () => {
    const r = calculateTarget({ currentPoints: 0, currentCredits: 0, target: 3.2, nextCredits: 30 });
    expect(r.kind).toBe("normal");
    if (r.kind === "normal") expect(r.required).toBeCloseTo(3.2, 10);
  });

  it("geçersiz girişler", () => {
    expect(calculateTarget({ currentPoints: 0, currentCredits: 0, target: 4.5, nextCredits: 30 }).kind).toBe("invalid");
    expect(calculateTarget({ currentPoints: 0, currentCredits: 0, target: 3, nextCredits: 0 }).kind).toBe("invalid");
  });
});

describe("yardımcılar", () => {
  it("normal yuvarlama", () => {
    expect(roundTo(3.275)).toBe(3.28);
    expect(roundTo(3.274999)).toBe(3.27);
    expect(roundTo(2.005)).toBe(2.01);
    expect(formatGpa(3)).toBe("3.00");
  });

  it("kredi doğrulama", () => {
    expect(parseCredit("2,5")).toBe(2.5);
    expect(parseCredit("0")).toBeNull();
    expect(parseCredit("30")).toBe(30);
    expect(parseCredit("30.5")).toBeNull();
    expect(validateCredit("")).toBe("empty");
    expect(validateCredit("abc")).toBe("invalid");
    expect(validateCredit("-1")).toBe("range");
    expect(validateCredit("4")).toBeNull();
  });

  it("durum etiketleri", () => {
    expect(getStanding(3.495, DEFAULT_THRESHOLDS)).toBe("high-honor");
    expect(getStanding(3.2, DEFAULT_THRESHOLDS)).toBe("honor");
    expect(getStanding(2, DEFAULT_THRESHOLDS)).toBe("pass");
    expect(getStanding(1.99, DEFAULT_THRESHOLDS)).toBe("warning");
    expect(getStanding(null, DEFAULT_THRESHOLDS)).toBeNull();
  });

  it("YÖK 100'lük karşılık (yaklaşık)", () => {
    expect(toHundredScale(4)).toBe(100);
    expect(toHundredScale(3.5)).toBe(88.33);
    expect(toHundredScale(3)).toBe(76.66);
    expect(toHundredScale(2.5)).toBe(65);
    expect(toHundredScale(2)).toBe(53.33);
    expect(toHundredScale(null)).toBeNull();
  });
});

describe("canlı hata düzeltmeleri", () => {
  const S2 = STANDARD_SCALE;

  it("aynı dönemde aynı adlı farklı kodlu dersler ayrı sayılır", () => {
    const sem = [
      {
        courses: [
          { code: "MAT101", name: "Matematik", credit: 3, grade: "AA" },
          { code: "FIZ101", name: "Matematik", credit: 3, grade: "FF" },
        ],
      },
    ];
    expect(calculateCumulative(sem, S2).gpa).toBeCloseTo(2);
  });

  it("aynı dönemde aynı kodlu dersler birleşmez, farklı dönemde birleşir", () => {
    const same = [
      {
        courses: [
          { code: "SEC100", name: "Seçmeli", credit: 3, grade: "AA" },
          { code: "SEC100", name: "Seçmeli", credit: 3, grade: "CC" },
        ],
      },
    ];
    expect(calculateCumulative(same, S2).gpa).toBeCloseTo(3);
    const across = [{ courses: [{ code: "SEC100", credit: 3, grade: "FF" }] }, { courses: [{ code: "sec 100", credit: 3, grade: "AA" }] }];
    expect(calculateCumulative(across, S2).gpa).toBeCloseTo(4);
  });

  it("farklı kodlu dersler farklı dönemlerde aynı ada sahip olsa da eşleşmez; kodsuz ders adla eşleşir", () => {
    const g = groupRepeatedCourses([
      { code: "MAT101", name: "Matematik", credit: 3, grade: "FF" },
      { code: "MAT102", name: "Matematik", credit: 3, grade: "AA" },
      { name: "Matematik", credit: 3, grade: "BB" },
    ]);
    expect(g[0]).not.toBe(g[1]);
    expect(g[2]).toBe(g[0]);
  });

  it("kredi alanı onaltılık ve bilimsel gösterimi reddeder", () => {
    expect(parseCredit("0xA")).toBeNull();
    expect(validateCredit("0xA")).toBe("invalid");
    expect(validateCredit("1e1")).toBe("invalid");
    expect(parseCredit("2,5")).toBe(2.5);
    expect(parseCredit(".5")).toBe(0.5);
    expect(parseCredit(" 3 ")).toBe(3);
  });
});

describe("YÖK karşılığı yuvarlama", () => {
  it("özetteki 2 basamaklı GANO ile aynı değeri kullanır", () => {
    const r = calculateCumulative(
      [{ courses: [{ credit: 0.185, grade: "AA" }, { credit: 0.815, grade: "BB" }] }],
      STANDARD_SCALE,
    );
    expect(formatGpa(r.gpa)).toBe("3.19");
    expect(roundTo(r.gpa!, 2)).toBe(3.19);
    expect(toHundredScale(roundTo(r.gpa!, 2))).toBe(toHundredScale(3.19));
  });
});
