#!/usr/bin/env node
/**
 * Zero-Install Fleet Rebuilder & Consolidated City Catalog Generator
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 *
 * Rebuilds every shard from its reproducible build_<ID>.mjs script (CPU-only,
 * CUDA_VISIBLE_DEVICES=-1) and writes CITY_CATALOG.json for direct ingestion
 * by Three.js / WebGPU / Guadalajara 3D city engines.
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

const queue = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "WORK_QUEUE.json"), "utf8"));
const frame = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "CITY_FRAME.json"), "utf8"));
const env = { ...process.env, CUDA_VISIBLE_DEVICES: "-1" };

const skipBuild = process.argv.includes("--catalog-only");
const entries = [];
let totalTris = 0;
let totalVerts = 0;
let totalBytes = 0;
let totalNodes = 0;

for (const shard of queue.shards) {
  const dirAbs = path.join(REPO_ROOT, shard.deliveryDir);
  const manifestPath = path.join(dirAbs, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    if (shard.status === "completed") {
      throw new Error(`Missing manifest for completed shard ${shard.id}: ${manifestPath}`);
    }
    continue;
  }
  const prevManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const builderScript = prevManifest.builderScript;
  if (!skipBuild && builderScript) {
    const scriptAbs = path.join(dirAbs, builderScript);
    const res = spawnSync(process.execPath, [scriptAbs], { cwd: REPO_ROOT, env, encoding: "utf8" });
    if (res.status !== 0) {
      console.error(`[FAIL] Rebuild ${shard.id} (${builderScript}):\n${res.stderr || res.stdout}`);
      process.exit(1);
    }
  }
  const m = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  totalTris += m.stats.triangles;
  totalVerts += m.stats.vertices;
  totalBytes += m.stats.bytes;
  totalNodes += m.stats.nodes;

  entries.push({
    id: m.id,
    title: m.title,
    category: m.category,
    license: m.license,
    glbPath: `${shard.deliveryDir}/${m.glbFile}`,
    manifestPath: `${shard.deliveryDir}/manifest.json`,
    builderScript: `${shard.deliveryDir}/${m.builderScript}`,
    lat: m.lat,
    lon: m.lon,
    catedralOffsetM: m.catedralOffsetM,
    yawDeg: m.yawDeg ?? 0.0,
    dimensionsM: m.dimensionsM,
    uiAccentHex: m.uiAccentHex,
    parts: m.parts,
    stats: m.stats,
  });
}

const catalog = {
  schemaVersion: "1.1.0",
  project: "gdl-3d-city-workers",
  license: "MIT",
  anchor: frame.anchor,
  axes: frame.axes,
  uiAccentPaletteZeroBlueOled: frame.uiAccentPaletteZeroBlueOled,
  summary: {
    totalShards: entries.length,
    totalTriangles: totalTris,
    totalVertices: totalVerts,
    totalNodes,
    totalBytes,
    totalMb: Number((totalBytes / (1024 * 1024)).toFixed(2)),
  },
  shards: entries,
};

const outPath = path.join(REPO_ROOT, "CITY_CATALOG.json");
fs.writeFileSync(outPath, JSON.stringify(catalog, null, 2) + "\n", "utf8");
console.log(
  `[OK] Rebuilt & indexed ${entries.length} shards -> CITY_CATALOG.json | ${totalTris} tris | ${totalVerts} verts | ${totalNodes} nodes | ${catalog.summary.totalMb} MB`
);
