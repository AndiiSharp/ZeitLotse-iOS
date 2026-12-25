import { LISTS, absenceDays, holiday, iso, make, monday, monthOf, today, weekday, yearOf, ymd } from "./time.js";
import { TEMPLATES } from "./data.js";

const KEY = "zeitlotse.state.v2";
export const defaultSettings = () => ({ onboardingDone: false, theme: "tinte", darkMode: false, highContrast: false, reducedMotion: false, pinHash: null, biometricsEnabled: false, profileId: 0, assumption: true, timer: null, place: "OFFICE", remindBreak: false, remindEnd: false, remindShift: false, shiftLead: 60, remindStart: false, startMinute: 480 });
export function emptyState() { const s = { settings: defaultSettings() }; for (const k of LISTS) s[k] = []; return s; }
export function loadState() { try { const p = JSON.parse(localStorage.getItem(KEY)); if (p) return { ...emptyState(), ...p, settings: { ...defaultSettings(), ...p.settings } }; } catch {} return emptyState(); }
export const saveState = (s) => localStorage.setItem(KEY, JSON.stringify(s));
export const savedRaw = () => localStorage.getItem(KEY);
export const clearState = () => localStorage.removeItem(KEY);
export const addTemplates = (s) => TEMPLATES.forEach((t, i) => make(s, "shiftTemplates", { ...t, sortOrder: i }));

/** Beispiel: Vollzeit mit Gleitzeit, zwei Tage Homeoffice, ein paar Überstunden und Urlaub. */
export function exampleState(settings) {
  const s = emptyState(), T = today(), y = yearOf(T), at = Date.now(); s.settings = { ...settings, onboardingDone: true, timer: null };
  const p = make(s, "profiles", { name: "Vollzeit", employer: "Stadtwerk Nord", vacationDaysPerYear: 30, carryoverVacationDays: 2, initialOvertimeMinutes: 390, hourlyGrossRateCents: 2350, stateCode: "NW", createdAt: at }); s.settings.profileId = p.id; addTemplates(s);
  const ctx = { p, entries: [], absences: s.absences, shifts: [] }, off = (type, a, b, note = "") => { const x = make(s, "absences", { profileId: p.id, type, startDateIso: iso(a), endDateIso: iso(b), note, createdAt: at }); x.workingDaysCount = absenceDays(x, ctx); };
  const M = monday(T); off("VACATION", M - 49, M - 40, "Ostsee"); off("SICK", M - 21, M - 20); off("VACATION", M + 21, M + 25, "Wandern");
  const start = [472, 485, 465, 490, 470], len = [525, 548, 512, 560, 465], tags = ["Kundenprojekt", "Dokumentation", "Kundenprojekt", "Kundenprojekt", "Besprechung"]; let n = 0;
  for (let d = M - 84; d < T; d++) {
    const w = weekday(d), i = iso(d); if (w > 4 || holiday(d, ctx) || s.absences.some((a) => a.startDateIso <= i && a.endDateIso >= i)) continue;
    const a = start[w] + ((n * 7) % 11), b = a + len[w] + ((n * 13) % 17) - 6; n++;
    make(s, "timeEntries", { profileId: p.id, dateIso: i, startMinuteOfDay: a, endMinuteOfDay: b, breakMinutes: w === 3 ? 45 : 30, workPlace: w === 1 || w === 4 ? "HOME_OFFICE" : "OFFICE", projectTag: tags[(n + w) % 5], createdAt: at, updatedAt: at });
  }
  const seq = [1, 1, 2, 2, 3, 0, 0, 0, 1, 1, 2, 2, 0, 0]; for (let i = 0; i < 42; i++) { const t = s.shiftTemplates.find((x) => x.id === (i < 7 ? (i < 5 ? 4 : 0) : seq[(i - 7) % 14])); if (t && i >= 0 && !s.absences.some((a) => a.startDateIso <= iso(M + i) && a.endDateIso >= iso(M + i))) { const { id, profileId, name, sortOrder, ...v } = t; make(s, "plannedShifts", { ...v, profileId: p.id, dateIso: iso(M + i), templateId: id, title: name }); } }
  return s;
}
