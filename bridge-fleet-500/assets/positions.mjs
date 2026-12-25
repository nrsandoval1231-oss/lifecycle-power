// Dumps the page's unit, pad and switchyard positions (feet) for render_stills.py
// by running the pure-JS section of ../index.html.
import fs from "node:fs";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const a = html.indexOf("1. pure state");
const b = html.indexOf("2. DOM UI");
if (a < 0 || b < 0) throw new Error("section markers not found in index.html");
const code = html.slice(html.lastIndexOf("/*", a), html.lastIndexOf("/*", b));
const page = new Function(`${code}
  const layout = (key) => {
    const s = createState();
    if (key) applyPreset(s, key);
    const layouts = new Map(s.projects.map((p) => [p.id, padLayout(p)]));
    return {
      units: UNIT_TYPE.map((t, u) => ({ type: TYPES[t].id.toLowerCase(), ...unitTarget(s, u, layouts) })),
      pads: s.projects.map((p) => {
        const l = layouts.get(p.id);
        return { color: COLORS[p.site], rect: l.rect, yard: l.yard, edgeZ: l.edgeZ, units: p.units };
      }),
    };
  };
  return { home: layout(), three: layout("three"), yardRect: YARD_RECT };`)();
console.log(JSON.stringify(page));
