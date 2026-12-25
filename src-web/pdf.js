// Kleine PDF-Ausgabe (A4, Helvetica) ohne Abhängigkeiten: Überschriften, Absätze, Zeilen mit rechtem Wert, Unterschriften.
const W = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const SPECIAL = { "€": 128, "„": 132, "…": 133, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151, "‘": 145, "’": 146 }, BASE = { Ä: "A", Ö: "O", Ü: "U", ä: "a", ö: "o", ü: "u" };
const width = (s, size, bold) => [...s].reduce((a, c) => a + (W[(BASE[c] || c).charCodeAt(0) - 32] ?? 556), 0) * size / 1000 * (bold ? 1.06 : 1);
const lit = (s) => "(" + [...s].map((c) => { const n = SPECIAL[c] ?? c.charCodeAt(0); return n > 255 || n < 32 ? "?" : "()\\".includes(c) ? "\\" + c : String.fromCharCode(n); }).join("") + ")";
function wrap(text, size, max, bold) { const out = []; for (const para of String(text).split("\n")) { let line = ""; for (let w of para.split(" ")) { while (width(w, size, bold) > max) { let n = w.length; while (n > 1 && width(w.slice(0, n), size, bold) > max) n--; if (line) { out.push(line); line = ""; } out.push(w.slice(0, n)); w = w.slice(n); } const t = line ? line + " " + w : w; if (width(t, size, bold) > max) { out.push(line); line = w; } else line = t; } out.push(line); } return out; }
/** items: ["h1"|"h2"|"p"|"small", Text] | ["row", links, rechts, fett] | ["line"] | ["gap", Höhe] | ["sign", links, rechts] */
export function makePdf(items, footer = "") {
  const L = 48, R = 547, pages = []; let ops, y;
  const page = () => { ops = []; pages.push(ops); y = 794; }, room = (h) => { if (y - h < 60) page(); }, put = (s, x, size, bold, color = "0.1 0.13 0.16") => ops.push(`BT /F${bold ? 2 : 1} ${size} Tf ${color} rg ${x.toFixed(1)} ${y.toFixed(1)} Td ${lit(s)} Tj ET`), rule = (a, b) => ops.push(`0.75 0.78 0.82 RG 0.7 w ${a} ${y.toFixed(1)} m ${b} ${y.toFixed(1)} l S`);
  page();
  for (const [k, a, b, bold] of items) {
    if (k === "gap") y -= a;
    else if (k === "line") { room(12); y -= 4; rule(L, R); y -= 10; }
    else if (k === "row") { const l = wrap(a, 10.5, R - L - 130, bold); room(l.length * 14 + 3); l.forEach((t, i) => { y -= 14; put(t, L, 10.5, bold); if (!i) put(b, R - width(b, 10.5, bold), 10.5, bold); }); y -= 3; }
    else if (k === "sign") { room(90); y -= 62; rule(L, 270); rule(325, R); y -= 13; put(a, L, 9, false, "0.35 0.4 0.45"); put(b, 325, 9, false, "0.35 0.4 0.45"); y -= 10; }
    else { const size = { h1: 19, h2: 13, p: 10.5, small: 8.5 }[k], head = k[0] === "h", l = wrap(a, size, R - L, head); room(l.length * size * 1.35 + (k === "h2" ? 40 : 4)); if (k === "h2") y -= 12; for (const t of l) { y -= size * 1.35; put(t, L, size, head, k === "h2" ? "0.15 0.28 0.56" : k === "small" ? "0.35 0.4 0.45" : undefined); } y -= head ? 6 : 3; }
  }
  const obj = ["<</Type/Catalog/Pages 2 0 R>>", "", "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>", "<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>"], kids = [];
  pages.forEach((o, i) => { y = 34; ops = o; put(footer, L, 8, false, "0.4 0.45 0.5"); const n = `Seite ${i + 1} von ${pages.length}`; put(n, R - width(n, 8), 8, false, "0.4 0.45 0.5"); const s = o.join("\n"); obj.push(`<</Length ${s.length}>>stream\n${s}\nendstream`); const c = obj.length; obj.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${c} 0 R>>`); kids.push(`${obj.length} 0 R`); });
  obj[1] = `<</Type/Pages/Count ${kids.length}/Kids[${kids.join(" ")}]>>`;
  let out = "%PDF-1.4\n"; const at = []; obj.forEach((o, i) => { at.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; }); const x = out.length;
  out += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${at.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("")}trailer<</Size ${obj.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return Uint8Array.from(out, (c) => c.charCodeAt(0));
}
