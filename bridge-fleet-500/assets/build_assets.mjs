#!/usr/bin/env node
// Single entry point for the 3D assets: Blender build -> AO bake -> GLB ->
// quantise + EXT_meshopt_compression -> manifest.json.
//
//   node bridge-fleet-500/assets/build_assets.mjs [script.py ...] [-- blender script flags]
//
// e.g. build_assets.mjs smt130.py -- --only smt130 --no-bake --blend C:/tmp/blend
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const blender = process.env.BLENDER || "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe";
const GLTF_TRANSFORM = "@gltf-transform/cli@4.5.1";
const SCRIPTS = ["smt130.py", "smt60.py", "m35.py", "switchyard.py", "pad_tile.py"];
const npxCli = path.join(path.dirname(process.execPath), "node_modules/npm/bin/npx-cli.js");
const argv = process.argv.slice(2);
const split = argv.indexOf("--");
const wanted = split < 0 ? argv : argv.slice(0, split);
const flags = split < 0 ? [] : argv.slice(split + 1);
const unknown = wanted.filter((s) => !SCRIPTS.includes(s));
if (unknown.length) {
  console.error(`Unknown script: ${unknown.join(", ")}. Known: ${SCRIPTS.join(", ")}.`);
  process.exit(1);
}
const scripts = wanted.length ? wanted : SCRIPTS;
// Unbaked output is for looking at geometry: it must never replace the shipped,
// baked models or their manifest entries.
const unbaked = flags.includes("--no-bake");
const out = path.resolve(here, unbaked ? ".unbaked" : "../models");
// Per-asset manifest fragments live with the sources, not in the published folder.
const fragments = path.join(here, unbaked ? ".unbaked/.manifest" : ".manifest");
const raw = fs.mkdtempSync(path.join(os.tmpdir(), "bf500-assets-"));
fs.mkdirSync(out, { recursive: true });
fs.mkdirSync(fragments, { recursive: true });

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 1 << 28, ...opts });
  const log = `${r.stdout || ""}${r.stderr || ""}`;
  if (r.error || r.status !== 0) {
    console.error(log.slice(-6000));
    throw new Error(`${path.basename(cmd)} failed: ${r.error?.message || r.status}`);
  }
  return log;
}

for (const script of scripts) {
  const log = run(blender, [
    "--background", "--factory-startup", "--python-exit-code", "1",
    "--python", path.join(here, script), "--", "--raw", raw, ...flags,
  ]);
  for (const line of log.split(/\r?\n/)) if (/^(ASSET|Error|Warning:|Traceback)/.test(line)) console.log(line);
}

// The wraps are flat artwork, drawn by system Python (Pillow and numpy).
const metas = fs.readdirSync(raw).filter((f) => f.endsWith(".meta.json"));
const wraps = [...new Set(metas.map((f) => JSON.parse(fs.readFileSync(path.join(raw, f), "utf8")))
  .filter((m) => m.wrap).map((m) => m.name.replace(/_lo$/, "")))];
if (wraps.length) {
  const log = run(process.env.PYTHON || "python", [path.join(here, "wrap_art.py"), "--raw", raw, ...wraps]);
  for (const line of log.split(/\r?\n/)) if (line.startsWith("ASSET")) console.log(line);
}

const file = (name) => {
  const data = fs.readFileSync(path.join(out, name));
  return { file: name, bytes: data.length, sha256: createHash("sha256").update(data).digest("hex") };
};

for (const metaName of metas) {
  const meta = JSON.parse(fs.readFileSync(path.join(raw, metaName), "utf8"));
  const glb = `${meta.name}.glb`;
  const args = ["--yes", GLTF_TRANSFORM, "meshopt", path.join(raw, glb), path.join(out, glb),
    "--level", "high", "--quantize-normal", "8", "--quantize-texcoord", "12", "--quantize-position", "13"];
  if (fs.existsSync(npxCli)) run(process.execPath, [npxCli, ...args]);
  else run("npx", args);
  const entry = { ...file(glb), triangles: meta.triangles, extents: meta.extents, nodes: meta.nodes };
  if (meta.states) entry.states = meta.states;
  for (const key of Object.keys(meta).filter((k) => k === "ao" || k === "wrap" || k.startsWith("contact"))) {
    fs.copyFileSync(path.join(raw, meta[key].file), path.join(out, meta[key].file));
    entry[key] = { ...meta[key], ...file(meta[key].file) };
  }
  fs.writeFileSync(path.join(fragments, `${meta.name}.json`), JSON.stringify(entry, null, 2) + "\n");
  console.log(`${meta.name}: ${entry.triangles} tris, ${entry.bytes} B`);
}
fs.rmSync(raw, { recursive: true, force: true });

// Merge per-asset fragments so independent builds never clobber each other.
const assets = {};
for (const f of fs.readdirSync(fragments).sort()) {
  if (f.endsWith(".json")) assets[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(fragments, f), "utf8"));
}
const tmp = path.join(out, `manifest.${process.pid}.tmp`);
fs.writeFileSync(tmp, JSON.stringify({ units: "metres", axes: "x right, y up, z front", assets }, null, 2) + "\n");
fs.renameSync(tmp, path.join(out, "manifest.json"));
