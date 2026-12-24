/**
 * ZeitLotse iOS - Offline Work Time, ArbZG & German Holidays Domain Engine
 * 1:1 port of ArbzgComplianceEngine, GermanHolidayCalculator, OvertimeLedgerEngine,
 * ZeitAnalyticsEngine, DocumentOcrParser, CsvExporter, BackupManager.
 * Copyright (c) 2026 Andrej Uvalic. Alle Rechte vorbehalten.
 */

export const GERMAN_STATES = {
  BW: "Baden-Württemberg", BY: "Bayern", BE: "Berlin", BB: "Brandenburg",
  HB: "Bremen", HH: "Hamburg", HE: "Hessen", MV: "Mecklenburg-Vorpommern",
  NI: "Niedersachsen", NW: "Nordrhein-Westfalen", RP: "Rheinland-Pfalz", SL: "Saarland",
  SN: "Sachsen", ST: "Sachsen-Anhalt", SH: "Schleswig-Holstein", TH: "Thüringen",
};

export const WORK_PLACES = {
  OFFICE: { id: "OFFICE", label: "Büro / Betrieb" },
  HOME_OFFICE: { id: "HOME_OFFICE", label: "Homeoffice" },
  FIELD: { id: "FIELD", label: "Außendienst / Mobil" },
};

export const SHIFT_CATEGORIES = {
  REGULAR: { id: "REGULAR", label: "Normalschicht" },
  EARLY: { id: "EARLY", label: "Frühschicht" },
  LATE: { id: "LATE", label: "Spätschicht" },
  NIGHT: { id: "NIGHT", label: "Nachtschicht" },
};

export const ACCENT_THEMES = [
  { id: "cyan", name: "Lotsen-Cyan", primary: "#38BDF8", secondary: "#0284C7" },
  { id: "emerald", name: "Feierabend-Grün", primary: "#34D399", secondary: "#059669" },
  { id: "amber", name: "Schicht-Gold", primary: "#FBBF24", secondary: "#D97706" },
  { id: "indigo", name: "Nacht-Indigo", primary: "#818CF8", secondary: "#4F46E5" },
];

export function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

export function isoFromUtcDate(d) {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export function addDaysIso(iso, delta) {
  const [y, m, d] = iso.split("-").map(Number);
  return isoFromUtcDate(new Date(Date.UTC(y, m - 1, d + delta)));
}

export function dayOfWeekIso(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
}

export function formatMinutesSigned(mins, showPlus = false) {
  const n = Math.round(mins || 0);
  const sign = n < 0 ? "-" : (showPlus && n > 0 ? "+" : "");
  const abs = Math.abs(n);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `${sign}${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} h`;
}

export function formatTimeOfDay(minuteOfDay) {
  const norm = ((minuteOfDay % 1440) + 1440) % 1440;
  return `${String(Math.floor(norm / 60)).padStart(2, "0")}:${String(norm % 60).padStart(2, "0")}`;
}

export function entryNetMinutes(entry) {
  let gross = (entry.endMinuteOfDay || 0) - (entry.startMinuteOfDay || 0);
  if (gross < 0) gross += 1440; // Night shift crossing midnight
  return Math.max(0, gross - (entry.breakMinutes || 0));
}

// =========================================================================
// ArbzgComplianceEngine (§§ 3, 4, 5 ArbZG)
// =========================================================================

export function requiredBreakForNetMinutes(netMinutes) {
  if (netMinutes > 540) return 45;
  if (netMinutes > 360) return 30;
  return 0;
}

export function evaluateArbzg(entry, previousEntry = null) {
  const net = entryNetMinutes(entry);
  const reqBreak = requiredBreakForNetMinutes(net);
  const missingBreak = Math.max(0, reqBreak - (entry.breakMinutes || 0));
  const findings = [];
  let status = "OK";

  if (net > 600) {
    status = "WARNING";
    findings.push("Über 10:00 h Netto-Arbeitszeit (§ 3 ArbZG Richtwert überschritten)");
  } else if (net > 480) {
    status = "NOTICE";
    findings.push("Über 8:00 h Netto-Arbeitszeit (Ausgleich innerhalb von 6 Monaten beachten)");
  }

  if (missingBreak > 0) {
    status = "WARNING";
    findings.push(`Pause zu kurz: ${missingBreak} Min. fehlen (§ 4 ArbZG: mind. ${reqBreak} Min.)`);
  }

  let restMinutesFromPrevious = null;
  if (previousEntry && previousEntry.dateIso && entry.dateIso) {
    const prevEndEpochMin = Math.floor(Date.parse(previousEntry.dateIso + "T00:00:00Z") / 60000) +
      (previousEntry.endMinuteOfDay < previousEntry.startMinuteOfDay ? previousEntry.endMinuteOfDay + 1440 : previousEntry.endMinuteOfDay);
    const curStartEpochMin = Math.floor(Date.parse(entry.dateIso + "T00:00:00Z") / 60000) + entry.startMinuteOfDay;
    restMinutesFromPrevious = curStartEpochMin - prevEndEpochMin;
    if (restMinutesFromPrevious < 660) { // < 11h
      status = "WARNING";
      findings.push(`Ruhezeit unter 11:00 h (§ 5 ArbZG): nur ${formatMinutesSigned(restMinutesFromPrevious)}`);
    }
  }

  return { status, findings, netMinutes: net, requiredBreakMinutes: reqBreak, missingBreakMinutes: missingBreak, restMinutesFromPrevious };
}

export function calculateFeierabend(startMinuteOfDay, targetNetMinutes, plannedBreakMinutes = 0) {
  const minBreak = requiredBreakForNetMinutes(targetNetMinutes);
  const appliedBreak = Math.max(plannedBreakMinutes, minBreak);
  const endMinuteOfDay = (startMinuteOfDay + targetNetMinutes + appliedBreak) % 1440;
  return { endMinuteOfDay, endTimeFormatted: formatTimeOfDay(endMinuteOfDay), appliedBreakMinutes: appliedBreak, arbzgEnforced: appliedBreak > plannedBreakMinutes };
}

// =========================================================================
// GermanHolidayCalculator (All 16 States + Bridge Days)
// =========================================================================

export function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function bussUndBettag(year) {
  let iso = `${year}-11-22`;
  while (dayOfWeekIso(iso) !== 3) iso = addDaysIso(iso, -1);
  return iso;
}

export function holidaysForYear(year, state = "NW") {
  const easter = easterSunday(year);
  const list = [
    { date: `${year}-01-01`, name: "Neujahr", isNationwide: true },
    { date: addDaysIso(easter, -2), name: "Karfreitag", isNationwide: true },
    { date: addDaysIso(easter, 1), name: "Ostermontag", isNationwide: true },
    { date: `${year}-05-01`, name: "Tag der Arbeit", isNationwide: true },
    { date: addDaysIso(easter, 39), name: "Christi Himmelfahrt", isNationwide: true },
    { date: addDaysIso(easter, 50), name: "Pfingstmontag", isNationwide: true },
    { date: `${year}-10-03`, name: "Tag der Deutschen Einheit", isNationwide: true },
    { date: `${year}-12-25`, name: "1. Weihnachtstag", isNationwide: true },
    { date: `${year}-12-26`, name: "2. Weihnachtstag", isNationwide: true },
  ];
  const add = (date, name) => list.push({ date, name, isNationwide: false });
  if (["BW", "BY", "ST"].includes(state)) add(`${year}-01-06`, "Heilige Drei Könige");
  if (["BE", "MV"].includes(state)) add(`${year}-03-08`, "Internationaler Frauentag");
  if (["BW", "BY", "HE", "NW", "RP", "SL"].includes(state)) add(addDaysIso(easter, 60), "Fronleichnam");
  if (["BY", "SL"].includes(state)) add(`${year}-08-15`, "Mariä Himmelfahrt");
  if (state === "TH") add(`${year}-09-20`, "Weltkindertag");
  if (["BB", "HB", "HH", "MV", "NI", "SN", "ST", "SH", "TH"].includes(state)) add(`${year}-10-31`, "Reformationstag");
  if (["BW", "BY", "NW", "RP", "SL"].includes(state)) add(`${year}-11-01`, "Allerheiligen");
  if (state === "SN") add(bussUndBettag(year), "Buß- und Bettag");
  return list.sort((a, b) => a.date.localeCompare(b.date));
}

export function findBridgeDays(year, state = "NW") {
  const hols = holidaysForYear(year, state);
  const holSet = new Set(hols.map((h) => h.date));
  const out = [];
  for (const h of hols) {
    const dow = dayOfWeekIso(h.date);
    if (dow === 4) { // Thursday -> Friday bridge
      const bridge = addDaysIso(h.date, 1);
      if (!holSet.has(bridge)) out.push({ holiday: h, bridgeDate: bridge, vacationDaysNeeded: 1, consecutiveFreeDays: 4, description: `${h.name} (Do) → Fr ${bridge} frei = 4 Tage` });
    } else if (dow === 2) { // Tuesday -> Monday bridge
      const bridge = addDaysIso(h.date, -1);
      if (!holSet.has(bridge)) out.push({ holiday: h, bridgeDate: bridge, vacationDaysNeeded: 1, consecutiveFreeDays: 4, description: `${h.name} (Di) → Mo ${bridge} frei = 4 Tage` });
    }
  }
  return out;
}

// =========================================================================
// Overtime, Vacation, Surcharges, Homeoffice & Part-Time Simulator
// =========================================================================

export function computeOvertimeLedger({ entries = [], carryoverMinutes = 0, dailyTargetMinutes = 480, flexDaysTaken = 0 }) {
  const worked = entries.reduce((a, e) => a + entryNetMinutes(e), 0);
  const target = entries.length * dailyTargetMinutes;
  const flexDeduction = flexDaysTaken * dailyTargetMinutes;
  const balanceMinutes = carryoverMinutes + (worked - target) - flexDeduction;
  return { workedMinutes: worked, targetMinutes: target, flexDeductionMinutes: flexDeduction, balanceMinutes };
}

export function computeVacationSummary({ annualDays = 30, carryoverDays = 0, absences = [] }) {
  const vac = absences.filter((a) => a.type === "VACATION");
  const taken = vac.filter((a) => a.status === "TAKEN").reduce((s, a) => s + (a.days || 1), 0);
  const planned = vac.filter((a) => a.status === "PLANNED").reduce((s, a) => s + (a.days || 1), 0);
  const total = annualDays + carryoverDays;
  return { totalDays: total, takenDays: taken, plannedDays: planned, remainingDays: total - taken - planned };
}

export function estimateSurcharges({ hourlyRateEur = 20, nightMinutes = 0, sundayMinutes = 0, holidayMinutes = 0, nightRate = 0.25, sundayRate = 0.50, holidayRate = 1.25 }) {
  const nightEur = (nightMinutes / 60) * hourlyRateEur * nightRate;
  const sundayEur = (sundayMinutes / 60) * hourlyRateEur * sundayRate;
  const holidayEur = (holidayMinutes / 60) * hourlyRateEur * holidayRate;
  return { nightEur, sundayEur, holidayEur, totalSurchargeEur: nightEur + sundayEur + holidayEur };
}

export function computeHomeOfficeSummary(entries) {
  const byDay = new Map();
  for (const e of entries || []) {
    const d = e.dateIso;
    if (!byDay.has(d)) byDay.set(d, { HOME_OFFICE: 0, OFFICE: 0, FIELD: 0 });
    const p = e.workPlace || "OFFICE";
    byDay.get(d)[p] = (byDay.get(d)[p] || 0) + entryNetMinutes(e);
  }
  let homeOfficeDays = 0, officeDays = 0, fieldDays = 0;
  for (const counts of byDay.values()) {
    if (counts.HOME_OFFICE >= counts.OFFICE && counts.HOME_OFFICE >= counts.FIELD && counts.HOME_OFFICE > 0) homeOfficeDays++;
    else if (counts.FIELD >= counts.OFFICE && counts.FIELD > 0) fieldDays++;
    else officeDays++;
  }
  const deductibleDays = Math.min(210, homeOfficeDays);
  return { homeOfficeDays, officeDays, fieldDays, taxDeductionEur: deductibleDays * 6 };
}

export function simulatePartTime({ currentWeeklyHours = 40, newWeeklyHours = 32, currentMonthlyGrossEur = 4000 }) {
  const ratio = currentWeeklyHours > 0 ? newWeeklyHours / currentWeeklyHours : 1;
  const newMonthlyGrossEur = currentMonthlyGrossEur * ratio;
  const annualDeltaEur = (newMonthlyGrossEur - currentMonthlyGrossEur) * 12;
  return { ratio, percent: Math.round(ratio * 100), newMonthlyGrossEur, annualDeltaEur };
}

// =========================================================================
// DocumentOcrParser (Shift Plan, Night Shift, AU/Sick Note, Vacation Form)
// =========================================================================

export function parseDocumentOcr(rawText) {
  const text = String(rawText || "");
  const lower = text.toLowerCase();

  let documentCategory = "OTHER";
  let absenceType = null;
  if (lower.includes("arbeitsunfähig") || lower.includes("au-bescheinigung") || lower.includes("krankmeldung")) {
    documentCategory = "SICK_NOTE";
    absenceType = "SICK";
  } else if (lower.includes("urlaubsantrag") || lower.includes("urlaubsschein")) {
    documentCategory = "VACATION_FORM";
    absenceType = "VACATION";
  } else if (lower.includes("dienstplan") || lower.includes("schicht")) {
    documentCategory = "SHIFT_PLAN";
  }

  let detectedDateIso = null;
  const isoM = /\b(20\d{2}-\d{2}-\d{2})\b/.exec(text);
  if (isoM) detectedDateIso = isoM[1];
  else {
    const deM = /\b(\d{2})\.(\d{2})\.(20\d{2})\b/.exec(text);
    if (deM) detectedDateIso = `${deM[3]}-${deM[2]}-${deM[1]}`;
  }

  let startMinuteOfDay = null, endMinuteOfDay = null;
  const timeM = /(\d{1,2}):(\d{2})\s*(?:-|–|bis)\s*(\d{1,2}):(\d{2})/i.exec(text);
  if (timeM) {
    startMinuteOfDay = Number(timeM[1]) * 60 + Number(timeM[2]);
    endMinuteOfDay = Number(timeM[3]) * 60 + Number(timeM[4]);
  }

  let breakMinutes = 0;
  const minM = /pause[^\d]{0,10}(\d{1,3})\s*min/i.exec(text);
  const hrM = /pause[^\d]{0,10}(\d[.,]\d)\s*h/i.exec(text);
  if (minM) breakMinutes = Number(minM[1]);
  else if (hrM) breakMinutes = Math.round(Number(hrM[1].replace(",", ".")) * 60);

  let shiftCategory = "REGULAR";
  if (lower.includes("frühschicht")) shiftCategory = "EARLY";
  else if (lower.includes("spätschicht")) shiftCategory = "LATE";
  else if (lower.includes("nachtschicht") || (startMinuteOfDay != null && endMinuteOfDay != null && endMinuteOfDay < startMinuteOfDay)) shiftCategory = "NIGHT";

  return { detectedDateIso, startMinuteOfDay, endMinuteOfDay, breakMinutes, shiftCategory, documentCategory, absenceType };
}

// CSV & AES-256-GCM Backup
function escCsv(v) { const s = String(v ?? ""); return (s.includes(";") || s.includes('"') || s.includes("\n")) ? `"${s.replace(/"/g, '""')}"` : s; }
export function buildTimeCsv(entries) {
  const header = "Datum;Start;Ende;Pause_Min;Netto_Min;Ort;Schicht;Notiz";
  const rows = (entries || []).map((e) => [
    e.dateIso, formatTimeOfDay(e.startMinuteOfDay), formatTimeOfDay(e.endMinuteOfDay),
    e.breakMinutes || 0, entryNetMinutes(e), WORK_PLACES[e.workPlace]?.label || e.workPlace || "",
    SHIFT_CATEGORIES[e.shiftCategory]?.label || e.shiftCategory || "", escCsv(e.note || ""),
  ].join(";"));
  return "\uFEFF" + [header, ...rows].join("\n") + "\n";
}

const ZL_FMT = "ZEITLOTSE_ENC_V1";
const ZL_ITER = 120000;
function b2b64(b) { let s = ""; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
function b642b(s) { const bin = atob(s); const o = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i); return o; }
async function dKey(pw, salt, it = ZL_ITER) {
  const base = await globalThis.crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
  return globalThis.crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: it, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
export function exportPlainBackup(st) { return JSON.stringify({ version: 1, app: "ZeitLotse", profile: st.profile || {}, entries: st.entries || [], absences: st.absences || [] }, null, 2); }
export function importPlainBackup(str) { const p = JSON.parse(str); if (!p || !Array.isArray(p.entries)) throw new Error("Ungültiges Backup."); return p; }
export async function encryptBackup(st, pw) {
  if (!pw || pw.length < 6) throw new Error("Passwort mind. 6 Zeichen.");
  const salt = new Uint8Array(16), iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(salt); globalThis.crypto.getRandomValues(iv);
  const key = await dKey(pw, salt);
  const ct = new Uint8Array(await globalThis.crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(exportPlainBackup(st))));
  return JSON.stringify({ format: ZL_FMT, iterations: ZL_ITER, saltBase64: b2b64(salt), ivBase64: b2b64(iv), cipherBase64: b2b64(ct) }, null, 2);
}
export async function decryptBackup(str, pw) {
  const e = JSON.parse(str);
  if (e?.format !== ZL_FMT) throw new Error("Unbekanntes Format.");
  const key = await dKey(pw, b642b(e.saltBase64), e.iterations || ZL_ITER);
  const plain = await globalThis.crypto.subtle.decrypt({ name: "AES-GCM", iv: b642b(e.ivBase64) }, key, b642b(e.cipherBase64));
  return importPlainBackup(new TextDecoder().decode(plain));
}
export function isEncryptedBackup(s) { return String(s || "").includes(ZL_FMT); }
export function hashPin(pin) { let h = 2166136261; const s = "ZL-PIN:" + String(pin || ""); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, "0"); }
