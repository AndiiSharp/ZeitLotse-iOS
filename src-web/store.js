const KEY = "zeitlotse.state.v1";
export function defaultSettings() {
  return { onboardingDone: false, accentTheme: "cyan", pinHash: null, biometricsEnabled: false, privacyScreen: false, activePunchIn: null };
}
export function createDemoData() {
  return {
    profile: { state: "NW", dailyTargetMinutes: 480, annualVacationDays: 30, carryoverVacationDays: 2, carryoverOvertimeMinutes: 135, flexDaysTaken: 0, hourlyRateEur: 24 },
    entries: [
      { id: "e1", dateIso: "2026-12-21", startMinuteOfDay: 480, endMinuteOfDay: 1005, breakMinutes: 30, workPlace: "HOME_OFFICE", shiftCategory: "REGULAR", note: "Sprint-Planung" },
      { id: "e2", dateIso: "2026-12-22", startMinuteOfDay: 495, endMinuteOfDay: 1020, breakMinutes: 45, workPlace: "OFFICE", shiftCategory: "REGULAR", note: "Kunden-Workshop" },
      { id: "e3", dateIso: "2026-12-23", startMinuteOfDay: 480, endMinuteOfDay: 975, breakMinutes: 30, workPlace: "HOME_OFFICE", shiftCategory: "REGULAR", note: "Jahresabschluss" },
    ],
    absences: [
      { id: "ab1", type: "VACATION", status: "TAKEN", days: 12, startIso: "2026-07-13", note: "Sommerurlaub" },
      { id: "ab2", type: "VACATION", status: "PLANNED", days: 4, startIso: "2026-12-28", note: "Zwischen den Jahren" },
    ],
    settings: { ...defaultSettings(), onboardingDone: true },
  };
}
export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { profile: { state: "NW", dailyTargetMinutes: 480, annualVacationDays: 30, carryoverVacationDays: 0, carryoverOvertimeMinutes: 0, flexDaysTaken: 0, hourlyRateEur: 22 }, entries: [], absences: [], settings: defaultSettings() };
    const p = JSON.parse(raw);
    return { profile: { state: "NW", dailyTargetMinutes: 480, annualVacationDays: 30, carryoverVacationDays: 0, carryoverOvertimeMinutes: 0, flexDaysTaken: 0, hourlyRateEur: 22, ...(p.profile || {}) }, entries: p.entries || [], absences: p.absences || [], settings: { ...defaultSettings(), ...(p.settings || {}) } };
  } catch {
    return { profile: { state: "NW", dailyTargetMinutes: 480, annualVacationDays: 30, carryoverVacationDays: 0, carryoverOvertimeMinutes: 0, flexDaysTaken: 0, hourlyRateEur: 22 }, entries: [], absences: [], settings: defaultSettings() };
  }
}
export function saveState(st) { localStorage.setItem(KEY, JSON.stringify(st)); }
export function resetState() { localStorage.removeItem(KEY); }
