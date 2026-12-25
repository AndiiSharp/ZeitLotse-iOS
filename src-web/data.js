// ZeitLotse: feste Auswahllisten (Schlüssel wie in der Android-App).
export const STATES = { BW: "Baden-Württemberg", BY: "Bayern", BE: "Berlin", BB: "Brandenburg", HB: "Bremen", HH: "Hamburg", HE: "Hessen", MV: "Mecklenburg-Vorpommern", NI: "Niedersachsen", NW: "Nordrhein-Westfalen", RP: "Rheinland-Pfalz", SL: "Saarland", SN: "Sachsen", ST: "Sachsen-Anhalt", SH: "Schleswig-Holstein", TH: "Thüringen" };
export const PLACES = { OFFICE: "Betrieb", HOME_OFFICE: "Homeoffice", FIELD_SERVICE: "Außendienst", WORKSHOP: "Werkstatt", CLINIC: "Klinik oder Pflege", MOBILE: "Unterwegs" };
export const SHIFTS = { EARLY: "Früh", LATE: "Spät", NIGHT: "Nacht", DAY: "Tag", HOME: "Homeoffice", SHORT: "Kurz", ON_CALL: "Bereitschaft", SPECIAL: "Sonder" };
// weight: Anteil des Urlaubsanspruchs je Tag, credit: Anteil des Solls, der als erfüllt gilt
export const ABSENCES = {
  VACATION: { label: "Urlaub", code: "U", weight: 1, credit: 1 },
  HALF_VACATION: { label: "Halber Urlaubstag", code: "½", weight: 0.5, credit: 0.5 },
  SICK: { label: "Krank", code: "K", weight: 0, credit: 1 },
  CHILD_SICK: { label: "Kind krank", code: "KK", weight: 0, credit: 1 },
  FLEX_DAY: { label: "Überstunden abbauen", code: "Ü", weight: 0, credit: 0 },
  TRAINING: { label: "Fortbildung", code: "F", weight: 0, credit: 1 },
  SPECIAL_LEAVE: { label: "Sonderurlaub", code: "S", weight: 0, credit: 1 },
  UNPAID: { label: "Unbezahlt frei", code: "–", weight: 0, credit: 1 },
};
export const DOCS = { SHIFT_PLAN: "Dienstplan", TIMESHEET: "Stundenzettel", SICK_NOTE: "Krankmeldung", VACATION_FORM: "Urlaubsantrag", PAYSLIP: "Lohnabrechnung", OTHER: "Sonstiges" };
export const COLORS = [0xff2b6cb0, 0xffb7791f, 0xff553c9a, 0xff2f855a, 0xffb83280, 0xffc05621, 0xff2c7a7b, 0xff4a5568];
export const TEMPLATES = [
  { name: "Früh", shortCode: "F", category: "EARLY", startMinuteOfDay: 360, endMinuteOfDay: 870, breakMinutes: 30, colorHex: COLORS[0] },
  { name: "Spät", shortCode: "S", category: "LATE", startMinuteOfDay: 840, endMinuteOfDay: 1350, breakMinutes: 30, colorHex: COLORS[1] },
  { name: "Nacht", shortCode: "N", category: "NIGHT", startMinuteOfDay: 1320, endMinuteOfDay: 390, breakMinutes: 30, colorHex: COLORS[2] },
  { name: "Tag", shortCode: "T", category: "DAY", startMinuteOfDay: 480, endMinuteOfDay: 990, breakMinutes: 30, colorHex: COLORS[3] },
];
