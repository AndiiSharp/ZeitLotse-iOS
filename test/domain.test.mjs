import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  requiredBreakForNetMinutes, evaluateArbzg, entryNetMinutes, calculateFeierabend,
  computeVacationSummary, estimateSurcharges, computeOvertimeLedger, computeHomeOfficeSummary,
  simulatePartTime, formatMinutesSigned, easterSunday, bussUndBettag, holidaysForYear,
  findBridgeDays, parseDocumentOcr, buildTimeCsv, encryptBackup, decryptBackup, GERMAN_STATES,
} from "../src-web/domain.js";

describe("ZeitLotseTests (24 Android unit tests ported 1:1)", () => {
  it("01. requiredBreak_followsArbzgThresholds", () => {
    assert.equal(requiredBreakForNetMinutes(360), 0);
    assert.equal(requiredBreakForNetMinutes(361), 30);
    assert.equal(requiredBreakForNetMinutes(540), 30);
    assert.equal(requiredBreakForNetMinutes(541), 45);
  });
  it("02. regular8HourDayWith30MinBreak_isOk", () => {
    const r = evaluateArbzg({ dateIso: "2026-12-21", startMinuteOfDay: 480, endMinuteOfDay: 990, breakMinutes: 30 });
    assert.equal(r.status, "OK");
    assert.equal(r.netMinutes, 480);
  });
  it("03. over10HoursAndShortBreak_triggersWarning", () => {
    const r = evaluateArbzg({ dateIso: "2026-12-21", startMinuteOfDay: 420, endMinuteOfDay: 1080, breakMinutes: 15 });
    assert.equal(r.status, "WARNING");
    assert.ok(r.missingBreakMinutes > 0);
  });
  it("04. nightShiftCrossesMidnight_calculatesNetProperly", () => {
    assert.equal(entryNetMinutes({ startMinuteOfDay: 1320, endMinuteOfDay: 390, breakMinutes: 30 }), 480);
  });
  it("05. restPeriodUnder11Hours_triggersWarning", () => {
    const prev = { dateIso: "2026-12-21", startMinuteOfDay: 840, endMinuteOfDay: 1380, breakMinutes: 30 };
    const cur = { dateIso: "2026-12-22", startMinuteOfDay: 420, endMinuteOfDay: 900, breakMinutes: 30 };
    const r = evaluateArbzg(cur, prev);
    assert.equal(r.status, "WARNING");
    assert.ok(r.restMinutesFromPrevious < 660);
  });
  it("06. feierabendCalculator_enforcesMinimumArbzgBreak", () => {
    const f = calculateFeierabend(480, 480, 0);
    assert.equal(f.appliedBreakMinutes, 30);
    assert.equal(f.endTimeFormatted, "16:30");
  });
  it("07. vacationSummary_tracksTakenPlannedAndRemaining", () => {
    const v = computeVacationSummary({ annualDays: 30, carryoverDays: 2, absences: [{ type: "VACATION", status: "TAKEN", days: 10 }, { type: "VACATION", status: "PLANNED", days: 5 }] });
    assert.equal(v.totalDays, 32);
    assert.equal(v.remainingDays, 17);
  });
  it("08. surchargeEstimate_appliesNightAndHolidayRates", () => {
    const s = estimateSurcharges({ hourlyRateEur: 20, nightMinutes: 120, holidayMinutes: 60 });
    assert.ok(Math.abs(s.nightEur - 10) < 0.01);
    assert.ok(Math.abs(s.holidayEur - 25) < 0.01);
  });
  it("09. overtimeLedger_includesCarryoverAndFlexDayDeduction", () => {
    const l = computeOvertimeLedger({ entries: [{ startMinuteOfDay: 480, endMinuteOfDay: 1050, breakMinutes: 30 }], carryoverMinutes: 120, dailyTargetMinutes: 480, flexDaysTaken: 1 });
    assert.equal(l.balanceMinutes, 120 + 60 - 480);
  });
  it("10. homeOfficeSummary_countsDistinctDaysByDominantPlace", () => {
    const h = computeHomeOfficeSummary([
      { dateIso: "2026-12-21", startMinuteOfDay: 480, endMinuteOfDay: 960, breakMinutes: 30, workPlace: "HOME_OFFICE" },
      { dateIso: "2026-12-22", startMinuteOfDay: 480, endMinuteOfDay: 960, breakMinutes: 30, workPlace: "OFFICE" },
    ]);
    assert.equal(h.homeOfficeDays, 1);
    assert.equal(h.taxDeductionEur, 6);
  });
  it("11. partTimeSimulator_computesRatioAndAnnualDelta", () => {
    const p = simulatePartTime({ currentWeeklyHours: 40, newWeeklyHours: 32, currentMonthlyGrossEur: 4000 });
    assert.equal(p.percent, 80);
    assert.equal(p.newMonthlyGrossEur, 3200);
    assert.equal(p.annualDeltaEur, -9600);
  });
  it("12. formatters_handlesNegativeAndSignedMinutes", () => {
    assert.equal(formatMinutesSigned(-95), "-01:35 h");
    assert.equal(formatMinutesSigned(75, true), "+01:15 h");
  });
  it("13. easterSunday_2026_isApril5", () => assert.equal(easterSunday(2026), "2026-04-05"));
  it("14. easterSunday_2027_isMarch28", () => assert.equal(easterSunday(2027), "2027-03-28"));
  it("15. bussUndBettag_2026_isNovember18", () => assert.equal(bussUndBettag(2026), "2026-11-18"));
  it("16. nationwideHolidaysPresentInAll16States", () => {
    for (const st of Object.keys(GERMAN_STATES)) {
      const hols = holidaysForYear(2026, st);
      assert.ok(hols.filter((h) => h.isNationwide).length === 9);
    }
  });
  it("17. stateSpecificHolidaysDistinguished", () => {
    assert.ok(holidaysForYear(2026, "SN").some((h) => h.name === "Buß- und Bettag"));
    assert.ok(!holidaysForYear(2026, "NW").some((h) => h.name === "Buß- und Bettag"));
    assert.ok(holidaysForYear(2026, "NW").some((h) => h.name === "Fronleichnam"));
  });
  it("18. bridgeDaysFoundFor2026InNW", () => {
    const b = findBridgeDays(2026, "NW");
    assert.ok(b.length >= 2);
  });
  it("19. ocrParser_extractsGermanShiftPlanDetails", () => {
    const p = parseDocumentOcr("Dienstplan Dezember 2026\nDatum: 24.12.2026\nFrühschicht 06:00 - 14:30\nPause: 30 Min");
    assert.equal(p.detectedDateIso, "2026-12-24");
    assert.equal(p.startMinuteOfDay, 360);
    assert.equal(p.endMinuteOfDay, 870);
    assert.equal(p.breakMinutes, 30);
    assert.equal(p.shiftCategory, "EARLY");
    assert.equal(p.documentCategory, "SHIFT_PLAN");
  });
  it("20. ocrParser_detectsNightShiftAndHalfHourBreak", () => {
    const p = parseDocumentOcr("Nachtschicht 22:00 bis 06:30 am 2026-12-20, Pause 0,5 h");
    assert.equal(p.detectedDateIso, "2026-12-20");
    assert.equal(p.startMinuteOfDay, 1320);
    assert.equal(p.endMinuteOfDay, 390);
    assert.equal(p.breakMinutes, 30);
    assert.equal(p.shiftCategory, "NIGHT");
  });
  it("21. ocrParser_detectsSickNoteAndVacationForm", () => {
    assert.equal(parseDocumentOcr("AU-Bescheinigung Arbeitsunfähig ab 12.11.2026").absenceType, "SICK");
    assert.equal(parseDocumentOcr("Urlaubsantrag genehmigt 20.07.2026").absenceType, "VACATION");
  });
  it("22. csvExporter_includesBomHeaderAndEscapesSemicolons", () => {
    const csv = buildTimeCsv([{ dateIso: "2026-12-21", startMinuteOfDay: 480, endMinuteOfDay: 990, breakMinutes: 30, workPlace: "HOME_OFFICE", shiftCategory: "REGULAR", note: "Projekt; A" }]);
    assert.ok(csv.startsWith("\uFEFFDatum;Start;"));
    assert.ok(csv.includes('"Projekt; A"'));
  });
  it("23. backupManager_aes256GcmRoundTrip_succeeds", async () => {
    const enc = await encryptBackup({ profile: { state: "NW" }, entries: [{ id: "1", dateIso: "2026-12-21" }], absences: [] }, "ZeitSicher2026!");
    const dec = await decryptBackup(enc, "ZeitSicher2026!");
    assert.equal(dec.entries.length, 1);
  });
  it("24. backupManager_wrongPassword_throws", async () => {
    const enc = await encryptBackup({ entries: [] }, "Richtig2026!");
    await assert.rejects(() => decryptBackup(enc, "Falsch2026!"));
  });
});
