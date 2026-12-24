import {
  GERMAN_STATES, WORK_PLACES, SHIFT_CATEGORIES, ACCENT_THEMES, uid,
  formatMinutesSigned, formatTimeOfDay, entryNetMinutes, evaluateArbzg, calculateFeierabend,
  holidaysForYear, findBridgeDays, computeOvertimeLedger, computeVacationSummary,
  estimateSurcharges, computeHomeOfficeSummary, simulatePartTime, parseDocumentOcr,
  buildTimeCsv, exportPlainBackup, importPlainBackup, encryptBackup, decryptBackup, isEncryptedBackup, hashPin,
} from "./domain.js";
import { loadState, saveState, createDemoData, resetState } from "./store.js";

const Cap = window.Capacitor?.Plugins || {};
const ZeitNative = Cap.ZeitNative;

let state = loadState();
let tab = "cockpit";
let holidayYear = 2026;
let locked = Boolean(state.settings.pinHash);
let nativeFeatures = { documents: false, biometry: "" };

const persist = () => saveState(state);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function toast(msg) { const r = document.getElementById("toast-root"); r.innerHTML = `<div class="toast">${esc(msg)}</div>`; clearTimeout(window.__zlT); window.__zlT = setTimeout(() => { r.innerHTML = ""; }, 2500); }
function applyTheme() { const t = ACCENT_THEMES.find((a) => a.id === state.settings.accentTheme) || ACCENT_THEMES[0]; document.documentElement.style.setProperty("--accent", t.primary); document.documentElement.style.setProperty("--accent-2", t.secondary); }
function openModal(html, bind) { const r = document.getElementById("modal-root"); r.innerHTML = `<div class="modal-backdrop" id="mbg"><div class="modal-sheet">${html}</div></div>`; document.getElementById("mbg").onclick = (e) => { if (e.target.id === "mbg") closeModal(); }; if (bind) bind(r); }
function closeModal() { document.getElementById("modal-root").innerHTML = ""; }
async function shareFile(filename, content, title) {
  try {
    if (Cap.Filesystem && Cap.Share) {
      const b64 = btoa(unescape(encodeURIComponent(content)));
      const res = await Cap.Filesystem.writeFile({ path: filename, data: b64, directory: "CACHE" });
      await Cap.Share.share({ title, url: res.uri });
      return;
    }
  } catch {}
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" })); a.download = filename; a.click(); toast(`${filename} exportiert`);
}

function renderLock() {
  document.getElementById("app").innerHTML = `<div class="lock-screen"><div style="font-size:48px">⏱️</div><h1>ZeitLotse gesperrt</h1><div style="width:100%;max-width:260px;margin-top:14px"><div class="field"><input id="pin-in" type="password" inputmode="numeric" placeholder="PIN" style="text-align:center;font-size:20px" /></div><button class="btn btn-primary btn-block" id="pin-go">Entsperren</button></div></div>`;
  document.getElementById("pin-go").onclick = () => { if (hashPin(document.getElementById("pin-in").value.trim()) === state.settings.pinHash) { locked = false; render(); } else toast("Falsche PIN"); };
}

function renderOnboarding() {
  document.getElementById("app").innerHTML = `<div class="onboarding"><div class="card hero-card" style="text-align:center;padding:24px 18px"><div style="font-size:52px">⏱️🧭</div><h1 style="margin:6px 0">Willkommen bei ZeitLotse</h1><p class="topbar-sub" style="line-height:1.5;margin-bottom:16px">Dein 100 % offline Arbeitszeit-, Überstunden-, ArbZG- & Urlaubskonto für Deutschland.</p><div style="text-align:left;font-size:13px;display:grid;gap:7px;margin-bottom:18px"><div>✔ Stempeluhr, Feierabend-Rechner & Überstundenkonto</div><div>✔ ArbZG-Check (§§ 3, 4, 5: 8/10h, 30/45 Min. Pause, 11h Ruhezeit)</div><div>✔ Alle 16 Bundesländer: Feiertage & Brückentage-Planer</div><div>✔ Homeoffice-Pauschale (6 €/Tag), Zuschläge & Teilzeit-Rechner</div><div>✔ Dienstplan-/AU-OCR & AES-256-GCM Tresor-Backup</div></div><button class="btn btn-primary btn-block" id="ob-demo">Mit Demo-Zeiten starten</button><button class="btn btn-block" id="ob-empty" style="margin-top:10px">Leer starten</button></div></div>`;
  document.getElementById("ob-demo").onclick = () => { state = createDemoData(); persist(); render(); toast("Demo-Zeiten geladen"); };
  document.getElementById("ob-empty").onclick = () => { state.settings.onboardingDone = true; persist(); render(); };
}

function renderCockpit() {
  const ledger = computeOvertimeLedger({ entries: state.entries, carryoverMinutes: state.profile.carryoverOvertimeMinutes, dailyTargetMinutes: state.profile.dailyTargetMinutes, flexDaysTaken: state.profile.flexDaysTaken });
  const vac = computeVacationSummary({ annualDays: state.profile.annualVacationDays, carryoverDays: state.profile.carryoverVacationDays, absences: state.absences });
  const ho = computeHomeOfficeSummary(state.entries);
  const punch = state.settings.activePunchIn;
  const feier = calculateFeierabend(punch ? punch.startMinuteOfDay : 480, state.profile.dailyTargetMinutes, 30);

  return `
    <div class="card hero-card">
      <div class="row"><div><div class="topbar-sub">Überstunden-Saldo</div><div class="hero-val">${formatMinutesSigned(ledger.balanceMinutes, true)}</div></div><span class="badge badge-good">${esc(GERMAN_STATES[state.profile.state] || state.profile.state)}</span></div>
      <div class="kpi-grid">
        <div class="kpi-box"><div class="kpi-label">Resturlaub</div><div class="kpi-val">${vac.remainingDays} / ${vac.totalDays} T.</div></div>
        <div class="kpi-box"><div class="kpi-label">Feierabend (ab ${formatTimeOfDay(punch ? punch.startMinuteOfDay : 480)})</div><div class="kpi-val">${feier.endTimeFormatted} Uhr</div></div>
        <div class="kpi-box"><div class="kpi-label">Homeoffice-Tage</div><div class="kpi-val">${ho.homeOfficeDays} T. (${ho.taxDeductionEur} €)</div></div>
        <div class="kpi-box"><div class="kpi-label">Erfasste Tage</div><div class="kpi-val">${state.entries.length}</div></div>
      </div>
      <div class="row" style="margin-top:14px">
        <button class="btn btn-primary" style="flex:1" id="punch-btn">${punch ? `⏹ Ausstempeln (seit ${formatTimeOfDay(punch.startMinuteOfDay)})` : "▶ Einstempeln"}</button>
        <button class="btn" id="cta-ocr">📷 OCR</button>
      </div>
    </div>
    <div class="card">
      <strong>ArbZG-Kurzcheck (Richtwerte §§ 3–5 ArbZG)</strong>
      <p class="topbar-sub" style="margin:6px 0 0;line-height:1.45">Max. 8–10 h/Tag · Mind. 30 Min. Pause ab > 6 h (45 Min. ab > 9 h) · 11 h Ruhezeit. Unverbindliche Orientierung, keine Rechtsberatung.</p>
    </div>
  `;
}

function renderEntries() {
  const sorted = [...state.entries].sort((a, b) => b.dateIso.localeCompare(a.dateIso));
  return `
    <div class="row" style="margin-bottom:10px">
      <button class="btn btn-primary" style="flex:1" id="add-entry">+ Arbeitszeit erfassen</button>
      <button class="btn" id="ocr-entry">📷 Dienstplan</button>
    </div>
    <div class="card">
      ${sorted.length ? sorted.map((e, idx) => {
        const prev = sorted[idx + 1] || null;
        const chk = evaluateArbzg(e, prev);
        return `<div class="list-item"><div style="flex:1">
          <div class="row"><strong>${esc(e.dateIso)} · ${formatTimeOfDay(e.startMinuteOfDay)}–${formatTimeOfDay(e.endMinuteOfDay)}</strong><span class="badge ${chk.status === "WARNING" ? "badge-bad" : chk.status === "NOTICE" ? "badge-warn" : "badge-good"}">${formatMinutesSigned(chk.netMinutes)}</span></div>
          <div class="topbar-sub">Pause ${e.breakMinutes} Min. · ${esc(WORK_PLACES[e.workPlace]?.label || "")} · ${esc(SHIFT_CATEGORIES[e.shiftCategory]?.label || "")}</div>
          ${chk.findings.length ? `<div class="topbar-sub" style="color:var(--warn);margin-top:4px">⚠ ${esc(chk.findings.join(" · "))}</div>` : ""}
          <div style="margin-top:6px"><button class="btn btn-sm btn-danger" data-del-e="${esc(e.id)}">Löschen</button></div>
        </div></div>`;
      }).join("") : '<div class="topbar-sub">Noch keine Arbeitszeiten erfasst.</div>'}
    </div>
  `;
}

function renderHolidays() {
  const hols = holidaysForYear(holidayYear, state.profile.state);
  const bridges = findBridgeDays(holidayYear, state.profile.state);
  const vac = computeVacationSummary({ annualDays: state.profile.annualVacationDays, carryoverDays: state.profile.carryoverVacationDays, absences: state.absences });
  return `
    <div class="card hero-card">
      <div class="row"><div><div class="topbar-sub">Urlaubskonto</div><div class="hero-val">${vac.remainingDays} Tage frei</div></div>
      <select id="state-sel" style="padding:8px;border-radius:10px;background:#0A1D30;color:#fff;border:1px solid var(--border)">${Object.entries(GERMAN_STATES).map(([k, v]) => `<option value="${k}" ${state.profile.state === k ? "selected" : ""}>${k} – ${esc(v)}</option>`).join("")}</select></div>
      <div class="topbar-sub" style="margin-top:6px">Genommen: ${vac.takenDays} T. · Geplant: ${vac.plannedDays} T. · Gesamt: ${vac.totalDays} T.</div>
    </div>
    <div class="section-title">Brückentage ${holidayYear} (${bridges.length})</div>
    <div class="card">${bridges.map((b) => `<div class="list-item"><div><strong>${esc(b.holiday.name)}</strong><div class="topbar-sub">${esc(b.description)}</div></div><span class="badge badge-good">1 T. → 4 T.</span></div>`).join("") || '<div class="topbar-sub">Keine Brückentage gefunden.</div>'}</div>
    <div class="section-title">Feiertage ${holidayYear} (${hols.length})</div>
    <div class="card">${hols.map((h) => `<div class="list-item"><span>${esc(h.name)}</span><strong>${esc(h.date)}</strong></div>`).join("")}</div>
  `;
}

function renderAnalysis() {
  const pt = simulatePartTime({ currentWeeklyHours: 40, newWeeklyHours: 32, currentMonthlyGrossEur: 4000 });
  const sur = estimateSurcharges({ hourlyRateEur: state.profile.hourlyRateEur || 24, nightMinutes: 240, sundayMinutes: 120, holidayMinutes: 60 });
  return `
    <div class="card" id="pt-card">
      <strong>Teilzeit-Rechner</strong>
      <div class="field-grid" style="margin-top:10px">
        <div class="field"><label>Aktuell (h/Woche)</label><input id="pt-c" type="number" value="40" /></div>
        <div class="field"><label>Neu (h/Woche)</label><input id="pt-n" type="number" value="32" /></div>
        <div class="field"><label>Brutto/Monat (€)</label><input id="pt-g" type="number" value="4000" /></div>
      </div>
      <div id="pt-out" class="kpi-grid">
        <div class="kpi-box"><div class="kpi-label">Anteil</div><div class="kpi-val">${pt.percent} %</div></div>
        <div class="kpi-box"><div class="kpi-label">Neues Brutto</div><div class="kpi-val">${pt.newMonthlyGrossEur.toFixed(0)} €</div></div>
      </div>
    </div>
    <div class="card">
      <strong>Zuschläge-Orientierung (Nacht 25% · So 50% · Feiertag 125%)</strong>
      <div class="kpi-grid">
        <div class="kpi-box"><div class="kpi-label">4h Nachtschicht</div><div class="kpi-val">${sur.nightEur.toFixed(2).replace(".", ",")} €</div></div>
        <div class="kpi-box"><div class="kpi-label">2h Sonntag</div><div class="kpi-val">${sur.sundayEur.toFixed(2).replace(".", ",")} €</div></div>
      </div>
    </div>
  `;
}

function renderMore() {
  return `
    <div class="section-title">Export & Tresor</div>
    <div class="card"><div style="display:grid;gap:8px">
      <button class="btn" id="exp-csv">📄 Stundenzettel als CSV exportieren</button>
      <button class="btn" id="exp-json">💾 Backup als Klartext-JSON</button>
      <button class="btn btn-primary" id="exp-vault">🔐 Verschlüsseltes AES-256-GCM Backup</button>
      <button class="btn" id="imp-vault">📥 Backup wiederherstellen</button>
    </div></div>
    <div class="section-title">Sicherheit & Design</div>
    <div class="card">
      <div class="switch-row"><div><strong>App-PIN</strong><div class="topbar-sub">${state.settings.pinHash ? "Aktiv" : "Aus"}</div></div><button class="btn btn-sm" id="set-pin">${state.settings.pinHash ? "Ändern/Aus" : "Einrichten"}</button></div>
      <div class="chip-row" style="margin-top:10px">${ACCENT_THEMES.map((a) => `<button class="chip ${state.settings.accentTheme === a.id ? "active" : ""}" data-acc="${a.id}">${esc(a.name)}</button>`).join("")}</div>
    </div>
    <div class="card">
      <strong>100 % Offline & Datenschutz</strong>
      <div class="row" style="margin-top:10px"><button class="btn btn-sm" id="load-demo">Demo laden</button><button class="btn btn-sm btn-danger" id="wipe-all">Alles löschen</button></div>
      <div class="topbar-sub" style="margin-top:10px">ZeitLotse iOS v1.0 · © 2026 Andrej Uvalic. Alle Rechte vorbehalten.</div>
    </div>
  `;
}

function openEntryModal(prefill = null) {
  openModal(`
    <h3 style="margin:0 0 10px">Arbeitszeit erfassen</h3>
    <div class="field-grid">
      <div class="field"><label>Datum</label><input id="ef-d" type="date" value="${prefill?.detectedDateIso || new Date().toISOString().slice(0, 10)}" /></div>
      <div class="field"><label>Pause (Min.)</label><input id="ef-b" type="number" value="${prefill?.breakMinutes ?? 30}" /></div>
    </div>
    <div class="field-grid">
      <div class="field"><label>Start</label><input id="ef-s" type="time" value="${prefill?.startMinuteOfDay != null ? formatTimeOfDay(prefill.startMinuteOfDay) : "08:00"}" /></div>
      <div class="field"><label>Ende</label><input id="ef-e" type="time" value="${prefill?.endMinuteOfDay != null ? formatTimeOfDay(prefill.endMinuteOfDay) : "16:30"}" /></div>
    </div>
    <div class="field-grid">
      <div class="field"><label>Arbeitsort</label><select id="ef-p">${Object.values(WORK_PLACES).map((p) => `<option value="${p.id}">${esc(p.label)}</option>`).join("")}</select></div>
      <div class="field"><label>Schicht</label><select id="ef-sh">${Object.values(SHIFT_CATEGORIES).map((s) => `<option value="${s.id}" ${prefill?.shiftCategory === s.id ? "selected" : ""}>${esc(s.label)}</option>`).join("")}</select></div>
    </div>
    <div class="row" style="margin-top:12px"><button class="btn" id="mc">Abbrechen</button><button class="btn btn-primary" id="ms">Speichern</button></div>
  `, (r) => {
    r.querySelector("#mc").onclick = closeModal;
    r.querySelector("#ms").onclick = () => {
      const toM = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
      state.entries.push({ id: uid(), dateIso: r.querySelector("#ef-d").value, startMinuteOfDay: toM(r.querySelector("#ef-s").value), endMinuteOfDay: toM(r.querySelector("#ef-e").value), breakMinutes: Number(r.querySelector("#ef-b").value) || 0, workPlace: r.querySelector("#ef-p").value, shiftCategory: r.querySelector("#ef-sh").value, note: "" });
      persist(); closeModal(); render(); toast("Zeit gespeichert");
    };
  });
}

async function runOcr() {
  let text = "";
  try { if (ZeitNative && nativeFeatures.documents) { const s = await ZeitNative.scanDocument(); if (s?.pages?.[0]) { const o = await ZeitNative.recognize({ data: s.pages[0] }); text = o?.text || ""; } } } catch {}
  if (!text) {
    openModal(`<h3 style="margin:0 0 8px">Dienstplan / AU OCR</h3><div class="field"><textarea id="ot" rows="5" placeholder="z. B. Dienstplan 24.12.2026\nFrühschicht 06:00 - 14:30\nPause: 30 Min"></textarea></div><div class="row"><button class="btn" id="mc">Abbrechen</button><button class="btn btn-primary" id="mp">Auslesen</button></div>`, (r) => {
      r.querySelector("#mc").onclick = closeModal;
      r.querySelector("#mp").onclick = () => { const p = parseDocumentOcr(r.querySelector("#ot").value); closeModal(); openEntryModal(p); };
    });
    return;
  }
  openEntryModal(parseDocumentOcr(text));
}

function bindEvents() {
  document.querySelectorAll("[data-tab]").forEach((b) => { b.onclick = () => { tab = b.dataset.tab; render(); }; });
  const pb = document.getElementById("punch-btn");
  if (pb) pb.onclick = () => {
    const now = new Date();
    const min = now.getHours() * 60 + now.getMinutes();
    if (!state.settings.activePunchIn) {
      state.settings.activePunchIn = { dateIso: now.toISOString().slice(0, 10), startMinuteOfDay: min };
      persist(); render(); toast("Eingestempelt");
    } else {
      const p = state.settings.activePunchIn;
      state.entries.push({ id: uid(), dateIso: p.dateIso, startMinuteOfDay: p.startMinuteOfDay, endMinuteOfDay: Math.max(p.startMinuteOfDay + 30, min), breakMinutes: 30, workPlace: "OFFICE", shiftCategory: "REGULAR", note: "Stempeluhr" });
      state.settings.activePunchIn = null;
      persist(); render(); toast("Ausgestempelt & verbucht");
    }
  };
  const ae = document.getElementById("add-entry"); if (ae) ae.onclick = () => openEntryModal();
  const oe = document.getElementById("cta-ocr") || document.getElementById("ocr-entry"); if (oe) oe.onclick = () => runOcr();
  document.querySelectorAll("[data-del-e]").forEach((b) => { b.onclick = () => { state.entries = state.entries.filter((x) => x.id !== b.dataset.delE); persist(); render(); }; });
  const ss = document.getElementById("state-sel"); if (ss) ss.onchange = () => { state.profile.state = ss.value; persist(); render(); };
  const ptc = document.getElementById("pt-card");
  if (ptc) ptc.oninput = () => {
    const r = simulatePartTime({ currentWeeklyHours: Number(document.getElementById("pt-c").value), newWeeklyHours: Number(document.getElementById("pt-n").value), currentMonthlyGrossEur: Number(document.getElementById("pt-g").value) });
    document.getElementById("pt-out").innerHTML = `<div class="kpi-box"><div class="kpi-label">Anteil</div><div class="kpi-val">${r.percent} %</div></div><div class="kpi-box"><div class="kpi-label">Neues Brutto</div><div class="kpi-val">${r.newMonthlyGrossEur.toFixed(0)} €</div></div>`;
  };
  const ec = document.getElementById("exp-csv"); if (ec) ec.onclick = () => shareFile("ZeitLotse-Stundenzettel.csv", buildTimeCsv(state.entries), "ZeitLotse CSV");
  const ej = document.getElementById("exp-json"); if (ej) ej.onclick = () => shareFile("ZeitLotse-Backup.json", exportPlainBackup(state), "ZeitLotse Backup");
  const ev = document.getElementById("exp-vault"); if (ev) ev.onclick = () => openModal(`<h3 style="margin:0 0 8px">AES-256-GCM Tresor</h3><div class="field"><input id="pw" type="password" placeholder="Mind. 6 Zeichen" /></div><div class="row"><button class="btn" id="mc">Abbrechen</button><button class="btn btn-primary" id="mg">Verschlüsseln</button></div>`, (r) => { r.querySelector("#mc").onclick = closeModal; r.querySelector("#mg").onclick = async () => { try { const e = await encryptBackup(state, r.querySelector("#pw").value); closeModal(); shareFile("ZeitLotse-Tresor.zlenc", e, "ZeitLotse Tresor"); } catch (err) { toast(err.message); } }; });
  const iv = document.getElementById("imp-vault"); if (iv) iv.onclick = () => openModal(`<h3 style="margin:0 0 8px">Backup wiederherstellen</h3><div class="field"><input id="if" type="file" /></div><div class="field"><input id="ip" type="password" placeholder="Passwort (falls Tresor)" /></div><div class="row"><button class="btn" id="mc">Abbrechen</button><button class="btn btn-primary" id="mg">Import</button></div>`, (r) => { r.querySelector("#mc").onclick = closeModal; r.querySelector("#mg").onclick = async () => { const f = r.querySelector("#if").files?.[0]; if (!f) return; const t = await f.text(); try { const d = isEncryptedBackup(t) ? await decryptBackup(t, r.querySelector("#ip").value) : importPlainBackup(t); state.entries = d.entries || []; state.absences = d.absences || []; persist(); closeModal(); render(); toast("Importiert"); } catch { toast("Import fehlgeschlagen"); } }; });
  const sp = document.getElementById("set-pin"); if (sp) sp.onclick = () => openModal(`<h3 style="margin:0 0 8px">App-PIN</h3><div class="field"><input id="pn" type="password" inputmode="numeric" placeholder="Leer = Aus" /></div><div class="row"><button class="btn" id="mc">Abbrechen</button><button class="btn btn-primary" id="ms">Speichern</button></div>`, (r) => { r.querySelector("#mc").onclick = closeModal; r.querySelector("#ms").onclick = () => { const v = r.querySelector("#pn").value.trim(); state.settings.pinHash = v ? hashPin(v) : null; persist(); closeModal(); render(); }; });
  document.querySelectorAll("[data-acc]").forEach((b) => { b.onclick = () => { state.settings.accentTheme = b.dataset.acc; persist(); applyTheme(); render(); }; });
  const ld = document.getElementById("load-demo"); if (ld) ld.onclick = () => { state = createDemoData(); persist(); render(); toast("Demo geladen"); };
  const wa = document.getElementById("wipe-all"); if (wa) wa.onclick = () => { resetState(); state = loadState(); render(); toast("Gelöscht"); };
}

function render() {
  applyTheme();
  if (locked && state.settings.pinHash) return renderLock();
  if (!state.settings.onboardingDone && !state.entries.length) return renderOnboarding();
  const titles = { cockpit: "ZeitLotse Cockpit", entries: "Arbeitszeiten", holidays: "Urlaub & Feiertage", analysis: "Rechner & Analyse", more: "Mehr & Tresor" };
  let body = "";
  if (tab === "cockpit") body = renderCockpit();
  else if (tab === "entries") body = renderEntries();
  else if (tab === "holidays") body = renderHolidays();
  else if (tab === "analysis") body = renderAnalysis();
  else body = renderMore();
  document.getElementById("app").innerHTML = `
    <div class="topbar"><div><h1>${titles[tab]}</h1><div class="topbar-sub">100 % offline · ArbZG & Urlaub</div></div><button class="btn btn-primary btn-sm" id="top-add">+ Zeit</button></div>
    <div class="content">${body}</div>
    <nav class="tabbar">
      <button class="tab-btn ${tab === "cockpit" ? "active" : ""}" data-tab="cockpit"><span class="tab-icon">⏱️</span>Cockpit</button>
      <button class="tab-btn ${tab === "entries" ? "active" : ""}" data-tab="entries"><span class="tab-icon">📋</span>Zeiten</button>
      <button class="tab-btn ${tab === "holidays" ? "active" : ""}" data-tab="holidays"><span class="tab-icon">🏖️</span>Urlaub</button>
      <button class="tab-btn ${tab === "analysis" ? "active" : ""}" data-tab="analysis"><span class="tab-icon">📊</span>Rechner</button>
      <button class="tab-btn ${tab === "more" ? "active" : ""}" data-tab="more"><span class="tab-icon">⚙️</span>Mehr</button>
    </nav>
  `;
  document.getElementById("top-add").onclick = () => openEntryModal();
  bindEvents();
}
(async () => { try { if (ZeitNative?.features) nativeFeatures = await ZeitNative.features(); } catch {} render(); })();
