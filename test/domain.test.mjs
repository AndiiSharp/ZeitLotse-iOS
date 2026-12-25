import test from "node:test";
import assert from "node:assert/strict";
import * as Z from "../src-web/time.js";
import { exampleState, emptyState } from "../src-web/store.js";

const D = (s) => Z.fromIso(s);
const prof = (o = {}) => ({ ...Z.DEFAULTS.profiles, id: 1, ...o });
const E = (d, a, b, pause = 30, o = {}) => ({ ...Z.DEFAULTS.timeEntries, id: 1, profileId: 1, dateIso: d, startMinuteOfDay: Z.parseClock(a), endMinuteOfDay: Z.parseClock(b), breakMinutes: pause, ...o });
const A = (type, a, b = a) => ({ ...Z.DEFAULTS.absences, id: 1, profileId: 1, type, startDateIso: a, endDateIso: b });
const ctx = (entries = [], absences = [], p = {}, shifts = []) => ({ p: prof(p), entries, absences, shifts });

test("Datum: Wochentag, Kalenderwoche, ungültige Tage", () => {
  assert.equal(Z.weekday(D("2026-10-12")), 0); assert.equal(Z.weekday(D("2026-10-18")), 6); assert.equal(Z.isoWeek(D("2026-10-12")), 42);
  assert.equal(Z.isoWeek(D("2027-01-01")), 53); assert.equal(Z.isoWeek(D("2024-12-30")), 1); assert.equal(D("2026-02-30"), null); assert.equal(Z.iso(Z.monthEnd(D("2028-02-10"))), "2028-02-29"); assert.equal(Z.iso(Z.addMonths(D("2026-12-31"), 1)), "2027-01-01");
});
test("Zeitangaben lesen und schreiben", () => {
  assert.equal(Z.clock(1445), "00:05"); assert.equal(Z.parseClock("8.30"), 510); assert.equal(Z.parseClock("24:00"), null); assert.equal(Z.hours(-95), "−1:35"); assert.equal(Z.hours(95, true), "+1:35"); assert.equal(Z.hours(0, true), "0:00");
  assert.equal(Z.parseHours("38,5"), 2310); assert.equal(Z.parseHours("-3:15"), -195); assert.equal(Z.parseHours("abc"), null); assert.equal(Z.parseHours(""), null);
});
test("Ostern und bewegliche Feiertage", () => {
  assert.equal(Z.iso(Z.easter(2026)), "2026-04-05"); assert.equal(Z.iso(Z.easter(2027)), "2027-03-28"); assert.equal(Z.iso(Z.easter(2000)), "2000-04-23");
  for (const [y, d] of [[2024, "2024-11-20"], [2025, "2025-11-19"], [2026, "2026-11-18"], [2028, "2028-11-22"]]) assert.equal(Z.holidays(y, "SN").get(D(d)), "Buß- und Bettag");
});
test("Anzahl Feiertage je Bundesland", () => {
  const n = { BW: 12, BY: 13, BE: 10, BB: 12, HB: 10, HH: 10, HE: 10, MV: 11, NI: 10, NW: 11, RP: 11, SL: 12, SN: 11, ST: 11, SH: 10, TH: 11 };
  for (const [s, k] of Object.entries(n)) assert.equal(Z.holidays(2026, s).size, k, s); assert.equal(Z.holidays(2026, "BY", false).size, 12); assert.ok(Z.holidays(2028, "BE").has(D("2028-06-17")));
});
test("Arbeitszeit über Mitternacht", () => { assert.equal(Z.net(E("2026-10-12", "22:00", "06:30")), 480); assert.equal(Z.net(E("2026-10-12", "08:00", "08:10", 30)), 0); });
test("Soll: Feiertag, Wochenende, Abwesenheiten", () => {
  const c = ctx([], [A("HALF_VACATION", "2026-10-13"), A("FLEX_DAY", "2026-10-14"), A("SICK", "2026-10-15"), A("UNPAID", "2026-10-16")]);
  assert.deepEqual(["2026-10-12", "2026-10-13", "2026-10-14", "2026-10-15", "2026-10-16", "2026-10-17"].map((d) => Z.target(D(d), c)), [480, 240, 480, 0, 0, 0]); assert.equal(Z.target(D("2026-12-25"), c), 0);
  assert.equal(Z.target(D("2026-10-12"), ctx([], [], { weeklyTargetMinutes: 1200, workDaysMask: 7 })), 400);
});
test("Stundenkonto zählt ab dem ersten Eintrag, Lücken als Minus, heute erst mit Eintrag", () => {
  const c = ctx([E("2026-10-12", "08:00", "17:30"), E("2026-10-14", "08:00", "16:30")], [], { initialOvertimeMinutes: 60 });
  assert.equal(Z.ledger(c, D("2026-10-14")).balance, 60 + 60 - 480); assert.equal(Z.ledger(c, D("2026-10-15")).balance, 60 + 60 - 480); assert.deepEqual(Z.gaps(c, D("2026-10-15")), [D("2026-10-13")]);
  assert.equal(Z.ledger(ctx([], [], { initialOvertimeMinutes: 90 }), D("2026-10-14")).balance, 90);
});
test("Überstundenabbau senkt das Konto, Urlaub nicht", () => { const e = [E("2026-10-12", "08:00", "16:30")]; assert.equal(Z.ledger(ctx(e, [A("FLEX_DAY", "2026-10-13")]), D("2026-10-14")).balance, -480); assert.equal(Z.ledger(ctx(e, [A("VACATION", "2026-10-13")]), D("2026-10-14")).balance, 0); });
test("Monate im Konto laufen weiter", () => { const r = Z.ledger(ctx([E("2026-09-30", "08:00", "17:00"), E("2026-10-01", "08:00", "17:00")]), D("2026-10-01")).rows; assert.equal(r.length, 2); assert.equal(r[1].balance, 60); });
test("Lücken richten sich nach dem Dienstplan", () => { const shifts = [{ dateIso: "2026-10-12" }, { dateIso: "2026-10-17" }], c = ctx([E("2026-10-12", "06:00", "14:30")], [], {}, shifts); assert.deepEqual(Z.gaps(c, D("2026-10-19")), [D("2026-10-17")]); });
test("Serie erfasster Arbeitstage", () => { const c = ctx(["09", "12", "13"].map((d) => E("2026-10-" + d, "08:00", "16:30"))); assert.equal(Z.streak(c, D("2026-10-14")), 3); assert.equal(Z.streak(c, D("2026-10-15")), 0); });
test("Prüfung: Pause, Dauer, Ruhezeit", () => {
  assert.deepEqual(Z.checkDay(D("2026-10-12"), ctx([E("2026-10-12", "08:00", "16:30")])), []); assert.match(Z.checkDay(D("2026-10-12"), ctx([E("2026-10-12", "08:00", "14:30", 0)]))[0], /0 statt 30/);
  assert.equal(Z.checkDay(D("2026-10-12"), ctx([E("2026-10-12", "08:00", "14:00", 0)])).length, 0); assert.equal(Z.checkDay(D("2026-10-12"), ctx([E("2026-10-12", "08:00", "12:00", 0), E("2026-10-12", "13:00", "17:00", 0)])).length, 0);
  const l = Z.checkDay(D("2026-10-13"), ctx([E("2026-10-12", "14:00", "22:30"), E("2026-10-13", "06:00", "17:00", 30)])); assert.equal(l.length, 3); assert.match(l[2], /7:30/);
  assert.match(Z.checkDay(D("2026-10-14"), ctx([E("2026-10-12", "22:00", "06:00"), E("2026-10-13", "22:00", "06:00"), E("2026-10-14", "14:00", "20:00", 0)]))[0], /8:00/);
});
test("Feierabend mit Mindestpause", () => { assert.equal(Z.finish(480, 480, 0), 990); assert.equal(Z.finish(480, 480, 60), 1020); assert.equal(Z.finish(480, 360, 0), 840); assert.equal(Z.finish(480, 570, 30), 1095); });
test("Zuschläge nur für die betroffenen Stunden", () => {
  const c = ctx([], [], { hourlyGrossRateCents: 2000 }), s = Z.surcharges([E("2026-10-10", "18:00", "02:00", 0)], c); assert.equal(s.night, 360); assert.equal(s.sunday, 120); assert.equal(s.pay, 160); assert.equal(s.extra, 30 + 20);
  const x = Z.surcharges([E("2026-12-24", "22:00", "06:00", 0)], c); assert.equal(x.holiday, 360); assert.equal(x.night, 480); assert.equal(Z.surcharges([E("2026-10-12", "08:00", "16:30")], c).night, 0); assert.equal(Z.surcharges([E("2026-10-12", "04:00", "08:00", 0)], c).night, 120);
});
test("Urlaub: Feiertage kostenlos, Jahreswechsel getrennt, halbe Tage", () => {
  const c = ctx([], [A("VACATION", "2026-12-21", "2027-01-05"), A("HALF_VACATION", "2026-10-12")], { carryoverVacationDays: 2 }), v = Z.vacation(c, 2026, D("2026-10-20"));
  assert.equal(v.taken, 0.5); assert.equal(v.planned, 8); assert.equal(v.left, 32 - 8.5); assert.equal(Z.vacation(c, 2027, D("2026-10-20")).planned, 2); assert.equal(Z.vacation(c, 2027, D("2026-10-20")).total, 30); assert.equal(Z.absenceDays(c.absences[0], c), 10);
});
test("Teilzeiturlaub und gesetzlicher Mindesturlaub", () => { assert.equal(Z.partTimeVacation(30, 5, 3), 18); assert.equal(Z.legalMinimum(5), 20); });
test("Brückentage: Freitag nach Christi Himmelfahrt", () => { const b = Z.bridges(2026, ctx()); const x = b.find((y) => y.from === D("2026-05-15")); assert.equal(x.cost, 1); assert.equal(x.free, 4); assert.ok(b.every((y) => y.cost <= 4 && y.name)); });
test("48-Stunden-Schnitt rechnet Urlaub heraus", () => { const l = []; for (let d = D("2026-09-14"); d <= D("2026-10-11"); d++) if (Z.weekday(d) < 5) l.push(E(Z.iso(d), "08:00", "18:30")); assert.equal(Z.weeklyAverage(ctx(l), D("2026-10-11")), 3000); assert.equal(Z.weeklyAverage(ctx([]), D("2026-10-11")), null); });
test("Stundenzettel lesen", () => {
  const r = Z.readSheet("Name: Muster\nMo 12.10.2026 08:00 - 16:30 30\nDi 13.10. 7.45 – 17:00 45 Min\nMi 14.10. 22:00 06:00\nSumme 24:00\nMo 12.10.2026 08:00 16:30", D("2026-10-20"));
  assert.deepEqual(r.map((x) => [Z.iso(x.day), x.start, x.end, x.pause]), [["2026-10-12", 480, 990, 30], ["2026-10-13", 465, 1020, 45], ["2026-10-14", 1320, 360, 30]]); assert.equal(Z.iso(Z.readSheet("28.12. 08:00 12:00", D("2027-01-10"))[0].day), "2026-12-28"); assert.deepEqual(Z.readSheet("31.02.2026 08:00 12:00", D("2026-10-20")), []);
});
test("Tagesort nach längster Zeit, Projekte summiert", () => { const l = [E("2026-10-12", "08:00", "10:00", 0, { workPlace: "HOME_OFFICE", projectTag: "A" }), E("2026-10-12", "11:00", "17:00", 0, { projectTag: "B " }), E("2026-10-13", "08:00", "10:00", 0, { projectTag: "B" })]; assert.deepEqual(Z.places(l), [["OFFICE", 2]]); assert.deepEqual(Z.projects(l), [["B", 480], ["A", 120]]); });
test("Dienstfolge wiederholt sich", () => { const p = Z.pattern([1, 1, 0], 100, 1); assert.equal(p.length, 7); assert.deepEqual(p[3], [103, 1]); assert.deepEqual(p[5], [105, 0]); });
test("Kalenderdatei: Nachtdienst endet am Folgetag", () => { const t = Z.ics([{ ...Z.DEFAULTS.plannedShifts, id: 4, dateIso: "2026-10-31", title: "Nacht, Station", startMinuteOfDay: 1320, endMinuteOfDay: 390 }], [A("VACATION", "2026-10-12", "2026-10-13")]); assert.match(t, /DTSTART:20261031T220000/); assert.match(t, /DTEND:20261101T063000/); assert.match(t, /Nacht\\, Station/); assert.match(t, /DTEND;VALUE=DATE:20261014/); });
test("CSV ohne Formeln, mit Abwesenheit", () => { const t = Z.sheetCsv(ctx([E("2026-10-12", "08:00", "16:30", 30, { note: "=1+1;x" })], [A("SICK", "2026-10-13")]), D("2026-10-12"), D("2026-10-13")); assert.match(t, /8:00;8,00;Betrieb/); assert.match(t, /"'=1\+1;x"/); assert.match(t, /13\.10\.2026;Di;.*Krank/); });
test("Sicherung: verschlüsseln, falsches Passwort, fremde Datei", async () => {
  const s = exampleState(emptyState().settings), b = await Z.encrypt(Z.payload(s), "geheim1"); assert.equal(String.fromCharCode(...b.slice(0, 4)), "ZLB1"); const p = Z.readPayload(await Z.decrypt(b, "geheim1")); assert.equal(p.timeEntries.length, s.timeEntries.length); await assert.rejects(Z.decrypt(b, "falsch1")); assert.throws(() => Z.readPayload({ appName: "X" }), /ZeitLotse/); assert.throws(() => Z.readPayload({ profiles: [], timeEntries: [] }), /Arbeitsstelle/);
});
test("Einlesen: falsche Typen, unbekannte Stelle und kaputte Tage", () => { const p = Z.readPayload({ profiles: [{ id: 3, name: "X", weeklyTargetMinutes: "viel" }], timeEntries: [{ id: 1, profileId: 9, dateIso: "2026-10-12", fremd: 1 }, { id: 2, profileId: 3, dateIso: "kaputt" }], absences: [{ id: 1, type: "NEU", startDateIso: "2026-10-12", endDateIso: "2026-10-12" }] }); assert.equal(p.profiles[0].weeklyTargetMinutes, 2400); assert.equal(p.timeEntries.length, 1); assert.equal(p.timeEntries[0].profileId, 3); assert.ok(!("fremd" in p.timeEntries[0])); assert.equal(p.absences.length, 0); });
test("Beispiel ist stimmig", () => { const s = exampleState(emptyState().settings), c = { p: s.profiles[0], entries: s.timeEntries, absences: s.absences, shifts: [] }, T = Z.today(); assert.deepEqual(Z.gaps(c, T), []); assert.ok(Z.ledger(c, T).balance > 0); assert.ok(Z.vacation(c, Z.yearOf(T), T).left > 0); for (const e of s.timeEntries) assert.deepEqual(Z.checkDay(D(e.dateIso), c), []); });
test("PIN", () => { assert.ok(Z.verifyPin("1234", Z.hashPin("1234"))); assert.ok(!Z.verifyPin("1235", Z.hashPin("1234"))); assert.ok(!Z.verifyPin("", null)); });
