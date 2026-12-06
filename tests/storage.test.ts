import { describe, expect, it } from "vitest";
import { BACKUP_KEY, EXAM_KEY, STORAGE_KEY } from "@/lib/config";
import {
  clearData,
  createDefaultData,
  createSampleData,
  loadData,
  parseAppData,
  saveData,
  type StorageLike,
} from "@/lib/storage";
import { CURRENT_VERSION, MAX_COURSES_PER_SEMESTER, MAX_SEMESTERS } from "@/lib/schemas";
import { appReducer, dataReducer } from "@/lib/reducer";

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { map: Map<string, string> } {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

describe("storage", () => {
  it("boş depolama", () => {
    expect(loadData(memoryStorage()).status).toBe("empty");
    expect(parseAppData(null).kind).toBe("empty");
  });

  it("kaydet → oku", () => {
    const s = memoryStorage();
    const data = createSampleData();
    expect(saveData(s, data)).toBe(true);
    const r = loadData(s);
    expect(r.status).toBe("ok");
    expect(r.data).toEqual(data);
  });

  it("bozuk JSON çökertmez ve yedeklenir", () => {
    const s = memoryStorage({ [STORAGE_KEY]: "{bozuk" });
    const r = loadData(s);
    expect(r.status).toBe("corrupt");
    expect(r.data).toEqual(createDefaultData());
    expect(s.map.get(BACKUP_KEY)).toBe("{bozuk");
    expect(s.map.has(STORAGE_KEY)).toBe(false);
  });

  it("eksik alan reddedilir", () => {
    const data = createDefaultData() as Record<string, unknown>;
    delete data.settings;
    const r = parseAppData(JSON.stringify(data));
    expect(r.kind).toBe("error");
    const s = memoryStorage({ [STORAGE_KEY]: JSON.stringify(data) });
    expect(loadData(s).status).toBe("corrupt");
  });

  it("yanlış tipte alan reddedilir", () => {
    const data = { ...createDefaultData(), semesters: [{ id: "1", name: "x", courses: "yok" }] };
    expect(parseAppData(JSON.stringify(data)).kind).toBe("error");
  });

  it("eski sürüm (v0) verisi taşınır", () => {
    const legacy = {
      semesters: [
        { name: "1. Yarıyıl", courses: [{ name: "Matematik", credit: 6, grade: "AA" }, { name: "Fizik", credit: "2.5" }] },
      ],
    };
    const r = parseAppData(JSON.stringify(legacy));
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") {
      expect(r.migrated).toBe(true);
      expect(r.data.version).toBe(CURRENT_VERSION);
      expect(r.data.settings.scaleId).toBe("standard");
      expect(r.data.semesters[0]?.courses[0]).toMatchObject({ name: "Matematik", credit: "6", grade: "AA", code: "" });
      expect(r.data.semesters[0]?.courses[1]).toMatchObject({ credit: "2.5", grade: "" });
      expect(r.data.semesters[0]?.id).toBeTruthy();
    }
  });

  it("bilinmeyen gelecek sürüm reddedilir", () => {
    const data = { ...createDefaultData(), version: 99 };
    expect(parseAppData(JSON.stringify(data)).kind).toBe("error");
  });

  it("depolama hata fırlatsa da çökmez", () => {
    const throwing: StorageLike = {
      getItem: () => {
        throw new Error("erişim yok");
      },
      setItem: () => {
        throw new Error("dolu");
      },
      removeItem: () => {},
    };
    expect(loadData(throwing).status).toBe("empty");
    expect(saveData(throwing, createDefaultData())).toBe(false);
  });
});

describe("simülasyon modu", () => {
  it("değişiklikler asıl veriye yansımaz, iptalde eski hale döner", () => {
    const data = createSampleData();
    const sem = data.semesters[0]!;
    const course = sem.courses[1]!;
    let state = appReducer({ data, sim: null }, { type: "startSim" });
    state = appReducer(state, {
      type: "data",
      action: { type: "updateCourse", semesterId: sem.id, courseId: course.id, patch: { grade: "CC" } },
    });
    expect(state.data.semesters[0]!.courses[1]!.grade).toBe(course.grade);
    expect(state.sim!.semesters[0]!.courses[1]!.grade).toBe("CC");
    const cancelled = appReducer(state, { type: "cancelSim" });
    expect(cancelled.sim).toBeNull();
    expect(cancelled.data).toBe(data);
    const applied = appReducer(state, { type: "applySim" });
    expect(applied.sim).toBeNull();
    expect(applied.data.semesters[0]!.courses[1]!.grade).toBe("CC");
  });
});

describe("sınırlar ve temizleme", () => {
  it("dönem ve ders sayısı şema sınırını aşamaz", () => {
    let data = createDefaultData();
    for (let i = 0; i < MAX_SEMESTERS + 5; i++) data = dataReducer(data, { type: "addSemester" });
    expect(data.semesters).toHaveLength(MAX_SEMESTERS);
    const sid = data.semesters[0]!.id;
    for (let i = 0; i < MAX_COURSES_PER_SEMESTER + 5; i++) data = dataReducer(data, { type: "addCourse", semesterId: sid });
    expect(data.semesters[0]!.courses).toHaveLength(MAX_COURSES_PER_SEMESTER);
    const cid = data.semesters[0]!.courses[0]!.id;
    data = dataReducer(data, { type: "duplicateCourse", semesterId: sid, courseId: cid });
    expect(data.semesters[0]!.courses).toHaveLength(MAX_COURSES_PER_SEMESTER);
    const s = memoryStorage();
    expect(saveData(s, data)).toBe(true);
    expect(loadData(s).status).toBe("ok");
  });

  it("geçersiz veriyi kaydetmez, eski kaydı korur", () => {
    const s = memoryStorage();
    const good = createSampleData();
    saveData(s, good);
    const tooMany = { ...good, semesters: Array.from({ length: MAX_SEMESTERS + 1 }, () => good.semesters[0]!) };
    expect(saveData(s, tooMany)).toBe(false);
    expect(loadData(s)).toMatchObject({ status: "ok", data: good });
  });

  it("tümünü sil, vize/final hesaplayıcı verisini de siler", () => {
    const s = memoryStorage({ [STORAGE_KEY]: "{}", [EXAM_KEY]: "{}" });
    clearData(s);
    expect(s.map.has(STORAGE_KEY)).toBe(false);
    expect(s.map.has(EXAM_KEY)).toBe(false);
  });
});
