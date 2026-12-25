// ZeitLotse iOS: Oberfläche und Ablauf (Vanilla JS).
import { ABSENCES, COLORS, DOCS, PLACES, SHIFTS, STATES } from "./data.js";
import { LISTS, TRASHABLE, WD, absenceDays, absenceOn, addMonths, bridges, checkDay, clock, date, dailyTarget, dayLong, dayOf, dayShort, days, decrypt, encrypt, entriesOn, eur, finish, fromIso, gaps, gross, hashPin, holiday, holidays, hours, ics, iso, isoWeek, isWorkday, ledger, legalMinimum, make, monday, monthEnd, monthName, monthOf, monthStart, needBreak, net, parseClock, parseHours, partTimeVacation, pattern, payload, places, projects, range, readPayload, readSheet, sheetCsv, streak, surcharges, target, toBase64, today, vacation, verifyPin, weekday, weeklyAverage, yearOf, ymd } from "./time.js";
import { addTemplates, clearState, emptyState, exampleState, loadState, savedRaw, saveState } from "./store.js";
import { icon, notify, num, readable, revealActive, theme } from "./kit.js";
import { legend, weekSheet } from "./sheet.js";
import { makePdf } from "./pdf.js";

const VERSION = "2.0.0";
const WEB = "https://andiisharp.github.io/ZeitLotse-iOS/";
const Cap = window.Capacitor?.Plugins || {};
const Native = Cap.ZeitNative;

let state = loadState();
let tab = 0, page = "";
const sub = { month: 0, free: 0 };
let locked = Boolean(state.settings.pinHash);
let biometry = "", setup = null, photo = null, week = null, month = null, year = null, brush = null, span = "month", found = null, seq = [];
const calc = { start: 480, want: 480, pause: 30, full: 30, fullDays: 5, part: 3, pay: 3200 }, calcDef = { ...calc };

// ---------- Helfer ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const input = (n) => (n || n === 0 ? Number(n).toLocaleString("de-DE", { maximumFractionDigits: 2, useGrouping: false }) : "");
const count = (n, one, many) => n + " " + (n === 1 ? one : many);
const val = (id) => (document.getElementById(id)?.value ?? "").trim();
const on = (id) => Boolean(document.getElementById(id)?.checked);
const T = () => today();
const toast = (msg, undo) => notify(msg, undo);
function haptic(style = "LIGHT") { try { Cap.Haptics?.impact({ style }); } catch {} }
/** Speichert, meldet und zeichnet neu. Mit undoable lässt sich der Schritt auf den zuletzt gespeicherten Stand zurücknehmen. */
function changed(msg, undoable = false) {
  const before = undoable ? savedRaw() : null;
  saveState(state); if (undoable) haptic();
  if (msg) toast(msg, before ? () => { state = JSON.parse(before); changed("Rückgängig gemacht."); } : undefined);
  render(); remind();
}
const THEMES = { tinte: ["Tinte", "#27488f", "#f1f2ee", "#0f1219", "#191e29"], stempel: ["Stempelrot", "#a12b38", "#f6f2ec", "#170f10", "#241a1b"], petrol: ["Petrol", "#0f6a70", "#eef3f1", "#0b1415", "#152122"], senf: ["Senf", "#7d5f0c", "#f6f3e8", "#15120a", "#231f12"], graphit: ["Graphit", "#3f4753", "#f1f1f1", "#111214", "#1d1f23"] };
function applyTheme() { const s = state.settings, w = THEMES[s.theme] || THEMES.tinte; theme({ accent: w[1], accent2: "#c2452d", lightBg: w[2], darkBg: w[3], darkCard: w[4], dark: Boolean(s.darkMode), highContrast: s.highContrast, reducedMotion: s.reducedMotion }); }

const btn = (act, label, cls = "", extra = "") => '<button class="btn ' + cls + '" data-act="' + act + '" ' + extra + ">" + label + "</button>";
const add = (act, label) => btn(act, icon("plus") + label, "btn-primary btn-block add");
const badge = (label, kind = "info") => '<span class="badge badge-' + kind + '">' + esc(label) + "</span>";
const card = (title, body, cls = "") => '<section class="card ' + cls + '">' + (title ? "<h3>" + esc(title) + "</h3>" : "") + body + "</section>";
const empty = (text) => '<p class="empty">' + esc(text) + "</p>";
const lib = (title, note, body, open = false) => '<details class="lib"' + (open ? " open" : "") + "><summary><b>" + esc(title) + "</b>" + (note ? '<br><span class="small">' + esc(note) + "</span>" : "") + "</summary>" + body + "</details>";
const res = (label, v, cls = "") => '<div class="row res"><span>' + esc(label) + '</span><b class="num ' + cls + '">' + esc(v) + "</b></div>";
const bar = (pct) => '<div class="bar-track"><div class="bar-fill" style="width:' + Math.max(0, Math.min(100, pct)) + '%"></div></div>';
const subTabs = (key, names) => '<div class="seg wide" role="tablist">' + names.map((l, i) => '<button class="' + (sub[key] === i ? "on" : "") + '" role="tab" aria-selected="' + (sub[key] === i) + '" data-sub="' + key + ":" + i + '">' + l + "</button>").join("") + "</div>";
function field(id, label, value = "", type = "text", extra = "") {
  if (type === "textarea") return '<label class="fld">' + esc(label) + '<textarea id="' + id + '" rows="3" ' + extra + ">" + esc(value) + "</textarea></label>";
  if (type === "number") { type = "text"; extra = 'inputmode="decimal" ' + extra; }
  return '<label class="fld">' + esc(label) + '<input id="' + id + '" type="' + type + '" value="' + esc(value) + '" ' + extra + " /></label>";
}
const options = (list, current) => list.map(([v, l]) => '<option value="' + esc(v) + '"' + (String(v) === String(current) ? " selected" : "") + ">" + esc(l) + "</option>").join("");
const select = (id, label, map, current) => '<label class="fld">' + esc(label) + '<select id="' + id + '">' + options(Array.isArray(map) ? map : Object.entries(map), current) + "</select></label>";
const sw = (id, label, on, note = "", set = true) => '<label class="switch-row"><span>' + esc(label) + (note ? '<br><span class="small">' + esc(note) + "</span>" : "") + '</span><input type="checkbox" ' + (set ? 'data-set="' : 'id="') + id + '"' + (on ? " checked" : "") + " /></label>";
const grid = (x) => '<div class="field-grid">' + x + "</div>";
const line = (act, title, note, right = "", cls = "") => '<button class="list-item ' + cls + '" data-act="' + act + '"><div><b>' + esc(title) + "</b>" + (note ? '<div class="small">' + note + "</div>" : "") + "</div>" + right + "</button>";
const fileBtn = (id, label, accept) => '<label class="btn">' + label + '<input id="' + id + '" type="file" accept="' + accept + '" hidden /></label>';
const nav = (key, label, back = "zurück", fwd = "vor", stop = false) => '<div class="pick wide"><button class="btn btn-sm" data-act="' + key + ':-1" aria-label="' + back + '">‹</button><b>' + esc(label) + '</b><button class="btn btn-sm" data-act="' + key + ':1" aria-label="' + fwd + '"' + (stop ? " disabled" : "") + ">›</button></div>";
const tone = (m) => (m < 0 ? "minus" : "plus");

function openModal(html) { document.getElementById("toast-root").innerHTML = ""; const r = document.getElementById("modal-root"); r.innerHTML = '<div class="modal-backdrop"><div class="modal-sheet" role="dialog" aria-modal="true">' + html + "</div></div>"; r.firstChild.onclick = (e) => { if (e.target === r.firstChild) closeModal(); }; }
function closeModal() { document.getElementById("modal-root").innerHTML = ""; }
const closeBtn = () => "<p>" + btn("close", "Schließen", "btn-block") + "</p>";
function form(title, html, save, extra = "", label = "Speichern") {
  openModal("<h3>" + esc(title) + "</h3>" + html + '<div class="row foot">' + btn("close", "Abbrechen") + extra + '<button class="btn btn-primary" id="fsave">' + label + "</button></div>");
  document.getElementById("fsave").onclick = () => { if (save() !== false) closeModal(); };
}
const need = (msg) => { toast(msg); return false; };
const remove = (k, id) => btn("del:" + k + ":" + id, icon("trash"), "btn-danger", 'aria-label="' + (TRASHABLE[k] || "Eintrag") + ' löschen"');

async function shareFile(filename, content, title) {
  const bytes = typeof content === "string" ? new TextEncoder().encode(content) : content;
  if (Cap.Filesystem && Cap.Share) {
    try { const r = await Cap.Filesystem.writeFile({ path: filename, data: toBase64(bytes), directory: "CACHE" }); await Cap.Share.share({ title, url: r.uri }); }
    catch (e) { if (!/cancel/i.test(String(e?.message))) toast("Teilen hat nicht geklappt. Bitte versuche es noch einmal."); }
    return;
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([bytes])); a.download = filename; a.click(); toast(filename + " gespeichert");
}

// ---------- Fotos (liegen als Dateien im App-Ordner, nicht in der Sicherung) ----------
const memory = {};
async function storePhoto(b64) { const path = "fotos/" + Date.now() + ".jpg"; if (Cap.Filesystem) await Cap.Filesystem.writeFile({ path, data: b64, directory: "DATA", recursive: true }); else memory[path] = b64; return path; }
async function photoUrl(path) { try { const d = Cap.Filesystem ? (await Cap.Filesystem.readFile({ path, directory: "DATA" })).data : memory[path]; return d ? "data:image/jpeg;base64," + d : ""; } catch { return ""; } }
function shrink(file) { return new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { const k = Math.min(1, 1600 / Math.max(i.width, i.height)), c = document.createElement("canvas"); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL("image/jpeg", 0.8).split(",")[1]); }; i.onerror = no; i.src = u; }); }
const photoField = (path) => { photo = path || null; return '<div class="photo-field"><div id="pshow" data-path="' + esc(photo || "") + '"></div>' + fileBtn("pfile", icon("camera") + (photo ? "Foto ersetzen" : "Foto hinzufügen"), "image/*") + "</div>"; };
async function showPhotos() { for (const e of document.querySelectorAll("[data-path]")) { const p = e.dataset.path; if (!p) continue; const u = await photoUrl(p); if (u && e.isConnected) e.innerHTML = '<img class="ocrimg" src="' + u + '" alt="Foto" />'; } }

// ---------- Daten ----------
const live = (k) => state[k].filter((x) => !x.isDeleted);
const job = () => state.profiles.find((p) => p.id === state.settings.profileId) || state.profiles[0];
const of = (k) => { const id = job()?.id; return live(k).filter((x) => x.profileId === id || (k === "shiftTemplates" && !x.profileId)); };
const byId = (k, id) => state[k].find((x) => x.id === Number(id));
const create = (k, o) => make(state, k, { profileId: job().id, ...("createdAt" in o ? {} : { createdAt: Date.now() }), ...o });
const ctx = () => ({ p: job(), entries: of("timeEntries"), absences: of("absences"), shifts: of("plannedShifts"), assumption: state.settings.assumption });
const hex = (c) => "#" + (c & 0xffffff).toString(16).padStart(6, "0");
const templates = () => of("shiftTemplates").sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
const shiftOn = (d) => { const s = iso(d); return of("plannedShifts").filter((x) => x.dateIso === s); };

// ---------- Stempeluhr ----------
const localDay = (ms) => today(new Date(ms)), localMin = (ms) => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); };
function running(at = Date.now()) {
  const t = state.settings.timer; if (!t) return null;
  const pause = Math.floor((t.pauses.reduce((a, [x, y]) => a + y - x, 0) + (t.hold ? at - t.hold : 0)) / 60000), start = localMin(t.in), all = Math.max(0, Math.floor((at - Math.floor(t.in / 60000) * 60000) / 60000));
  return { day: localDay(t.in), start, end: start + all, net: Math.max(0, all - pause), pause, all, hold: t.hold };
}
/** Restliches Soll des Tages, an dem eingestempelt wurde. */
const restToday = (r, c) => Math.max(0, target(r.day, c) - entriesOn(r.day, c).reduce((a, e) => a + net(e), 0));
function goalMinute(r, c) { const want = restToday(r, c); return want ? finish(r.start, want, r.pause) : null; }
const punchIn = (place) => { state.settings.timer = { in: Date.now(), pauses: [], hold: null, place }; state.settings.place = place; haptic("MEDIUM"); week = null; changed("Eingestempelt um " + clock(localMin(Date.now())) + ".", true); };
function punchOut() {
  const t = state.settings.timer, r = running(), v = { dateIso: iso(r.day), startMinuteOfDay: r.start, endMinuteOfDay: r.end % 1440, breakMinutes: r.pause, workPlace: t.place };
  if (r.all < 1) { state.settings.timer = null; return changed("Unter einer Minute. Nichts eingetragen.", true); }
  if (r.all > 960) return entryForm(null, { ...v, endMinuteOfDay: (r.start + Math.min(960, target(r.day, ctx()) + 30 || 510)) % 1440, breakMinutes: Math.max(r.pause, 30) }, "Du bist seit " + hours(r.all) + " Stunden eingestempelt. Wann war wirklich Feierabend?", true);
  const hit = clash(v); if (hit) return entryForm(null, v, "Um diese Zeit gibt es schon einen Eintrag: " + legend(hit) + ".", true);
  state.settings.timer = null; saveEntry(null, v); const lack = needBreak(r.net) - r.pause; changed(hours(r.net) + " Stunden eingetragen." + (lack > 0 ? " Pause zu kurz?" : ""), true);
}
const punchHold = () => { const t = state.settings.timer; if (t.hold) { t.pauses.push([t.hold, Date.now()]); t.hold = null; } else t.hold = Date.now(); changed(t.hold ? "Pause läuft." : "Weiter geht’s.", true); };

// ---------- Erinnerungen ----------
const REMIND = ["remindBreak", "remindEnd", "remindShift", "remindStart"];
async function remind(ask = false) {
  const LN = Cap.LocalNotifications;
  if (!LN) return !ask;
  try {
    const old = ((await LN.getPending()).notifications || []).map((n) => ({ id: n.id })), s = state.settings;
    if (old.length) await LN.cancel({ notifications: old });
    if (!job() || !REMIND.some((k) => s[k])) return true;
    const perm = ask ? await LN.requestPermissions() : await LN.checkPermissions();
    if (perm.display !== "granted") return false;
    const list = [], c = ctx(), r = running(), push = (d, min, title, body) => { const at = new Date(); at.setDate(at.getDate() + d - T()); at.setHours(0, min, 0, 0); if (at.getTime() > Date.now() + 20000) list.push([at, title, body]); };
    if (r && !r.hold) { if (s.remindBreak && r.pause < 30) push(r.day, r.start + r.pause + 345, "Zeit für eine Pause", "Du arbeitest seit 5:45 Stunden. Spätestens nach 6 Stunden steht dir eine Pause zu."); const g = goalMinute(r, c); if (s.remindEnd && g) push(r.day, g, "Dein Soll ist erreicht", "Zeit für den Feierabend."); }
    if (s.remindShift) for (const x of c.shifts) push(fromIso(x.dateIso), x.startMinuteOfDay - s.shiftLead, x.title + " um " + clock(x.startMinuteOfDay), x.note || "Bis " + clock(x.endMinuteOfDay) + " Uhr.");
    if (s.remindStart) for (let d = T(); d < T() + 14; d++) if (isWorkday(d, c) && target(d, c) && !(d === T() && (r || entriesOn(d, c).length))) push(d, s.startMinute, "Schon eingestempelt?", "Tippe hier, wenn du mit der Arbeit beginnst.");
    list.sort((a, b) => a[0] - b[0]);
    if (list.length) await LN.schedule({ notifications: list.slice(0, 60).map(([at, title, body], i) => ({ id: 7100 + i, title, body, schedule: { at, allowWhileIdle: true } })) });
    return true;
  } catch { return false; }
}

// ---------- Heute ----------
function renderToday() {
  const c = ctx(), r = running(), now = T(), w = week ?? monday(now), sum = range(w, w + 6, c), extra = r && r.day >= w && r.day <= w + 6 ? r.net : 0, L = ledger(c, now), g = gaps(c, now), n = streak(c, now), goal = r && goalMinute(r, c), next = of("plannedShifts").filter((x) => x.dateIso >= iso(now) && !(x.dateIso === iso(now) && x.startMinuteOfDay < localMin(Date.now()))).sort((a, b) => a.dateIso.localeCompare(b.dateIso) || a.startMinuteOfDay - b.startMinuteOfDay)[0], max = Math.max(60, ...L.rows.slice(-6).map((x) => Math.abs(x.balance)));
  const place = '<div class="chip-row places">' + Object.entries(PLACES).map(([k, l]) => '<button class="chip' + ((r ? state.settings.timer.place : state.settings.place) === k ? " active" : "") + '" data-act="place:' + k + '">' + l + "</button>").join("") + "</div>";
  const done = entriesOn(now, c).reduce((a, e) => a + net(e), 0), hol = holiday(now, c), ab = absenceOn(now, c);
  return '<section class="punch wide' + (r ? (r.hold ? " hold" : " on") : "") + '"><div class="plabel">' + (r ? (r.hold ? "Pause seit " + clock(localMin(r.hold)) : "Gekommen um " + clock(r.start)) : done ? "Heute gearbeitet" : hol || (ab ? ABSENCES[ab.type].label : "Nicht eingestempelt")) + '</div><div class="ptime num" id="lv">' + (r ? hours(r.net) : done ? hours(done) : clock(localMin(Date.now()))) + '</div><div class="pnote">' + (r ? (goal ? (r.net >= restToday(r, c) ? "Soll erreicht" : "Soll erreicht um " + clock(goal)) : "Heute kein Soll") + (r.pause ? ", " + r.pause + " Min. Pause" : "") : done && target(now, c) ? hours(done - target(now, c), true) + " gegenüber dem Soll" : target(now, c) ? "Soll heute " + hours(target(now, c)) : "Heute kein Soll") + "</div>"
    + (r ? '<div class="pbtns"><button class="stamp alt" data-act="hold">' + (r.hold ? "Weiter" : "Pause") + '</button><button class="stamp" data-act="out">Gehen</button></div>' : '<div class="pbtns"><button class="stamp" data-act="in">Kommen</button></div>') + place + "</section>"
    + '<section class="card wide">' + nav("week", "Woche " + isoWeek(w), "Vorige Woche", "Nächste Woche") + weekSheet(w, c, now, r) + '<div class="row foot total"><span class="num">' + hours(sum.actual + extra) + " von " + hours(sum.target) + "</span>" + btn("entry", icon("plus") + "Nachtragen", "btn-sm") + "</div></section>"
    + card("Stundenkonto", '<div class="result num ' + tone(L.balance) + '">' + hours(L.balance, true) + "</div>" + (L.rows.length > 1 ? '<div class="saldo">' + L.rows.slice(-6).map((x) => '<div><i class="' + tone(x.balance) + '" style="height:' + Math.max(4, Math.round(64 * Math.abs(x.balance) / max)) + 'px"></i><small>' + monthName(x.month).slice(0, 3) + "</small></div>").join("") + "</div>" : "") + '<p class="small">' + (L.rows.length ? "Stand am Monatsende, zählt ab dem ersten Eintrag." : "Zählt ab deinem ersten Eintrag.") + "</p>" + (n >= 3 ? '<p class="ok"><b>' + n + " Arbeitstage lückenlos erfasst</b></p>" : ""))
    + (g.length ? card(count(g.length, "Tag fehlt", "Tage fehlen"), g.slice(0, 4).map((d) => '<div class="list-item"><button class="hit" data-act="day:' + d + '"><b>' + esc(dayLong(d)) + "</b></button>" + btn("entry::" + d, "Eintragen", "btn-sm") + btn("absence::" + d, "Frei", "btn-sm") + "</div>").join("") + (g.length > 4 ? btn("gaps", "Alle ansehen", "btn-block") : "")) : "")
    + (next ? card("Nächster Dienst", line("day:" + fromIso(next.dateIso), next.title, esc(dayLong(fromIso(next.dateIso)) + ", " + legend(next)), code(next))) : "");
}
const code = (s) => '<span class="code" style="background:' + readable(hex(s.colorHex), "#ffffff", 4.6) + '">' + esc(s.shortCode) + "</span>";
const entryLine = (e) => line("entry:" + e.id, legend(e), esc([e.breakMinutes ? e.breakMinutes + " Min. Pause" : "ohne Pause", PLACES[e.workPlace], e.projectTag, e.note].filter(Boolean).join(" · ")), '<b class="num">' + hours(net(e)) + "</b>");
const absenceLine = (a) => { const f = fromIso(a.startDateIso), t = fromIso(a.endDateIso); return line("absence:" + a.id, ABSENCES[a.type].label, esc((f === t ? dayLong(f) : dayShort(f) + " bis " + dayShort(t)) + (a.note ? " · " + a.note : "")), "<b>" + esc(days(absenceDays(a, ctx()))) + "</b>"); };
function daySheet(d) {
  d = Number(d); const c = ctx(), l = entriesOn(d, c), a = absenceOn(d, c), s = shiftOn(d), n = l.reduce((x, e) => x + net(e), 0), t = target(d, c), warn = checkDay(d, c);
  openModal("<h3>" + esc(dayLong(d)) + "</h3>" + (holiday(d, c) ? "<p>" + badge(holiday(d, c)) + "</p>" : "") + l.map(entryLine).join("") + (a ? absenceLine(a) : "") + s.map((x) => line("shift:" + x.id, x.title, esc("Geplant " + legend(x) + (x.note ? " · " + x.note : "")), code(x)) + (l.length || d > T() ? "" : btn("book:" + x.id, icon("check") + "So eintragen", "btn-block"))).join("") + (l.length || a || s.length ? "" : empty(d > T() ? "Noch nichts geplant." : "Kein Eintrag.")) + (l.length ? res("Gearbeitet", hours(n)) + res("Soll", hours(t)) + res("Unterschied", hours(n - t, true), tone(n - t)) : "") + warn.map((x) => '<p class="warn">' + esc(x) + ".</p>").join("") + '<div class="stack">' + (d <= T() ? btn("entry::" + d, icon("clock") + "Arbeitszeit eintragen", "btn-block") : "") + (a ? "" : btn("absence::" + d, icon("calendar") + "Urlaub oder Abwesenheit", "btn-block")) + (s.length ? "" : btn("plan:" + d, icon("list") + "Dienst planen", "btn-block")) + "</div>" + closeBtn());
}

// ---------- Monat ----------
function renderMonth() {
  const c = ctx(), now = T(), m = (month ??= monthStart(now)), end = monthEnd(m), last = Math.min(end, now), isNow = m === monthStart(now);
  return subTabs("month", ["Tage", "Stundenkonto", "Auswertung"]) + [() => {
    const first = c.entries.length ? Math.min(...c.entries.map((e) => fromIso(e.dateIso))) : now, r = range(Math.max(m, Math.min(first, end)), isNow && !entriesOn(now, c).length ? now - 1 : last, c), out = [], warn = []; let w = null;
    for (let d = end; d >= m; d--) { const l = entriesOn(d, c), a = absenceOn(d, c), h = holiday(d, c); if (!l.length && !(a && isWorkday(d, c)) && !(h && weekday(d) < 5)) continue; const x = checkDay(d, c); if (x.length) warn.push(d); if (isoWeek(d) !== w) { w = isoWeek(d); out.push('<p class="kw">Woche ' + w + "</p>"); } const n = l.reduce((s, e) => s + net(e), 0); out.push('<button class="drow" data-act="day:' + d + '"><span class="sday">' + WD[weekday(d)] + "<b>" + dayOf(d) + "</b></span><span>" + (l.length ? l.map((e) => '<span class="num">' + clock(e.startMinuteOfDay) + "–" + clock(e.endMinuteOfDay) + "</span>").join("<br>") : esc(a ? ABSENCES[a.type].label : h)) + (x.length ? '<small class="warn">' + esc(x[0]) + "</small>" : l.length && l[0].projectTag ? "<small>" + esc(l[0].projectTag) + "</small>" : "") + '</span><span class="num">' + (l.length ? "<b>" + hours(n) + '</b><small class="' + tone(n - target(d, c)) + '">' + hours(n - target(d, c), true) + "</small>" : "") + "</span></button>"); }
    return nav("month", monthName(m), "Voriger Monat", "Nächster Monat", isNow) + '<div class="trio wide"><div><small>Gearbeitet</small><b class="num">' + hours(r.actual) + '</b></div><div><small>Soll</small><b class="num">' + hours(r.target) + '</b></div><div><small>Unterschied</small><b class="num ' + tone(r.delta) + '">' + hours(r.delta, true) + "</b></div></div>" + card("", out.join("") || empty("Keine Einträge in diesem Monat."), "wide days-card") + add("entry", "Arbeitszeit eintragen") + closing(c, m, last, warn) + exports();
  }, () => {
    const L = ledger(c, now), rows = [...L.rows].reverse(), max = Math.max(60, ...rows.map((x) => Math.abs(x.delta)));
    return card("Stand heute", '<div class="result num ' + tone(L.balance) + '">' + hours(L.balance, true) + '</div><p class="muted">' + (dailyTarget(c.p) ? "Das sind " + esc(days(Math.round(10 * L.balance / dailyTarget(c.p)) / 10)) + " Arbeitszeit." : "") + "</p>" + (c.p.hourlyGrossRateCents && L.balance > 0 ? res("Ausgezahlt wären das brutto", eur(L.balance * c.p.hourlyGrossRateCents / 6000)) : "") + res("Übertrag zu Beginn", hours(c.p.initialOvertimeMinutes, true)) + btn("job:" + c.p.id, "Übertrag ändern", "btn-block")) + card("Monat für Monat", rows.map((x) => '<button class="mrow" data-act="toMonth:' + x.month + '"><span>' + esc(monthName(x.month)) + '<small class="num">' + hours(x.actual) + " von " + hours(x.target) + '</small></span><span class="diff"><i class="' + tone(x.delta) + '" style="width:' + (50 * Math.abs(x.delta)) / max + '%"></i></span><span class="num ' + tone(x.delta) + '">' + hours(x.delta, true) + "</span></button>").join("") || empty("Hier steht, in welchem Monat Stunden dazugekommen oder weggefallen sind."));
  }, () => {
    const y = yearOf(m), a = span === "year" ? ymd(y, 1, 1) : m, b = span === "year" ? ymd(y, 12, 31) : end, l = c.entries.filter((e) => e.dateIso >= iso(a) && e.dateIso <= iso(b)), s = surcharges(l, c), pl = places(l), pr = projects(l), n = pl.reduce((x, y) => x + y[1], 0), avg = weeklyAverage(c, now), pm = pr[0]?.[1] || 1;
    return '<div class="duo wide"><button class="chip' + (span === "month" ? " on" : "") + '" data-act="span:month">Monat</button><button class="chip' + (span === "year" ? " on" : "") + '" data-act="span:year">Jahr</button></div>' + (span === "year" ? nav("yearM", String(y), "Voriges Jahr", "Nächstes Jahr", y >= yearOf(now)) : nav("month", monthName(m), "Voriger Monat", "Nächster Monat", isNow))
      + card("Nacht, Sonntag, Feiertag", l.length ? res("Nachts, 20 bis 6 Uhr", hours(s.night)) + res("Sonntags", hours(s.sunday)) + res("An Feiertagen", hours(s.holiday)) + (c.p.hourlyGrossRateCents ? res("Grundlohn", eur(s.pay)) + res("Zuschläge", eur(s.extra)) : btn("job:" + c.p.id, "Stundenlohn eintragen", "btn-block")) + '<p class="small">Mit ' + c.p.nightSurchargePercent + ", " + c.p.sundaySurchargePercent + " und " + c.p.holidaySurchargePercent + " Prozent. Deine Sätze stehen unter Mehr, Arbeitsstellen. Orientierung, keine Lohnabrechnung.</p>" : empty("Noch nichts erfasst."))
      + (pl.length ? card("Wo du gearbeitet hast", pl.map(([k, x]) => '<div class="share"><div class="row"><span>' + esc(PLACES[k] || k) + "</span><b>" + count(x, "Tag", "Tage") + "</b></div>" + bar(100 * x / n) + "</div>").join("") + (span === "year" && pl.some((x) => x[0] === "HOME_OFFICE") ? '<p class="small">Für die Steuer: Homeoffice-Tage zählen bis 210 Tage im Jahr mit je 6 €. Das wären ' + eur(6 * Math.min(210, pl.find((x) => x[0] === "HOME_OFFICE")[1])) + ".</p>" : "")) : "")
      + (pr.length ? card("Projekte", pr.slice(0, 8).map(([k, x]) => '<div class="share"><div class="row"><span>' + esc(k) + '</span><b class="num">' + hours(x) + "</b></div>" + bar(100 * x / pm) + "</div>").join("")) : "")
      + (avg != null ? card("Durchschnitt je Woche", '<div class="result num ' + (avg > 2880 ? "minus" : "") + '">' + hours(avg) + "</div>" + bar(100 * avg / 2880) + '<p class="small">Letzte 24 Wochen. Erlaubt sind im Schnitt 48 Stunden (§ 3 ArbZG).</p>') : "");
  }][sub.month]();
}
function closing(c, m, last, warn) {
  const g = gaps(c, T(), 400).filter((d) => d >= m && d <= last), t = (ok, yes, no, act) => '<div class="list-item"><span class="tickbox ' + (ok ? "yes" : "") + '">' + icon(ok ? "check" : "alert") + "</span><div>" + esc(ok ? yes : no) + "</div>" + (ok ? "" : btn(act, "Ansehen", "btn-sm")) + "</div>"; if (!c.entries.length) return "";
  return card("Vor der Abgabe", t(!g.length, "Alle Arbeitstage sind eingetragen", count(g.length, "Arbeitstag fehlt", "Arbeitstage fehlen"), "day:" + g[0]) + t(!warn.length, "Pausen und Ruhezeiten passen", count(warn.length, "Tag mit Hinweis", "Tage mit Hinweis"), "day:" + warn[0]));
}
const exports = () => card("Stundenzettel", '<div class="row-wrap">' + btn("pdf", "Als PDF") + btn("csv", "Als Tabelle (CSV)") + "</div>");

// ---------- Dienste ----------
function renderShifts() {
  const c = ctx(), m = (month ??= monthStart(T())), start = monday(m), end = monthEnd(m), t = templates(), cells = []; let n = 0, min = 0;
  for (let d = start; d <= monday(end) + 6; d++) { const s = shiftOn(d), a = absenceOn(d, c), h = holiday(d, c), out = monthOf(d) !== monthOf(m); if (!out) for (const x of s) { n++; min += net(x); } cells.push('<button class="cell' + (out ? " out" : "") + (d === T() ? " now" : "") + (h ? " hol" : "") + '" data-act="cell:' + d + '" aria-label="' + esc(dayLong(d) + (s[0] ? ", " + s[0].title : a ? ", " + ABSENCES[a.type].label : "") + (h ? ", " + h : "")) + '"><small>' + dayOf(d) + "</small>" + (s[0] ? code(s[0]) : a && isWorkday(d, c) ? '<span class="code ghosted">' + ABSENCES[a.type].code + "</span>" : "") + "</button>"); }
  return nav("monthAny", monthName(m), "Voriger Monat", "Nächster Monat") + '<div class="brushes wide"><p class="small">' + (brush == null ? "Wähle einen Dienst und tippe dann auf die Tage." : brush ? "Tippe auf die Tage. Noch einmal tippen entfernt den Dienst." : "Tippe auf Tage, um den Dienst zu entfernen.") + '</p><div class="row-wrap">' + t.map((x) => '<button class="chip' + (brush === x.id ? " on" : "") + '" data-act="brush:' + x.id + '">' + code(x) + esc(x.name) + "</button>").join("") + '<button class="chip' + (brush === 0 ? " on" : "") + '" data-act="brush:0">Entfernen</button></div></div>'
    + '<section class="card wide cal"><div class="cells head">' + WD.map((x) => "<b>" + x + "</b>").join("") + '</div><div class="cells">' + cells.join("") + '</div><p class="small">' + (n ? count(n, "Dienst", "Dienste") + ", " + hours(min) + " Stunden geplant" : "Noch keine Dienste in diesem Monat.") + "</p></section>"
    + card("Schneller planen", '<div class="stack">' + btn("pattern", icon("list") + "Schichtfolge eintragen", "btn-block") + btn("bookAll", icon("check") + "Vergangene Dienste als Arbeitszeit", "btn-block") + btn("ics", icon("share") + "In den Kalender übernehmen", "btn-block") + "</div>")
    + card("Meine Dienste", t.map((x) => line("template:" + x.id, x.name, esc(legend(x) + ", " + x.breakMinutes + " Min. Pause"), code(x))).join("") + btn("template", icon("plus") + "Neuer Dienst", "btn-block"));
}

// ---------- Urlaub ----------
function renderFree() {
  const c = ctx(), now = T(), y = (year ??= yearOf(now)), pick = nav("year", String(y), "Voriges Jahr", "Nächstes Jahr", y > yearOf(now));
  return subTabs("free", ["Übersicht", "Feiertage", "Brückentage"]) + pick + [() => {
    const v = vacation(c, y, now), l = c.absences.filter((a) => a.startDateIso <= y + "-12-31" && a.endDateIso >= y + "-01-01").sort((a, b) => b.startDateIso.localeCompare(a.startDateIso)), soon = l.filter((a) => a.endDateIso >= iso(now)).reverse(), past = l.filter((a) => a.endDateIso < iso(now)), sick = l.filter((a) => /SICK/.test(a.type)).reduce((s, a) => s + absenceDays(a, c, ymd(y, 1, 1), ymd(y, 12, 31)), 0), k = (n) => (v.total ? Math.max(0, 100 * n / v.total) : 0);
    return '<section class="card wide free"><div class="row"><div><div class="result ' + (v.left < 0 ? "minus" : "") + '">' + esc(days(v.left)) + '</div><p class="muted">' + (v.left < 0 ? "zu viel verplant" : "noch frei") + '</p></div><div class="legend"><span><i class="a"></i>' + esc(days(v.taken)) + ' genommen</span><span><i class="b"></i>' + esc(days(v.planned)) + ' geplant</span></div></div><div class="stackbar"><i class="a" style="width:' + k(v.taken) + '%"></i><i class="b" style="width:' + Math.min(100 - Math.min(100, k(v.taken)), k(v.planned)) + '%"></i></div>' + (v.carry ? '<p class="small">Darin ' + esc(days(v.carry)) + " aus dem Vorjahr. Resturlaub verfällt oft am 31. März, wenn dein Arbeitgeber rechtzeitig darauf hingewiesen hat.</p>" : "") + "</section>" + add("absence", "Urlaub oder Abwesenheit") + (soon.length ? card("Jetzt und bald", soon.map(absenceLine).join("")) : "") + (past.length ? card("Vorbei", past.map(absenceLine).join("") + (sick ? res("Krankheitstage", days(sick)) : "")) : "") + (l.length ? "" : card("", empty("Noch nichts eingetragen. Feiertage und freie Wochentage kosten keinen Urlaub, das rechnet die App selbst.")));
  }, () => { const l = [...holidays(y, c.p.stateCode, state.settings.assumption)]; const row = ([d, n]) => '<div class="list-item"><div><b>' + esc(n) + '</b><div class="small">' + esc(dayLong(d)) + "</div></div>" + (weekday(d) > 4 ? '<span class="small">Wochenende</span>' : c.p.workDaysMask & (1 << weekday(d)) ? badge("frei", "good") : "") + "</div>", next = l.filter((x) => x[0] >= now), past = l.filter((x) => x[0] < now); return card(STATES[c.p.stateCode], next.map(row).join("") + (past.length ? lib("Schon vorbei", next.length ? count(past.length, "Feiertag", "Feiertage") : "", past.map(row).join(""), !next.length) : "")) + card("Dein Bundesland", select("state", "Bundesland der Arbeitsstelle", STATES, c.p.stateCode) + (c.p.stateCode === "BY" ? sw("assumption", "Mariä Himmelfahrt ist bei mir frei", state.settings.assumption, "Gilt in Bayern nur in Gemeinden mit überwiegend katholischer Bevölkerung") : "")); },
  () => { const l = bridges(y, c).filter((b) => b.from >= now).slice(0, 12); return card("Wenig Urlaub, viel frei", l.map((b) => '<div class="list-item"><div><b>' + b.free + " Tage frei für " + esc(days(b.cost)) + ' Urlaub</b><div class="small">' + esc((b.from === b.to ? dayLong(b.from) : dayShort(b.from) + " bis " + dayShort(b.to)) + " nehmen, " + b.name) + "</div></div>" + (absenceOn(b.from, c) ? badge("Eingetragen", "good") : btn("bridge:" + b.from + ":" + b.to, "Eintragen", "btn-sm")) + "</div>").join("") || empty("Für " + y + " gibt es keine Brückentage mehr."), "wide"); }][sub.free]();
}

// ---------- Mehr ----------
const PAGES = [["calc", "clock", "Rechner", "Feierabend, Teilzeiturlaub, Stundenlohn"], ["scan", "camera", "Stundenzettel einlesen", "Foto oder Text"], ["docs", "folder", "Unterlagen", "Dienstplan, Krankmeldung, Lohnzettel"], ["jobs", "box", "Arbeitsstellen", "Stunden, Urlaub, Lohn, Bundesland"], ["data", "share", "Daten sichern", "Sicherung und Umzug"], ["trash", "trash", "Papierkorb", ""], ["settings", "gear", "Einstellungen", "Farben, Erinnerungen, Sperre, Datenschutz"]];
function renderMore() {
  if (!page) return '<div class="menu wide">' + PAGES.map(([id, ic, t, n]) => '<button data-act="page:' + id + '">' + icon(ic) + "<span><b>" + t + "</b>" + (n ? "<small>" + n + "</small>" : "") + "</span></button>").join("") + "</div>";
  return MORE[page]();
}
const time = (id, label, m, extra = "") => field(id, label, clock(m), "time", extra);
const MORE = {
  calc: () => { const v = finish(calc.start, calc.want, calc.pause), p = Math.max(calc.pause, needBreak(calc.want)), u = calc.fullDays ? partTimeVacation(calc.full, calc.fullDays, calc.part) : 0, h = job().weeklyTargetMinutes / 60; return card("Wann ist Feierabend?", grid(time("k1", "Beginn", calc.start, 'data-calc="start"') + field("k2", "Arbeitszeit (Std.)", hours(calc.want), "text", 'data-calc="want"')) + field("k3", "Pause (Min.)", calc.pause, "number", 'data-calc="pause"') + '<div class="result num">' + clock(v) + '</div><p class="muted">' + (p > calc.pause ? "Mit " + p + " Minuten Pause, so viel ist mindestens vorgeschrieben." : "Mit " + p + " Minuten Pause.") + "</p>")
    + card("Urlaub bei Teilzeit", grid(field("k4", "Urlaub Vollzeit (Tage)", input(calc.full), "number", 'data-calc="full"') + field("k5", "Vollzeit: Tage je Woche", input(calc.fullDays), "number", 'data-calc="fullDays"')) + field("k6", "Du arbeitest an … Tagen je Woche", input(calc.part), "number", 'data-calc="part"') + res("Dein Urlaub", days(Math.round(u * 10) / 10)) + res("Gesetzlich mindestens", days(legalMinimum(calc.part))))
    + card("Stundenlohn", field("k7", "Monatslohn brutto (€)", input(calc.pay), "number", 'data-calc="pay"') + res("Je Stunde bei " + input(h) + " Std. je Woche", h ? eur(calc.pay * 3 / 13 / h) : "–") + '<p class="small">Monatslohn × 3 ÷ 13 ÷ Wochenstunden.</p>'); },
  scan: () => (found ? card(found.length ? count(found.length, "Tag erkannt", "Tage erkannt") : "Nichts erkannt", found.length ? found.map((x, i) => '<label class="check"><input type="checkbox" data-found="' + i + '"' + (x.use ? " checked" : "") + ' /><span><b>' + esc(dayShort(x.day)) + '</b> <span class="num">' + clock(x.start) + "–" + clock(x.end) + "</span>" + '<br><span class="small">' + (x.dup ? "Überschneidet sich mit einem Eintrag" : x.pause + " Min. Pause") + "</span></span></label>").join("") + btn("takeFound", "Eintragen", "btn-primary btn-block") : '<p class="muted">Jede Zeile braucht ein Datum, einen Beginn und ein Ende, zum Beispiel: 12.10. 08:00 16:30 30</p>') + btn("noFound", "Neu beginnen", "btn-block") : card("Papier oder Tabelle übernehmen", '<p class="muted">Fotografiere deinen Stundenzettel oder füge den Text ein. Die App sucht Datum, Beginn, Ende und Pause heraus. Du prüfst alles, bevor es eingetragen wird.</p><div class="stack">' + btn("scan", icon("camera") + "Fotografieren", "btn-primary btn-block") + btn("paste", icon("edit") + "Text einfügen", "btn-block") + "</div>") + card("So klappt es", '<p class="muted">Eine Zeile je Tag:</p><p class="raw">12.10.  08:00  16:30  30\n13.10.  07:45  17:00  45</p>')),
  docs: () => { const l = of("documents").sort((a, b) => b.dateIso.localeCompare(a.dateIso)); return add("doc", "Unterlage hinzufügen") + card("", l.map((d) => line("doc:" + d.id, d.title, esc(DOCS[d.category] + " · " + date(fromIso(d.dateIso) ?? T())))).join("") || empty("Bewahre Dienstplan, Krankmeldung und Lohnzettel als Foto auf. Alles bleibt auf diesem Gerät.")); },
  jobs: () => add("job", "Weitere Arbeitsstelle") + state.profiles.map((p) => card("", line("job:" + p.id, p.name, esc([p.employer, input(p.weeklyTargetMinutes / 60) + " Std. je Woche", WD.filter((_, i) => p.workDaysMask & (1 << i)).join(" ")].filter(Boolean).join(" · ")), p.id === job().id ? badge("Ausgewählt", "good") : "") + (p.id !== job().id ? btn("useJob:" + p.id, "Hierhin wechseln", "btn-block") : ""))).join(""),
  data: () => card("Verschlüsselte Sicherung", '<p class="muted">Ohne Passwort lässt sich die Datei nicht öffnen. Fotos sind nicht enthalten.</p>' + field("bkpw", "Passwort (mindestens 6 Zeichen)", "", "password", 'autocomplete="off"') + '<div class="row-wrap">' + btn("backup", "Sichern", "btn-primary") + fileBtn("bkimp", "Wiederherstellen", ".zlbak,application/octet-stream") + "</div>") + card("Offene Sicherung (JSON)", '<p class="muted">Alle Einträge in lesbarer Form. Passt auch zur Android-App.</p><div class="row-wrap">' + btn("json", "Exportieren") + fileBtn("jsonimp", "Einlesen", ".json,application/json") + "</div>") + exports(),
  trash: () => { const l = Object.keys(TRASHABLE).flatMap((k) => state[k].filter((x) => x.isDeleted).map((x) => [k, x])).sort((a, b) => (b[1].deletedAt || 0) - (a[1].deletedAt || 0)); return card("", l.map(([k, x]) => '<div class="list-item"><div><b>' + esc(k === "timeEntries" ? dayShort(fromIso(x.dateIso)) + " " + legend(x) : k === "absences" ? ABSENCES[x.type].label + ", " + dayShort(fromIso(x.startDateIso)) : x.title) + '</b><div class="small">' + TRASHABLE[k] + '</div></div><div class="row-wrap">' + btn("restore:" + k + ":" + x.id, "Zurückholen", "btn-sm") + btn("purge:" + k + ":" + x.id, icon("trash"), "btn-sm btn-danger", 'aria-label="Endgültig löschen"') + "</div></div>").join("") || empty("Der Papierkorb ist leer.")); },
  settings: () => { const s = state.settings; return card("Aussehen", '<div class="swatches">' + Object.entries(THEMES).map(([k, w]) => '<button class="swatch' + (s.theme === k ? " on" : "") + '" data-act="theme:' + k + '" style="background:' + w[1] + '" aria-label="' + w[0] + '" aria-pressed="' + (s.theme === k) + '"></button>').join("") + "</div>" + sw("darkMode", "Dunkel", s.darkMode) + sw("highContrast", "Hoher Kontrast", s.highContrast) + sw("reducedMotion", "Weniger Bewegung", s.reducedMotion))
    + card("Erinnerungen", sw("remindBreak", "Pause nach 5:45 Stunden", s.remindBreak) + sw("remindEnd", "Wenn das Soll erreicht ist", s.remindEnd) + sw("remindShift", "Vor geplanten Diensten", s.remindShift) + (s.remindShift ? select("lead", "Wie lange vorher?", [[30, "30 Minuten"], [60, "1 Stunde"], [120, "2 Stunden"], [720, "12 Stunden"]], s.shiftLead) : "") + sw("remindStart", "Ans Einstempeln denken", s.remindStart, "An Arbeitstagen") + (s.remindStart ? time("startat", "Uhrzeit", s.startMinute) : ""))
    + card("App-Sperre", s.pinHash ? (biometry ? sw("biometricsEnabled", biometry + " verwenden", s.biometricsEnabled) : "") + btn("lockOff", "Sperre ausschalten", "btn-block") : field("newpin", "PIN mit 4 bis 8 Ziffern", "", "password", 'inputmode="numeric" maxlength="8" autocomplete="off"') + btn("lockOn", "Sperre einschalten", "btn-block"))
    + card("Datenschutz und Hilfe", '<p class="muted">ZeitLotse erhebt keine Daten. Alles bleibt auf diesem Gerät.</p><div class="row-wrap"><a class="btn" href="' + WEB + 'privacy.html" target="_blank">Datenschutzerklärung</a><a class="btn" href="' + WEB + 'support.html" target="_blank">Hilfe und Kontakt</a></div><p class="small">ZeitLotse ' + VERSION + ". Hinweise zu Pausen, Ruhezeiten und Zuschlägen dienen der Orientierung. Dein Tarif- oder Arbeitsvertrag kann abweichen.</p>")
    + card("Alles löschen", '<p class="muted">Setzt die App auf den Anfang zurück.</p>' + btn("reset", "Alle Daten zurücksetzen", "btn-danger btn-block")); },
};

// ---------- Formulare ----------
/** Vorhandener Eintrag, der sich mit dem neuen überschneidet (auch über Mitternacht). */
function clash(v, own) { const at = (e) => { const s = fromIso(e.dateIso) * 1440 + e.startMinuteOfDay; return [s, s + gross(e)]; }, [a, b] = at(v); return of("timeEntries").find((e) => { if (e.id === own) return false; const [x, y] = at(e); return a < y && x < b; }); }
function saveEntry(e, v) { const night = surcharges([{ ...v }], ctx()).night, o = { ...v, isNightShift: night >= 120, updatedAt: Date.now() }; if (e) Object.assign(e, o); else create("timeEntries", o); }
function entryForm(e, pre = {}, hint = "", fromTimer = false) {
  const c = ctx(), d0 = pre.dateIso ? fromIso(pre.dateIso) : T(), last = [...c.entries].sort((a, b) => b.dateIso.localeCompare(a.dateIso)), like = last.find((x) => weekday(fromIso(x.dateIso)) === weekday(d0)) || last[0], x = e || { dateIso: iso(d0), startMinuteOfDay: like?.startMinuteOfDay ?? 480, endMinuteOfDay: like?.endMinuteOfDay ?? (480 + (dailyTarget(c.p) || 480) + c.p.defaultBreakMinutes) % 1440, breakMinutes: like?.breakMinutes ?? c.p.defaultBreakMinutes, workPlace: like?.workPlace || state.settings.place, projectTag: "", note: "", ...pre }, tags = [...new Set(c.entries.map((y) => y.projectTag).filter(Boolean))];
  form(e ? "Arbeitszeit ändern" : "Arbeitszeit eintragen", (hint ? '<p class="warn">' + esc(hint) + "</p>" : "") + field("ed", "Tag", x.dateIso, "date") + grid(time("ea", "Beginn", x.startMinuteOfDay) + time("ez", "Ende", x.endMinuteOfDay)) + '<p class="small num" id="esum"></p>' + field("ep", "Pause (Min.)", x.breakMinutes, "number") + '<div class="row-wrap quickp">' + [0, 15, 30, 45, 60].map((n) => btn("setBreak:" + n, String(n), "btn-sm")).join("") + "</div>" + select("eo", "Wo?", PLACES, x.workPlace) + field("et", "Projekt oder Aufgabe", x.projectTag, "text", 'list="tags"') + '<datalist id="tags">' + tags.map((t) => '<option value="' + esc(t) + '">').join("") + "</datalist>" + field("en", "Notiz", x.note, "textarea"), () => {
    const v = readEntry(); if (typeof v === "string") return need(v); const hit = clash(v, e?.id); if (hit) return need("Überschneidet sich mit " + dayShort(fromIso(hit.dateIso)) + " " + legend(hit) + ".");
    if (fromTimer) state.settings.timer = null; saveEntry(e, { ...v, shiftCategory: x.shiftCategory || "DAY" }); changed(hours(net(v)) + " Stunden gespeichert.", true);
  }, e ? remove("timeEntries", e.id) : ""); showSum();
}
function readEntry() { const d = fromIso(val("ed")), a = parseClock(val("ea")), b = parseClock(val("ez")), p = Math.round(num(val("ep"), 0)); if (d == null) return "Wähle einen Tag."; if (d > T()) return "Der Tag liegt in der Zukunft. Plane ihn unter „Dienste“."; if (a == null || b == null) return "Trage Beginn und Ende ein."; const v = { dateIso: iso(d), startMinuteOfDay: a, endMinuteOfDay: b, breakMinutes: p, workPlace: val("eo"), projectTag: val("et"), note: val("en") }; if (!gross(v)) return "Beginn und Ende sind gleich."; if (p < 0 || p >= gross(v)) return "Die Pause ist länger als die Arbeitszeit."; return v; }
function showSum() { const e = document.getElementById("esum"); if (!e) return; const v = readEntry(); if (typeof v === "string") { e.textContent = v; e.className = "small warn"; return; } const n = net(v), k = needBreak(n) - v.breakMinutes; e.textContent = hours(n) + " Stunden" + (v.endMinuteOfDay < v.startMinuteOfDay ? ", Ende am nächsten Tag" : "") + (k > 0 ? ". Vorgeschrieben sind " + needBreak(n) + " Min. Pause." : ""); e.className = "small num" + (k > 0 ? " warn" : ""); }
function absenceForm(a, day, to, type) {
  const x = a || { type: type || "VACATION", startDateIso: iso(day ?? T()), endDateIso: iso(to ?? day ?? T()), note: "" };
  form(a ? "Abwesenheit ändern" : "Urlaub oder Abwesenheit", select("at", "Was?", Object.entries(ABSENCES).map(([k, v]) => [k, v.label]), x.type) + grid(field("af", "Erster Tag", x.startDateIso, "date") + field("ab", "Letzter Tag", x.endDateIso, "date")) + '<p class="small" id="asum"></p>' + field("an", "Notiz", x.note), () => {
    const f = fromIso(val("af")), t = fromIso(val("ab")); if (f == null || t == null) return need("Wähle beide Tage."); if (t < f) return need("Der letzte Tag liegt vor dem ersten."); if (t - f > 730) return need("Der Zeitraum ist zu lang."); const v = { type: val("at"), startDateIso: iso(f), endDateIso: iso(t), note: val("an") }, hit = of("absences").find((y) => y.id !== a?.id && y.startDateIso <= v.endDateIso && y.endDateIso >= v.startDateIso); if (hit) return need("In dieser Zeit steht schon: " + ABSENCES[hit.type].label + ".");
    v.workingDaysCount = absenceDays(v, ctx()); if (a) Object.assign(a, v); else create("absences", v); year = yearOf(f); changed(ABSENCES[v.type].label + " eingetragen, " + days(v.workingDaysCount) + ".", true);
  }, a ? remove("absences", a.id) : ""); absSum();
}
function absSum() { const e = document.getElementById("asum"), f = fromIso(val("af")), t = fromIso(val("ab")), k = val("at"); if (!e) return; if (f == null || t == null || t < f) { e.textContent = ""; return; } const c = ctx(), n = absenceDays({ type: k, startDateIso: iso(f), endDateIso: iso(t) }, c), own = yearOf(f); e.textContent = days(n) + (ABSENCES[k].weight ? " Urlaub. Danach bleiben für " + own + ": " + days(vacation({ ...c, absences: [...c.absences.filter((a) => !(a.startDateIso <= iso(t) && a.endDateIso >= iso(f))), { type: k, startDateIso: iso(f), endDateIso: iso(t) }] }, own, T()).left) + "." : k === "FLEX_DAY" ? ". Dein Stundenkonto sinkt um " + hours(n * dailyTarget(c.p)) + "." : ", kostet keinen Urlaub."); }
function templateForm(t) {
  const x = t || { name: "", shortCode: "", startMinuteOfDay: 480, endMinuteOfDay: 990, breakMinutes: 30, colorHex: COLORS[state.shiftTemplates.length % COLORS.length], category: "DAY", workPlace: "OFFICE" };
  form(t ? "Dienst ändern" : "Neuer Dienst", grid(field("tn", "Name", x.name, "text", 'placeholder="z. B. Zwischendienst"') + field("tk", "Kürzel", x.shortCode, "text", 'maxlength="3"')) + grid(time("ta", "Beginn", x.startMinuteOfDay) + time("tz", "Ende", x.endMinuteOfDay)) + grid(field("tp", "Pause (Min.)", x.breakMinutes, "number") + select("tc", "Art", SHIFTS, x.category)) + '<p class="small">Farbe</p><div class="swatches">' + COLORS.map((c) => '<label class="swatch" style="background:' + hex(c) + '"><input type="radio" name="tf" value="' + c + '"' + (c === x.colorHex ? " checked" : "") + ' aria-label="Farbe ' + (COLORS.indexOf(c) + 1) + '" /></label>').join("") + "</div>", () => {
    const a = parseClock(val("ta")), b = parseClock(val("tz")), p = Math.round(num(val("tp"))); if (!val("tn")) return need("Gib dem Dienst einen Namen."); if (a == null || b == null || a === b) return need("Prüfe Beginn und Ende."); if (p < 0 || p >= gross({ startMinuteOfDay: a, endMinuteOfDay: b })) return need("Prüfe die Pause.");
    const o = { name: val("tn"), shortCode: val("tk") || val("tn").slice(0, 1).toUpperCase(), startMinuteOfDay: a, endMinuteOfDay: b, breakMinutes: p, category: val("tc"), colorHex: Number(document.querySelector("[name=tf]:checked")?.value || x.colorHex) };
    if (t) { Object.assign(t, o); for (const s of state.plannedShifts) if (s.templateId === t.id && s.dateIso >= iso(T())) Object.assign(s, copyShift(t)); } else make(state, "shiftTemplates", { ...o, profileId: job().id, sortOrder: state.shiftTemplates.length }); changed("Dienst gespeichert.", true);
  }, t ? btn("dropTemplate:" + t.id, icon("trash"), "btn-danger", 'aria-label="Dienst löschen"') : "");
}
const copyShift = (t) => ({ templateId: t.id, title: t.name, shortCode: t.shortCode, category: t.category, startMinuteOfDay: t.startMinuteOfDay, endMinuteOfDay: t.endMinuteOfDay, breakMinutes: t.breakMinutes, workPlace: t.workPlace, colorHex: t.colorHex });
const setShift = (d, t) => { const s = iso(d), id = job().id; state.plannedShifts = state.plannedShifts.filter((x) => !(x.profileId === id && x.dateIso === s)); if (t) make(state, "plannedShifts", { ...copyShift(t), profileId: id, dateIso: s }); };
const dayPick = (id, mask) => '<div class="wdays" id="' + id + '">' + WD.map((w, i) => '<label><input type="checkbox" value="' + i + '"' + (mask & (1 << i) ? " checked" : "") + " /><span>" + w + "</span></label>").join("") + "</div>";
const readMask = (id) => [...document.querySelectorAll("#" + id + " input:checked")].reduce((a, e) => a | (1 << Number(e.value)), 0);
function jobForm(p) {
  const x = p || { ...job(), id: 0, name: "", employer: "", initialOvertimeMinutes: 0, carryoverVacationDays: 0, hourlyGrossRateCents: 0 };
  form(p ? "Arbeitsstelle" : "Weitere Arbeitsstelle", grid(field("jn", "Name", x.name, "text", 'placeholder="z. B. Nebenjob"') + field("je", "Arbeitgeber", x.employer)) + '<p class="small">Arbeitstage</p>' + dayPick("jd", x.workDaysMask) + grid(field("jw", "Stunden je Woche", input(x.weeklyTargetMinutes / 60), "number") + field("jb", "Übliche Pause (Min.)", x.defaultBreakMinutes, "number")) + select("js", "Bundesland", STATES, x.stateCode) + grid(field("jv", "Urlaubstage im Jahr", input(x.vacationDaysPerYear), "number") + field("jc", "Rest aus dem Vorjahr", input(x.carryoverVacationDays), "number")) + field("jo", "Überstunden zu Beginn, z. B. 12:30 oder -3:00", hours(x.initialOvertimeMinutes).replace("−", "-")) + lib("Lohn und Zuschläge", "Freiwillig", field("jr", "Stundenlohn brutto (€)", x.hourlyGrossRateCents ? input(x.hourlyGrossRateCents / 100) : "", "number") + '<div class="field-grid three">' + field("j1", "Nacht (%)", x.nightSurchargePercent, "number") + field("j2", "Sonntag (%)", x.sundaySurchargePercent, "number") + field("j3", "Feiertag (%)", x.holidaySurchargePercent, "number") + "</div>"), () => {
    const w = parseHours(val("jw")), o = parseHours(val("jo") || "0"), m = readMask("jd"), pc = (i) => Math.max(0, Math.min(300, Math.round(num(val(i))))); if (!val("jn")) return need("Gib der Stelle einen Namen."); if (!m) return need("Wähle mindestens einen Arbeitstag."); if (w == null || w < 0 || w > 4800) return need("Prüfe die Wochenstunden."); if (o == null) return need("Schreib die Überstunden so: 12:30.");
    const v = { name: val("jn"), employer: val("je"), workDaysMask: m, weeklyTargetMinutes: w, defaultBreakMinutes: Math.max(0, Math.min(240, Math.round(num(val("jb"))))), stateCode: val("js"), vacationDaysPerYear: Math.max(0, Math.min(366, num(val("jv")))), carryoverVacationDays: Math.max(0, num(val("jc"))), initialOvertimeMinutes: o, hourlyGrossRateCents: Math.max(0, Math.round(num(val("jr")) * 100)), nightSurchargePercent: pc("j1"), sundaySurchargePercent: pc("j2"), holidaySurchargePercent: pc("j3") };
    if (p) Object.assign(p, v); else state.settings.profileId = make(state, "profiles", { ...v, createdAt: Date.now() }).id; changed("Gespeichert.", true);
  }, p && state.profiles.length > 1 ? btn("dropJob:" + p.id, icon("trash"), "btn-danger", 'aria-label="Arbeitsstelle löschen"') : "");
}
function patternForm(keep) {
  const t = templates(), from = keep ? val("mf") : iso(monday(T()) + 7), wk = keep ? val("mw") : 4;
  form("Schichtfolge", '<p class="muted">Tippe die Dienste in der richtigen Reihenfolge an, freie Tage auch. Die Folge wiederholt sich.</p><div class="seqbox">' + (seq.map((id) => (id ? code(t.find((x) => x.id === id)) : '<span class="code ghosted">–</span>')).join("") || '<span class="small">Noch leer</span>') + '</div><div class="row-wrap">' + t.map((x) => btn("seq:" + x.id, code(x) + esc(x.name), "btn-sm")).join("") + btn("seq:0", "Frei", "btn-sm") + btn("seqBack", "Letzten löschen", "btn-sm") + "</div>" + grid(field("mf", "Ab wann?", from, "date") + select("mw", "Wie lange?", [[2, "2 Wochen"], [4, "4 Wochen"], [8, "8 Wochen"], [12, "12 Wochen"], [26, "26 Wochen"]], wk)) + '<p class="small">Schon geplante Dienste in dieser Zeit werden ersetzt.</p>', () => {
    const f = fromIso(val("mf")); if (!seq.some(Boolean)) return need("Tippe zuerst eine Folge an."); if (f == null) return need("Wähle den ersten Tag."); const p = pattern(seq, f, Number(val("mw"))), by = new Map(t.map((x) => [x.id, x])); for (const [d, id] of p) setShift(d, by.get(id)); month = monthStart(f); seq = []; changed(count(p.filter((x) => x[1]).length, "Dienst", "Dienste") + " eingetragen.", true);
  }, "", "Eintragen");
}
function takeText(text) { const c = ctx(); found = readSheet(text, T(), c.p.defaultBreakMinutes).filter((x) => x.day <= T()).map((x) => { const dup = Boolean(clash({ dateIso: iso(x.day), startMinuteOfDay: x.start, endMinuteOfDay: x.end })); return { ...x, dup, use: !dup }; }); tab = 4; page = "scan"; render(); }

async function importText(read) {
  try {
    const p = readPayload(await read());
    openModal("<h3>Sicherung einlesen?</h3><p>Sie enthält " + count(p.timeEntries.filter((x) => !x.isDeleted).length, "Arbeitszeit", "Arbeitszeiten") + ", " + count(p.absences.filter((x) => !x.isDeleted).length, "Abwesenheit", "Abwesenheiten") + " und " + count(p.plannedShifts.length, "geplanten Dienst", "geplante Dienste") + '. Alles auf diesem Gerät wird ersetzt.</p><div class="row">' + btn("close", "Abbrechen") + '<button class="btn btn-primary" id="impok">Ersetzen</button></div>');
    document.getElementById("impok").onclick = () => { for (const k of LISTS) state[k] = p[k]; if (!state.shiftTemplates.length) addTemplates(state); Object.assign(state.settings, { profileId: p.profiles[0].id, onboardingDone: true, timer: null }); setup = null; closeModal(); changed("Sicherung eingelesen.", true); };
  } catch (e) { toast(/ZeitLotse/.test(e?.message || "") ? e.message : "Die Datei lässt sich nicht lesen. Stimmt das Passwort?"); }
}
async function resetAll() {
  try { const p = await Cap.LocalNotifications?.getPending(); if (p?.notifications?.length) await Cap.LocalNotifications.cancel({ notifications: p.notifications.map((n) => ({ id: n.id })) }); } catch {}
  try { await Native?.setPrivacy?.({ on: false }); } catch {}
  try { await Cap.Filesystem?.rmdir({ path: "fotos", directory: "DATA", recursive: true }); } catch {}
  clearState(); location.reload();
}

// ---------- Aktionen ----------
const opt = (k, id) => (id ? byId(k, id) : null), step = (d, n) => addMonths(d, Number(n));
const A = {
  close: closeModal, page: (p) => { page = p; render(); }, back: () => { page = ""; found = null; render(); }, day: daySheet, gaps: () => openModal("<h3>Tage ohne Eintrag</h3>" + gaps(ctx(), T()).map((d) => '<div class="list-item"><div><b>' + esc(dayLong(d)) + "</b></div>" + btn("entry::" + d, "Eintragen", "btn-sm") + btn("absence::" + d, "Frei", "btn-sm") + "</div>").join("") + closeBtn()),
  in: () => punchIn(state.settings.place), out: punchOut, hold: punchHold, place: (k) => { state.settings.place = k; if (state.settings.timer) state.settings.timer.place = k; changed(); },
  week: (n) => { week = (week ?? monday(T())) + 7 * Number(n); if (week === monday(T())) week = null; render(); }, month: (n) => { month = Math.min(step(month, n), monthStart(T())); render(); }, monthAny: (n) => { month = step(month, n); render(); }, yearM: (n) => { month = Math.min(step(month, 12 * Number(n)), monthStart(T())); render(); }, year: (n) => { year = Math.min(yearOf(T()) + 1, year + Number(n)); render(); }, span: (k) => { span = k; render(); }, toMonth: (m) => { month = Number(m); sub.month = 0; render(); },
  entry: (id, d) => entryForm(opt("timeEntries", id), d ? { dateIso: iso(Number(d)) } : {}), setBreak: (n) => { document.getElementById("ep").value = n; showSum(); }, absence: (id, d) => absenceForm(opt("absences", id), d ? Number(d) : null), bridge: (a, b) => absenceForm(null, Number(a), Number(b)),
  brush: (id) => { brush = brush === Number(id) ? null : Number(id); render(); },
  cell: (d) => { d = Number(d); if (brush == null) return daySheet(d); const t = brush ? byId("shiftTemplates", brush) : null, have = shiftOn(d)[0]; if (!t && !have) return; setShift(d, t && have?.templateId === t.id ? null : t); changed(dayShort(d) + ": " + (t && have?.templateId !== t.id ? t.name : "Dienst entfernt") + ".", true); },
  plan: (d) => openModal("<h3>Dienst am " + esc(dayLong(Number(d))) + "</h3>" + templates().map((t) => line("setShift:" + d + ":" + t.id, t.name, esc(legend(t)), code(t))).join("") + closeBtn()), setShift: (d, id) => { setShift(Number(d), byId("shiftTemplates", id)); closeModal(); changed("Dienst geplant.", true); },
  shift: (id) => { const s = byId("plannedShifts", id); form(s.title, field("sd", "Tag", s.dateIso, "date") + grid(time("sa", "Beginn", s.startMinuteOfDay) + time("sz", "Ende", s.endMinuteOfDay)) + field("sp", "Pause (Min.)", s.breakMinutes, "number") + field("sn", "Notiz", s.note, "text", 'placeholder="z. B. Tausch mit Kim"'), () => { const d = fromIso(val("sd")), a = parseClock(val("sa")), b = parseClock(val("sz")); if (d == null || a == null || b == null || a === b) return need("Prüfe Tag, Beginn und Ende."); const v = { dateIso: iso(d), startMinuteOfDay: a, endMinuteOfDay: b, breakMinutes: Math.max(0, Math.round(num(val("sp")))), note: val("sn") }; if (v.breakMinutes >= gross(v)) return need("Prüfe die Pause."); Object.assign(s, v); changed("Dienst gespeichert.", true); }, btn("dropShift:" + s.id, icon("trash"), "btn-danger", 'aria-label="Dienst löschen"')); },
  dropShift: (id) => { state.plannedShifts = state.plannedShifts.filter((x) => x.id !== Number(id)); closeModal(); changed("Dienst entfernt.", true); },
  book: (id) => { const s = byId("plannedShifts", id); if (clash(s)) return toast("Um diese Zeit gibt es schon einen Eintrag."); bookShift(s); closeModal(); changed(s.title + " eingetragen.", true); },
  bookAll: () => { const c = ctx(), l = c.shifts.filter((s) => fromIso(s.dateIso) * 1440 + s.startMinuteOfDay + gross(s) <= T() * 1440 + localMin(Date.now()) && !entriesOn(fromIso(s.dateIso), c).length && !absenceOn(fromIso(s.dateIso), c)); if (!l.length) return toast("Alle vergangenen Dienste sind schon eingetragen."); openModal("<h3>" + count(l.length, "Dienst", "Dienste") + " eintragen?</h3><p>Die geplanten Zeiten werden als Arbeitszeit übernommen. Tage mit Eintrag bleiben, wie sie sind.</p>" + '<div class="row">' + btn("close", "Abbrechen") + btn("bookNow", "Eintragen", "btn-primary") + "</div>"); A.bookNow = () => { let n = 0; for (const s of l) if (!clash(s)) { bookShift(s); n++; } closeModal(); changed(count(n, "Dienst", "Dienste") + " eingetragen.", true); }; },
  pattern: () => { seq = []; patternForm(); }, seq: (id) => { if (seq.length < 56) seq.push(Number(id)); patternForm(true); }, seqBack: () => { seq.pop(); patternForm(true); }, ics: () => { const c = ctx(), t = iso(T()), s = c.shifts.filter((x) => x.dateIso >= t), a = c.absences.filter((x) => x.endDateIso >= t && ABSENCES[x.type].weight); if (!s.length && !a.length) return toast("Es ist noch nichts geplant."); shareFile("ZeitLotse-Dienste.ics", ics(s, a), "Dienstplan"); },
  template: (id) => templateForm(opt("shiftTemplates", id)), dropTemplate: (id) => { state.shiftTemplates = state.shiftTemplates.filter((x) => x.id !== Number(id)); if (brush === Number(id)) brush = null; closeModal(); changed("Dienst gelöscht. Geplante Tage bleiben.", true); },
  job: (id) => jobForm(opt("profiles", id)), useJob: (id) => { state.settings.profileId = Number(id); brush = null; changed("Gewechselt zu " + job().name + "."); }, dropJob: (id) => { const p = byId("profiles", id); openModal("<h3>„" + esc(p.name) + "“ löschen?</h3><p>Alle Arbeitszeiten, Dienste und Abwesenheiten dazu werden mitgelöscht.</p>" + '<div class="row">' + btn("close", "Abbrechen") + btn("dropJobNow:" + p.id, "Löschen", "btn-danger") + "</div>"); }, dropJobNow: (id) => { id = Number(id); if (state.settings.profileId === id) state.settings.timer = null; for (const k of LISTS) state[k] = state[k].filter((x) => (k === "profiles" ? x.id : x.profileId) !== id); state.settings.profileId = state.profiles[0].id; closeModal(); changed("Gelöscht.", true); },
  jobs: () => openModal("<h3>Arbeitsstelle wechseln</h3>" + state.profiles.map((p) => line("switchJob:" + p.id, p.name, esc(p.employer), p.id === job().id ? icon("check") : "")).join("") + closeBtn()), switchJob: (id) => { if (state.settings.timer && Number(id) !== job().id) return toast("Stempel dich zuerst aus."); closeModal(); A.useJob(id); },
  del: (k, id) => { Object.assign(byId(k, id), { isDeleted: true, deletedAt: Date.now() }); closeModal(); changed("Gelöscht. Liegt im Papierkorb.", true); }, restore: (k, id) => { const x = byId(k, id); if (k === "timeEntries" && clash(x)) return toast("Um diese Zeit gibt es schon einen Eintrag."); Object.assign(x, { isDeleted: false, deletedAt: null }); changed("Zurückgeholt.", true); }, purge: (k, id) => { state[k] = state[k].filter((x) => x.id !== Number(id)); changed("Endgültig gelöscht.", true); },
  scan: async () => { try { const shot = await Native?.scanDocument?.(); if (!shot) return A.paste(); if (!shot.pages?.length) return; toast("Text wird gelesen …"); const texts = []; for (const p of shot.pages) texts.push((await Native.recognize({ data: p }))?.text || ""); takeText(joinRows(texts.join("\n"))); } catch (e) { if (/cancel/i.test(String(e?.message))) return; if (/unavailable/.test(String(e?.message))) return A.paste(); toast("Der Scan hat nicht geklappt. Erlaube die Kamera in den iOS-Einstellungen."); } },
  paste: () => form("Text einfügen", '<p class="muted">Eine Zeile je Tag mit Datum, Beginn, Ende und Pause.</p>' + field("rt", "Text", "", "textarea", 'style="min-height:170px"'), () => { const t = val("rt"); if (!t) return need("Füge zuerst Text ein."); setTimeout(() => takeText(t)); }, "", "Auslesen"),
  noFound: () => { found = null; render(); }, takeFound: () => { const l = found.filter((x) => x.use); if (!l.length) return toast("Wähle mindestens einen Tag."); let n = 0; for (const x of l) { const v = { dateIso: iso(x.day), startMinuteOfDay: x.start, endMinuteOfDay: x.end, breakMinutes: x.pause, workPlace: state.settings.place }; if (!clash(v)) { saveEntry(null, v); n++; } } found = null; month = monthStart(l[0].day); tab = 1; page = ""; sub.month = 0; changed(count(n, "Tag", "Tage") + " eingetragen.", true); },
  doc: (id) => { const d = opt("documents", id), x = d || { title: "", category: "SHIFT_PLAN", dateIso: iso(T()), note: "", filePath: "" }; form(d ? "Unterlage" : "Neue Unterlage", field("ut", "Titel", x.title, "text", 'placeholder="z. B. Dienstplan November"') + grid(select("ua", "Art", DOCS, x.category) + field("ud", "Datum", x.dateIso, "date")) + field("un", "Notiz", x.note, "textarea") + photoField(x.filePath), () => { const day = fromIso(val("ud")); if (day == null) return need("Wähle ein Datum."); const v = { title: val("ut") || DOCS[val("ua")], category: val("ua"), dateIso: iso(day), note: val("un"), filePath: photo || "" }; if (d) Object.assign(d, v); else create("documents", v); changed("Unterlage gespeichert.", true); }, d ? remove("documents", d.id) : ""); showPhotos(); },
  pdf: () => {
    const c = ctx(), m = month ?? monthStart(T()), end = monthEnd(m), rows = [], r = range(m, end, c), L = ledger(c, T()).rows.find((x) => x.month === m); for (let d = m; d <= end; d++) { const l = entriesOn(d, c), a = absenceOn(d, c), h = holiday(d, c); if (l.length) for (const e of l) { rows.push(["row", dayShort(d) + "   " + clock(e.startMinuteOfDay) + " – " + clock(e.endMinuteOfDay) + "   Pause " + e.breakMinutes + " Min.", hours(net(e))]); const n = [PLACES[e.workPlace], e.projectTag, e.note].filter(Boolean).join(", "); if (n) rows.push(["small", n]); } else if (a && isWorkday(d, c)) rows.push(["row", dayShort(d) + "   " + ABSENCES[a.type].label, ""]); else if (h && weekday(d) < 5) rows.push(["row", dayShort(d) + "   " + h, ""]); }
    if (!rows.length) return toast("In diesem Monat gibt es keine Einträge."); shareFile("Stundenzettel-" + iso(m).slice(0, 7) + ".pdf", makePdf([["h1", "Stundenzettel " + monthName(m)], ["p", [c.p.name, c.p.employer].filter(Boolean).join(", ")], ["line"], ...rows, ["line"], ["row", "Gearbeitet an " + count(r.worked, "Tag", "Tagen"), hours(r.actual), true], ...(L ? [["row", "Soll", hours(L.target)], ["row", "Unterschied", hours(L.delta, true)]] : []), ["sign", "Datum, Unterschrift", "Datum, Unterschrift Arbeitgeber"]], "ZeitLotse, " + date(T())), "Stundenzettel " + monthName(m));
  },
  csv: () => { const m = month ?? monthStart(T()); shareFile("Stundenzettel-" + iso(m).slice(0, 7) + ".csv", "\uFEFF" + sheetCsv(ctx(), m, monthEnd(m)), "Stundenzettel"); }, json: () => shareFile("ZeitLotse-Daten.json", JSON.stringify(payload(state), null, 2), "ZeitLotse-Daten"),
  backup: async () => { const pw = val("bkpw"); if (pw.length < 6) return toast("Das Passwort braucht mindestens 6 Zeichen."); let b; try { b = await encrypt(payload(state), pw); } catch { return toast("Die Sicherung hat nicht geklappt."); } await shareFile("ZeitLotse.zlbak", b, "ZeitLotse-Sicherung"); },
  pick: (k) => { setup = { kind: k, mask: 31, h: k === "part" ? "20" : "40", st: "NW", v: k === "part" ? "30" : "30", o: "" }; haptic(); render(); }, unpick: () => { setup = null; render(); },
  begin: () => { readSetup(); const c = setup, w = parseHours(c.h), o = parseHours(c.o || "0"); if (!c.mask) return toast("Wähle mindestens einen Arbeitstag."); if (w == null || w <= 0 || w > 4800) return toast("Prüfe die Wochenstunden."); if (o == null) return toast("Schreib die Überstunden so: 12:30."); const s = emptyState(); s.settings = { ...state.settings, onboardingDone: true }; s.settings.profileId = make(s, "profiles", { workDaysMask: c.mask, weeklyTargetMinutes: w, stateCode: c.st, vacationDaysPerYear: Math.max(0, num(c.v)), initialOvertimeMinutes: o, createdAt: Date.now() }).id; addTemplates(s); state = s; setup = null; tab = c.kind === "shift" ? 2 : 0; if (c.kind === "shift") brush = s.shiftTemplates[0].id; haptic(); changed(); },
  example: () => { state = exampleState(state.settings); tab = 0; changed("Beispiel angelegt. Unter „Einstellungen“ kannst du alles zurücksetzen."); },
  theme: (k) => { state.settings.theme = k; changed(); },
  lockOn: () => { const pin = val("newpin"); if (!/^\d{4,8}$/.test(pin)) return toast("Die PIN braucht 4 bis 8 Ziffern."); state.settings.pinHash = hashPin(pin); try { Native?.setPrivacy?.({ on: true }); } catch {} changed("App-Sperre ist an."); },
  lockOff: () => { Object.assign(state.settings, { pinHash: null, biometricsEnabled: false }); try { Native?.setPrivacy?.({ on: false }); } catch {} changed("App-Sperre ist aus."); },
  reset: () => openModal('<h3>Alle Daten zurücksetzen?</h3><p>Alle Einträge, Fotos und Einstellungen auf diesem Gerät werden gelöscht. Das lässt sich nicht rückgängig machen. Sichere deine Daten vorher unter „Daten sichern“.</p><div class="row">' + btn("close", "Abbrechen") + btn("resetNow", "Alles löschen", "btn-danger") + "</div>"), resetNow: resetAll,
};
const bookShift = (s) => { saveEntry(null, { dateIso: s.dateIso, startMinuteOfDay: s.startMinuteOfDay, endMinuteOfDay: s.endMinuteOfDay, breakMinutes: s.breakMinutes, workPlace: s.workPlace, shiftCategory: s.category, note: s.note }); s.isBookedToTimesheet = true; };
/** Texterkennung liefert Tabellenspalten oft einzeln: Zeiten ohne Datum gehören zur letzten Zeile mit Datum. */
function joinRows(t) { const out = []; for (const l of t.split("\n")) if (/\d{1,2}\.\s?\d{1,2}\./.test(l) || !out.length) out.push(l); else if (/^[\s\d:.–-]+(min\.?)?$/i.test(l)) out[out.length - 1] += " " + l; else out.push(l); return out.join("\n"); }

document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-tab],[data-sub],[data-act]");
  if (!t) return;
  if (t.dataset.tab) { tab = Number(t.dataset.tab); page = ""; found = null; if (tab !== 2) brush = null; if (tab !== 2 && month > monthStart(T())) month = null; haptic(); return render(); }
  if (t.dataset.sub) { const [k, i] = t.dataset.sub.split(":"); sub[k] = Number(i); return render(); }
  const [n, ...a] = t.dataset.act.split(":"); A[n]?.(...a);
});
document.addEventListener("change", async (e) => {
  const t = e.target, d = t.dataset;
  if (d.calc) { const k = d.calc, v = k === "start" ? parseClock(t.value) : k === "want" ? parseHours(t.value) : num(t.value.replace(/\.(?=\d{3}(\D|$))/g, ""), NaN); calc[k] = Number.isFinite(v) && v !== null && v >= 0 ? v : calcDef[k]; render(); }
  else if (d.set) { state.settings[d.set] = t.checked; if (REMIND.includes(d.set) && t.checked) { saveState(state); if (!(await remind(true))) { state.settings[d.set] = false; toast("Erlaube Mitteilungen in den iOS-Einstellungen."); } } changed(); }
  else if (d.found) found[Number(d.found)].use = t.checked;
  else if (t.id === "state") { job().stateCode = t.value; changed("Bundesland geändert.", true); }
  else if (t.id === "lead") { state.settings.shiftLead = Number(t.value); changed(); }
  else if (t.id === "startat") { state.settings.startMinute = parseClock(t.value) ?? 480; changed(); }
  else if (/^a[tfb]$/.test(t.id)) { if (t.id === "af" && val("ab") < val("af")) document.getElementById("ab").value = val("af"); absSum(); }
  else if (/^e[dazp]$/.test(t.id)) showSum();
  else if (t.id === "pfile" && t.files[0]) { const f = t.files[0]; t.value = ""; try { photo = await storePhoto(await shrink(f)); document.getElementById("pshow").dataset.path = photo; showPhotos(); } catch { toast("Das Bild lässt sich nicht öffnen."); } }
  else if (t.id === "jsonimp" && t.files[0]) { const f = t.files[0]; t.value = ""; importText(async () => JSON.parse(await f.text())); }
  else if (t.id === "bkimp" && t.files[0]) { const f = t.files[0], pw = val("bkpw"); t.value = ""; if (!pw) return toast("Gib zuerst das Passwort der Sicherung ein."); importText(async () => decrypt(new Uint8Array(await f.arrayBuffer()), pw)); }
});
document.addEventListener("input", (e) => { if (/^e[azp]$/.test(e.target.id)) showSum(); });

// ---------- Rahmen ----------
function readSetup() { if (!setup || !document.getElementById("s-h")) return; Object.assign(setup, { mask: readMask("s-d"), h: val("s-h"), st: val("s-s"), v: val("s-v"), o: val("s-o") }); }
const demoSheet = () => { const w = monday(T()), p = { ...job(), workDaysMask: 31, weeklyTargetMinutes: 2400, stateCode: "-" }, e = [[472, 995], [490, 1035], [465, 980], [840, 1290], [475, 900]].map(([a, b], i) => ({ dateIso: iso(w + i), startMinuteOfDay: a, endMinuteOfDay: b, breakMinutes: 30, workPlace: i === 1 ? "HOME_OFFICE" : "OFFICE" })); return weekSheet(w, { p, entries: e, absences: [], shifts: [] }, -1); };
function renderOnboarding(app) {
  if (!setup) app.innerHTML = '<div class="onboarding"><div class="intro"><div aria-hidden="true" class="demo">' + demoSheet() + '</div><h1>Wie arbeitest du?</h1><p class="muted">ZeitLotse merkt sich deine Stunden, rechnet Überstunden aus und behält Urlaub und Dienste im Blick. Ohne Konto, ohne Werbung, auch ohne Internet.</p></div><div class="types"><button data-act="pick:full">Vollzeit</button><button data-act="pick:part">Teilzeit oder Minijob</button><button data-act="pick:shift">Im Schichtdienst</button></div>' + btn("example", "Mit Beispieldaten ansehen", "btn-block") + "</div>";
  else app.innerHTML = '<div class="onboarding"><h1>' + { full: "Vollzeit", part: "Teilzeit oder Minijob", shift: "Schichtdienst" }[setup.kind] + "</h1>" + card("", '<p class="fld">An welchen Tagen arbeitest du?</p>' + dayPick("s-d", setup.mask) + (setup.kind === "shift" ? '<p class="small">Wechselnde Tage? Wähle so viele, wie du im Schnitt arbeitest.</p>' : "") + grid(field("s-h", "Stunden je Woche", setup.h, "number") + field("s-v", "Urlaubstage im Jahr", setup.v, "number")) + select("s-s", "Bundesland, für die Feiertage", STATES, setup.st) + field("s-o", "Überstunden bisher", setup.o, "text", 'placeholder="freiwillig, z. B. 12:30"')) + '<div class="row">' + btn("unpick", "Zurück") + btn("begin", "Fertig", "btn-primary grow") + '</div><p class="small">Alles lässt sich später ändern.</p></div>';
}
function renderLock(app) {
  app.innerHTML = '<div class="lock-screen">' + icon("lock") + '<h2>ZeitLotse ist gesperrt</h2><input id="pin" type="password" inputmode="numeric" maxlength="8" placeholder="PIN" aria-label="PIN" style="max-width:220px;text-align:center;font-size:22px;letter-spacing:6px" /><p class="danger" id="pinerr"></p><div class="row-wrap" style="justify-content:center"><button class="btn btn-primary" id="unlock">Entsperren</button>' + (biometry && state.settings.biometricsEnabled ? '<button class="btn" id="bio">' + esc(biometry) + "</button>" : "") + "</div></div>";
  const open = () => { if (verifyPin(val("pin"), state.settings.pinHash)) { locked = false; render(); } else document.getElementById("pinerr").textContent = "Die PIN stimmt nicht."; };
  document.getElementById("unlock").onclick = open; document.getElementById("pin").onkeydown = (e) => { if (e.key === "Enter") open(); };
  const b = document.getElementById("bio"); if (b) b.onclick = biometric;
}
async function biometric() { try { if ((await Native?.authenticate?.({ reason: "ZeitLotse entsperren" }))?.ok) { locked = false; render(); } } catch {} }

const TABS = [["clock", "Heute"], ["list", "Monat"], ["calendar", "Dienste"], ["leaf", "Urlaub"], ["more", "Mehr"]];
const view = { at: "", top: 0 };
let shown = -1;
function render() {
  const app = document.getElementById("app"); view.top = document.getElementById("content")?.scrollTop ?? 0; const chips = document.querySelector(".places")?.scrollLeft; applyTheme();
  if (locked) { closeModal(); return renderLock(app); }
  if (!state.settings.onboardingDone || !job()) return renderOnboarding(app);
  const p = job(), title = tab === 4 && page ? PAGES.find((x) => x[0] === page)[2] : tab ? TABS[tab][1] : state.profiles.length > 1 ? dayShort(T()) : dayLong(T());
  app.innerHTML = '<header class="topbar">' + (tab === 4 && page ? '<button class="back" data-act="back" aria-label="Zurück">‹</button>' : "") + "<h1>" + esc(title) + "</h1>" + (state.profiles.length > 1 && !(tab === 4 && page) ? '<button class="chip jobchip" data-act="jobs">' + esc(p.name) + "</button>" : "") + '</header><main class="content scroll" id="content">' + [renderToday, renderMonth, renderShifts, renderFree, renderMore][tab]() + '</main><nav class="tabbar" aria-label="Bereiche">' + TABS.map((x, i) => '<button class="tab' + (i === tab ? " active" : "") + '" data-tab="' + i + '"' + (i === tab ? ' aria-current="page"' : "") + ">" + icon(x[0]) + x[1] + "</button>").join("") + "</nav>";
  const c = document.getElementById("content"), at = tab + page + Object.values(sub).join() + p.id; if (at === view.at) c.scrollTop = view.top; view.at = at; if (chips != null && document.querySelector(".places")) document.querySelector(".places").scrollLeft = chips; else revealActive(c); showPhotos(); shown = minute();
}
const minute = () => Math.floor(Date.now() / 60000);
setInterval(() => { if (minute() !== shown && !locked && !setup && tab === 0 && state.settings.onboardingDone && document.visibilityState === "visible" && !document.querySelector(".modal-sheet")) render(); }, 1000);
render(); remind();
(async () => { try { biometry = (await Native?.features?.())?.biometry || ""; } catch {} try { await Native?.setPrivacy?.({ on: Boolean(state.settings.pinHash) }); } catch {} if (biometry && !document.querySelector(".modal-sheet") && !setup) render(); if (locked && biometry && state.settings.biometricsEnabled) biometric(); })();
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") { if (state.settings.pinHash) { locked = true; render(); } } else if (!document.querySelector(".modal-sheet") && !locked && !setup && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) { render(); remind(); } });
// Zugriff für die automatischen Aufnahmen (ci/demo.js); im Store-Build ist __demo nie gesetzt.
if (window.__demo) window.__gp = { exampleState, payload, readPayload, encrypt, decrypt, readSheet, ledger: () => ledger(ctx(), T()), today: T, A, get state() { return state; }, set state(v) { state = v; saveState(state); render(); }, go(t, k, i) { tab = t; page = typeof k === "string" && t === 4 ? k : ""; if (k && t !== 4) sub[k] = i; month = week = year = brush = null; closeModal(); render(); } };
