import { cloneScale, SCALE_PRESETS } from "./grade-scales";
import { MAX_COURSES_PER_SEMESTER, MAX_SEMESTERS, type AppData, type Course, type GradeEntry, type ScaleId, type Settings } from "./schemas";
import { createCourse, createId, createSemester } from "./storage";

export type DataAction =
  | { type: "addSemester"; name?: string }
  | { type: "removeSemester"; semesterId: string }
  | { type: "renameSemester"; semesterId: string; name: string }
  | { type: "moveSemester"; semesterId: string; direction: -1 | 1 }
  | { type: "addCourse"; semesterId: string; course?: Course }
  | { type: "updateCourse"; semesterId: string; courseId: string; patch: Partial<Omit<Course, "id">> }
  | { type: "removeCourse"; semesterId: string; courseId: string }
  | { type: "duplicateCourse"; semesterId: string; courseId: string; newId?: string }
  | { type: "updateSettings"; patch: Partial<Omit<Settings, "scale" | "scaleId">> }
  | { type: "applyPreset"; scaleId: Exclude<ScaleId, "custom"> }
  | { type: "setScale"; scale: GradeEntry[] };

function mapSemester(data: AppData, id: string, fn: (s: AppData["semesters"][number]) => AppData["semesters"][number]): AppData {
  return { ...data, semesters: data.semesters.map((s) => (s.id === id ? fn(s) : s)) };
}

export function dataReducer(data: AppData, action: DataAction): AppData {
  switch (action.type) {
    case "addSemester": {
      if (data.semesters.length >= MAX_SEMESTERS) return data;
      const name = action.name ?? `${data.semesters.length + 1}. Yarıyıl`;
      return { ...data, semesters: [...data.semesters, createSemester(name, [createCourse()])] };
    }
    case "removeSemester":
      return { ...data, semesters: data.semesters.filter((s) => s.id !== action.semesterId) };
    case "renameSemester":
      return mapSemester(data, action.semesterId, (s) => ({ ...s, name: action.name }));
    case "moveSemester": {
      const i = data.semesters.findIndex((s) => s.id === action.semesterId);
      const j = i + action.direction;
      if (i < 0 || j < 0 || j >= data.semesters.length) return data;
      const semesters = [...data.semesters];
      [semesters[i], semesters[j]] = [semesters[j]!, semesters[i]!];
      return { ...data, semesters };
    }
    case "addCourse":
      return mapSemester(data, action.semesterId, (s) =>
        s.courses.length >= MAX_COURSES_PER_SEMESTER
          ? s
          : { ...s, courses: [...s.courses, action.course ?? createCourse()] },
      );
    case "updateCourse":
      return mapSemester(data, action.semesterId, (s) => ({
        ...s,
        courses: s.courses.map((c) => (c.id === action.courseId ? { ...c, ...action.patch } : c)),
      }));
    case "removeCourse":
      return mapSemester(data, action.semesterId, (s) => ({
        ...s,
        courses: s.courses.filter((c) => c.id !== action.courseId),
      }));
    case "duplicateCourse":
      return mapSemester(data, action.semesterId, (s) => {
        const i = s.courses.findIndex((c) => c.id === action.courseId);
        if (i < 0 || s.courses.length >= MAX_COURSES_PER_SEMESTER) return s;
        const courses = [...s.courses];
        courses.splice(i + 1, 0, { ...s.courses[i]!, id: action.newId ?? createId() });
        return { ...s, courses };
      });
    case "updateSettings":
      return { ...data, settings: { ...data.settings, ...action.patch } };
    case "applyPreset":
      return {
        ...data,
        settings: { ...data.settings, scaleId: action.scaleId, scale: cloneScale(SCALE_PRESETS[action.scaleId].scale) },
      };
    case "setScale":
      return { ...data, settings: { ...data.settings, scaleId: "custom", scale: action.scale } };
  }
}

export interface AppState {
  data: AppData;
  /** Simülasyon modunda düzenlenen geçici kopya; null ise simülasyon kapalı. */
  sim: AppData | null;
}

export type AppAction =
  | { type: "data"; action: DataAction }
  | { type: "replace"; data: AppData }
  | { type: "startSim" }
  | { type: "applySim" }
  | { type: "cancelSim" };

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case "data":
      if (state.sim) return { ...state, sim: dataReducer(state.sim, action.action) };
      return { ...state, data: dataReducer(state.data, action.action) };
    case "replace":
      return { data: action.data, sim: null };
    case "startSim":
      return state.sim ? state : { ...state, sim: structuredClone(state.data) };
    case "applySim":
      return state.sim ? { data: state.sim, sim: null } : state;
    case "cancelSim":
      return { ...state, sim: null };
  }
}
