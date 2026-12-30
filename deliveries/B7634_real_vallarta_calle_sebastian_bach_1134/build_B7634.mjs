#!/usr/bin/env node
// Procedural glTF 2.0 (.glb) builder — B7634 (tapatia, 5F) | MIT | Author: agyr
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"B7634","wave":26,"category":"block","title":"Bloque Real Vallarta Calle Sebastian Bach #1134","lat":20.666757,"lon":-103.426137,"catedralOffsetM":[-8175.5,0,1103.1],"yawDeg":170.8,"streetFrontAzimuthDeg":170.8,"priority":0,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":19.7,"heightY":17.1,"depthZ":20.6},"uiAccentHex":"#C87A3B","paletteHexes":["#EDE4D7","#D49B63","#524940","#C46E42","#F4ECE0"],"architecturalBrief":"Centimeter-exact 5-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 763.7m from spawn). Footprint 19.7x20.6m, height 17.1m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.","requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"deliveryDir":"deliveries/B7634_real_vallarta_calle_sebastian_bach_1134","glbFile":"B7634_real_vallarta_calle_sebastian_bach_1134.glb"};

function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}
function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function sanitizeWarmHex(hex, fallback = "#C88A5A") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16), g = parseInt(clean.slice(2, 4), 16), b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) return fallback;
  return "#" + clean.toUpperCase();
}
function detectStyle(brief) {
  const b = String(brief || "").toLowerCase();
  if (b.includes("galerias contemporaneo")) return "galerias";
  if (b.includes("arbolada zapopan")) return "zapopan";
  if (b.includes("tapatia modernista")) return "tapatia";
  if (b.includes("vallarta moderno")) return "vallarta";
  if (b.includes("lazaro cardenas")) return "cardenas";
  return "tapatia";
}
function cross3(ax, ay, az, bx, by, bz) { return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]; }
function norm3(x, y, z) { const l = Math.hypot(x, y, z); return l < 1e-9 ? [0, 1, 0] : [x / l, y / l, z / l]; }

function addOrientedCylinder(mb, p0, p1, radius, segs, rgba, opts = {}) {
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.01 || radius < 0.008) return;
  const nSeg = Math.max(4, Math.round(segs));
  const dir = [dx / len, dy / len, dz / len];
  const up = Math.abs(dir[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
  const uA = norm3(...cross3(up[0], up[1], up[2], dir[0], dir[1], dir[2]));
  const vA = norm3(...cross3(dir[0], dir[1], dir[2], uA[0], uA[1], uA[2]));
  const ao = opts.extraAO ?? 1.0;
  const r0 = mb.vertexCount;
  for (let i = 0; i <= nSeg; i++) {
    const a = (Math.PI * 2 * i) / nSeg, ca = Math.cos(a), sa = Math.sin(a);
    const nx = uA[0] * ca + vA[0] * sa, ny = uA[1] * ca + vA[1] * sa, nz = uA[2] * ca + vA[2] * sa;
    const f = clamp(0.86 + 0.14 * (ny * 0.5 + 0.5), 0.65, 1.04) * ao;
    mb.addVertex(p0[0] + nx * radius, p0[1] + ny * radius, p0[2] + nz * radius, nx, ny, nz, i / nSeg, 0, shadeColor(rgba, f));
  }
  const r1 = mb.vertexCount;
  for (let i = 0; i <= nSeg; i++) {
    const a = (Math.PI * 2 * i) / nSeg, ca = Math.cos(a), sa = Math.sin(a);
    const nx = uA[0] * ca + vA[0] * sa, ny = uA[1] * ca + vA[1] * sa, nz = uA[2] * ca + vA[2] * sa;
    const f = clamp(0.86 + 0.14 * (ny * 0.5 + 0.5), 0.65, 1.04) * ao;
    mb.addVertex(p1[0] + nx * radius, p1[1] + ny * radius, p1[2] + nz * radius, nx, ny, nz, i / nSeg, len * 0.5, shadeColor(rgba, f));
  }
  for (let i = 0; i < nSeg; i++) mb.addQuad(r0 + i, r0 + i + 1, r1 + i + 1, r1 + i);
  if (opts.cap !== false) {
    for (const end of [0, 1]) {
      const p = end === 0 ? p0 : p1, sgn = end === 0 ? -1 : 1, shade = end === 0 ? 0.85 : 0.96;
      const cIdx = mb.addVertex(p[0], p[1], p[2], dir[0] * sgn, dir[1] * sgn, dir[2] * sgn, 0.5, 0.5, shadeColor(rgba, shade * ao));
      const rim = mb.vertexCount;
      for (let i = 0; i <= nSeg; i++) {
        const a = (Math.PI * 2 * i) / nSeg, ca = Math.cos(a), sa = Math.sin(a);
        const rx = (uA[0] * ca + vA[0] * sa) * radius, ry = (uA[1] * ca + vA[1] * sa) * radius, rz = (uA[2] * ca + vA[2] * sa) * radius;
        mb.addVertex(p[0] + rx, p[1] + ry, p[2] + rz, dir[0] * sgn, dir[1] * sgn, dir[2] * sgn, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, shadeColor(rgba, shade * ao));
      }
      for (let i = 0; i < nSeg; i++) mb.addTriangle(cIdx, rim + (end === 0 ? i + 1 : i), rim + (end === 0 ? i : i + 1));
    }
  }
}

function addWallBox(mb, cx, cy, cz, sx, sy, sz, rgba, segX = 1, segY = 1, opts = {}) {
  const nx = Math.max(1, Math.round(segX)), ny = Math.max(1, Math.round(segY));
  if (sx < 0.01 || sy < 0.01 || sz < 0.01) return;
  const dx = sx / nx, dy = sy / ny;
  for (let ix = 0; ix < nx; ix++) {
    for (let iy = 0; iy < ny; iy++) {
      const tone = 0.965 + (((ix * 7 + iy * 13) % 5) * 0.016);
      mb.addBox(cx - sx * 0.5 + (ix + 0.5) * dx, cy - sy * 0.5 + (iy + 0.5) * dy, cz, dx, dy, sz, shadeColor(rgba, tone), opts);
    }
  }
}

function addCelosia(mb, cx, y0, cz, w, h, d, cols, rows, rgba, opts = {}) {
  const cw = w / Math.max(1, cols), rh = h / Math.max(1, rows);
  const thick = Math.max(0.036, Math.min(cw, rh) * 0.14);
  for (let r = 0; r <= rows; r++) mb.addBox(cx, y0 + r * rh, cz, w, thick, d, shadeColor(rgba, 0.95 + (r % 2) * 0.04), opts);
  for (let k = 0; k <= cols; k++) mb.addBox(cx - w * 0.5 + k * cw, y0 + h * 0.5, cz, thick, h, d, shadeColor(rgba, 0.98), opts);
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      if ((r + k) % 2 !== 0) continue;
      mb.addBox(cx - w * 0.5 + (k + 0.5) * cw, y0 + (r + 0.5) * rh, cz, cw * 0.42, rh * 0.42, d * 0.85, shadeColor(rgba, 1.03), opts);
    }
  }
}

function addPlanterShrub(mbPot, mbLeaf, cx, y0, cz, r, potH, leafC, potC, segs = 8, seed = 1, lobes = 3) {
  const rng = makeRng(seed);
  mbPot.addLathe(cx, y0, cz, [
    [Math.max(0.08, r * 0.68), 0], [r * 0.88, potH * 0.5], [r * 1.04, potH * 0.88],
    [r * 1.07, potH], [r * 0.88, potH], [r * 0.85, potH * 0.86],
  ], segs, potC, { aoStrength: 0.34 });
  mbPot.addCylinder(cx, y0 + potH * 0.82, cz, r * 0.84, r * 0.84, 0.05, Math.max(5, segs - 2), shadeColor(potC, 0.48), { aoStrength: 0.3 });
  const stemH = Math.max(0.16, r * 0.68);
  mbPot.addCylinder(cx, y0 + potH * 0.86, cz, Math.max(0.025, r * 0.14), Math.max(0.018, r * 0.09), stemH, 5, shadeColor(potC, 0.52), { aoStrength: 0.28 });
  for (let i = 0; i < lobes; i++) {
    const a = (Math.PI * 2 * i) / lobes + rng() * 0.45, dist = r * (0.30 + rng() * 0.20), lrx = r * (0.48 + rng() * 0.16);
    mbLeaf.addSphere(cx + Math.cos(a) * dist, y0 + potH + stemH * 0.55 + rng() * r * 0.25, cz + Math.sin(a) * dist, lrx, lrx * 0.78, lrx, 4, 6, shadeColor(leafC, 0.88 + rng() * 0.20), { aoStrength: 0.3 });
  }
  mbLeaf.addSphere(cx, y0 + potH + stemH * 0.90, cz, r * 0.62, r * 0.50, r * 0.60, 4, 6, shadeColor(leafC, 1.06), { aoStrength: 0.25 });
}

function addWallSconce(mbIron, mbGlow, cx, cy, cz, sgn) {
  mbIron.addBox(cx, cy, cz + sgn * 0.03, 0.14, 0.24, 0.06, hexToLinear("#322B24"), { aoStrength: 0.25 });
  mbIron.addBox(cx, cy + 0.04, cz + sgn * 0.14, 0.04, 0.04, 0.22, hexToLinear("#2A241E"), { aoStrength: 0.25 });
  mbIron.addCylinder(cx, cy + 0.08, cz + sgn * 0.22, 0.11, 0.03, 0.09, 6, hexToLinear("#332C24"), { aoStrength: 0.22 });
  mbGlow.addSphere(cx, cy - 0.02, cz + sgn * 0.22, 0.078, 0.09, 0.078, 4, 6, hexToLinear("#FFBE68"), { aoStrength: 0.1 });
}

function buildBanqueta(scene, mats, ctx) {
  const grp = scene.createMeshGroup("banqueta_018m_curb");
  const mbConc = grp.addPrimitive(mats.concrete, "curb_conc");
  const mbCant = grp.addPrimitive(mats.cantera, "curb_stone");
  const mbIron = grp.addPrimitive(mats.iron, "curb_iron");
  const mbTerr = grp.addPrimitive(mats.terracotta, "curb_pot");
  const mbLeaf = grp.addPrimitive(mats.foliage, "curb_leaf");
  const { W, D, halfW, frontZ, sidewalkD, sidewalkOverX, curbH, doorW, b } = ctx;
  const concMain = hexToLinear("#C2B6A4"), concEdge = hexToLinear("#AA9C88"), concJoint = hexToLinear("#8B7E6D");
  const tacC = hexToLinear("#D1963E"), ironC = hexToLinear("#322C26"), stoneC = hexToLinear("#B6A690");
  const totalW = W + sidewalkOverX * 2, swZ0 = frontZ - 0.35, swZ1 = frontZ + sidewalkD, swD = swZ1 - swZ0;

  // Under-building foundation pad resting at Y = 0.0000
  mbConc.addBox(0, curbH * 0.5, -0.175, W, curbH, D - 0.35, concJoint, { uvScale: 0.25, aoStrength: 0.32 });
  // Segmented concrete sidewalk slab along +Z (0.00 -> 0.18m)
  const slabW = totalW / b.curbSeg;
  for (let i = 0; i < b.curbSeg; i++) {
    const sx = -totalW * 0.5 + (i + 0.5) * slabW, sh = 0.96 + (i % 2) * 0.05;
    mbConc.addBox(sx, (curbH - 0.025) * 0.5, (swZ0 + swZ1 - 0.16) * 0.5, slabW - 0.015, curbH - 0.025, swD - 0.16, shadeColor(concMain, sh), { aoStrength: 0.24 });
    mbConc.addBox(sx, curbH - 0.0125, (swZ0 + swZ1 - 0.16) * 0.5, slabW - 0.024, 0.025, swD - 0.18, shadeColor(concMain, sh * 1.03), { aoStrength: 0.18 });
  }
  // Beveled outer curbstone with recessed accessible ramp at entrance_main
  const rampW = doorW * 0.92, nCurb = b.curbSeg + 2, cStep = totalW / nCurb;
  for (let i = 0; i < nCurb; i++) {
    const cx = -totalW * 0.5 + (i + 0.5) * cStep;
    if (Math.abs(cx) < rampW * 0.5) {
      mbConc.addFlatQuad([cx - cStep * 0.495, 0, swZ1], [cx + cStep * 0.495, 0, swZ1], [cx + cStep * 0.495, curbH, swZ1 - 0.34], [cx - cStep * 0.495, curbH, swZ1 - 0.34], shadeColor(concEdge, 1.04), { aoStrength: 0.2 });
      mbConc.addBox(cx, 0.025, swZ1 - 0.08, cStep - 0.012, 0.05, 0.16, shadeColor(concEdge, 0.90), { aoStrength: 0.22 });
    } else {
      mbCant.addBox(cx, (curbH - 0.03) * 0.5, swZ1 - 0.09, cStep - 0.014, curbH - 0.03, 0.18, shadeColor(concEdge, 0.96 + (i % 2) * 0.04), { aoStrength: 0.26 });
      mbCant.addBox(cx, curbH - 0.015, swZ1 - 0.105, cStep - 0.016, 0.03, 0.15, shadeColor(stoneC, 1.02), { aoStrength: 0.18 });
      mbCant.addFlatQuad([cx - cStep * 0.49, curbH - 0.03, swZ1], [cx + cStep * 0.49, curbH - 0.03, swZ1], [cx + cStep * 0.49, curbH, swZ1 - 0.03], [cx - cStep * 0.49, curbH, swZ1 - 0.03], shadeColor(stoneC, 1.05), { aoStrength: 0.16 });
    }
  }
  // Tactile amber warning tiles (podotactil)
  const nTac = Math.max(4, Math.round(rampW / 0.46)), tStep = rampW / nTac;
  for (let i = 0; i < nTac; i++) {
    mbConc.addBox(-rampW * 0.5 + (i + 0.5) * tStep, curbH + 0.008, swZ1 - 0.48, tStep * 0.74, 0.016, 0.26, tacC, { aoStrength: 0.12 });
  }
  // Cast-iron storm drain grate on flank
  const drainX = (ctx.rng() > 0.5 ? 1 : -1) * Math.max(doorW * 0.5 + 1.05, halfW - 1.25), drainZ = swZ1 - 0.36;
  mbIron.addBox(drainX, curbH + 0.006, drainZ, 0.90, 0.012, 0.44, ironC, { aoStrength: 0.2 });
  for (let g = 0; g < 4; g++) mbIron.addBox(drainX - 0.30 + g * 0.20, curbH + 0.014, drainZ, 0.048, 0.012, 0.34, shadeColor(ironC, 1.22), { aoStrength: 0.16 });
  // Cast-iron bollards outside entrance corridor
  const bolPositions = W >= 16 ? [-halfW + 0.55, -(doorW * 0.5 + 0.85), doorW * 0.5 + 0.85, halfW - 0.55] : [-(doorW * 0.5 + 0.78), doorW * 0.5 + 0.78];
  for (const bx of bolPositions) {
    if (Math.abs(bx) > halfW + 0.05) continue;
    mbCant.addCylinder(bx, curbH, swZ1 - 0.32, 0.105, 0.09, 0.12, 6, stoneC, { aoStrength: 0.3 });
    mbIron.addLathe(bx, curbH + 0.12, swZ1 - 0.32, [[0.082, 0], [0.068, 0.08], [0.062, 0.56], [0.080, 0.62], [0.052, 0.71], [0.018, 0.75]], b.latheSeg, ironC, { aoStrength: 0.26 });
  }
  // Corner sidewalk planters on wide lots (>= 12.5m) or compact hero 2-story blocks
  if ((W >= 12.5 || b.extraHero) && b.curbPlanters) {
    const potC = hexToLinear(ctx.palTerr), leafC = hexToLinear("#3F5D34");
    for (const side of [-1, 1]) {
      const px = side * Math.max(doorW * 0.5 + 1.15, halfW - 0.68), pz = frontZ + sidewalkD * 0.48;
      if (Math.abs(px) > halfW - 0.15) continue;
      mbCant.addBox(px, curbH + 0.08, pz, 0.84, 0.16, 0.64, stoneC, { aoStrength: 0.32 });
      addPlanterShrub(mbTerr, mbLeaf, px, curbH + 0.16, pz, 0.28, 0.34, leafC, potC, b.extraHero ? 8 : 6, ctx.seed + (side > 0 ? 19 : 7), b.extraHero ? 3 : 2);
    }
  }
  for (const side of [-1, 1]) mbConc.addBox(side * (halfW + 0.06), curbH * 0.48, -0.175, 0.12, curbH * 0.96, D - 0.35, concEdge, { aoStrength: 0.28 });
  scene.addNode({ name: "banqueta_018m_curb", mesh: grp.index, isRoot: true });
}

function buildPrimaryMass(scene, mats, ctx) {
  const grp = scene.createMeshGroup("primary_building_mass");
  const mbStucco = grp.addPrimitive(mats.stucco, "mass_stucco");
  const mbCant = grp.addPrimitive(mats.cantera, "mass_cantera");
  const mbAcc = grp.addPrimitive(mats.terracotta, "mass_accent");
  const mbIron = grp.addPrimitive(mats.iron, "mass_iron");
  const { W, D, halfW, frontZ, backZ, curbH, gfH, gfTop, deckY, floorH, floors, doorW, openTopY, lobbyW, lobbyDepth, lobbyBackZ, wallT, style, b } = ctx;
  const stuccoC = hexToLinear(ctx.palStucco), canteraC = hexToLinear(ctx.palCantera), trimC = hexToLinear(ctx.palTrim), accentC = hexToLinear(ctx.palAccent), ironC = hexToLinear("#332D27");

  // Ground floor with open walkable lobby alcove cutout
  const rearD = lobbyBackZ - backZ;
  if (rearD > 0.2) addWallBox(mbStucco, 0, curbH + gfH * 0.5, (backZ + lobbyBackZ) * 0.5, W, gfH, rearD, stuccoC, Math.max(2, b.wallSeg), 1, { aoStrength: 0.40 });
  const wingW = halfW - lobbyW * 0.5;
  if (wingW > 0.15) {
    for (const side of [-1, 1]) addWallBox(mbStucco, side * (lobbyW * 0.5 + wingW * 0.5), curbH + gfH * 0.5, (lobbyBackZ + frontZ) * 0.5, wingW, gfH, lobbyDepth, stuccoC, 1, 1, { aoStrength: 0.40 });
  }
  const cheekW = (lobbyW - doorW) * 0.5;
  if (cheekW > 0.04) {
    for (const side of [-1, 1]) mbStucco.addBox(side * (doorW * 0.5 + cheekW * 0.5), curbH + gfH * 0.5, frontZ - wallT * 0.5, cheekW, gfH, wallT, stuccoC, { aoStrength: 0.40 });
  }
  const headerH = gfTop - openTopY;
  if (headerH > 0.05) mbStucco.addBox(0, openTopY + headerH * 0.5, frontZ - wallT * 0.5, doorW, headerH, wallT, stuccoC, { aoStrength: 0.34 });

  // Cantera base plinth (split outside entrance doorway!)
  const plinthH = 0.72, frontPierW = halfW - doorW * 0.5;
  for (const side of [-1, 1]) {
    const px = side * (doorW * 0.5 + frontPierW * 0.5);
    mbCant.addBox(px, curbH + plinthH * 0.5, frontZ + 0.04, frontPierW, plinthH, 0.10, shadeColor(canteraC, 0.88), { aoStrength: 0.42 });
    mbCant.addBox(px, curbH + plinthH + 0.04, frontZ + 0.065, frontPierW, 0.08, 0.14, trimC, { aoStrength: 0.34 });
    mbCant.addBox(side * (halfW + 0.03), curbH + plinthH * 0.5, 0, 0.08, plinthH, D, shadeColor(canteraC, 0.86), { aoStrength: 0.42 });
  }
  mbCant.addBox(0, curbH + plinthH * 0.5, backZ - 0.03, W, plinthH, 0.08, shadeColor(canteraC, 0.85), { aoStrength: 0.42 });

  // Upper stories massing + perimeter stringcourse moldings
  const upperH = deckY - gfTop, nUpper = floors - 1;
  for (let fl = 0; fl < nUpper; fl++) {
    const y0 = gfTop + fl * floorH, inset = (style === "galerias" && fl === nUpper - 1) ? 0.18 : 0;
    const fw = W - inset * 2, fd = D - inset * 2;
    addWallBox(mbStucco, 0, y0 + floorH * 0.5, -inset * 0.5, fw, floorH, fd, shadeColor(stuccoC, fl % 2 === 0 ? 1.0 : 0.965), b.wallSeg, 1, { aoStrength: 0.36 });
    mbCant.addCorniceProfile(0, y0 - 0.04, -inset * 0.5, fw, 0.15, [[0, 0], [0.09, 0], [0.15, 0.09], [0.15, 0.20], [0, 0.20]], trimC, { wrapRect: [fw, fd], height: 0.20, aoStrength: 0.30 });
  }
  mbCant.addCorniceProfile(0, deckY - 0.26, 0, W, style === "cardenas" ? 0.24 : 0.18, [[0, 0], [0.09, 0], [0.16, 0.12], [0.22, 0.24], [0.22, 0.35], [0, 0.35]], shadeColor(trimC, 1.02), { wrapRect: [W, D], height: 0.35, aoStrength: 0.28 });
  if (b.extraHero) {
    const nDen = Math.max(8, Math.round(W / 0.65)), dStep = (W - 0.8) / nDen;
    for (let i = 0; i <= nDen; i++) {
      const dx = -(W - 0.8) * 0.5 + i * dStep;
      mbCant.addBox(dx, deckY - 0.30, frontZ + 0.10, 0.12, 0.12, 0.18, trimC, { aoStrength: 0.28 });
      mbCant.addBox(dx, deckY - 0.30, backZ - 0.10, 0.12, 0.12, 0.18, trimC, { aoStrength: 0.28 });
    }
  }

  // Corner pilasters & intermediate bay dividers
  const pilW = style === "cardenas" ? 0.52 : 0.38, pilD = style === "tapatia" ? 0.24 : 0.16;
  for (const side of [-1, 1]) {
    const px = side * (halfW - pilW * 0.36);
    const pMb = style === "tapatia" ? mbAcc : mbCant, pC = style === "tapatia" ? accentC : canteraC;
    addWallBox(pMb, px, curbH + (deckY - curbH) * 0.5, frontZ + pilD * 0.45, pilW, deckY - curbH, pilD, shadeColor(pC, 0.96), 1, Math.min(3, floors), { aoStrength: 0.34 });
    mbCant.addBox(px, curbH + (deckY - curbH) * 0.5, backZ - 0.07, pilW * 0.85, deckY - curbH, 0.14, shadeColor(canteraC, 0.92), { aoStrength: 0.36 });
  }
  for (const divX of ctx.frontBayDividers) {
    if (Math.abs(divX) < doorW * 0.5 + 0.22) continue;
    const fMb = (style === "tapatia" || style === "galerias") ? mbAcc : mbCant;
    const fC = (style === "tapatia" || style === "galerias") ? shadeColor(accentC, 0.96) : shadeColor(canteraC, 0.98);
    fMb.addBox(divX, gfTop + upperH * 0.5, frontZ + (style === "tapatia" ? 0.14 : 0.06), style === "tapatia" ? 0.18 : 0.24, upperH, style === "tapatia" ? 0.28 : 0.14, fC, { aoStrength: 0.32 });
    if (Math.abs(divX) > doorW * 0.5 + 0.45) mbCant.addBox(divX, curbH + gfH * 0.5, frontZ + 0.08, 0.28, gfH, 0.16, shadeColor(canteraC, 0.90), { aoStrength: 0.38 });
  }
  // Side pilasters
  const sideStep = D / Math.max(2, b.sidePilasters + 1);
  for (let i = 1; i <= b.sidePilasters; i++) {
    const pz = backZ + i * sideStep;
    for (const side of [-1, 1]) mbCant.addBox(side * (halfW + 0.045), curbH + (deckY - curbH) * 0.5, pz, 0.10, deckY - curbH, 0.30, shadeColor(canteraC, 0.92), { aoStrength: 0.36 });
  }
  // Style-specific facade accents
  if (style === "tapatia" || style === "zapopan") {
    const celW = Math.min(2.0, Math.max(1.1, (halfW - doorW * 0.5) * 0.50));
    const celX = (ctx.seed % 2 === 0 ? 1 : -1) * (halfW - celW * 0.5 - 0.55);
    if (Math.abs(celX) - celW * 0.5 > doorW * 0.5 + 0.18) {
      addCelosia(mbAcc, celX, gfTop + 0.35, frontZ + 0.12, celW, Math.min(upperH - 0.55, 6.2), 0.16, b.celCols, b.celRows, accentC, { aoStrength: 0.30 });
    }
  }
  if (style === "galerias") {
    for (let fl = 0; fl < nUpper; fl++) mbAcc.addBox(0, gfTop + fl * floorH + floorH * 0.86, frontZ + 0.18, W - 0.32, 0.14, 0.32, shadeColor(accentC, 0.95), { aoStrength: 0.28 });
  }
  // Rear rainwater downspouts (bajadas pluviales)
  for (const side of [-1, 1]) {
    const rx = side * (halfW - 0.28), rz = backZ - 0.08;
    mbIron.addTube([[rx, curbH + 0.16, rz], [rx, deckY - 0.08, rz]], 0.048, 5, ironC, { aoStrength: 0.34 });
    mbIron.addTube([[rx, curbH + 0.22, rz], [rx, curbH + 0.08, rz - 0.14]], 0.052, 5, ironC, { aoStrength: 0.3 });
    for (let fl = 0; fl <= Math.min(3, floors); fl++) mbIron.addBox(rx, Math.min(deckY - 0.3, curbH + 0.6 + fl * (upperH / 2.2)), rz + 0.04, 0.15, 0.05, 0.09, shadeColor(ironC, 1.15), { aoStrength: 0.3 });
  }
  mbIron.addBox(halfW + 0.04, curbH + 1.35, frontZ - 1.25, 0.08, 0.62, 0.46, shadeColor(ironC, 1.08), { aoStrength: 0.32 });
  scene.addNode({ name: "primary_building_mass", mesh: grp.index, isRoot: true });
}

function buildWindowUnit(pools, opts) {
  const { cx, cy, cz, w, h, normalAxis, sideSign, canteraC, trimC, woodC, ironC, glassC, glowC, lit, hasBalcony, balconyD, hasLouvers, isStorefront, isSecondary, detailLvl, rng } = opts;
  const isZ = normalAxis === "z";
  const box = (mb, u, v, n, su, sv, sn, col, eo) => mb.addBox(isZ ? cx + u : cx + sideSign * n, cy + v, isZ ? cz + sideSign * n : cz + u, isZ ? su : sn, sv, isZ ? sn : su, col, eo);

  // Lean recessed window grammar for side/rear faces
  if (isSecondary) {
    box(pools.cantera, 0, -h * 0.5 - 0.05, 0.10, w + 0.20, 0.10, 0.22, trimC, { aoStrength: 0.30 });
    box(pools.cantera, 0, h * 0.5 + 0.05, 0.08, w + 0.20, 0.10, 0.16, canteraC, { aoStrength: 0.30 });
    box(lit ? pools.glow : pools.glass, 0, 0, 0.01, w - 0.02, h - 0.02, 0.05, lit ? glowC : glassC, { aoStrength: lit ? 0.08 : 0.24 });
    box(pools.iron, 0, 0, 0.045, 0.04, h - 0.02, 0.04, ironC, { aoStrength: 0.22 });
    box(pools.iron, 0, h * 0.15, 0.045, w - 0.02, 0.036, 0.04, ironC, { aoStrength: 0.22 });
    if (hasLouvers && detailLvl >= 2) box(pools.wood, w * 0.32, 0, 0.10, w * 0.28, h * 0.92, 0.06, woodC, { aoStrength: 0.26 });
    return;
  }

  // Hero street (+Z) window unit with full recessed surround, sash, mullions, louvers & balcony
  const fT = isStorefront ? 0.11 : 0.09, fD = isStorefront ? 0.22 : 0.17;
  box(pools.cantera, -w * 0.5 - fT * 0.5, 0, fD * 0.28, fT, h + fT * 2, fD, canteraC, { aoStrength: 0.34 });
  box(pools.cantera, w * 0.5 + fT * 0.5, 0, fD * 0.28, fT, h + fT * 2, fD, canteraC, { aoStrength: 0.34 });
  box(pools.cantera, 0, h * 0.5 + fT * 0.5, fD * 0.32, w + fT * 2.2, fT * 1.15, fD + 0.04, trimC, { aoStrength: 0.28 });
  if (!isStorefront) box(pools.cantera, 0, -h * 0.5 - 0.055, 0.12, w + fT * 2.6, 0.11, 0.25, trimC, { aoStrength: 0.30 });
  box(lit ? pools.glow : pools.glass, 0, 0, -0.015, w - 0.02, h - 0.02, 0.05, lit ? glowC : glassC, { aoStrength: lit ? 0.08 : 0.24 });

  if (detailLvl >= 2 || isStorefront) {
    const sT = 0.044;
    box(pools.iron, -w * 0.5 + sT * 0.5, 0, 0.04, sT, h, 0.06, ironC, { aoStrength: 0.25 });
    box(pools.iron, w * 0.5 - sT * 0.5, 0, 0.04, sT, h, 0.06, ironC, { aoStrength: 0.25 });
    box(pools.iron, 0, h * 0.5 - sT * 0.5, 0.04, w, sT, 0.06, ironC, { aoStrength: 0.25 });
    box(pools.iron, 0, -h * 0.5 + sT * 0.5, 0.04, w, sT, 0.06, ironC, { aoStrength: 0.25 });
  }
  const vDivs = isStorefront ? Math.max(2, Math.round(w / 1.15)) : (w > 1.75 && detailLvl >= 2 ? 2 : 1);
  for (let i = 1; i <= vDivs - (isStorefront ? 1 : 0); i++) {
    const ux = isStorefront ? (-w * 0.5 + (i * w) / vDivs) : (vDivs === 1 ? 0 : (-w * 0.5 + (i * w) / (vDivs + 1)));
    box(pools.iron, ux, 0, 0.05, 0.036, h - 0.04, 0.05, ironC, { aoStrength: 0.22 });
  }
  box(pools.iron, 0, isStorefront ? h * 0.30 : h * 0.16, 0.05, w - 0.04, isStorefront ? 0.05 : 0.034, 0.05, ironC, { aoStrength: 0.22 });

  if (hasLouvers && !isStorefront) {
    const side = rng() > 0.5 ? 1 : -1, lW = clamp(w * 0.36, 0.36, 0.68), lX = side * (w * 0.5 - lW * 0.5);
    const nSlats = detailLvl >= 3 ? 6 : (detailLvl === 2 ? 4 : 3);
    for (let s = 0; s < nSlats; s++) box(pools.wood, lX, -h * 0.42 + (s * h * 0.84) / Math.max(1, nSlats - 1), 0.12, lW, 0.046, 0.08, shadeColor(woodC, 0.92 + (s % 2) * 0.09), { aoStrength: 0.26 });
  }

  if (hasBalcony && !isStorefront) {
    const bw = w + 0.54, bd = balconyD, slabY = -h * 0.5 - 0.12, railH = 0.94;
    box(pools.cantera, 0, slabY, bd * 0.5, bw, 0.14, bd, trimC, { aoStrength: 0.30 });
    if (detailLvl >= 2) for (const bs of [-1, 1]) box(pools.cantera, bs * (bw * 0.36), slabY - 0.14, bd * 0.32, 0.14, 0.16, bd * 0.62, shadeColor(canteraC, 0.90), { aoStrength: 0.36 });
    box(pools.iron, 0, slabY + 0.09, bd - 0.05, bw - 0.06, 0.04, 0.04, ironC, { aoStrength: 0.25 });
    box(pools.wood, 0, slabY + railH + 0.03, bd - 0.05, bw - 0.02, 0.045, 0.09, woodC, { aoStrength: 0.22 });
    for (const bs of [-1, 1]) box(pools.wood, bs * (bw * 0.5 - 0.05), slabY + railH + 0.03, bd * 0.5, 0.08, 0.045, bd, woodC, { aoStrength: 0.22 });
    const nBal = detailLvl >= 3 ? Math.max(6, Math.round(bw / 0.28)) : (detailLvl === 2 ? 4 : 2);
    for (let k = 0; k <= nBal; k++) box(pools.iron, -(bw * 0.5 - 0.06) + (k * (bw - 0.12)) / nBal, slabY + railH * 0.5 + 0.04, bd - 0.05, 0.03, railH - 0.08, 0.03, ironC, { aoStrength: 0.24 });
  }
}

function buildFacadeWindows(scene, mats, ctx) {
  const grp = scene.createMeshGroup("street_facade_windows");
  const pools = {
    cantera: grp.addPrimitive(mats.cantera, "win_cantera"),
    wood: grp.addPrimitive(mats.wood, "win_wood"),
    iron: grp.addPrimitive(mats.iron, "win_iron"),
    glass: grp.addPrimitive(mats.glass, "win_glass"),
    glow: grp.addPrimitive(mats.glow, "win_glow"),
  };
  const { W, D, halfW, frontZ, backZ, curbH, gfTop, floorH, floors, doorW, style, b, rng } = ctx;
  const canteraC = hexToLinear(ctx.palCantera), trimC = hexToLinear(ctx.palTrim), woodC = hexToLinear(ctx.palWood);
  const ironC = hexToLinear("#302923"), glassC = hexToLinear("#4A4237"), glowC = hexToLinear("#F5B864"), accentC = hexToLinear(ctx.palAccent);

  // Ground-floor flanking windows / storefront bays (strictly outside entrance_main)
  const flankAvail = halfW - doorW * 0.5 - 0.55;
  if (flankAvail >= 1.35) {
    const isComm = style === "vallarta" || style === "cardenas";
    const winW = Math.min(isComm ? 3.2 : 1.75, flankAvail - 0.42), winH = isComm ? 2.55 : 1.65, winY = curbH + (isComm ? 1.88 : 2.15);
    for (const side of [-1, 1]) {
      const cx = side * (doorW * 0.5 + 0.35 + flankAvail * 0.5);
      buildWindowUnit(pools, { cx, cy: winY, cz: frontZ, w: winW, h: winH, normalAxis: "z", sideSign: 1, canteraC, trimC, woodC, ironC, glassC, glowC, lit: isComm || rng() < 0.45, hasBalcony: false, balconyD: 0, hasLouvers: !isComm && rng() < 0.45, isStorefront: isComm, isSecondary: false, detailLvl: Math.max(2, b.winDetail), rng });
      if (style === "vallarta") {
        pools.iron.addBox(cx, winY + winH * 0.5 + 0.30, frontZ + 0.48, winW + 0.25, 0.08, 0.90, shadeColor(ironC, 1.05), { aoStrength: 0.26 });
        pools.cantera.addBox(cx, winY + winH * 0.5 + 0.35, frontZ + 0.90, winW + 0.26, 0.14, 0.06, accentC, { aoStrength: 0.20 });
      }
    }
  }
  // Upper-floor hero front windows (+Z)
  const nUpper = floors - 1;
  for (let fl = 0; fl < nUpper; fl++) {
    const cy = gfTop + fl * floorH + floorH * 0.52, winH = Math.min(1.88, floorH * 0.62);
    for (let bi = 0; bi < ctx.frontBayCenters.length; bi++) {
      const cx = ctx.frontBayCenters[bi], winW = Math.max(1.05, Math.min(style === "galerias" ? 2.45 : 1.92, ctx.frontBayW - 0.68));
      const hasBalcony = b.balconyStride === 1 ? ((fl + bi) % 2 === 0 || style === "zapopan") : ((fl + bi) % b.balconyStride === 0);
      buildWindowUnit(pools, { cx, cy, cz: frontZ, w: winW, h: winH, normalAxis: "z", sideSign: 1, canteraC, trimC, woodC, ironC, glassC, glowC, lit: rng() < 0.34, hasBalcony, balconyD: style === "zapopan" ? 0.68 : 0.54, hasLouvers: (style === "galerias" || style === "tapatia") && (bi + fl) % 2 === 1 && b.louverOn, isStorefront: false, isSecondary: false, detailLvl: b.winDetail, rng });
    }
  }
  // Side (+X / -X) recessed windows
  if (b.sideWin > 0) {
    const sStep = (D - 2.6) / b.sideWin;
    for (let fl = 1; fl < floors; fl++) {
      const cy = gfTop + (fl - 1) * floorH + floorH * 0.54, winH = Math.min(1.42, floorH * 0.48);
      for (const side of [-1, 1]) {
        for (let si = 0; si < b.sideWin; si++) {
          buildWindowUnit(pools, { cx: side * halfW, cy, cz: backZ + 1.3 + (si + 0.5) * sStep, w: 1.12, h: winH, normalAxis: "x", sideSign: side, canteraC, trimC, woodC, ironC, glassC, glowC, lit: rng() < 0.24, hasBalcony: false, balconyD: 0, hasLouvers: rng() < 0.35, isStorefront: false, isSecondary: !b.extraHero, detailLvl: b.extraHero ? 2 : b.winDetail, rng });
        }
      }
    }
    if (b.extraHero) {
      const gy = curbH + 2.10;
      for (const side of [-1, 1]) {
        for (let si = 0; si < 2; si++) {
          const cz = backZ + 2.8 + si * ((D - 7.8) || 2.0);
          buildWindowUnit(pools, { cx: side * halfW, cy: gy, cz, w: 1.15, h: 1.48, normalAxis: "x", sideSign: side, canteraC, trimC, woodC, ironC, glassC, glowC, lit: rng() < 0.35, hasBalcony: false, balconyD: 0, hasLouvers: false, isStorefront: false, isSecondary: false, detailLvl: 2, rng });
          for (let g = -2; g <= 2; g++) pools.iron.addBox(side * (halfW + 0.14), gy, cz + g * 0.22, 0.03, 1.44, 0.03, ironC, { aoStrength: 0.24 });
        }
      }
    }
  }
  // Rear (-Z) windows
  const rStep = (W - 2.2) / Math.max(1, b.rearWin);
  for (let fl = 1; fl < floors; fl++) {
    const cy = gfTop + (fl - 1) * floorH + floorH * 0.52, winH = Math.min(1.52, floorH * 0.52);
    for (let ri = 0; ri < b.rearWin; ri++) {
      buildWindowUnit(pools, { cx: -halfW + 1.1 + (ri + 0.5) * rStep, cy, cz: backZ, w: Math.min(1.52, rStep - 0.85), h: winH, normalAxis: "z", sideSign: -1, canteraC, trimC, woodC, ironC, glassC, glowC, lit: rng() < 0.22, hasBalcony: b.extraHero && ri === 0, balconyD: 0.36, hasLouvers: rng() < 0.40, isStorefront: false, isSecondary: !b.extraHero, detailLvl: b.extraHero ? 3 : b.winDetail, rng });
    }
  }
  // Zapopan Arbolada balcony planter boxes
  if (style === "zapopan") {
    const mbTerr = grp.addPrimitive(mats.terracotta, "win_pot"), mbLeaf = grp.addPrimitive(mats.foliage, "win_leaf");
    const terrC = hexToLinear(ctx.palTerr), leafC = hexToLinear("#3B5C31");
    for (const cx of ctx.frontBayCenters.slice(0, 2)) {
      const cy = gfTop + floorH * 0.52 - Math.min(1.88, floorH * 0.62) * 0.5 - 0.04;
      mbTerr.addBox(cx, cy + 0.14, frontZ + 0.52, 0.88, 0.20, 0.22, terrC, { aoStrength: 0.3 });
      for (const p of [-0.24, 0, 0.24]) mbLeaf.addSphere(cx + p, cy + 0.32, frontZ + 0.52, 0.15, 0.12, 0.13, 4, 5, shadeColor(leafC, 0.94 + (p + 0.24) * 0.2), { aoStrength: 0.28 });
    }
  }
  scene.addNode({ name: "street_facade_windows", mesh: grp.index, isRoot: true });
}

function buildEntranceMain(scene, mats, ctx) {
  const grp = scene.createMeshGroup("entrance_main");
  const mbCant = grp.addPrimitive(mats.cantera, "ent_cantera");
  const mbStucco = grp.addPrimitive(mats.stucco, "ent_stucco");
  const mbWood = grp.addPrimitive(mats.wood, "ent_wood");
  const mbIron = grp.addPrimitive(mats.iron, "ent_iron");
  const mbGlass = grp.addPrimitive(mats.glass, "ent_glass");
  const mbGlow = grp.addPrimitive(mats.glow, "ent_glow");
  const mbTerr = grp.addPrimitive(mats.terracotta, "ent_pot");
  const mbLeaf = grp.addPrimitive(mats.foliage, "ent_leaf");
  const { frontZ, curbH, gfH, gfTop, doorW, openTopY, lobbyW, lobbyDepth, lobbyBackZ, wallT, style, b } = ctx;
  const canteraC = hexToLinear(ctx.palCantera), trimC = hexToLinear(ctx.palTrim), woodC = hexToLinear(ctx.palWood);
  const stuccoW = shadeColor(hexToLinear(ctx.palStucco), 1.02), ironC = hexToLinear("#312A24"), glassC = hexToLinear("#4D4438");
  const glowC = hexToLinear("#FFBC66"), terrC = hexToLinear(ctx.palTerr), accentC = hexToLinear(ctx.palAccent), leafC = hexToLinear("#3D5C34");
  const floorTopY = curbH + 0.02, innerH = gfH - 0.04;

  // Patterned terrazzo/cantera lobby floor inside open alcove
  const cols = b.lobbyTiles, rows = b.lobbyTiles, tw = lobbyW / cols, td = (lobbyDepth + 0.18) / rows;
  for (let ix = 0; ix < cols; ix++) {
    for (let iz = 0; iz < rows; iz++) {
      mbCant.addBox(-lobbyW * 0.5 + (ix + 0.5) * tw, floorTopY - 0.04, lobbyBackZ + (iz + 0.5) * td, tw - 0.012, 0.08, td - 0.012, (ix + iz) % 2 === 0 ? shadeColor(trimC, 0.96) : shadeColor(canteraC, 0.78), { aoStrength: 0.25 });
    }
  }
  mbCant.addBox(0, curbH + 0.01, frontZ + 0.04, doorW + 0.36, 0.02, 0.42, shadeColor(canteraC, 0.88), { aoStrength: 0.20 });

  // Interior side walls (wood wainscot + stucco + warm sconces)
  for (const side of [-1, 1]) {
    const wx = side * (lobbyW * 0.5 - 0.06), wz = (lobbyBackZ + frontZ - wallT) * 0.5, wd = lobbyDepth - wallT;
    mbWood.addBox(wx, floorTopY + 0.55, wz, 0.12, 1.10, wd, shadeColor(woodC, 0.90), { aoStrength: 0.36 });
    mbWood.addBox(wx - side * 0.02, floorTopY + 1.12, wz, 0.14, 0.06, wd, shadeColor(woodC, 1.06), { aoStrength: 0.28 });
    mbStucco.addBox(wx, floorTopY + 1.15 + (innerH - 1.15) * 0.5, wz, 0.12, innerH - 1.15, wd, stuccoW, { aoStrength: 0.30 });
    mbGlow.addBox(wx - side * 0.08, floorTopY + 2.25, (lobbyBackZ + frontZ) * 0.5, 0.06, 0.42, 0.18, glowC, { aoStrength: 0.08 });
    mbIron.addBox(wx - side * 0.07, floorTopY + 2.25, (lobbyBackZ + frontZ) * 0.5, 0.05, 0.48, 0.22, ironC, { aoStrength: 0.22 });
  }

  // Lobby back wall + recessed double inner doors + brass mailbox panel
  mbStucco.addBox(0, floorTopY + innerH * 0.5, lobbyBackZ + 0.08, lobbyW, innerH, 0.16, shadeColor(stuccoW, 0.95), { aoStrength: 0.32 });
  mbWood.addBox(0, floorTopY + 0.55, lobbyBackZ + 0.17, lobbyW, 1.10, 0.05, shadeColor(woodC, 0.88), { aoStrength: 0.35 });
  const idW = Math.min(2.05, lobbyW * 0.56), idH = 2.48;
  mbIron.addBox(0, floorTopY + idH * 0.5, lobbyBackZ + 0.20, idW + 0.22, idH + 0.14, 0.10, ironC, { aoStrength: 0.28 });
  for (const s of [-1, 1]) mbWood.addBox(s * (idW * 0.25 + 0.015), floorTopY + idH * 0.5, lobbyBackZ + 0.22, idW * 0.48, idH - 0.08, 0.06, shadeColor(woodC, 0.96), { aoStrength: 0.26 });
  mbGlow.addBox(0, floorTopY + idH + 0.24, lobbyBackZ + 0.22, idW * 0.65, 0.20, 0.06, glowC, { aoStrength: 0.08 });
  if (lobbyW >= doorW + 0.8) {
    const mbX = -(lobbyW * 0.5 - 0.16);
    mbIron.addBox(mbX, floorTopY + 1.48, lobbyBackZ + 0.85, 0.16, 0.70, 0.88, shadeColor(accentC, 0.85), { aoStrength: 0.28 });
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) mbCant.addBox(mbX + 0.09, floorTopY + 1.32 + r * 0.28, lobbyBackZ + 0.58 + c * 0.27, 0.03, 0.20, 0.22, trimC, { aoStrength: 0.20 });
  }

  // Coffered ceiling + amber recessed downlights
  const ceilY = gfTop - 0.16;
  mbStucco.addBox(0, ceilY + 0.08, (lobbyBackZ + frontZ) * 0.5, lobbyW, 0.16, lobbyDepth, shadeColor(trimC, 0.98), { aoStrength: 0.28 });
  for (let i = 0; i < 3; i++) {
    const bz = lobbyBackZ + ((i + 0.5) * lobbyDepth) / 3;
    mbWood.addBox(0, ceilY - 0.04, bz, lobbyW - 0.24, 0.10, 0.16, shadeColor(woodC, 0.82), { aoStrength: 0.26 });
    mbGlow.addCylinder(0, ceilY - 0.06, bz, 0.13, 0.13, 0.05, 6, glowC, { aoStrength: 0.08 });
  }

  // Carved outer doorframe jambs (inner face STRICTLY flush at ±doorW/2!)
  const jambW = 0.34, jambD = 0.44, jambH = openTopY - curbH;
  for (const side of [-1, 1]) {
    const jx = side * (doorW * 0.5 + jambW * 0.5);
    mbCant.addBox(jx + side * 0.04, curbH + 0.18, frontZ + 0.04, jambW + 0.08, 0.36, jambD + 0.10, shadeColor(canteraC, 0.86), { aoStrength: 0.38 });
    mbCant.addBox(jx, curbH + jambH * 0.5, frontZ + 0.02, jambW, jambH, jambD, canteraC, { aoStrength: 0.34 });
    mbCant.addBox(jx + side * 0.04, openTopY - 0.09, frontZ + 0.06, jambW + 0.08, 0.18, jambD + 0.12, trimC, { aoStrength: 0.26 });
  }
  const lintelH = 0.24;
  mbCant.addBox(0, openTopY + lintelH * 0.5, frontZ + 0.08, doorW + jambW * 2 + 0.24, lintelH, jambD + 0.12, trimC, { aoStrength: 0.26 });
  mbCant.addBox(0, openTopY + lintelH * 0.5, frontZ + 0.20, 0.34, 0.32, 0.16, shadeColor(trimC, 1.06), { aoStrength: 0.20 });
  if (style === "cardenas" && gfTop - openTopY >= 0.40) mbCant.addArch(0, openTopY, frontZ + 0.08, doorW + jambW * 2, Math.min(0.66, (gfTop - openTopY) + 0.24), 0.30, 0.24, 12, trimC, { spandrel: false, keystone: true, aoStrength: 0.24 });

  // Glazed transom window above lintel
  const trAvail = gfTop - (openTopY + lintelH);
  if (trAvail >= 0.18) {
    const trH = Math.min(0.24, trAvail - 0.04);
    mbGlass.addBox(0, openTopY + lintelH + trH * 0.5, frontZ + 0.04, doorW, trH, 0.08, glassC, { aoStrength: 0.22 });
    const nTM = Math.max(3, Math.round(doorW / 0.65));
    for (let i = 0; i <= nTM; i++) mbIron.addBox(-doorW * 0.5 + (i * doorW) / nTM, openTopY + lintelH + trH * 0.5, frontZ + 0.06, 0.036, trH, 0.10, ironC, { aoStrength: 0.22 });
  }

  // Open double doors folded flat against inner jambs (clear width = doorW - 0.12 >= 2.62m)
  const leafW = Math.min(1.18, lobbyDepth * 0.40);
  for (const side of [-1, 1]) {
    const lx = side * (doorW * 0.5 - 0.03), lz = frontZ - wallT - leafW * 0.5 - 0.04;
    mbWood.addBox(lx, floorTopY + 1.50, lz, 0.06, 2.98, leafW, shadeColor(woodC, 0.94), { aoStrength: 0.32 });
    mbIron.addBox(lx - side * 0.035, floorTopY + 1.50, lz, 0.025, 2.86, leafW * 0.90, ironC, { aoStrength: 0.28 });
    mbGlow.addBox(lx - side * 0.04, floorTopY + 2.05, lz, 0.025, 1.10, leafW * 0.60, shadeColor(glowC, 0.65), { aoStrength: 0.18 });
  }

  // Overhead cantilevered marquesina canopy (strictly above doorway)
  const canY = Math.max(openTopY + lintelH + 0.14, gfTop - 0.12), canW = doorW + 1.65, canD = 1.28;
  mbIron.addBox(0, canY, frontZ + canD * 0.5, canW, 0.11, canD, ironC, { aoStrength: 0.28 });
  mbGlass.addBox(0, canY + 0.07, frontZ + canD * 0.5, canW - 0.18, 0.05, canD - 0.18, glassC, { aoStrength: 0.22 });
  mbCant.addBox(0, canY + 0.02, frontZ + canD + 0.03, canW + 0.08, 0.16, 0.09, accentC, { aoStrength: 0.22 });
  for (const side of [-1, 1]) addOrientedCylinder(mbIron, [side * canW * 0.42, canY + 0.05, frontZ + canD * 0.86], [side * canW * 0.42, canY + 0.82, frontZ + 0.04], 0.024, 5, ironC, { extraAO: 0.96 });
  for (let r = 0; r < 4; r++) mbIron.addBox(-canW * 0.40 + (r * canW * 0.80) / 3, canY - 0.05, frontZ + canD * 0.48, 0.05, 0.07, canD - 0.12, shadeColor(ironC, 1.12), { aoStrength: 0.26 });

  // Coach sconces, address plaque & sculpted terracotta urn planters flanking entrance
  for (const side of [-1, 1]) {
    addWallSconce(mbIron, mbGlow, side * (doorW * 0.5 + 0.54), curbH + 2.38, frontZ, 1);
    addPlanterShrub(mbTerr, mbLeaf, side * (doorW * 0.5 + 0.62), curbH, frontZ + 0.52, 0.28, 0.48, leafC, terrC, 8, ctx.seed + (side > 0 ? 101 : 47), 3);
  }
  mbCant.addBox(doorW * 0.5 + 0.54, curbH + 1.82, frontZ + 0.04, 0.34, 0.22, 0.06, accentC, { aoStrength: 0.22 });
  mbIron.addBox(doorW * 0.5 + 0.54, curbH + 1.82, frontZ + 0.075, 0.24, 0.12, 0.02, ironC, { aoStrength: 0.20 });
  scene.addNode({ name: "entrance_main", mesh: grp.index, isRoot: true });
}

function buildAzotea(scene, mats, ctx) {
  const grp = scene.createMeshGroup("azotea_roof_parapet");
  const mbRoof = grp.addPrimitive(mats.terracotta, "roof_membrane");
  const mbCant = grp.addPrimitive(mats.cantera, "roof_cantera");
  const mbStucco = grp.addPrimitive(mats.stucco, "roof_stucco");
  const mbMetal = grp.addPrimitive(mats.metal, "roof_metal");
  const mbIron = grp.addPrimitive(mats.iron, "roof_iron");
  const mbWood = grp.addPrimitive(mats.wood, "roof_wood");
  const mbGlass = grp.addPrimitive(mats.glass, "roof_glass");
  const { W, D, H, halfW, halfD, deckY, style, b, rng } = ctx;
  const roofC = hexToLinear("#8F3E2A"), canteraC = hexToLinear(ctx.palCantera), trimC = hexToLinear(ctx.palTrim), stuccoC = hexToLinear(ctx.palStucco);
  const metalWarm = hexToLinear("#8C7E6A"), copperC = hexToLinear("#AC6A3E"), tankDark = hexToLinear("#36302B"), tubeDark = hexToLinear("#2C2621");
  const ironC = hexToLinear("#322C26"), woodC = hexToLinear(ctx.palWood), glassC = hexToLinear("#4A4237"), terrC = hexToLinear(ctx.palTerr);

  // Waterproofed red-clay azotea deck
  const gx = 2, gz = 2, cw = (W - 0.36) / gx, cd = (D - 0.36) / gz;
  for (let ix = 0; ix < gx; ix++) for (let iz = 0; iz < gz; iz++) mbRoof.addBox(-(W - 0.36) * 0.5 + (ix + 0.5) * cw, deckY - 0.08, -(D - 0.36) * 0.5 + (iz + 0.5) * cd, cw - 0.02, 0.16, cd - 0.02, shadeColor(roofC, 0.94 + ((ix + iz) % 2) * 0.08), { aoStrength: 0.22 });

  // Perimeter parapet walls + coping + flashing + rear drain scuppers
  const paraT = 0.28, paraH = H <= 8.0 ? 0.62 : 0.78;
  mbStucco.addBox(0, deckY + paraH * 0.5, halfD - paraT * 0.5, W, paraH, paraT, stuccoC, { aoStrength: 0.28 });
  mbStucco.addBox(0, deckY + paraH * 0.5, -halfD + paraT * 0.5, W, paraH, paraT, stuccoC, { aoStrength: 0.28 });
  mbStucco.addBox(halfW - paraT * 0.5, deckY + paraH * 0.5, 0, paraT, paraH, D - paraT * 2, stuccoC, { aoStrength: 0.28 });
  mbStucco.addBox(-halfW + paraT * 0.5, deckY + paraH * 0.5, 0, paraT, paraH, D - paraT * 2, stuccoC, { aoStrength: 0.28 });
  mbCant.addCorniceProfile(0, deckY + paraH - 0.02, 0, W, 0.14, [[0, 0], [0.10, 0], [0.10, 0.09], [-paraT - 0.06, 0.09], [-paraT - 0.06, 0], [0, 0]], trimC, { wrapRect: [W, D], height: 0.09, aoStrength: 0.22 });
  for (const s of [-1, 1]) {
    mbRoof.addBox(0, deckY + 0.09, s * (halfD - paraT - 0.04), W - paraT * 2, 0.18, 0.08, shadeColor(roofC, 0.86), { aoStrength: 0.28 });
    mbCant.addBox(s * (halfW - 0.65), deckY + 0.16, -halfD - 0.12, 0.22, 0.16, 0.34, trimC, { aoStrength: 0.28 });
  }
  if (style === "cardenas" || style === "tapatia") {
    mbCant.addBox(0, deckY + paraH + 0.20, halfD - paraT * 0.5, W * 0.46, 0.32, paraT + 0.08, shadeColor(terrC, 0.96), { aoStrength: 0.22 });
    mbCant.addBox(0, deckY + paraH + 0.38, halfD - paraT * 0.5, W * 0.50, 0.08, paraT + 0.16, trimC, { aoStrength: 0.20 });
  }

  // Stairwell bulkhead (cubo de escaleras) kept <= 1.18 * H
  const bulkH = Math.min(H * 0.165, 2.05), bulkW = clamp(W * 0.28, 2.15, 3.25), bulkD = clamp(D * 0.22, 2.35, 3.45);
  const bulkX = -halfW + paraT + bulkW * 0.5 + 0.65, bulkZ = -halfD + paraT + bulkD * 0.5 + 0.72;
  mbStucco.addBox(bulkX, deckY + bulkH * 0.5, bulkZ, bulkW, bulkH, bulkD, shadeColor(stuccoC, 0.96), { aoStrength: 0.30 });
  mbCant.addBox(bulkX, deckY + bulkH + 0.06, bulkZ, bulkW + 0.24, 0.12, bulkD + 0.24, trimC, { aoStrength: 0.22 });
  mbRoof.addBox(bulkX, deckY + bulkH + 0.13, bulkZ, bulkW - 0.08, 0.05, bulkD - 0.08, roofC, { aoStrength: 0.20 });
  const doorFaceZ = bulkZ + bulkD * 0.5 + 0.03, dH = Math.min(bulkH - 0.25, 1.55);
  mbIron.addBox(bulkX, deckY + dH * 0.5, doorFaceZ, 0.92, dH, 0.08, ironC, { aoStrength: 0.28 });
  mbGlass.addBox(bulkX, deckY + Math.min(bulkH - 0.42, 1.25), doorFaceZ + 0.04, 0.48, 0.28, 0.03, glassC, { aoStrength: 0.22 });

  // Masonry plinth + 1-2 ribbed cylindrical tinacos (warm espresso-charcoal)
  const tCount = (W >= 13.0 || H >= 13.5 || b.extraHero) ? 2 : 1, tSc = H <= 8.0 ? 0.85 : 1.0;
  const plinthH = Math.min(0.42, Math.max(0.28, (H * 1.18 - deckY - 1.32 * tSc) * 0.5));
  const tBX = halfW - paraT - (tCount === 2 ? 2.15 : 1.35), tBZ = -halfD + paraT + 1.55, pW = tCount === 2 ? 2.85 : 1.48;
  mbCant.addBox(tBX, deckY + plinthH * 0.5, tBZ, pW, plinthH, 1.48, shadeColor(canteraC, 0.90), { aoStrength: 0.32 });
  mbCant.addBox(tBX, deckY + plinthH + 0.04, tBZ, pW + 0.14, 0.08, 1.62, trimC, { aoStrength: 0.26 });
  for (let ti = 0; ti < tCount; ti++) {
    const tx = tBX + (tCount === 2 ? (ti === 0 ? -0.68 : 0.68) : 0), r = 0.54 * tSc, th = 1.12 * tSc, by = deckY + plinthH + 0.08;
    mbMetal.addLathe(tx, by, tBZ, [[0.02, 0], [r * 0.96, 0], [r, th * 0.16], [r * 0.92, th * 0.32], [r, th * 0.48], [r * 0.92, th * 0.64], [r, th * 0.80], [r * 0.72, th * 0.94], [r * 0.36, th], [r * 0.38, th + 0.09], [0.02, th + 0.11]], b.tinacoSeg, shadeColor(tankDark, 0.98 + ti * 0.06), { aoStrength: 0.28 });
    mbMetal.addTube([[tx + r * 0.78, by + th * 0.14, tBZ + r * 0.55], [tx + r * 0.78, deckY + 0.06, tBZ + r * 0.55], [tx + r * 0.78, deckY + 0.06, tBZ + r + 0.36]], 0.028, 5, copperC, { aoStrength: 0.28 });
  }

  // Inclined solar water heater (calentador solar, zero-blue obsidian-bronze tubes)
  const shX = clamp(halfW - paraT - 2.35, -1.0, halfW - paraT - 2.15), shZ = clamp(0.65, -halfD + 3.6, halfD - 2.25);
  const nT = b.solarTubes, shW = nT * 0.19 + 0.28, shLY = deckY + 0.20, shHY = deckY + (H <= 8.0 ? 1.18 : 1.32), tZ = shZ - 0.68, fZ = shZ + 0.72;
  for (const s of [-1, 1]) {
    const lx = shX + s * (shW * 0.44);
    addOrientedCylinder(mbIron, [lx, deckY, tZ], [lx, shHY - 0.16, tZ], 0.032, 5, ironC);
    addOrientedCylinder(mbIron, [lx, deckY, fZ], [lx, shLY, fZ], 0.032, 5, ironC);
    addOrientedCylinder(mbIron, [lx, shLY, fZ], [lx, shHY - 0.16, tZ], 0.028, 5, ironC);
    mbCant.addBox(lx, deckY + 0.05, tZ, 0.18, 0.10, 0.18, trimC, { aoStrength: 0.26 });
    mbCant.addBox(lx, deckY + 0.05, fZ, 0.18, 0.10, 0.18, trimC, { aoStrength: 0.26 });
  }
  mbMetal.addBox(shX, shLY + 0.04, fZ, shW, 0.09, 0.14, metalWarm, { aoStrength: 0.25 });
  addOrientedCylinder(mbMetal, [shX - shW * 0.5, shHY, tZ], [shX + shW * 0.5, shHY, tZ], 0.21, 10, metalWarm, { extraAO: 1.0 });
  for (let i = 0; i < nT; i++) {
    const tx = shX - shW * 0.43 + (i * shW * 0.86) / Math.max(1, nT - 1);
    addOrientedCylinder(mbMetal, [tx, shLY + 0.06, fZ - 0.04], [tx, shHY - 0.08, tZ + 0.15], 0.038, 5, tubeDark, { extraAO: 0.94 });
  }
  mbMetal.addTube([[shX + shW * 0.5, shHY, tZ], [shX + shW * 0.5 + 0.18, shHY, tZ], [shX + shW * 0.5 + 0.18, deckY + 0.05, tZ]], 0.025, 5, copperC, { aoStrength: 0.26 });

  // AC condenser unit + low pergola or clay chimney stack
  const ax = -halfW + paraT + 1.15, az = halfD - paraT - 1.35;
  mbCant.addBox(ax, deckY + 0.04, az, 0.96, 0.08, 0.48, shadeColor(canteraC, 0.88), { aoStrength: 0.32 });
  mbMetal.addBox(ax, deckY + 0.34, az, 0.88, 0.62, 0.38, shadeColor(trimC, 0.88), { aoStrength: 0.30 });
  mbIron.addRing(ax - 0.14, deckY + 0.34, az + 0.19, 0.16, 0.22, 0.04, 8, ironC, { aoStrength: 0.24 });
  mbIron.addBox(ax - 0.14, deckY + 0.34, az + 0.21, 0.40, 0.025, 0.025, ironC, { aoStrength: 0.24 });
  if ((style === "zapopan" || style === "galerias") && W >= 11 && D >= 14) {
    const pgX = 0.25, pgZ = halfD - paraT - 2.65, pgW = Math.min(3.4, W * 0.32), pgD = Math.min(2.6, D * 0.18), pgH = Math.min(1.42, H * 0.16);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mbWood.addBox(pgX + sx * pgW * 0.48, deckY + pgH * 0.5, pgZ + sz * pgD * 0.48, 0.12, pgH, 0.12, shadeColor(woodC, 0.88), { aoStrength: 0.30 });
    for (let i = 0; i < 5; i++) mbWood.addBox(pgX - pgW * 0.48 + (i * pgW * 0.96) / 4, deckY + pgH + 0.06, pgZ, 0.08, 0.11, pgD + 0.24, shadeColor(woodC, 1.02), { aoStrength: 0.24 });
  } else {
    const chX = rng() > 0.5 ? -halfW + paraT + 1.15 : halfW - paraT - 1.15;
    mbStucco.addBox(chX, deckY + 0.58, 0.15, 0.56, 1.16, 0.56, stuccoC, { aoStrength: 0.28 });
    mbRoof.addBox(chX, deckY + 1.18, 0.15, 0.72, 0.08, 0.72, terrC, { aoStrength: 0.22 });
  }
  if (b.extraHero) {
    const mbLeaf = grp.addPrimitive(mats.foliage, "roof_leaf"), leafC = hexToLinear("#3F5D34");
    for (const sx of [-1, 1]) addPlanterShrub(mbRoof, mbLeaf, sx * Math.min(2.1, halfW - 1.45), deckY, halfD - paraT - 1.55, 0.30, 0.38, leafC, terrC, 8, ctx.seed + (sx > 0 ? 73 : 31), 3);
  }
  scene.addNode({ name: "azotea_roof_parapet", mesh: grp.index, isRoot: true });
}

export function build() {
  const seed = hashStr(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
  const rng = makeRng(seed), style = detectStyle(SHARD.architecturalBrief);
  const W = Number(SHARD.dimensionsM.widthX), H = Number(SHARD.dimensionsM.heightY), D = Number(SHARD.dimensionsM.depthZ);
  const halfW = W * 0.5, halfD = D * 0.5, frontZ = halfD, backZ = -halfD, curbH = 0.18;
  const sidewalkD = clamp(D * 0.155, 1.65, 2.25), sidewalkOverX = clamp(W * 0.03, 0.18, 0.36);
  const floors = clamp(Math.round((H - 0.8) / 3.27), 2, 6);
  const gfH = floors === 2 ? 3.80 : 3.92, gfTop = curbH + gfH, deckY = H - (floors === 2 ? 0.50 : 0.74);
  const floorH = (deckY - gfTop) / Math.max(1, floors - 1);
  const doorW = Number(clamp(W * 0.28, 2.74, 3.44).toFixed(2)), clearDoorH = 3.26, openTopY = curbH + 0.02 + clearDoorH;
  const lobbyDepth = clamp(D * 0.26, 2.8, 4.1), lobbyBackZ = frontZ - lobbyDepth;
  const lobbyW = Math.min(W - 1.1, doorW + clamp(W * 0.15, 0.85, 1.9)), wallT = 0.36;

  const p = Array.isArray(SHARD.paletteHexes) ? SHARD.paletteHexes : [];
  const palStucco = sanitizeWarmHex(p[0], "#EDE4D7"), palCantera = sanitizeWarmHex(p[1], "#C98B52");
  const palAccent = sanitizeWarmHex(p[3], "#B56A3B"), palTrim = sanitizeWarmHex(p[4], "#F4ECE0");
  const palWood = "#7B4D2E", palTerr = "#A45136";

  const usableW = W - 1.1, frontBayCount = clamp(Math.round(usableW / (style === "galerias" ? 3.4 : 2.95)), 2, 5);
  const frontBayW = usableW / frontBayCount, frontBayCenters = [], frontBayDividers = [];
  for (let i = 0; i < frontBayCount; i++) frontBayCenters.push(-usableW * 0.5 + (i + 0.5) * frontBayW);
  for (let i = 1; i < frontBayCount; i++) frontBayDividers.push(-usableW * 0.5 + i * frontBayW);

  // Closed-form adaptive triangle budget targeting [7400..10600] tris across 2..6 stories
  const nUp = floors - 1, load = frontBayCount * nUp, extraHero = floors === 2;
  const winDetail = load <= 6 ? 3 : (load <= 14 ? 2 : 1);
  const b = {
    extraHero,
    curbSeg: load <= 8 ? 6 : 4,
    wallSeg: load <= 8 ? 4 : (load <= 16 ? 3 : 2),
    latheSeg: load <= 10 ? 10 : 8,
    tinacoSeg: load <= 10 ? 12 : 9,
    solarTubes: load <= 8 ? 11 : (load <= 16 ? 8 : 6),
    sidePilasters: clamp(Math.round(D / 6.5), 2, 3),
    sideWin: extraHero ? 2 : (floors >= 5 ? 1 : (D >= 17 && floors <= 3 ? 2 : 1)),
    rearWin: extraHero ? (W >= 11 ? 3 : 2) : (floors >= 5 ? 2 : (W >= 14.5 ? 3 : 2)),
    lobbyTiles: load <= 10 ? 4 : 3,
    celCols: load <= 10 ? 4 : 3,
    celRows: load <= 10 ? 5 : 4,
    curbPlanters: load <= 16,
    balconyStride: load <= 12 ? 1 : (load <= 20 ? 2 : 3),
    louverOn: load <= 20,
    winDetail,
  };

  const scene = new GltfSceneBuilder(SHARD.id + "_Scene");
  const mats = {
    stucco: scene.addMaterial("GDL_Stucco_Warm", { roughnessFactor: 0.90, metallicFactor: 0.02 }),
    cantera: scene.addMaterial("GDL_Cantera_Trim", { roughnessFactor: 0.85, metallicFactor: 0.03 }),
    concrete: scene.addMaterial("GDL_Banqueta_Concrete", { roughnessFactor: 0.92, metallicFactor: 0.02 }),
    iron: scene.addMaterial("GDL_Herreria_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 }),
    wood: scene.addMaterial("GDL_Parota_Wood", { roughnessFactor: 0.62, metallicFactor: 0.04 }),
    glass: scene.addMaterial("GDL_Bronze_Glass", { roughnessFactor: 0.18, metallicFactor: 0.34 }),
    glow: scene.addMaterial("GDL_Warm_Glow", { roughnessFactor: 0.28, metallicFactor: 0.05, emissiveFactor: [0.85, 0.52, 0.18] }),
    terracotta: scene.addMaterial("GDL_Terracotta_Azotea", { roughnessFactor: 0.88, metallicFactor: 0.02 }),
    metal: scene.addMaterial("GDL_Rooftop_Bronze_Steel", { roughnessFactor: 0.38, metallicFactor: 0.68 }),
    foliage: scene.addMaterial("GDL_Foliage_Olive", { roughnessFactor: 0.86, metallicFactor: 0.02 }),
  };

  const ctx = { seed, rng, style, W, H, D, halfW, halfD, frontZ, backZ, curbH, sidewalkD, sidewalkOverX, floors, gfH, gfTop, deckY, floorH, doorW, clearDoorH, openTopY, lobbyDepth, lobbyBackZ, lobbyW, wallT, palStucco, palCantera, palAccent, palTrim, palWood, palTerr, frontBayCount, frontBayW, frontBayCenters, frontBayDividers, b };
  buildBanqueta(scene, mats, ctx);
  buildPrimaryMass(scene, mats, ctx);
  buildFacadeWindows(scene, mats, ctx);
  buildEntranceMain(scene, mats, ctx);
  buildAzotea(scene, mats, ctx);

  const stats = scene.writeGlb(path.join(__dirname, SHARD.glbFile));
  const manifest = {
    id: SHARD.id, wave: SHARD.wave, title: SHARD.title, category: SHARD.category,
    version: "1.0.0", license: "MIT", author: "agyr", authorAlias: "agyr",
    glbFile: SHARD.glbFile, builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat, lon: SHARD.lon, catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg, streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM, uiAccentHex: SHARD.uiAccentHex, parts: SHARD.requiredParts,
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: Number((doorW - 0.12).toFixed(2)), heightM: clearDoorH, position: [0, curbH, Number(frontZ.toFixed(3))] }],
    stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
  };
  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { manifest, stats };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log(`Built ${SHARD.id}: ${res.stats.triangles} tris | ${res.stats.vertices} verts | ${res.stats.kb} KB | ${res.stats.nodes} nodes | minY=${res.stats.bboxMin[1]}`);
}
