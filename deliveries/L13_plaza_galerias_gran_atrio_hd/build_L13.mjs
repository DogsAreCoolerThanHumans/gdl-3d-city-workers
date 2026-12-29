#!/usr/bin/env node
/**
 * Wave-2 Shard Builder: L13 — Plaza Galerias Gran Atrio & Domo Comercial
 * Zero external dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural composition (Zapopan, Guadalajara):
 *   - Grounded beveled travertine plaza apron & basalt walkways (Y = 0.000 m)
 *   - Terraced western food-court promenade with café parasols, tables & planters
 *   - 12 sculpted plaza palms with ringed arching trunks & layered frond blades
 *   - Sweeping curved-wing travertine mall facades with recessed warm vitrine bays
 *   - Monumental fluted stone colonnade entrance portico on +Z with wood soffit canopy
 *   - Iconic elliptical skylight rib dome: 20 arched steel ribs, 6 purlin rings,
 *     diagonal tension bracing, translucent champagne glazing, lantern cupola & chandeliers
 *   - Two-tier cantilevered elliptical mezzanine galleries with glass balustrades,
 *     warm cove lighting, 4 angled escalators & indoor atrium planters
 *   - Central elliptical fountain court: stepped basin, 3-tier bronze lotus cascade,
 *     spiral centerpiece sculpture, parabolic water arcs & curved perimeter benches
 *   - Monumental 18.5 m entrance sign pylon with curved stone blades & #FF6B00 accent fin
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REPO_ROOT = path.resolve(__dirname, "../..");
const WORK_QUEUE_PATH = path.join(REPO_ROOT, "WORK_QUEUE.json");

const TAU = Math.PI * 2;

function loadQueueEntry(shardId) {
  const raw = fs.readFileSync(WORK_QUEUE_PATH, "utf8");
  const data = JSON.parse(raw);
  const entry = (data.shards ?? []).find((s) => s.id === shardId);
  if (!entry) {
    throw new Error(`Shard entry ${shardId} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function addOrientedQuad(mb, p0, p1, p2, p3, rgba, opts = {}) {
  mb.addFlatQuad(p0, p1, p2, p3, rgba, opts);
}

/**
 * Adds a double-sided thin curved horizontal band / slab spanning polar angles [a0, a1].
 */
function addEllipticDeckRing(mb, cx, cz, yBot, yTop, rxIn, rzIn, rxOut, rzOut, a0, a1, segs, rgba, opts = {}) {
  const edgeCol = opts.edgeColor ?? shadeColor(rgba, 0.92);
  const soffitCol = opts.soffitColor ?? shadeColor(rgba, 0.78);
  const ao = opts.aoStrength ?? 0.32;
  const gY = opts.groundY ?? 0.0;
  for (let i = 0; i < segs; i++) {
    const t0 = a0 + ((a1 - a0) * i) / segs;
    const t1 = a0 + ((a1 - a0) * (i + 1)) / segs;
    const c0 = Math.cos(t0), s0 = Math.sin(t0);
    const c1 = Math.cos(t1), s1 = Math.sin(t1);

    const iB0 = [cx + rxIn * c0, yBot, cz + rzIn * s0];
    const iB1 = [cx + rxIn * c1, yBot, cz + rzIn * s1];
    const oB0 = [cx + rxOut * c0, yBot, cz + rzOut * s0];
    const oB1 = [cx + rxOut * c1, yBot, cz + rzOut * s1];

    const iT0 = [cx + rxIn * c0, yTop, cz + rzIn * s0];
    const iT1 = [cx + rxIn * c1, yTop, cz + rzIn * s1];
    const oT0 = [cx + rxOut * c0, yTop, cz + rzOut * s0];
    const oT1 = [cx + rxOut * c1, yTop, cz + rzOut * s1];

    // Top face (+Y)
    addOrientedQuad(mb, iT0, iT1, oT1, oT0, rgba, { groundY: gY, aoStrength: ao * 0.6 });
    // Bottom soffit (-Y)
    addOrientedQuad(mb, oB0, oB1, iB1, iB0, soffitCol, { groundY: gY, aoStrength: ao });
    // Inner face (toward center)
    addOrientedQuad(mb, iB0, iB1, iT1, iT0, edgeCol, { groundY: gY, aoStrength: ao * 0.9 });
    // Outer face
    addOrientedQuad(mb, oB1, oB0, oT0, oT1, edgeCol, { groundY: gY, aoStrength: ao * 0.85 });
  }
  if (Math.abs(a1 - a0) < TAU - 0.01) {
    // Cap start (a0) and end (a1)
    for (const [ang, flip] of [[a0, false], [a1, true]]) {
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const p0 = [cx + rxIn * ca, yBot, cz + rzIn * sa];
      const p1 = [cx + rxOut * ca, yBot, cz + rzOut * sa];
      const p2 = [cx + rxOut * ca, yTop, cz + rzOut * sa];
      const p3 = [cx + rxIn * ca, yTop, cz + rzIn * sa];
      if (!flip) {
        addOrientedQuad(mb, p0, p1, p2, p3, edgeCol, { groundY: gY, aoStrength: ao });
      } else {
        addOrientedQuad(mb, p1, p0, p3, p2, edgeCol, { groundY: gY, aoStrength: ao });
      }
    }
  }
}

/**
 * Adds a sculpted curved glass balustrade arc between [a0, a1] with vertical stanchions.
 */
function addEllipticGlassRail(mbGlass, mbMetal, cx, cz, yBase, rx, rz, a0, a1, segs, colGlass, colBronze, colWoodTop) {
  const railH = 1.18;
  const topPts = [];
  const botPts = [];
  for (let i = 0; i <= segs; i++) {
    const a = a0 + ((a1 - a0) * i) / segs;
    const x = cx + rx * Math.cos(a);
    const z = cz + rz * Math.sin(a);
    botPts.push([x, yBase + 0.14, z]);
    topPts.push([x, yBase + railH, z]);

    // Vertical slim bronze stanchion post
    if (i % 2 === 0 || i === segs) {
      mbMetal.addBox(x, yBase + railH * 0.48, z, 0.08, railH * 0.96, 0.12, colBronze, {
        yaw: -Math.atan2(rz * Math.sin(a), rx * Math.cos(a)),
        groundY: yBase,
        aoStrength: 0.25,
      });
    }
  }
  // Glass panels
  for (let i = 0; i < segs; i++) {
    const p0 = botPts[i];
    const p1 = botPts[i + 1];
    const p2 = topPts[i + 1];
    const p3 = topPts[i];
    mbGlass.addFlatQuad(p0, p1, p2, p3, colGlass, { groundY: yBase, aoStrength: 0.06, uvScale: 0.35 });
  }
  // Top continuous handrail & lower shoe rail
  mbMetal.addTube(topPts, 0.055, 6, colWoodTop, { groundY: yBase, aoStrength: 0.15 });
  mbMetal.addTube(botPts, 0.045, 5, colBronze, { groundY: yBase, aoStrength: 0.22 });
}

/**
 * Adds a sculpted palm tree anchored at (cx, y0, cz) with ringed trunk & arched pinnate fronds.
 */
function addPalmTree(mbBark, mbFoliage, cx, y0, cz, height, leanX, leanZ, seed, colTrunk, colLeafA, colLeafB) {
  const segs = 6;
  const trunkPts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const curve = t * t;
    trunkPts.push([cx + leanX * curve, y0 + height * t, cz + leanZ * curve]);
  }
  // Segmented tapered ringed trunk
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const p0 = trunkPts[i];
    const p1 = trunkPts[i + 1];
    const r0 = 0.28 * (1 - 0.38 * t0) * (i % 2 === 0 ? 1.07 : 0.96);
    const r1 = 0.26 * (1 - 0.38 * t1) * ((i + 1) % 2 === 0 ? 1.07 : 0.96);
    const midX = (p0[0] + p1[0]) * 0.5;
    const midZ = (p0[2] + p1[2]) * 0.5;
    const dy = p1[1] - p0[1];
    mbBark.addCylinder(midX, p0[1], midZ, r0, r1, dy * 1.06, 6, shadeColor(colTrunk, 0.88 + 0.16 * t0), {
      capTop: i === segs - 1,
      capBottom: i === 0,
      groundY: y0,
      aoStrength: 0.35,
    });
  }
  const crown = trunkPts[segs];
  const crownX = crown[0], crownY = crown[1], crownZ = crown[2];

  // Compact coconut/frond collar bulb
  mbFoliage.addSphere(crownX, crownY + 0.08, crownZ, 0.34, 0.28, 0.34, 4, 6, shadeColor(colLeafA, 0.72), {
    groundY: y0,
    aoStrength: 0.32,
  });

  // 12 arching palm fronds with diamond-profile curved leaflet ribbons
  const nFronds = 12;
  for (let f = 0; f < nFronds; f++) {
    const tier = f < 5 ? 0 : 1; // upper upright fronds vs lower drooping fronds
    const ang = seed * 1.7 + (TAU * f) / nFronds + tier * 0.25;
    const len = tier === 0 ? height * 0.34 : height * 0.44;
    const rise = tier === 0 ? 1.35 : 0.55;
    const droop = tier === 0 ? 1.15 : 2.10;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const sideX = -sa, sideZ = ca;
    const steps = 5;
    const leafCol = f % 2 === 0 ? colLeafA : colLeafB;

    let prevL = null, prevC = null, prevR = null;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const dist = len * u;
      const py = crownY + 0.18 + rise * Math.sin(u * Math.PI * 0.72) - droop * u * u;
      const w = Math.sin(u * Math.PI) * (tier === 0 ? 0.52 : 0.64) + 0.04;
      const vDrop = -0.18 * w;
      const cxp = crownX + ca * dist;
      const czp = crownZ + sa * dist;
      const pC = [cxp, py, czp];
      const pL = [cxp + sideX * w, py + vDrop, czp + sideZ * w];
      const pR = [cxp - sideX * w, py + vDrop, czp - sideZ * w];
      if (s > 0) {
        const shade = shadeColor(leafCol, 0.85 + 0.22 * u);
        mbFoliage.addFlatQuad(prevC, pC, pL, prevL, shade, { groundY: y0, aoStrength: 0.18 });
        mbFoliage.addFlatQuad(prevR, pR, pC, prevC, shade, { groundY: y0, aoStrength: 0.18 });
      }
      prevL = pL;
      prevC = pC;
      prevR = pR;
    }
  }
}

/**
 * Adds a rounded/chamfered stone planter with soil fill and agave/ornamental shrubs.
 */
function addPlanterWithAgave(mbStone, mbSoil, mbFoliage, cx, y0, cz, rx, rz, h, colStone, colSoil, colAgave) {
  const segs = 12;
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const a = (TAU * i) / segs;
    const ca = Math.cos(a), sa = Math.sin(a);
    // Superellipse curve for sleek modern mall planter
    const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.72);
    const sz = Math.sign(sa) * Math.pow(Math.abs(sa), 0.72);
    pts.push([sx, sz]);
  }
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[j];
    const oB0 = [cx + rx * x0, y0, cz + rz * z0];
    const oB1 = [cx + rx * x1, y0, cz + rz * z1];
    const oT0 = [cx + (rx + 0.12) * x0, y0 + h, cz + (rz + 0.12) * z0];
    const oT1 = [cx + (rx + 0.12) * x1, y0 + h, cz + (rz + 0.12) * z1];
    const iT0 = [cx + (rx - 0.24) * x0, y0 + h, cz + (rz - 0.24) * z0];
    const iT1 = [cx + (rx - 0.24) * x1, y0 + h, cz + (rz - 0.24) * z1];
    const iS0 = [cx + (rx - 0.26) * x0, y0 + h - 0.10, cz + (rz - 0.26) * z0];
    const iS1 = [cx + (rx - 0.26) * x1, y0 + h - 0.10, cz + (rz - 0.26) * z1];

    mbStone.addFlatQuad(oB0, oB1, oT1, oT0, colStone, { groundY: y0, aoStrength: 0.34 });
    mbStone.addFlatQuad(oT0, oT1, iT1, iT0, shadeColor(colStone, 1.04), { groundY: y0, aoStrength: 0.20 });
    mbSoil.addFlatQuad([cx, y0 + h - 0.10, cz], iS0, iS1, [cx, y0 + h - 0.10, cz], colSoil, { groundY: y0, aoStrength: 0.30 });
  }
  // Clustered agave rosettes flanking interior
  const count = Math.max(2, Math.round(Math.min(rx, rz) * 0.9));
  for (let k = 0; k < count; k++) {
    const ox = (count === 1 ? 0 : Math.cos((TAU * k) / count) * rx * 0.42);
    const oz = (count === 1 ? 0 : Math.sin((TAU * k) / count) * rz * 0.42);
    const blades = 7;
    for (let b = 0; b < blades; b++) {
      const ba = (TAU * b) / blades + k * 0.5;
      const bLen = 0.72 + (b % 2) * 0.24;
      const tipX = cx + ox + Math.cos(ba) * bLen;
      const tipZ = cz + oz + Math.sin(ba) * bLen;
      const sx = -Math.sin(ba) * 0.12;
      const sz = Math.cos(ba) * 0.12;
      mbFoliage.addFlatQuad(
        [cx + ox + sx, y0 + h - 0.04, cz + oz + sz],
        [cx + ox - sx, y0 + h - 0.04, cz + oz - sz],
        [tipX - sx * 0.1, y0 + h + 0.58 + (b % 2) * 0.2, tipZ - sz * 0.1],
        [tipX + sx * 0.1, y0 + h + 0.58 + (b % 2) * 0.2, tipZ + sz * 0.1],
        shadeColor(colAgave, 0.86 + (b % 3) * 0.09),
        { groundY: y0, aoStrength: 0.22 }
      );
    }
  }
}

/**
 * Adds a sleek escalator flight bridging (x0, y0, z0) -> (x1, y1, z1).
 */
function addEscalator(mbSteel, mbGlass, mbDark, x0, y0, z0, x1, y1, z1, width, colSteel, colGlass, colDark, colTrim) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const dy = y1 - y0;
  const lenXZ = Math.hypot(dx, dz) || 1;
  const ux = dx / lenXZ, uz = dz / lenXZ;
  const rx = -uz, rz = ux;
  const hw = width * 0.5;
  const trussD = Math.min(0.62, Math.max(0.28, y0 - 0.04));
  const railH = 0.96;

  // Underside truss box sides & bottom
  for (const s of [-1, 1]) {
    const ox = rx * (hw + 0.14) * s;
    const oz = rz * (hw + 0.14) * s;
    const ix = rx * hw * s;
    const iz = rz * hw * s;

    const pB0 = [x0 + ox, y0 - trussD, z0 + oz];
    const pB1 = [x1 + ox, y1 - trussD, z1 + oz];
    const pT0 = [x0 + ox, y0 + 0.08, z0 + oz];
    const pT1 = [x1 + ox, y1 + 0.08, z1 + oz];
    const iT0 = [x0 + ix, y0 + 0.08, z0 + iz];
    const iT1 = [x1 + ix, y1 + 0.08, z1 + iz];

    if (s > 0) {
      mbSteel.addFlatQuad(pB0, pB1, pT1, pT0, colSteel, { groundY: y0, aoStrength: 0.30 });
    } else {
      mbSteel.addFlatQuad(pB1, pB0, pT0, pT1, colSteel, { groundY: y0, aoStrength: 0.30 });
    }
    mbSteel.addFlatQuad(pT0, pT1, iT1, iT0, colTrim, { groundY: y0, aoStrength: 0.22 });

    // Clear balustrade glass strip
    const gB0 = [x0 + (hw + 0.07) * rx * s, y0 + 0.08, z0 + (hw + 0.07) * rz * s];
    const gB1 = [x1 + (hw + 0.07) * rx * s, y1 + 0.08, z1 + (hw + 0.07) * rz * s];
    const gT0 = [gB0[0], y0 + railH, gB0[2]];
    const gT1 = [gB1[0], y1 + railH, gB1[2]];
    mbGlass.addFlatQuad(gB0, gB1, gT1, gT0, colGlass, { groundY: y0, aoStrength: 0.06 });

    // Moving dark handrail tube
    mbDark.addTube(
      [
        [gB0[0] - ux * 0.4, y0 + railH, gB0[2] - uz * 0.4],
        [gB0[0], y0 + railH, gB0[2]],
        [gB1[0], y1 + railH, gB1[2]],
        [gB1[0] + ux * 0.4, y1 + railH, gB1[2] + uz * 0.4],
      ],
      0.065,
      5,
      colDark,
      { groundY: y0, aoStrength: 0.18 }
    );
  }
  // Underside soffit plate
  mbSteel.addFlatQuad(
    [x0 - rx * (hw + 0.14), y0 - trussD, z0 - rz * (hw + 0.14)],
    [x1 - rx * (hw + 0.14), y1 - trussD, z1 - rz * (hw + 0.14)],
    [x1 + rx * (hw + 0.14), y1 - trussD, z1 + rz * (hw + 0.14)],
    [x0 + rx * (hw + 0.14), y0 - trussD, z0 + rz * (hw + 0.14)],
    shadeColor(colSteel, 0.72),
    { groundY: y0, aoStrength: 0.40 }
  );
  // Stepped dark metal treads
  const nSteps = 18;
  const yaw = -Math.atan2(dz, dx);
  for (let i = 0; i < nSteps; i++) {
    const t = (i + 0.5) / nSteps;
    const sx = x0 + dx * t;
    const sy = y0 + dy * t;
    const sz = z0 + dz * t;
    mbDark.addBox(sx, sy - 0.10, sz, lenXZ / nSteps * 1.15, 0.22, width * 0.96, shadeColor(colDark, i % 2 === 0 ? 1.0 : 1.18), {
      yaw,
      groundY: y0,
      aoStrength: 0.25,
    });
  }
}

/**
 * Adds a café umbrella parasol + round table + 4 stools on terrace.
 */
function addCafeSet(mbWood, mbMetal, mbFabric, cx, y0, cz, colWood, colMetal, colFabric) {
  mbMetal.addCylinder(cx, y0, cz, 0.22, 0.18, 0.06, 8, colMetal, { groundY: y0, aoStrength: 0.30 });
  mbMetal.addCylinder(cx, y0 + 0.06, cz, 0.04, 0.04, 0.72, 6, colMetal, { groundY: y0, aoStrength: 0.28 });
  mbWood.addCylinder(cx, y0 + 0.76, cz, 0.68, 0.68, 0.06, 10, colWood, { groundY: y0, aoStrength: 0.22 });
  // Umbrella pole & octagonal sloped canopy
  mbMetal.addCylinder(cx, y0 + 0.80, cz, 0.032, 0.028, 2.05, 6, colMetal, { groundY: y0, aoStrength: 0.20 });
  mbFabric.addLathe(
    cx, y0 + 2.28, cz,
    [
      [1.82, 0.00],
      [1.85, 0.06],
      [0.10, 0.64],
      [0.02, 0.70],
    ],
    8,
    colFabric,
    { groundY: y0, aoStrength: 0.16 }
  );
  // 4 café chairs around table
  for (let i = 0; i < 4; i++) {
    const a = (TAU * i) / 4 + 0.4;
    const chx = cx + Math.cos(a) * 0.96;
    const chz = cz + Math.sin(a) * 0.96;
    mbMetal.addCylinder(chx, y0, chz, 0.035, 0.035, 0.44, 5, colMetal, { groundY: y0, aoStrength: 0.32 });
    mbWood.addCylinder(chx, y0 + 0.44, chz, 0.23, 0.23, 0.05, 8, shadeColor(colWood, 0.92), { groundY: y0, aoStrength: 0.25 });
    mbWood.addBox(chx + Math.cos(a) * 0.20, y0 + 0.68, chz + Math.sin(a) * 0.20, 0.05, 0.38, 0.34, colWood, {
      yaw: -a,
      groundY: y0,
      aoStrength: 0.20,
    });
  }
}

function buildGalerias() {
  const entry = loadQueueEntry("L13");
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L13_Plaza_Galerias_Gran_Atrio");

  // PBR Materials (Zero-Blue OLED warm palette)
  const matTravertine = scene.addMaterial("Travertino_Calido", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
  });
  const matPlazaStone = scene.addMaterial("Piedra_Cantera_Plaza", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matBasalt = scene.addMaterial("Basalto_Arquitectonico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.62,
  });
  const matBronze = scene.addMaterial("Bronce_Anodizado_Domo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.32,
  });
  const matSteelLight = scene.addMaterial("Acero_Champan_Costillas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.62,
    roughnessFactor: 0.34,
  });
  const matWood = scene.addMaterial("Madera_Parota_Soffit", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.66,
  });
  const matFoliage = scene.addMaterial("Follaje_Palma_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matSkylightGlass = scene.addMaterial("Cristal_Domo_Champan", {
    baseColorFactor: [1, 1, 1, 0.44],
    metallicFactor: 0.28,
    roughnessFactor: 0.14,
    doubleSided: true,
    alphaMode: "BLEND",
  });
  const matBalustradeGlass = scene.addMaterial("Cristal_Barandal_Bronce", {
    baseColorFactor: [1, 1, 1, 0.38],
    metallicFactor: 0.22,
    roughnessFactor: 0.12,
    doubleSided: true,
    alphaMode: "BLEND",
  });
  const matWater = scene.addMaterial("Agua_Fuente_Esmeralda", {
    baseColorFactor: [1, 1, 1, 0.88],
    metallicFactor: 0.35,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
  });
  const matAmberGlow = scene.addMaterial("Luminaria_Ambar_Atrio", {
    baseColorFactor: [1, 0.88, 0.64, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.95, 0.56, 0.18],
  });
  const matOrangeAccent = scene.addMaterial("Acento_Naranja_Galerias", {
    baseColorFactor: [1, 0.54, 0.14, 1],
    metallicFactor: 0.15,
    roughnessFactor: 0.30,
    emissiveFactor: [0.92, 0.38, 0.04],
  });

  // Linear Colors (strictly Zero-Blue)
  const colTravLight = hexToLinear("#E5D8C5");
  const colTravMid = hexToLinear("#C7A882");
  const colStonePave = hexToLinear("#D5C4AC");
  const colStoneDark = hexToLinear("#8C7D6B");
  const colBasalt = hexToLinear("#3A3632");
  const colCharcoal = hexToLinear("#2C2926");
  const colBronze = hexToLinear("#A87342");
  const colBrass = hexToLinear("#D8914E");
  const colSteelRib = hexToLinear("#DDD2C0");
  const colWood = hexToLinear("#9C6335");
  const colWoodDark = hexToLinear("#734522");
  const colSoil = hexToLinear("#4A392B");
  const colPalmA = hexToLinear("#3F6B3B");
  const colPalmB = hexToLinear("#568247");
  const colAgave = hexToLinear("#4F7652");
  const colSkylightTint = hexToLinear("#C9B496", 1.0);
  const colRailTint = hexToLinear("#B6A286", 1.0);
  const colStoreGlass = hexToLinear("#5B4E40", 1.0);
  const colWater = hexToLinear("#2E4D42", 1.0);
  const colWaterJet = hexToLinear("#EFE2CE", 0.65);
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colUmbrella = hexToLinear("#DFC8A6");
  const colUmbrellaAlt = hexToLinear("#C96B35");

  const childNodeIndices = [];

  // =========================================================================
  // 1. Exterior_Plinth_And_Plaza (strictly grounded at Y = 0.000 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Exterior_Plinth_And_Plaza");
    const mbPave = grp.addPrimitive(matPlazaStone, "plaza_paving_apron");
    const mbBasalt = grp.addPrimitive(matBasalt, "plaza_basalt_bands");
    const mbTrav = grp.addPrimitive(matTravertine, "plaza_planter_curbs");
    const mbWood = grp.addPrimitive(matWood, "plaza_terrace_wood");
    const mbBark = grp.addPrimitive(matWood, "plaza_palm_trunks");
    const mbLeaf = grp.addPrimitive(matFoliage, "plaza_palm_fronds");
    const mbFabric = grp.addPrimitive(matTravertine, "plaza_cafe_umbrellas");
    const mbGlow = grp.addPrimitive(matAmberGlow, "plaza_bollard_glow");

    // Main outer rounded-chamfered plaza slab (136 x 104 m, Y = 0.000 -> 0.45 m)
    mbPave.addBox(0, 0.14, 0, 136, 0.28, 104, shadeColor(colStoneDark, 0.90), { groundY: 0.0, aoStrength: 0.30, uvScale: 0.12 });
    mbPave.addBox(0, 0.365, 0, 133.5, 0.17, 101.5, colStonePave, { groundY: 0.0, aoStrength: 0.20, uvScale: 0.16 });

    // Basalt geometric paving carpet bands on +Z approach plaza (zero overlap with central runner)
    for (const kx of [-28.5, -19.0, 19.0, 28.5]) {
      mbBasalt.addBox(kx, 0.46, 39.5, 2.2, 0.04, 21.0, shadeColor(colBasalt, 1.05), { groundY: 0.45, aoStrength: 0.14 });
    }
    mbBasalt.addBox(-23.5, 0.465, 31.0, 27.0, 0.04, 2.6, colBasalt, { groundY: 0.45, aoStrength: 0.12 });
    mbBasalt.addBox(23.5, 0.465, 31.0, 27.0, 0.04, 2.6, colBasalt, { groundY: 0.45, aoStrength: 0.12 });
    mbBasalt.addBox(-37.0, 0.465, 48.0, 54.0, 0.04, 1.8, colBasalt, { groundY: 0.45, aoStrength: 0.12 });
    mbBasalt.addBox(37.0, 0.465, 48.0, 54.0, 0.04, 1.8, colBasalt, { groundY: 0.45, aoStrength: 0.12 });
    // Central grand approach carpet runner leading straight into portico & fountain court
    mbTrav.addBox(0, 0.475, 36.5, 18.0, 0.06, 24.0, colTravLight, { groundY: 0.45, aoStrength: 0.12 });

    // Grand wide front entry steps stepping Y = 0.0 -> 0.45 m along +Z edge
    for (let st = 0; st < 3; st++) {
      mbTrav.addBox(0, 0.075 + st * 0.15, 51.6 - st * 0.55, 52.0, 0.15, 0.65, shadeColor(colTravLight, 0.94 + st * 0.03), {
        groundY: 0.0,
        aoStrength: 0.24,
      });
    }

    // Terraced West Food-Court Promenade (X = -63..-42, Z = 10..42, stepping Y = 0.45 -> 1.85 -> 3.25 m)
    mbTrav.addBox(-52.5, 1.15, 26.0, 20.0, 1.40, 28.0, colTravMid, { groundY: 0.45, aoStrength: 0.28 });
    mbBasalt.addBox(-52.5, 1.86, 26.0, 20.4, 0.08, 28.4, colStoneDark, { groundY: 0.45, aoStrength: 0.18 });
    // Upper terrace deck linking to West wing arcade
    mbTrav.addBox(-56.5, 2.55, 22.0, 12.0, 1.40, 24.0, colTravLight, { groundY: 1.85, aoStrength: 0.24 });
    // Broad terrace approach stairs
    for (let st = 0; st < 7; st++) {
      mbTrav.addBox(-41.2 - st * 0.42, 0.55 + st * 0.20, 29.0, 0.52, 0.20, 9.0, shadeColor(colTravLight, 0.95), {
        groundY: 0.45,
        aoStrength: 0.22,
      });
    }
    // Café dining sets with parasols on terraced promenade
    const cafeCoords = [
      [-48.0, 1.90, 16.5], [-48.0, 1.90, 22.5], [-48.0, 1.90, 34.0], [-48.0, 1.90, 39.0],
      [-55.5, 3.25, 14.5], [-55.5, 3.25, 21.5], [-55.5, 3.25, 28.5],
      [48.5, 0.45, 20.0], [54.5, 0.45, 20.0], [51.5, 0.45, 26.5],
    ];
    for (let i = 0; i < cafeCoords.length; i++) {
      const [cx, cy, cz] = cafeCoords[i];
      addCafeSet(mbWood, mbBasalt, mbFabric, cx, cy, cz, colWood, colCharcoal, i % 2 === 0 ? colUmbrella : colUmbrellaAlt);
    }

    // 10 Sculpted exterior planter beds with royal/fan palms
    const planterSpecs = [
      [-28, 43.0, 4.2, 2.8, 0.72, 10.5, 0.9, 0.5, 1.1],
      [-16, 44.5, 3.8, 2.6, 0.72, 9.2, -0.7, 0.8, 2.3],
      [16, 44.5, 3.8, 2.6, 0.72, 9.6, 0.6, 0.7, 3.2],
      [28, 43.0, 4.2, 2.8, 0.72, 10.8, -0.8, 0.5, 4.1],
      [-58, 43.5, 4.5, 3.2, 0.85, 11.4, 1.0, -0.4, 5.2],
      [58, 40.5, 4.5, 3.2, 0.85, 11.0, -0.9, 0.6, 6.4],
      [-60, -14.0, 3.4, 5.0, 0.80, 10.2, -0.8, 0.4, 7.1],
      [-60, -32.0, 3.4, 4.6, 0.80, 9.5, -0.6, -0.5, 8.3],
      [60, -14.0, 3.4, 5.0, 0.80, 10.4, 0.7, 0.4, 9.2],
      [60, -32.0, 3.4, 4.6, 0.80, 9.8, 0.8, -0.6, 10.1],
    ];
    for (const [px, pz, rx, rz, h, pH, lx, lz, seed] of planterSpecs) {
      addPlanterWithAgave(mbTrav, mbBasalt, mbLeaf, px, 0.45, pz, rx, rz, h, colTravLight, colSoil, colAgave);
      addPalmTree(mbBark, mbLeaf, px, 0.45 + h - 0.1, pz, pH, lx, lz, seed, colWoodDark, colPalmA, colPalmB);
    }

    // 2 extra feature palms flanking the main plaza stairs
    for (const [px, pz, s] of [[-12.5, 48.0, 11.4], [12.5, 48.0, 12.1]]) {
      addPlanterWithAgave(mbTrav, mbBasalt, mbLeaf, px, 0.45, pz, 2.2, 2.2, 0.62, colTravMid, colSoil, colAgave);
      addPalmTree(mbBark, mbLeaf, px, 0.98, pz, 8.4, s > 11.8 ? 0.6 : -0.6, 0.5, s, colWoodDark, colPalmA, colPalmB);
    }

    // Warm plaza bollard lights lining approach walkways
    const bollardPos = [
      [-10.5, 36], [-10.5, 42], [-10.5, 48], [10.5, 36], [10.5, 42], [10.5, 48],
      [-34, 46], [-22, 47], [22, 47], [34, 46], [-38, 34], [38, 34],
      [-62, 12], [-62, 26], [62, 12], [62, 26],
    ];
    for (const [bx, bz] of bollardPos) {
      mbBasalt.addCylinder(bx, 0.45, bz, 0.18, 0.15, 0.95, 8, colCharcoal, { groundY: 0.45, aoStrength: 0.28 });
      mbGlow.addCylinder(bx, 1.18, bz, 0.16, 0.16, 0.20, 8, colAmber, { groundY: 1.1, aoStrength: 0.05 });
      mbBasalt.addCylinder(bx, 1.38, bz, 0.20, 0.18, 0.08, 8, colCharcoal, { groundY: 1.1, aoStrength: 0.15 });
    }

    childNodeIndices.push(scene.addNode({ name: "Exterior_Plinth_And_Plaza", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Main_Portico_Facade (curved travertine mall wings + grand colonnade)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Main_Portico_Facade");
    const mbTrav = grp.addPrimitive(matTravertine, "mall_facade_travertine");
    const mbBronze = grp.addPrimitive(matBronze, "mall_facade_bronze");
    const mbBasalt = grp.addPrimitive(matBasalt, "mall_facade_basalt");
    const mbWood = grp.addPrimitive(matWood, "portico_soffit_timber");
    const mbGlass = grp.addPrimitive(matBalustradeGlass, "mall_facade_glazing");
    const mbGlow = grp.addPrimitive(matAmberGlow, "mall_vitrine_glow");

    const yDeck = 0.45;
    const hWall = 15.2;

    // Sweeping outer curved mall enclosure shell (open front portal on +Z so atrium glows!)
    const wingBlocks = [
      // Back North wing (-Z)
      { cx: 0, cz: -38.5, sx: 102, sz: 12.0, h: hWall },
      // East side wing (+X)
      { cx: 51.0, cz: -7.5, sx: 13.0, sz: 62.0, h: hWall },
      // West side wing (-X)
      { cx: -51.0, cz: -7.5, sx: 13.0, sz: 62.0, h: hWall },
      // Front-East flanking pavilion (+X, +Z)
      { cx: 39.5, cz: 24.5, sx: 36.0, sz: 11.5, h: 14.6 },
      // Front-West flanking pavilion (-X, +Z)
      { cx: -39.5, cz: 24.5, sx: 36.0, sz: 11.5, h: 14.6 },
    ];
    for (const w of wingBlocks) {
      // Lower solid base plinth + recessed mid-level spandrel + upper parapet fascia
      mbBasalt.addBox(w.cx, yDeck + 0.6, w.cz, w.sx + 0.3, 1.2, w.sz + 0.3, colBasalt, { groundY: yDeck, aoStrength: 0.36 });
      mbTrav.addBox(w.cx, yDeck + w.h * 0.5, w.cz, w.sx, w.h, w.sz, colTravLight, { groundY: yDeck, aoStrength: 0.28, uvScale: 0.14 });
      // Crisp horizontal mid-band cornice (separating ground & upper retail tiers)
      mbTrav.addBox(w.cx, yDeck + 5.8, w.cz, w.sx + 1.1, 0.92, w.sz + 1.1, colTravMid, { groundY: yDeck, aoStrength: 0.24 });
      // Crown overhanging cornice parapet + recessed warm ballast roof slab
      mbTrav.addBox(w.cx, yDeck + w.h + 0.45, w.cz, w.sx + 1.6, 1.15, w.sz + 1.6, colTravMid, { groundY: yDeck, aoStrength: 0.20 });
      mbBasalt.addBox(w.cx, yDeck + w.h + 1.06, w.cz, Math.max(2, w.sx - 1.4), 0.14, Math.max(2, w.sz - 1.4), colStoneDark, { groundY: yDeck + w.h, aoStrength: 0.16 });
      mbBronze.addBox(w.cx, yDeck + w.h + 1.06, w.cz + w.sz * 0.5 + 0.55, w.sx + 1.3, 0.24, 0.28, colBronze, { groundY: yDeck + w.h, aoStrength: 0.16 });
      mbBronze.addBox(w.cx, yDeck + w.h + 1.06, w.cz - w.sz * 0.5 - 0.55, w.sx + 1.3, 0.24, 0.28, colBronze, { groundY: yDeck + w.h, aoStrength: 0.16 });
    }

    // Sculpted rounded sweeping corner drums (4 corners of the mall massing)
    const corners = [
      [51.5, -38.5], [-51.5, -38.5], [51.5, 24.5], [-51.5, 24.5],
    ];
    for (const [cx, cz] of corners) {
      mbTrav.addLathe(
        cx, yDeck, cz,
        [
          [7.4, 0.0],
          [7.4, 1.2],
          [7.0, 1.25],
          [7.0, 5.4],
          [7.55, 5.65],
          [7.55, 6.25],
          [7.0, 6.45],
          [7.0, 14.5],
          [7.85, 14.9],
          [7.85, 16.0],
          [7.1, 16.25],
          [0.0, 16.25],
        ],
        24,
        colTravMid,
        { groundY: yDeck, aoStrength: 0.28 }
      );
      // Curved bronze vertical corner accent louvers
      for (let k = 0; k < 6; k++) {
        const a = Math.atan2(cz, cx) - 0.75 + k * 0.30;
        const fx = cx + 7.25 * Math.cos(a);
        const fz = cz + 7.25 * Math.sin(a);
        mbBronze.addBox(fx, yDeck + 10.4, fz, 0.45, 7.6, 0.22, colBrass, { yaw: -a, groundY: yDeck, aoStrength: 0.22 });
      }
    }

    // Rhythmic recessed retail vitrines & bronze vertical pilasters along exterior flanks
    const addBayRow = (x0, z0, x1, z1, normalX, normalZ, count) => {
      const yaw = -Math.atan2(normalZ, normalX);
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const bx = x0 + (x1 - x0) * t;
        const bz = z0 + (z1 - z0) * t;
        // Ground-floor warm illuminated storefront glass + dark bronze surround
        mbBasalt.addBox(bx + normalX * 0.14, yDeck + 3.05, bz + normalZ * 0.14, 0.34, 4.2, 4.6, colCharcoal, { yaw, groundY: yDeck, aoStrength: 0.28 });
        mbGlow.addBox(bx + normalX * 0.20, yDeck + 2.95, bz + normalZ * 0.20, 0.12, 3.6, 4.0, colAmber, { yaw, groundY: yDeck, aoStrength: 0.10 });
        mbGlass.addBox(bx + normalX * 0.30, yDeck + 3.05, bz + normalZ * 0.30, 0.06, 3.85, 4.2, colStoreGlass, { yaw, groundY: yDeck, aoStrength: 0.06 });
        // Upper-level clerestory window bay
        mbBasalt.addBox(bx + normalX * 0.14, yDeck + 10.4, bz + normalZ * 0.14, 0.34, 5.8, 4.4, colCharcoal, { yaw, groundY: yDeck, aoStrength: 0.22 });
        mbGlass.addBox(bx + normalX * 0.28, yDeck + 10.4, bz + normalZ * 0.28, 0.06, 5.3, 4.0, colStoreGlass, { yaw, groundY: yDeck, aoStrength: 0.08 });
        // Vertical bronze mullion fins between bays
        if (i < count - 1) {
          const px = x0 + (x1 - x0) * ((i + 1) / count);
          const pz = z0 + (z1 - z0) * ((i + 1) / count);
          mbBronze.addBox(px + normalX * 0.38, yDeck + 8.0, pz + normalZ * 0.38, 0.56, 13.8, 0.42, colBronze, { yaw, groundY: yDeck, aoStrength: 0.24 });
        }
      }
    };
    addBayRow(-44, 30.2, -26, 30.2, 0, 1, 3);
    addBayRow(26, 30.2, 44, 30.2, 0, 1, 3);
    addBayRow(-57.6, -28, -57.6, 14, -1, 0, 7);
    addBayRow(57.6, -28, 57.6, 14, 1, 0, 7);
    addBayRow(-42, -44.6, 42, -44.6, 0, -1, 12);

    // Rooftop recessed mechanical louver penthouses tucked along North rear edge
    for (const mx of [-28, 28]) {
      mbBasalt.addBox(mx, yDeck + hWall + 2.1, -39.0, 16.0, 2.2, 7.5, colStoneDark, { groundY: yDeck + hWall, aoStrength: 0.28 });
      mbBronze.addBox(mx, yDeck + hWall + 3.28, -39.0, 16.4, 0.24, 7.9, colBronze, { groundY: yDeck + hWall, aoStrength: 0.20 });
    }

    // ---- Monumental Stone Colonnade Entrance Portico (+Z, X = -22..+22, Z = 22..33.5) ----
    // 8 paired tall fluted travertine columns with Attic base & bronze Doric capital
    const colPositions = [-20.5, -15.5, -10.5, -5.5, 5.5, 10.5, 15.5, 20.5];
    for (const cx of colPositions) {
      for (const cz of [25.6, 30.8]) {
        mbTrav.addBox(cx, yDeck + 0.22, cz, 1.85, 0.44, 1.85, colTravMid, { groundY: yDeck, aoStrength: 0.34 });
        mbTrav.addLathe(
          cx, yDeck + 0.44, cz,
          [
            [0.82, 0.0], [0.85, 0.14], [0.72, 0.28], [0.78, 0.42], [0.68, 0.54],
          ],
          16,
          colTravLight,
          { groundY: yDeck, aoStrength: 0.30 }
        );
        mbTrav.addCylinder(cx, yDeck + 0.98, cz, 0.68, 0.58, 10.35, 24, colTravLight, {
          flutes: 12,
          fluteDepth: 0.07,
          rings: 3,
          entasis: 0.025,
          capTop: false,
          capBottom: false,
          groundY: yDeck,
          aoStrength: 0.30,
        });
        mbBronze.addLathe(
          cx, yDeck + 11.33, cz,
          [
            [0.58, 0.0], [0.76, 0.24], [0.92, 0.50], [0.92, 0.62],
          ],
          16,
          colBrass,
          { groundY: yDeck + 10, aoStrength: 0.22 }
        );
        mbTrav.addBox(cx, yDeck + 12.12, cz, 1.80, 0.34, 1.80, colTravMid, { groundY: yDeck + 10, aoStrength: 0.22 });
      }
    }

    // Sweeping arched projecting portico canopy slab with warm parota-wood slatted soffit
    const portSegs = 22;
    for (let i = 0; i < portSegs; i++) {
      const u0 = -1 + (2 * i) / portSegs;
      const u1 = -1 + (2 * (i + 1)) / portSegs;
      const x0 = u0 * 24.5, x1 = u1 * 24.5;
      // Gentle forward bow in +Z and upward arch crest at center
      const zOut0 = 33.4 + 3.8 * (1 - u0 * u0);
      const zOut1 = 33.4 + 3.8 * (1 - u1 * u1);
      const zIn = 21.8;
      const yBot0 = yDeck + 12.25 + 1.45 * (1 - u0 * u0);
      const yBot1 = yDeck + 12.25 + 1.45 * (1 - u1 * u1);
      const yTop0 = yBot0 + 1.95;
      const yTop1 = yBot1 + 1.95;

      // Top fascia deck
      mbTrav.addFlatQuad([x0, yTop0, zIn], [x0, yTop0, zOut0], [x1, yTop1, zOut1], [x1, yTop1, zIn], colTravLight, { groundY: yDeck + 11, aoStrength: 0.20 });
      // Wood coffered soffit underside
      mbWood.addFlatQuad([x0, yBot0, zOut0], [x0, yBot0, zIn], [x1, yBot1, zIn], [x1, yBot1, zOut1], colWood, { groundY: yDeck + 11, aoStrength: 0.34 });
      // Sweeping front curved fascia
      mbTrav.addFlatQuad([x0, yBot0, zOut0], [x1, yBot1, zOut1], [x1, yTop1, zOut1], [x0, yTop0, zOut0], colTravMid, { groundY: yDeck + 11, aoStrength: 0.22 });
      // Bronze top & bottom canopy trim moldings
      mbBronze.addTube([[x0, yTop0 - 0.1, zOut0 + 0.14], [x1, yTop1 - 0.1, zOut1 + 0.14]], 0.14, 5, colBrass, { groundY: yDeck + 11, aoStrength: 0.16 });
      mbBronze.addTube([[x0, yBot0 + 0.08, zOut0 + 0.12], [x1, yBot1 + 0.08, zOut1 + 0.12]], 0.10, 5, colBronze, { groundY: yDeck + 11, aoStrength: 0.18 });
      // Warm amber soffit linear light strips every 2nd bay
      if (i % 2 === 0) {
        const xm = (x0 + x1) * 0.5;
        const ym = (yBot0 + yBot1) * 0.5 - 0.04;
        const zm = 28.2 + 1.8 * (1 - ((u0 + u1) * 0.5) ** 2);
        mbGlow.addBox(xm, ym, zm, 0.38, 0.10, 6.2, colAmber, { groundY: ym, aoStrength: 0.05 });
      }
    }

    childNodeIndices.push(scene.addNode({ name: "Main_Portico_Facade", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Curved_Skylight_Rib_Dome (the iconic elliptical glass-and-steel vault)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Curved_Skylight_Rib_Dome");
    const mbDrum = grp.addPrimitive(matTravertine, "skylight_drum_collar");
    const mbSteel = grp.addPrimitive(matSteelLight, "skylight_arch_ribs");
    const mbBronze = grp.addPrimitive(matBronze, "skylight_purlins_bronze");
    const mbGlass = grp.addPrimitive(matSkylightGlass, "skylight_champagne_glass");
    const mbGlow = grp.addPrimitive(matAmberGlow, "atrium_oculus_chandeliers");

    const cz = -7.0;
    const rxBase = 37.5, rzBase = 25.5;
    const rxTop = 9.0, rzTop = 5.8;
    const ySpring = 15.2;
    const yCrown = 24.4;

    // Elliptical clerestory stone drum collar connecting mall wings to skylight dome
    addEllipticDeckRing(mbDrum, 0, cz, 14.3, 15.5, rxBase - 1.2, rzBase - 1.2, rxBase + 1.6, rzBase + 1.6, 0, TAU, 48, colTravMid, {
      groundY: 13.0,
      aoStrength: 0.28,
      soffitColor: shadeColor(colTravMid, 0.72),
    });
    // Slim bronze drip coping ring around springline
    const springRingPts = [];
    for (let i = 0; i <= 48; i++) {
      const a = (TAU * i) / 48;
      springRingPts.push([(rxBase + 1.1) * Math.cos(a), 15.58, cz + (rzBase + 1.1) * Math.sin(a)]);
    }
    mbBronze.addTube(springRingPts, 0.22, 6, colBronze, { groundY: 14.0, aoStrength: 0.20 });

    // Dome profile function: smooth soaring super-elliptical arch vault
    const domePoint = (a, t) => {
      // t in [0..1] from springline to oculus compression ring
      const rx = rxBase + (rxTop - rxBase) * (1 - Math.cos(t * Math.PI * 0.5));
      const rz = rzBase + (rzTop - rzBase) * (1 - Math.cos(t * Math.PI * 0.5));
      const y = ySpring + (yCrown - ySpring) * Math.sin(t * Math.PI * 0.52);
      return [rx * Math.cos(a), y, cz + rz * Math.sin(a)];
    };

    const nRibs = 20;
    const nRings = 7;

    // Translucent champagne-tinted glazed skylight vault panels
    for (let r = 0; r < nRings; r++) {
      const t0 = r / nRings;
      const t1 = (r + 1) / nRings;
      for (let k = 0; k < nRibs * 2; k++) {
        const a0 = (TAU * k) / (nRibs * 2);
        const a1 = (TAU * (k + 1)) / (nRibs * 2);
        const p00 = domePoint(a0, t0);
        const p10 = domePoint(a1, t0);
        const p11 = domePoint(a1, t1);
        const p01 = domePoint(a0, t1);
        mbGlass.addFlatQuad(
          p00, p10, p11, p01,
          shadeColor(colSkylightTint, 0.94 + 0.08 * (r / nRings)),
          { groundY: ySpring, aoStrength: 0.06, uvScale: 0.16 }
        );
      }
    }

    // 20 Primary curved arched structural steel ribs (deep upper & lower chord trusses)
    for (let k = 0; k < nRibs; k++) {
      const a = (TAU * k) / nRibs;
      const outerPts = [];
      const innerPts = [];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        const p = domePoint(a, t);
        outerPts.push([p[0], p[1] + 0.24, p[2]]);
        innerPts.push([p[0] * 0.985, p[1] - 0.55, cz + (p[2] - cz) * 0.985]);
      }
      mbSteel.addTube(outerPts, 0.28, 6, colSteelRib, { groundY: ySpring, aoStrength: 0.18 });
      mbBronze.addTube(innerPts, 0.16, 5, colBronze, { groundY: ySpring, aoStrength: 0.26 });
      // Truss web struts joining outer & inner chords
      for (let s = 1; s < 12; s += 2) {
        mbSteel.addTube([outerPts[s], innerPts[s]], 0.075, 4, colBrass, { groundY: ySpring, aoStrength: 0.22 });
      }
      // Diagonal bracing web between adjacent nodes
      const aNext = (TAU * (k + 1)) / nRibs;
      for (let s = 1; s < nRings; s += 2) {
        const t0 = s / nRings;
        const t1 = (s + 1) / nRings;
        mbSteel.addTube([domePoint(a, t0), domePoint(aNext, t1)], 0.065, 4, colSteelRib, { groundY: ySpring, aoStrength: 0.16 });
      }
    }

    // 6 Concentric elliptical purlin ring beams binding all ribs
    for (let r = 1; r <= nRings; r++) {
      const t = r / nRings;
      const pts = [];
      for (let i = 0; i <= 48; i++) {
        const a = (TAU * i) / 48;
        const p = domePoint(a, t);
        pts.push([p[0], p[1] + 0.08, p[2]]);
      }
      const rad = r === nRings ? 0.34 : 0.15;
      mbBronze.addTube(pts, rad, 6, r === nRings ? colBrass : colSteelRib, { groundY: ySpring, aoStrength: 0.18 });
    }

    // Raised stepped glazed lantern cupola crowning the compression oculus (reaching ~25.6 m!)
    addEllipticDeckRing(mbSteel, 0, cz, yCrown - 0.1, yCrown + 0.65, rxTop - 0.8, rzTop - 0.8, rxTop + 0.8, rzTop + 0.8, 0, TAU, 36, colSteelRib, {
      groundY: yCrown - 1,
      aoStrength: 0.20,
    });
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const p0 = [(rxTop - 0.2) * Math.cos(a), yCrown + 0.65, cz + (rzTop - 0.2) * Math.sin(a)];
      const p1 = [1.2 * Math.cos(a), yCrown + 1.15, cz + 0.8 * Math.sin(a)];
      mbBronze.addTube([p0, p1], 0.11, 5, colBrass, { groundY: yCrown, aoStrength: 0.14 });
      const aNext = (TAU * (k + 1)) / 16;
      const p0n = [(rxTop - 0.2) * Math.cos(aNext), yCrown + 0.65, cz + (rzTop - 0.2) * Math.sin(aNext)];
      const p1n = [1.2 * Math.cos(aNext), yCrown + 1.15, cz + 0.8 * Math.sin(aNext)];
      mbGlass.addFlatQuad(p0, p0n, p1n, p1, colSkylightTint, { groundY: yCrown, aoStrength: 0.04 });
    }
    mbBronze.addLathe(0, yCrown + 1.05, cz, [[1.4, 0.0], [1.4, 0.22], [0.2, 0.34], [0.0, 0.36]], 16, colBrass, { groundY: yCrown, aoStrength: 0.12 });

    // Suspended warm amber elliptical ring chandeliers floating delicately inside atrium
    const chSpecs = [
      { y: 18.8, rx: 11.5, rz: 7.4, rad: 0.24 },
      { y: 16.4, rx: 7.2, rz: 4.8, rad: 0.20 },
    ];
    for (const ch of chSpecs) {
      const ringPts = [];
      for (let i = 0; i <= 36; i++) {
        const a = (TAU * i) / 36;
        ringPts.push([ch.rx * Math.cos(a), ch.y, cz + ch.rz * Math.sin(a)]);
      }
      mbGlow.addTube(ringPts, ch.rad, 6, colAmber, { groundY: ch.y - 2, aoStrength: 0.05 });
      for (let s = 0; s < 8; s++) {
        const a = (TAU * s) / 8;
        mbSteel.addTube(
          [
            [ch.rx * Math.cos(a), ch.y + 0.2, cz + ch.rz * Math.sin(a)],
            [(rxTop * 0.95) * Math.cos(a), yCrown, cz + (rzTop * 0.95) * Math.sin(a)],
          ],
          0.035,
          4,
          colSteelRib,
          { groundY: ch.y, aoStrength: 0.12 }
        );
      }
    }

    childNodeIndices.push(scene.addNode({ name: "Curved_Skylight_Rib_Dome", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Mezzanine_Galleries_And_Rails (2 cantilevered tiers + balustrades + escalators)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mezzanine_Galleries_And_Rails");
    const mbTrav = grp.addPrimitive(matTravertine, "mezzanine_slab_travertine");
    const mbWood = grp.addPrimitive(matWood, "mezzanine_wood_accents");
    const mbBronze = grp.addPrimitive(matBronze, "mezzanine_rail_metal");
    const mbBasalt = grp.addPrimitive(matBasalt, "mezzanine_escalator_dark");
    const mbGlass = grp.addPrimitive(matBalustradeGlass, "mezzanine_glass_rails");
    const mbGlow = grp.addPrimitive(matAmberGlow, "mezzanine_cove_lights");
    const mbLeaf = grp.addPrimitive(matFoliage, "mezzanine_planter_foliage");

    const cz = -7.0;
    // Open front C/horseshoe arc spanning from ~+0.92 rad around North (-PI/2) to +2.22 rad (leaving +Z entrance open!)
    const aStart = 0.88 - TAU; // wraps back through -PI/2 cleanly? Let's trace exact angle:
    // On XZ plane: cos(a)=X, sin(a)=Z. Front (+Z) is a = +PI/2 (1.57).
    // Leave opening around +PI/2 from 1.02 to 2.12 => arc runs from 2.12 to TAU + 1.02!
    const arc0 = 2.02;
    const arc1 = TAU + 1.12;

    const tiers = [
      { yTop: 5.4, thick: 0.72, rxIn: 24.5, rzIn: 16.5, rxOut: 44.5, rzOut: 31.5 },
      { yTop: 10.6, thick: 0.78, rxIn: 26.2, rzIn: 17.8, rxOut: 44.5, rzOut: 31.5 },
    ];
    for (const tr of tiers) {
      addEllipticDeckRing(mbTrav, 0, cz, tr.yTop - tr.thick, tr.yTop, tr.rxIn, tr.rzIn, tr.rxOut, tr.rzOut, arc0, arc1, 40, colTravLight, {
        groundY: 0.45,
        aoStrength: 0.34,
        soffitColor: shadeColor(colTravMid, 0.78),
      });
      // Warm amber linear cove-light strip tucked under curved lip
      const covePts = [];
      for (let i = 0; i <= 40; i++) {
        const a = arc0 + ((arc1 - arc0) * i) / 40;
        covePts.push([(tr.rxIn + 0.35) * Math.cos(a), tr.yTop - tr.thick - 0.08, cz + (tr.rzIn + 0.35) * Math.sin(a)]);
      }
      mbGlow.addTube(covePts, 0.09, 5, colAmber, { groundY: tr.yTop - 2, aoStrength: 0.06 });

      // Curved glass balustrade along inner gallery lip
      addEllipticGlassRail(mbGlass, mbBronze, 0, cz, tr.yTop, tr.rxIn + 0.25, tr.rzIn + 0.25, arc0, arc1, 40, colRailTint, colBronze, colWood);

      // Supporting perimeter atrium structural piers along gallery outer/mid arc
      const pierCount = 12;
      for (let p = 0; p <= pierCount; p++) {
        const a = arc0 + ((arc1 - arc0) * p) / pierCount;
        const px = (tr.rxIn + 2.8) * Math.cos(a);
        const pz = cz + (tr.rzIn + 2.8) * Math.sin(a);
        const hCol = tr.yTop - tr.thick - 0.45;
        if (tr.yTop < 6) {
          mbTrav.addCylinder(px, 0.45, pz, 0.62, 0.56, hCol, 14, colTravMid, { groundY: 0.45, aoStrength: 0.34 });
        } else {
          mbTrav.addCylinder(px, 5.4, pz, 0.52, 0.48, 4.45, 14, colTravLight, { groundY: 5.4, aoStrength: 0.30 });
        }
      }

      // Warm backlit interior retail arcade bands along inner wall
      for (let p = 0; p < 14; p++) {
        const a = arc0 + 0.2 + ((arc1 - arc0 - 0.4) * (p + 0.5)) / 14;
        const vx = (tr.rxOut - 0.8) * Math.cos(a);
        const vz = cz + (tr.rzOut - 0.8) * Math.sin(a);
        const yaw = -a;
        mbGlow.addBox(vx, tr.yTop + 2.15, vz, 0.24, 3.2, 4.6, colAmber, { yaw, groundY: tr.yTop, aoStrength: 0.10 });
        mbWood.addBox(vx - 0.25 * Math.cos(a), tr.yTop + 3.95, vz - 0.25 * Math.sin(a), 0.72, 0.48, 5.2, colWoodDark, { yaw, groundY: tr.yTop, aoStrength: 0.22 });
      }
    }

    // 4 Sculpted Escalators linking Ground (0.45) -> L1 (5.4) -> L2 (10.6)
    addEscalator(mbBronze, mbGlass, mbBasalt, -17.5, 0.45, 8.5, -23.0, 5.4, -1.5, 1.5, colTravMid, colRailTint, colCharcoal, colBrass);
    addEscalator(mbBronze, mbGlass, mbBasalt, 17.5, 0.45, 8.5, 23.0, 5.4, -1.5, 1.5, colTravMid, colRailTint, colCharcoal, colBrass);
    addEscalator(mbBronze, mbGlass, mbBasalt, -23.5, 5.4, -12.5, -18.5, 10.6, -21.0, 1.5, colTravMid, colRailTint, colCharcoal, colBrass);
    addEscalator(mbBronze, mbGlass, mbBasalt, 23.5, 5.4, -12.5, 18.5, 10.6, -21.0, 1.5, colTravMid, colRailTint, colCharcoal, colBrass);

    // Indoor mezzanine hanging greenery accents along L1 lip
    for (let k = 0; k < 10; k++) {
      const a = arc0 + 0.35 + ((arc1 - arc0 - 0.7) * k) / 9;
      const gx = 26.2 * Math.cos(a);
      const gz = cz + 17.8 * Math.sin(a);
      mbWood.addBox(gx, 5.65, gz, 1.4, 0.52, 0.9, colWood, { yaw: -a, groundY: 5.4, aoStrength: 0.26 });
      mbLeaf.addSphere(gx, 6.18, gz, 0.72, 0.48, 0.56, 5, 7, k % 2 === 0 ? colPalmA : colAgave, { groundY: 5.4, aoStrength: 0.24 });
    }

    childNodeIndices.push(scene.addNode({ name: "Mezzanine_Galleries_And_Rails", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Central_Atrium_Fountain_Court (stepped basin, lotus cascade & water jets)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Central_Atrium_Fountain_Court");
    const mbTrav = grp.addPrimitive(matTravertine, "fountain_basin_stone");
    const mbBasalt = grp.addPrimitive(matBasalt, "fountain_basalt_inlay");
    const mbBronze = grp.addPrimitive(matBronze, "fountain_bronze_sculpture");
    const mbWood = grp.addPrimitive(matWood, "fountain_bench_timber");
    const mbWater = grp.addPrimitive(matWater, "fountain_water_surface");
    const mbGlow = grp.addPrimitive(matAmberGlow, "fountain_underwater_lights");

    const cz = -7.0;
    const yFloor = 0.45;

    // Decorative radial travertine & basalt medallion apron floor
    mbBasalt.addLathe(0, yFloor, cz, [[0, 0], [15.5, 0], [15.5, 0.04], [0, 0.04]], 40, shadeColor(colStoneDark, 0.88), { groundY: yFloor, aoStrength: 0.16 });
    mbTrav.addRing(0, yFloor + 0.04, cz, 12.2, 13.4, 0.03, 40, colTravLight, { groundY: yFloor, aoStrength: 0.12 });

    // Multi-tier sculpted elliptical fountain basin rim (16 x 11 m scaled lathe!)
    mbTrav.addLathe(
      0, yFloor, cz,
      [
        [8.4, 0.0],
        [8.6, 0.22],
        [8.2, 0.34],
        [8.2, 0.84],
        [8.55, 0.96],
        [8.55, 1.14],
        [7.65, 1.14],
        [7.65, 0.40],
        [0.0, 0.40],
      ],
      40,
      colTravLight,
      { groundY: yFloor, aoStrength: 0.28 }
    );
    // Basalt inner coping ring + dark basin floor
    mbBasalt.addRing(0, yFloor + 0.41, cz, 0.05, 7.64, 0.05, 32, colBasalt, { groundY: yFloor, aoStrength: 0.30 });

    // Shimmering warm-emerald fountain water mirror disk
    mbWater.addLathe(0, yFloor + 0.94, cz, [[0, 0], [7.68, 0], [7.68, 0.02], [0, 0.02]], 36, colWater, { groundY: yFloor + 0.5, aoStrength: 0.10 });

    // Glowing underwater amber ring halo
    const lightPts = [];
    for (let i = 0; i <= 32; i++) {
      const a = (TAU * i) / 32;
      lightPts.push([4.2 * Math.cos(a), yFloor + 0.72, cz + 4.2 * Math.sin(a)]);
    }
    mbGlow.addTube(lightPts, 0.09, 5, colAmber, { groundY: yFloor + 0.5, aoStrength: 0.04 });

    // 3-tier sculpted bronze & stone lotus cascade centerpiece
    mbBronze.addLathe(
      0, yFloor + 0.45, cz,
      [
        [2.65, 0.00], [2.40, 0.48], [1.45, 0.72],
        [2.95, 1.32], [3.08, 1.56], [2.72, 1.62], [1.05, 1.24],
        [1.92, 2.38], [2.04, 2.58], [1.74, 2.62], [0.72, 2.34],
        [1.18, 3.40], [1.26, 3.56], [0.98, 3.60], [0.42, 3.42],
        [0.42, 3.92], [0.00, 4.02],
      ],
      32,
      colBronze,
      { groundY: yFloor + 0.45, aoStrength: 0.24 }
    );

    // Sweeping abstract double-helix bronze ribbon sculpture crowning fountain (~7.6 m tall!)
    for (const phase of [0, Math.PI]) {
      const spiral = [];
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const a = phase + u * Math.PI * 2.1;
        const r = 1.15 * Math.sin(u * Math.PI) + 0.14;
        const y = yFloor + 4.0 + u * 3.1;
        spiral.push([r * Math.cos(a), y, cz + r * Math.sin(a)]);
      }
      mbBronze.addTube(spiral, 0.12, 6, colBrass, { groundY: yFloor + 3.5, aoStrength: 0.16 });
    }

    // 16 graceful parabolic water-arc jets leaping into central cascade
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const jetPts = [];
      for (let s = 0; s <= 10; s++) {
        const u = s / 10;
        const r = 6.9 - u * 4.8;
        const y = yFloor + 0.98 + 2.85 * Math.sin(u * Math.PI) * 0.92;
        jetPts.push([r * Math.cos(a), y, cz + r * Math.sin(a)]);
      }
      mbWater.addTube(jetPts, 0.055, 5, colWaterJet, { groundY: yFloor + 0.9, aoStrength: 0.05 });
    }

    // 4 curved travertine & parota-timber courtyard benches wrapping the fountain
    for (let b = 0; b < 4; b++) {
      const a0 = (TAU * b) / 4 + 0.26;
      const a1 = a0 + (Math.PI * 0.5) - 0.52;
      addEllipticDeckRing(mbTrav, 0, cz, yFloor, yFloor + 0.42, 10.6, 10.6, 11.4, 11.4, a0, a1, 10, colTravMid, { groundY: yFloor, aoStrength: 0.28 });
      addEllipticDeckRing(mbWood, 0, cz, yFloor + 0.42, yFloor + 0.52, 10.45, 10.45, 11.55, 11.55, a0, a1, 10, colWood, { groundY: yFloor, aoStrength: 0.22 });
    }

    // 4 tall warm bronze atrium torchiere lamps framing fountain corners
    for (let l = 0; l < 4; l++) {
      const a = (TAU * l) / 4 + Math.PI * 0.25;
      const lx = 13.6 * Math.cos(a);
      const lz = cz + 13.6 * Math.sin(a);
      mbBronze.addLathe(lx, yFloor, lz, [[0.34, 0], [0.22, 0.45], [0.10, 4.6], [0.28, 4.9], [0.16, 5.1]], 10, colCharcoal, { groundY: yFloor, aoStrength: 0.28 });
      mbGlow.addSphere(lx, yFloor + 5.25, lz, 0.30, 0.36, 0.30, 8, 10, colAmber, { groundY: yFloor + 4.8, aoStrength: 0.04 });
    }

    childNodeIndices.push(scene.addNode({ name: "Central_Atrium_Fountain_Court", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Entrance_Sign_Pylon (sleek 18.5 m plaza monument sign totem)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Entrance_Sign_Pylon");
    const mbTrav = grp.addPrimitive(matTravertine, "pylon_stone_blades");
    const mbBasalt = grp.addPrimitive(matBasalt, "pylon_steel_spine");
    const mbBronze = grp.addPrimitive(matBronze, "pylon_bronze_frames");
    const mbOrange = grp.addPrimitive(matOrangeAccent, "pylon_orange_beacon");
    const mbGlow = grp.addPrimitive(matAmberGlow, "pylon_tenant_lightboxes");
    const mbLeaf = grp.addPrimitive(matFoliage, "pylon_base_agave");

    const px = 46.0;
    const pz = 42.5;
    const yaw = -0.32;

    // Grounded stepped plinth directly at Y = 0.000..1.35 m
    mbBasalt.addBox(px, 0.225, pz, 8.8, 0.45, 4.2, colBasalt, { yaw, groundY: 0.0, aoStrength: 0.30 });
    mbTrav.addBox(px, 0.85, pz, 7.6, 0.82, 3.2, colTravMid, { yaw, groundY: 0.0, aoStrength: 0.26 });
    mbTrav.addBox(px, 1.38, pz, 6.2, 0.30, 2.5, colTravLight, { yaw, groundY: 0.0, aoStrength: 0.20 });

    // Flanking low agave accents on plinth ends
    for (const s of [-1, 1]) {
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      const ax = px + s * 3.1 * c;
      const az = pz - s * 3.1 * sn;
      mbLeaf.addSphere(ax, 1.48, az, 0.65, 0.42, 0.65, 5, 6, colAgave, { groundY: 1.2, aoStrength: 0.24 });
    }

    // Main chamfered dark-charcoal spine rising to 17.8 m
    mbBasalt.addBox(px, 9.6, pz, 3.8, 16.4, 1.25, colCharcoal, { yaw, groundY: 1.4, aoStrength: 0.24 });

    // Sweeping curved warm-travertine flanking fin blades
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    for (const s of [-1, 1]) {
      const bladeSegs = 10;
      for (let i = 0; i < bladeSegs; i++) {
        const t0 = i / bladeSegs;
        const t1 = (i + 1) / bladeSegs;
        const y0 = 1.45 + t0 * 16.8;
        const y1 = 1.45 + t1 * 16.8;
        const w0 = 0.85 + 0.45 * Math.sin(t0 * Math.PI);
        const w1 = 0.85 + 0.45 * Math.sin(t1 * Math.PI);
        const ox0 = s * (1.9 + 0.55 * Math.sin(t0 * Math.PI * 0.85));
        const ox1 = s * (1.9 + 0.55 * Math.sin(t1 * Math.PI * 0.85));
        mbTrav.addBox(
          px + (ox0 + ox1) * 0.5 * c,
          (y0 + y1) * 0.5,
          pz - (ox0 + ox1) * 0.5 * sn,
          (w0 + w1) * 0.5,
          (y1 - y0) * 1.04,
          1.62,
          s < 0 ? colTravLight : colTravMid,
          { yaw, groundY: 1.4, aoStrength: 0.20 }
        );
      }
    }

    // Luminous signature #FF6B00 orange vertical beacon accent blade rising to 18.6 m
    const oxOff = -0.35;
    mbOrange.addBox(px + oxOff * c, 10.1, pz - oxOff * sn, 0.34, 17.2, 1.88, colOrange, { yaw, groundY: 1.4, aoStrength: 0.04 });

    // Crown cantilevered metallic cap fin
    mbBronze.addBox(px, 18.55, pz, 5.8, 0.52, 2.05, colBrass, { yaw, groundY: 15.0, aoStrength: 0.14 });

    // 5 recessed backlit horizontal tenant directory lightboxes on front & back faces
    for (let k = 0; k < 5; k++) {
      const ly = 4.6 + k * 2.45;
      mbBronze.addBox(px, ly, pz, 3.2, 1.42, 1.56, colBronze, { yaw, groundY: 2.0, aoStrength: 0.18 });
      mbGlow.addBox(px, ly, pz, 2.8, 1.04, 1.64, k === 4 ? colOrange : colAmber, { yaw, groundY: 2.0, aoStrength: 0.05 });
    }

    childNodeIndices.push(scene.addNode({ name: "Entrance_Sign_Pylon", mesh: grp.index }));
  }

  // Root node tying all requiredParts cleanly
  scene.addNode({
    name: entry.requiredParts[0],
    children: childNodeIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "roomies-wave2-swarm",
    glbFile: entry.glbFile,
    builderScript: "build_L13.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };
  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildGalerias();
