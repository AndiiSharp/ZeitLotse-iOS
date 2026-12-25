// ZeitLotse: Rechenregeln, Datenmodell, Texterkennung und Sicherung (ohne Oberfläche).
import { ABSENCES, PLACES } from "./data.js";

// ---------- Datum und Zeit ----------
const DAY = 86400000;
export const today = (n = new Date()) => Math.floor(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / DAY);
const utc = (d) => new Date(d * DAY);
export const iso = (d) => utc(d).toISOString().slice(0, 10);
export function fromIso(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); if (!m) return null; const d = Date.UTC(+m[1], m[2] - 1, +m[3]) / DAY; return iso(d) === s ? d : null; }
export const ymd = (y, m, d) => Date.UTC(y, m - 1, d) / DAY;
export const yearOf = (d) => utc(d).getUTCFullYear();
export const monthOf = (d) => utc(d).getUTCMonth() + 1;
export const dayOf = (d) => utc(d).getUTCDate();
/** 0 = Montag … 6 = Sonntag */
export const weekday = (d) => (((d + 3) % 7) + 7) % 7;
export const monday = (d) => d - weekday(d);
export const isoWeek = (d) => { const t = monday(d) + 3; return Math.floor((t - ymd(yearOf(t), 1, 1)) / 7) + 1; };
export const monthStart = (d) => ymd(yearOf(d), monthOf(d), 1);
export const monthEnd = (d) => ymd(yearOf(d), monthOf(d) + 1, 1) - 1;
export const addMonths = (d, n) => ymd(yearOf(d), monthOf(d) + n, 1);
const f = (d, o) => utc(d).toLocaleDateString("de-DE", { ...o, timeZone: "UTC" });
export const date = (d) => f(d, { day: "2-digit", month: "2-digit", year: "numeric" });
export const dayShort = (d) => WD[weekday(d)] + ", " + dayOf(d) + "." + monthOf(d) + ".";
export const dayLong = (d) => f(d, { weekday: "long", day: "numeric", month: "long" });
export const monthName = (d) => f(d, { month: "long", year: "numeric" });
export const WD = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
export const clock = (m) => { const n = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0"); };
export const parseClock = (s) => { const m = /^(\d{1,2})[:.](\d{2})$/.exec(String(s || "").trim()); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
export const hours = (m, signed = false) => { const a = Math.abs(Math.round(m)); return (m < 0 && a ? "−" : signed && a ? "+" : "") + Math.floor(a / 60) + ":" + String(a % 60).padStart(2, "0"); };
export const parseHours = (s) => { const t = String(s || "").trim().replace(/[−–]/, "-"), m = /^([+-]?)(\d{1,4}):(\d{2})$/.exec(t); if (m && +m[3] < 60) return (m[1] === "-" ? -1 : 1) * (+m[2] * 60 + +m[3]); const n = Number(t.replace(",", ".")); return t && Number.isFinite(n) ? Math.round(n * 60) : null; };
export const eur = (n) => Number(n || 0).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
export const days = (n) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 }).replace("-", "−") + (n === 1 ? " Tag" : " Tage");

// ---------- Datenmodell (gleiche Felder wie die Android-App) ----------
export const LISTS = ["profiles", "timeEntries", "shiftTemplates", "plannedShifts", "absences", "documents"];
export const TRASHABLE = { timeEntries: "Arbeitszeit", absences: "Abwesenheit", documents: "Unterlage" };
const bin = { isDeleted: false, deletedAt: null };
export const DEFAULTS = {
  profiles: { name: "Meine Arbeit", employer: "", weeklyTargetMinutes: 2400, workDaysMask: 31, vacationDaysPerYear: 30, carryoverVacationDays: 0, initialOvertimeMinutes: 0, hourlyGrossRateCents: 0, nightSurchargePercent: 25, sundaySurchargePercent: 50, holidaySurchargePercent: 100, stateCode: "NW", defaultBreakMinutes: 30, colorHex: 0xff0284c7, isActive: true, createdAt: 0 },
  timeEntries: { profileId: 0, dateIso: "", startMinuteOfDay: 480, endMinuteOfDay: 990, breakMinutes: 30, workPlace: "OFFICE", shiftCategory: "DAY", projectTag: "", note: "", photoPath: null, isNightShift: false, ...bin, createdAt: 0, updatedAt: 0 },
  shiftTemplates: { profileId: 0, name: "", shortCode: "", category: "DAY", startMinuteOfDay: 480, endMinuteOfDay: 990, breakMinutes: 30, workPlace: "OFFICE", colorHex: 0xff2b6cb0, sortOrder: 0 },
  plannedShifts: { profileId: 0, dateIso: "", templateId: null, title: "", shortCode: "", category: "DAY", startMinuteOfDay: 480, endMinuteOfDay: 990, breakMinutes: 30, workPlace: "OFFICE", colorHex: 0xff2b6cb0, note: "", isBookedToTimesheet: false },
  absences: { profileId: 0, type: "VACATION", startDateIso: "", endDateIso: "", workingDaysCount: 1, note: "", photoPath: null, isApproved: true, ...bin, createdAt: 0 },
  documents: { profileId: 0, title: "", category: "TIMESHEET", dateIso: "", filePath: "", ocrSummary: "", note: "", ...bin, createdAt: 0 },
};
export function make(state, list, values) { const id = state[list].reduce((a, x) => Math.max(a, x.id), 0) + 1, x = { ...DEFAULTS[list], id, ...values }; state[list].push(x); return x; }

// ---------- Feiertage ----------
export function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return ymd(y, Math.floor(n / 31), (n % 31) + 1); }
const cache = {};
/** Gesetzliche Feiertage. Mariä Himmelfahrt gilt in Bayern nur in vielen Gemeinden, deshalb abschaltbar. */
export function holidays(y, st, assumption = true) {
  const k = y + st + assumption; if (cache[k]) return cache[k];
  const E = easter(y), l = [[ymd(y, 1, 1), "Neujahr"], [E - 2, "Karfreitag"], [E + 1, "Ostermontag"], [ymd(y, 5, 1), "Tag der Arbeit"], [E + 39, "Christi Himmelfahrt"], [E + 50, "Pfingstmontag"], [ymd(y, 10, 3), "Tag der Deutschen Einheit"], [ymd(y, 12, 25), "1. Weihnachtstag"], [ymd(y, 12, 26), "2. Weihnachtstag"]], add = (states, d, n) => { if (states.split(" ").includes(st)) l.push([d, n]); };
  add("BW BY ST", ymd(y, 1, 6), "Heilige Drei Könige"); if (y >= 2019) add("BE", ymd(y, 3, 8), "Frauentag"); if (y >= 2023) add("MV", ymd(y, 3, 8), "Frauentag"); add("BB", E, "Ostersonntag"); add("BB", E + 49, "Pfingstsonntag"); add("BW BY HE NW RP SL", E + 60, "Fronleichnam");
  if (st === "SL" || (st === "BY" && assumption)) l.push([ymd(y, 8, 15), "Mariä Himmelfahrt"]); if (y >= 2019) add("TH", ymd(y, 9, 20), "Weltkindertag"); add("BB HB HH MV NI SN ST SH TH", ymd(y, 10, 31), "Reformationstag"); add("BW BY NW RP SL", ymd(y, 11, 1), "Allerheiligen"); add("SN", ymd(y, 11, 22) - ((weekday(ymd(y, 11, 22)) + 5) % 7), "Buß- und Bettag");
  if (st === "BE" && y === 2025) l.push([ymd(y, 5, 8), "80. Jahrestag der Befreiung"]); if (st === "BE" && y === 2028) l.push([ymd(y, 6, 17), "75. Jahrestag des Volksaufstands"]);
  return (cache[k] = new Map(l.sort((a, b) => a[0] - b[0])));
}
export const holiday = (d, ctx) => holidays(yearOf(d), ctx.p.stateCode, ctx.assumption !== false).get(d) || "";

// ---------- Soll, Ist und Stundenkonto ----------
// ctx = { p: Arbeitsstelle, entries, absences, shifts, assumption }
export const gross = (e) => (((e.endMinuteOfDay - e.startMinuteOfDay) % 1440) + 1440) % 1440;
export const net = (e) => Math.max(0, gross(e) - Math.max(0, e.breakMinutes));
export const workDays = (mask) => Math.max(1, [0, 1, 2, 3, 4, 5, 6].filter((i) => mask & (1 << i)).length);
export const dailyTarget = (p) => Math.floor(p.weeklyTargetMinutes / workDays(p.workDaysMask));
export const isWorkday = (d, ctx) => Boolean(ctx.p.workDaysMask & (1 << weekday(d))) && !holiday(d, ctx);
export const absenceOn = (d, ctx) => { const s = iso(d); return ctx.absences.find((a) => a.startDateIso <= s && a.endDateIso >= s); };
export function target(d, ctx) { if (!isWorkday(d, ctx)) return 0; const a = absenceOn(d, ctx); return Math.round(dailyTarget(ctx.p) * (1 - (a ? ABSENCES[a.type]?.credit ?? 1 : 0))); }
export const entriesOn = (d, ctx) => { const s = iso(d); return ctx.entries.filter((e) => e.dateIso === s).sort((a, b) => a.startMinuteOfDay - b.startMinuteOfDay); };
const byDay = (list) => { const m = new Map(); for (const e of list) { const d = fromIso(e.dateIso); if (d != null) (m.get(d) || m.set(d, []).get(d)).push(e); } return m; };
export const firstDay = (ctx) => ctx.entries.reduce((a, e) => Math.min(a, fromIso(e.dateIso) ?? a), Infinity);
export function range(a, b, ctx) { let actual = 0, want = 0, worked = 0; const m = byDay(ctx.entries); for (let d = a; d <= b; d++) { const l = m.get(d); if (l) { worked++; actual += l.reduce((s, e) => s + net(e), 0); } want += target(d, ctx); } return { actual, target: want, delta: actual - want, worked }; }
/** Stundenkonto: zählt ab dem ersten Eintrag. Der heutige Tag zählt erst, wenn etwas eingetragen ist. */
export function ledger(ctx, now) {
  const from = firstDay(ctx), rows = []; let sum = ctx.p.initialOvertimeMinutes;
  if (from > now) return { balance: sum, rows };
  const last = entriesOn(now, ctx).length ? now : now - 1;
  for (let m = monthStart(from); m <= now; m = addMonths(m, 1)) { const r = range(Math.max(m, from), Math.min(monthEnd(m), last), ctx); sum += r.delta; rows.push({ month: m, ...r, balance: sum }); }
  return { balance: sum, rows };
}
/** Arbeitstage ohne Eintrag und ohne Abwesenheit. Steht für die Woche ein Dienstplan, zählen nur geplante Tage. */
export function gaps(ctx, now, back = 60) {
  const from = Math.max(firstDay(ctx), now - back), out = [], have = byDay(ctx.entries), plan = byDay(ctx.shifts || []), weeks = new Set([...plan.keys()].map(monday));
  if (!Number.isFinite(from)) return out;
  for (let d = now - 1; d >= from; d--) if (!have.has(d) && !absenceOn(d, ctx) && (weeks.has(monday(d)) ? plan.has(d) : isWorkday(d, ctx))) out.push(d);
  return out;
}
/** Wie viele Arbeitstage in Folge ohne Lücke erfasst sind. */
export function streak(ctx, now) { const g = new Set(gaps(ctx, now, 400)), have = byDay(ctx.entries); let n = have.has(now) ? 1 : 0; const from = firstDay(ctx); for (let d = now - 1; d >= from && !g.has(d); d--) if (have.has(d)) n++; return n; }

// ---------- Arbeitszeitgesetz (Richtwerte) ----------
export const needBreak = (n) => (n > 540 ? 45 : n > 360 ? 30 : 0);
/** Prüft einen Tag: Höchstdauer, Pausen (auch Lücken zwischen zwei Einträgen zählen) und die Ruhezeit davor. */
export function checkDay(d, ctx) {
  const l = entriesOn(d, ctx), out = []; if (!l.length) return out;
  const worked = l.reduce((s, e) => s + net(e), 0); let pause = l.reduce((s, e) => s + e.breakMinutes, 0);
  for (let i = 1; i < l.length; i++) { const g = l[i].startMinuteOfDay - (l[i - 1].startMinuteOfDay + gross(l[i - 1])); if (g >= 15) pause += g; }
  if (worked > 600) out.push("Mehr als 10 Stunden gearbeitet"); const need = needBreak(worked); if (pause < need) out.push("Nur " + pause + " statt " + need + " Minuten Pause");
  let end = null; for (const back of [1, 2]) for (const e of entriesOn(d - back, ctx)) end = Math.max(end ?? -Infinity, e.startMinuteOfDay + gross(e) - back * 1440);
  if (end != null) { const rest = l[0].startMinuteOfDay - end; if (rest >= 0 && rest < 660) out.push("Nur " + hours(rest) + " Stunden Ruhe davor, üblich sind 11"); }
  return out;
}
/** Durchschnitt je Woche über die letzten 24 Wochen (§ 3 ArbZG, höchstens 48 Stunden), Urlaubs- und Krankentage neutral. */
export function weeklyAverage(ctx, now) {
  const from = Math.max(firstDay(ctx), now - 167); if (!Number.isFinite(from) || now - from < 13) return null;
  let min = 0, n = 0; const m = byDay(ctx.entries); for (let d = from; d <= now; d++) { if (absenceOn(d, ctx) && !m.has(d)) continue; if (weekday(d) < 6) n++; for (const e of m.get(d) || []) min += net(e); } return n ? Math.round((min / n) * 6) : null;
}
/** Wann ist Feierabend? Berücksichtigt die Mindestpause, die zur Arbeitszeit gehört. */
export const finish = (start, want, pause) => start + want + Math.max(pause, needBreak(want));

// ---------- Zuschläge ----------
const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));
/** Minuten je Zuschlag: Nacht 20 bis 6 Uhr, Sonntag und Feiertag nach Kalendertag. Pausen werden anteilig abgezogen. */
export function surcharges(list, ctx) {
  const s = { night: 0, sunday: 0, holiday: 0, total: 0 };
  for (const e of list) {
    const d = fromIso(e.dateIso), g = gross(e), k = g ? net(e) / g : 0, a = e.startMinuteOfDay, b = a + g; if (d == null) continue;
    s.total += net(e); s.night += k * (overlap(a, b, 0, 360) + overlap(a, b, 1200, 1800) + overlap(a, b, 2640, 3240));
    for (const i of [0, 1]) { const m = k * overlap(a, b, i * 1440, (i + 1) * 1440); if (m) { if (holiday(d + i, ctx)) s.holiday += m; else if (weekday(d + i) === 6) s.sunday += m; } }
  }
  for (const x in s) s[x] = Math.round(s[x]);
  const r = ctx.p.hourlyGrossRateCents / 6000, p = ctx.p; s.pay = s.total * r; s.extra = r * (s.night * p.nightSurchargePercent + s.sunday * p.sundaySurchargePercent + s.holiday * p.holidaySurchargePercent) / 100;
  return s;
}

// ---------- Urlaub ----------
/** Tage, die eine Abwesenheit im angegebenen Zeitraum kostet (nur Arbeitstage, ohne Feiertage). */
export function absenceDays(a, ctx, from = -Infinity, to = Infinity) { let n = 0; const s = Math.max(fromIso(a.startDateIso), from), e = Math.min(fromIso(a.endDateIso), to); for (let d = s; d <= e; d++) if (isWorkday(d, ctx)) n++; return a.type === "HALF_VACATION" ? n / 2 : n; }
export function vacation(ctx, year, now) {
  const a = ymd(year, 1, 1), b = ymd(year, 12, 31); let taken = 0, planned = 0;
  for (const x of ctx.absences) if (ABSENCES[x.type]?.weight) { taken += absenceDays(x, ctx, a, Math.min(b, now)); planned += absenceDays(x, ctx, Math.max(a, now + 1), b); }
  const carry = year === yearOf(now) ? ctx.p.carryoverVacationDays : 0, total = ctx.p.vacationDaysPerYear + carry; return { total, carry, taken, planned, left: total - taken - planned };
}
/** Urlaubsanspruch bei anderer Zahl von Arbeitstagen: gesetzlich 24 Werktage bei 6 Tagen. */
export const partTimeVacation = (full, fullDays, partDays) => (full / fullDays) * partDays;
export const legalMinimum = (perWeek) => 4 * perWeek;
/** Brückentage: Lücken von höchstens 4 Arbeitstagen zwischen freien Tagen, wenn ein Feiertag dabei ist. */
export function bridges(year, ctx) {
  const free = (d) => !isWorkday(d, ctx), out = [], a = ymd(year, 1, 1), b = ymd(year, 12, 31);
  for (let d = a; d <= b; d++) {
    if (free(d) || !free(d - 1)) continue; let e = d; while (!free(e + 1)) e++; const n = e - d + 1; if (n > 4) continue;
    let s = d - 1, t = e + 1; while (free(s - 1)) s--; while (free(t + 1)) t++; let name = ""; for (let i = s; i <= t; i++) if (holiday(i, ctx) && weekday(i) < 5) name ||= holiday(i, ctx);
    if (name) out.push({ from: d, to: e, cost: n, start: s, end: t, free: t - s + 1, name });
  }
  return out.sort((x, y) => y.free / y.cost - x.free / x.cost || x.from - y.from);
}

// ---------- Auswertung ----------
export function places(list) { const m = byDay(list), out = {}; for (const l of m.values()) { const s = {}; for (const e of l) s[e.workPlace] = (s[e.workPlace] || 0) + net(e); const k = Object.entries(s).sort((a, b) => b[1] - a[1])[0][0]; out[k] = (out[k] || 0) + 1; } return Object.entries(out).sort((a, b) => b[1] - a[1]); }
export function projects(list) { const o = {}; for (const e of list) if (e.projectTag.trim()) o[e.projectTag.trim()] = (o[e.projectTag.trim()] || 0) + net(e); return Object.entries(o).sort((a, b) => b[1] - a[1]); }

// ---------- Dienstplan ----------
/** Trägt eine Folge (Vorlagen-IDs oder 0 für frei) ab einem Tag wiederholt ein. */
export const pattern = (seq, from, weeks) => Array.from({ length: weeks * 7 }, (_, i) => [from + i, seq[i % seq.length]]);
const stamp = (d, m) => iso(d + Math.floor(m / 1440)).replace(/-/g, "") + "T" + clock(m).replace(":", "") + "00";
const icsText = (s) => String(s).replace(/([\\;,])/g, "\\$1").replace(/\r?\n/g, "\\n");
export function ics(shifts, absences) {
  const out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ZeitLotse//DE"], now = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
  for (const s of shifts) { const d = fromIso(s.dateIso); out.push("BEGIN:VEVENT", "UID:dienst-" + s.id + "-" + s.dateIso + "@zeitlotse", "DTSTAMP:" + now, "DTSTART:" + stamp(d, s.startMinuteOfDay), "DTEND:" + stamp(d, s.startMinuteOfDay + gross(s)), "SUMMARY:" + icsText(s.title), ...(s.note ? ["DESCRIPTION:" + icsText(s.note)] : []), "END:VEVENT"); }
  for (const a of absences) out.push("BEGIN:VEVENT", "UID:frei-" + a.id + "@zeitlotse", "DTSTAMP:" + now, "DTSTART;VALUE=DATE:" + a.startDateIso.replace(/-/g, ""), "DTEND;VALUE=DATE:" + iso(fromIso(a.endDateIso) + 1).replace(/-/g, ""), "SUMMARY:" + icsText(ABSENCES[a.type].label), "END:VEVENT");
  return [...out, "END:VCALENDAR", ""].join("\r\n");
}

// ---------- Stundenzettel lesen ----------
/** Findet Zeilen wie „Mo 12.10. 08:00 – 16:30 30“. Fehlt das Jahr, gilt das letzte passende bis heute. */
export function readSheet(raw, now, breakDefault = 30) {
  const out = [], seen = new Set();
  for (const line of String(raw || "").split(/\r?\n/)) {
    const m = /(?:^|\D)(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4}|\d{2}(?!\d|[:.]\d))?/.exec(line); if (!m) continue;
    const rest = line.slice(m.index + m[0].length), t = [...rest.matchAll(/(?:^|\D)([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d)/g)].map((x) => +x[1] * 60 + +x[2]); if (t.length < 2) continue;
    let y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : yearOf(now), d = fromIso(y + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0")); if (d == null) continue; if (!m[3] && d > now + 1) d = fromIso(y - 1 + iso(d).slice(4)); if (d == null) continue;
    const span = (((t[1] - t[0]) % 1440) + 1440) % 1440, tail = rest.replace(/\d{1,2}[:.]\d{2}/g, " "), p = /(?:^|\s)(\d{1,3})(?:\s*(?:min|m)\b|\s|$)/i.exec(tail); let pause = p ? +p[1] : t[2] != null && t[2] <= 120 ? t[2] : needBreak(span - breakDefault) ? breakDefault : 0; if (!span || pause >= span) continue;
    const k = d + "|" + t[0]; if (!seen.has(k)) { seen.add(k); out.push({ day: d, start: t[0], end: t[1], pause }); }
  }
  return out.sort((a, b) => a.day - b.day || a.start - b.start);
}

// ---------- Ausgabe ----------
const cell = (v) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?\d/.test(s)) s = "'" + s; return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export const csv = (rows) => rows.map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
export function sheetCsv(ctx, a, b) {
  const rows = [["Datum", "Tag", "Beginn", "Ende", "Pause (Min.)", "Arbeitszeit", "Stunden", "Ort", "Projekt", "Notiz"]];
  for (let d = a; d <= b; d++) { for (const e of entriesOn(d, ctx)) rows.push([date(d), WD[weekday(d)], clock(e.startMinuteOfDay), clock(e.endMinuteOfDay), e.breakMinutes, hours(net(e)), (net(e) / 60).toFixed(2).replace(".", ","), PLACES[e.workPlace] || "", e.projectTag, e.note]); const x = absenceOn(d, ctx); if (x && isWorkday(d, ctx)) rows.push([date(d), WD[weekday(d)], "", "", "", "", "", ABSENCES[x.type]?.label || "", "", x.note]); }
  return csv(rows);
}

// ---------- Sicherung (gleiches Format wie die Android-App) ----------
export function payload(state) { const p = { schemaVersion: 1, appVersion: "2.0.0", exportedAtMillis: Date.now() }; for (const k of LISTS) p[k] = state[k]; return p; }
export function readPayload(p) {
  if (!p || !Array.isArray(p.profiles) || !Array.isArray(p.timeEntries)) throw new Error("In dieser Datei sind keine ZeitLotse-Daten.");
  const out = {}; for (const k of LISTS) out[k] = (Array.isArray(p[k]) ? p[k] : []).filter((x) => x && Number.isInteger(x.id)).map((x) => { const y = { ...DEFAULTS[k] }; for (const [a, v] of Object.entries(x)) if (a === "id" || (a in y && (v === null ? y[a] === null : y[a] === null || typeof v === typeof y[a]))) y[a] = v; return y; });
  if (!out.profiles.length) throw new Error("In dieser ZeitLotse-Datei fehlt die Arbeitsstelle.");
  out.timeEntries = out.timeEntries.filter((e) => fromIso(e.dateIso) != null); out.plannedShifts = out.plannedShifts.filter((e) => fromIso(e.dateIso) != null); out.absences = out.absences.filter((a) => ABSENCES[a.type] && fromIso(a.startDateIso) != null && fromIso(a.endDateIso) != null && a.startDateIso <= a.endDateIso);
  const first = out.profiles[0].id, ok = new Set(out.profiles.map((x) => x.id)); for (const k of LISTS) if (k !== "profiles") for (const x of out[k]) if (!ok.has(x.profileId) && !(k === "shiftTemplates" && x.profileId === 0)) x.profileId = first;
  return out;
}
const MAGIC = [90, 76, 66, 49], C = globalThis.crypto;
async function key(pw, salt) { const k = await C.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]); return C.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]); }
export async function encrypt(p, pw) { const salt = C.getRandomValues(new Uint8Array(16)), iv = C.getRandomValues(new Uint8Array(12)), data = new Uint8Array(await C.subtle.encrypt({ name: "AES-GCM", iv }, await key(pw, salt), new TextEncoder().encode(JSON.stringify(p)))), out = new Uint8Array(32 + data.length); out.set(MAGIC); out.set(salt, 4); out.set(iv, 20); out.set(data, 32); return out; }
export async function decrypt(b, pw) { if (b.length < 49 || MAGIC.some((x, i) => b[i] !== x)) throw new Error("Das ist keine ZeitLotse-Sicherung."); return JSON.parse(new TextDecoder().decode(await C.subtle.decrypt({ name: "AES-GCM", iv: b.slice(20, 32) }, await key(pw, b.slice(4, 20)), b.slice(32)))); }
export const toBase64 = (b) => { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
export function hashPin(pin) { let h = 2166136261; const s = "ZL-PIN:" + String(pin || ""); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, "0"); }
export const verifyPin = (pin, hash) => Boolean(pin && hash && hashPin(pin) === hash);
