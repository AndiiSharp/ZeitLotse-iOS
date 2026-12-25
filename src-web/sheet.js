// Die Stempelkarte: eine Zeile je Tag, der Balken zeigt Beginn, Ende und Lage im Tag.
import { WD, clock, dayOf, entriesOn, gross, holiday, hours, net, absenceOn, isWorkday, weekday, dayLong } from "./time.js";
import { ABSENCES } from "./data.js";

/** Sichtbarer Ausschnitt des Tages in Minuten: 6 bis 20 Uhr, größer nur wenn nötig. */
export function frame(list) { let a = 360, b = 1200; for (const [s, e] of list) { a = Math.min(a, Math.floor(s / 120) * 120); b = Math.max(b, Math.ceil(e / 120) * 120); } return [Math.max(0, a), Math.min(1440, b)]; }
/** Balken eines Tages: eigene Einträge bis Mitternacht und der Rest vom Vortag. */
export function spans(d, ctx, live) {
  const out = []; for (const e of entriesOn(d - 1, ctx)) { const x = e.startMinuteOfDay + gross(e) - 1440; if (x > 0) out.push([0, x, "over"]); }
  for (const e of entriesOn(d, ctx)) out.push([e.startMinuteOfDay, Math.min(1440, e.startMinuteOfDay + gross(e)), e.workPlace === "HOME_OFFICE" ? "home" : ""]);
  if (live && live.day === d) out.push([live.start, Math.min(1440, Math.max(live.start + 4, live.end)), "live"]); return out;
}
export function weekSheet(from, ctx, now, live) {
  const all = Array.from({ length: 7 }, (_, i) => spans(from + i, ctx, live)), [a, b] = frame(all.flat()), pos = (m) => (100 * (m - a)) / (b - a), step = b - a > 960 ? 360 : 240, ticks = []; for (let t = Math.ceil(a / step) * step; t <= b; t += step) ticks.push(t);
  const rows = all.map((s, i) => {
    const d = from + i, l = entriesOn(d, ctx), n = l.reduce((x, e) => x + net(e), 0) + (live?.day === d ? live.net : 0), h = holiday(d, ctx), x = absenceOn(d, ctx), off = !isWorkday(d, ctx), note = x && !(off && !h) ? ABSENCES[x.type].label : h;
    const label = dayLong(d) + ": " + (n ? hours(n) + " Stunden" : note || (off ? "frei" : "kein Eintrag"));
    return `<button class="srow${d === now ? " now" : ""}${off ? " off" : ""}" data-act="day:${d}" aria-label="${label}"><span class="sday">${WD[weekday(d)]}<b>${dayOf(d)}</b></span><span class="strack">${ticks.map((t) => `<u style="left:${pos(t)}%"></u>`).join("")}${s.map(([p, q, k]) => `<i class="${k}" style="left:${pos(p)}%;width:${Math.max(0.8, pos(q) - pos(p))}%"></i>`).join("")}${note && !s.length ? `<em>${note}</em>` : ""}</span><span class="snet">${n ? hours(n) : ""}</span></button>`;
  }).join("");
  return `<div class="sheet"><div class="shead"><span></span><span class="sscale">${ticks.map((t) => `<small style="left:${pos(t)}%">${t / 60}</small>`).join("")}</span><span></span></div>${rows}</div>`;
}
export const legend = (e) => clock(e.startMinuteOfDay) + " bis " + clock(e.endMinuteOfDay);
