#!/usr/bin/env node
/**
 * Wave-6 Interior Shard Builder: I26
 * Estacion SITEUR Juarez Transbordo L1 y L2 (Guadalajara, Jalisco)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GltfSceneBuilder,
  clamp,
  hexToLinear,
  shadeColor,
} from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "I26";
const BUILDER_NAME = "build_I26.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Juarez";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let count = 0;
  let current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
  return {
    get(neededVerts = 512) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
      }
      return current;
    },
  };
}

function addBox(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  const mb = pool.get(32);
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function addCyl(pool, cx, y0, cz, rBottom, rTop, height, segs, rgba, opts = {}) {
  const rings = opts.rings ?? 1;
  const nSeg = opts.flutes ? opts.flutes * 2 : segs;
  const est = (rings + 1) * (nSeg + 1) + (nSeg + 2) * 2;
  const mb = pool.get(est);
  mb.addCylinder(cx, y0, cz, rBottom, rTop, height, segs, rgba, opts);
}

function addArch(pool, cx, y0, cz, width, height, depth, thickness, segs, rgba, opts = {}) {
  const mb = pool.get(segs * 16 + 128);
  mb.addArch(cx, y0, cz, width, height, depth, thickness, segs, rgba, opts);
}

function addCornice(pool, x0, y0, z0, length, depth, profile2D, rgba, opts = {}) {
  const mb = pool.get(64 * (profile2D ? profile2D.length : 8));
  mb.addCorniceProfile(x0, y0, z0, length, depth, profile2D, rgba, opts);
}

function addTube(pool, pts, radius, segs, rgba, opts = {}) {
  const mb = pool.get(pts.length * (segs + 1) + 16);
  mb.addTube(pts, radius, segs, rgba, opts);
}

function addBeveledBox(pool, cx, y0, cz, sx, sy, sz, bevel, rgba, opts = {}) {
  const b = Math.min(bevel, sx * 0.25, sz * 0.25, sy * 0.35);
  // Lower shaft
  addBox(pool, cx, y0 + (sy - b) * 0.5, cz, sx, sy - b, sz, rgba, opts);
  // Stepped chamfer cap
  addBox(pool, cx, y0 + sy - b * 0.5, cz, sx - b * 1.4, b, sz - b * 1.4, shadeColor(rgba, 1.04), opts);
}

function addFlutedStationColumn(poolConc, poolBronze, cx, y0, cz, height, colBase, colDark, bronzeCol) {
  // Base plinth (square stepped)
  addBox(poolConc, cx, y0 + 0.16, cz, 1.48, 0.32, 1.48, colDark, { aoStrength: 0.45 });
  addBox(poolConc, cx, y0 + 0.42, cz, 1.24, 0.2, 1.24, shadeColor(colBase, 0.94));
  // Bronze base collar ring
  addCyl(poolBronze, cx, y0 + 0.52, cz, 0.58, 0.56, 0.14, 16, bronzeCol, { capBottom: false });
  // Fluted main shaft
  addCyl(poolConc, cx, y0 + 0.66, cz, 0.54, 0.50, height - 1.56, 16, colBase, {
    flutes: 16,
    fluteDepth: 0.08,
    rings: 4,
    entasis: 0.03,
    capBottom: false,
    capTop: false,
  });
  // Mid-height bronze band ring
  addCyl(poolBronze, cx, y0 + height * 0.48, cz, 0.57, 0.57, 0.12, 16, bronzeCol);
  // Capital flare & abacus
  addCyl(poolConc, cx, y0 + height - 0.9, cz, 0.52, 0.72, 0.44, 16, shadeColor(colBase, 1.03), {
    rings: 2,
  });
  addBox(poolBronze, cx, y0 + height - 0.42, cz, 1.38, 0.12, 1.38, bronzeCol);
  addBox(poolConc, cx, y0 + height - 0.2, cz, 1.56, 0.34, 1.56, colDark);
}

function addOpenStairFlight(poolConcrete, poolBronze, poolAmber, cx, yStart, zStart, zDir, width, stepCount, riseTotal, runTotal, opts = {}) {
  const stepRise = riseTotal / stepCount;
  const stepRun = runTotal / stepCount;
  const concCol = opts.concCol;
  const treadCol = opts.treadCol;
  const bronzeCol = opts.bronzeCol;
  const amberCol = opts.amberCol;

  for (let i = 0; i < stepCount; i++) {
    const ty = yStart + (i + 1) * stepRise;
    const tz = zStart + zDir * (i + 0.5) * stepRun;
    // Individual solid tread slab
    addBox(poolConcrete, cx, ty - stepRise * 0.35, tz, width, stepRise * 0.7, stepRun + 0.04, treadCol, {
      aoStrength: 0.32,
    });
    // Riser nose kick
    addBox(poolConcrete, cx, ty - stepRise * 0.5, tz - zDir * (stepRun * 0.46), width - 0.06, stepRise, 0.05, concCol);
    // Warm amber anti-slip safety nosing strip
    addBox(poolAmber, cx, ty + 0.008, tz - zDir * (stepRun * 0.38), width - 0.12, 0.016, 0.045, amberCol);
  }

  // Twin sloped steel/bronze stringer beams + side & center handrails
  const railXOffsets = [-width * 0.5 + 0.06, 0, width * 0.5 - 0.06];
  for (let r = 0; r < railXOffsets.length; r++) {
    const rx = cx + railXOffsets[r];
    if (r !== 1) {
      // Side stringer beam
      const ptsStr = [];
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        const sy = Math.max(0.085, yStart + t * riseTotal - 0.04);
        ptsStr.push([rx, sy, zStart + zDir * t * runTotal]);
      }
      addTube(poolBronze, ptsStr, 0.085, 8, bronzeCol);
    }
    // Handrail posts every 3 steps
    for (let i = 0; i <= stepCount; i += 3) {
      const t = i / stepCount;
      const py = yStart + t * riseTotal;
      const pz = zStart + zDir * t * runTotal;
      addCyl(poolBronze, rx, py, pz, 0.028, 0.026, 0.96, 8, bronzeCol);
    }
    // Top continuous handrail
    const ptsRail = [
      [rx, yStart + 0.96, zStart],
      [rx, yStart + riseTotal + 0.96, zStart + zDir * runTotal],
    ];
    addTube(poolBronze, ptsRail, 0.036, 10, shadeColor(bronzeCol, 1.15));
    // Mid safety rail
    const ptsMid = [
      [rx, yStart + 0.52, zStart],
      [rx, yStart + riseTotal + 0.52, zStart + zDir * runTotal],
    ];
    addTube(poolBronze, ptsMid, 0.022, 8, bronzeCol);
  }
}

function addGuardrailRun(poolBronze, poolGlass, x0, z0, x1, z1, yBase, bronzeCol, glassCol) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const yaw = Math.atan2(-dz, dx);
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;

  // Toe-kick curb
  addBox(poolBronze, cx, yBase + 0.08, cz, len, 0.16, 0.14, bronzeCol, { yaw });
  // Top handrail
  addTube(poolBronze, [[x0, yBase + 1.08, z0], [x1, yBase + 1.08, z1]], 0.042, 10, shadeColor(bronzeCol, 1.16));
  // Lower glass clamp rail
  addTube(poolBronze, [[x0, yBase + 0.24, z0], [x1, yBase + 0.24, z1]], 0.024, 8, bronzeCol);
  // Posts & tempered glass panels
  const bays = Math.max(1, Math.round(len / 1.8));
  for (let i = 0; i <= bays; i++) {
    const t = i / bays;
    const px = x0 + dx * t;
    const pz = z0 + dz * t;
    addBox(poolBronze, px, yBase + 0.58, pz, 0.075, 1.0, 0.075, bronzeCol, { yaw });
    if (i < bays) {
      const gx = x0 + dx * ((i + 0.5) / bays);
      const gz = z0 + dz * ((i + 0.5) / bays);
      const bayLen = len / bays - 0.1;
      addBox(poolGlass, gx, yBase + 0.64, gz, bayLen, 0.72, 0.03, glassCol, { yaw, aoStrength: 0.12 });
    }
  }
}

function addStationBench(poolWood, poolBronze, cx, y0, cz, yaw, woodCol, bronzeCol) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];

  // Three cast-bronze pedestal legs
  for (const lx of [-1.05, 0, 1.05]) {
    const [wx, wz] = xform(lx, 0);
    addBox(poolBronze, wx, y0 + 0.21, wz, 0.09, 0.42, 0.56, bronzeCol, { yaw });
    addBox(poolBronze, wx, y0 + 0.025, wz, 0.16, 0.05, 0.64, shadeColor(bronzeCol, 0.85), { yaw });
  }
  // Slatted parota-wood seat
  for (let k = -2; k <= 2; k++) {
    const lz = k * 0.115;
    const [wx, wz] = xform(0, lz);
    addBox(poolWood, wx, y0 + 0.445, wz, 2.55, 0.055, 0.09, shadeColor(woodCol, 0.94 + (k % 2) * 0.08), { yaw });
  }
  // Slatted central divider backrest
  for (const lx of [-1.18, 0, 1.18]) {
    const [wx, wz] = xform(lx, 0);
    addBox(poolBronze, wx, y0 + 0.68, wz, 0.05, 0.48, 0.06, bronzeCol, { yaw });
  }
  for (const by of [0.64, 0.76, 0.88]) {
    addBox(poolWood, cx, y0 + by, cz, 2.48, 0.09, 0.07, woodCol, { yaw });
  }
}

function addTurnstileBank(poolBronze, poolAccent, poolAmber, cx, y0, cz, lanes, yaw, bronzeCol, orangeCol, amberCol) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];
  const pitch = 0.92;
  const startX = -(lanes * pitch) * 0.5;

  for (let i = 0; i <= lanes; i++) {
    const lx = startX + i * pitch;
    const [wx, wz] = xform(lx, 0);
    // Main turnstile cabinet
    addBox(poolBronze, wx, y0 + 0.52, wz, 0.24, 1.04, 1.38, bronzeCol, { yaw });
    addBox(poolBronze, wx, y0 + 1.06, wz, 0.26, 0.05, 1.42, shadeColor(bronzeCol, 1.18), { yaw });
    // Orange SITEUR card-reader cap on entry face
    const [rx, rz] = xform(lx, 0.62);
    addBox(poolAccent, rx, y0 + 0.96, rz, 0.20, 0.14, 0.18, orangeCol, { yaw });
    // Amber status LED ring strip
    const [ax, az] = xform(lx, 0.70);
    addBox(poolAmber, ax, y0 + 0.96, az, 0.14, 0.06, 0.03, amberCol, { yaw });

    // Flap paddles between cabinets
    if (i < lanes) {
      const [fx, fz] = xform(lx + pitch * 0.5, 0);
      addBox(poolAccent, fx - 0.18 * c, y0 + 0.56, fz + 0.18 * s, 0.26, 0.58, 0.04, orangeCol, { yaw });
      addBox(poolAccent, fx + 0.18 * c, y0 + 0.56, fz - 0.18 * s, 0.26, 0.58, 0.04, orangeCol, { yaw });
    }
  }
}

function addWayfindingTotem(poolBronze, poolStone, poolAccent, poolAmber, cx, y0, cz, yaw, bronzeCol, stoneCol, accentCol, amberCol) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];

  addBox(poolBronze, cx, y0 + 0.08, cz, 0.96, 0.16, 0.42, bronzeCol, { yaw });
  addBox(poolBronze, cx, y0 + 1.42, cz, 0.86, 2.52, 0.22, bronzeCol, { yaw });
  addBox(poolStone, cx, y0 + 1.38, cz, 0.74, 2.18, 0.24, stoneCol, { yaw });
  // Colored line header band
  addBox(poolAccent, cx, y0 + 2.34, cz, 0.84, 0.34, 0.26, accentCol, { yaw });
  // Backlit amber edge strips on both faces
  for (const lz of [-0.13, 0.13]) {
    const [wx, wz] = xform(0, lz);
    addBox(poolAmber, wx, y0 + 2.08, wz, 0.66, 0.06, 0.02, amberCol, { yaw });
    addBox(poolAmber, wx, y0 + 1.48, wz, 0.64, 0.86, 0.02, shadeColor(amberCol, 0.82), { yaw });
  }
}

function addPendantAt(poolBronze, poolAmber, cx, cz, yTop, dropLen, radius, bronzeCol, amberCol) {
  const yFix = yTop - dropLen;
  addCyl(poolBronze, cx, yTop - 0.08, cz, 0.16, 0.20, 0.08, 10, bronzeCol);
  addCyl(poolBronze, cx, yFix + 0.12, cz, 0.022, 0.022, dropLen - 0.12, 8, bronzeCol);
  // Outer bronze ring shade
  const mbB = poolBronze.get(200);
  mbB.addRing(cx, yFix, cz, radius * 0.72, radius, 0.14, 18, bronzeCol);
  // Warm amber diffuser disk
  addCyl(poolAmber, cx, yFix - 0.02, cz, radius * 0.72, radius * 0.72, 0.08, 16, amberCol);
}

function buildI26() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I26_Estacion_SITEUR_Juarez_Transbordo");

  // Warm Zero-Blue OLED palette from WORK_QUEUE.json
  const colCream = hexToLinear(entry.paletteHexes[0]); // #D9D4CC
  const colWarmGrey = hexToLinear(entry.paletteHexes[1]); // #8A847C
  const colCharcoal = hexToLinear(entry.paletteHexes[2]); // #4A4642
  const colOrange = hexToLinear(entry.paletteHexes[3]); // #FF6B00
  const colAmber = hexToLinear(entry.paletteHexes[4]); // #FFB74D
  const colGreen = hexToLinear(entry.paletteHexes[5]); // #2D6A4F
  const colBronze = hexToLinear("#5C4B3B");
  const colWood = hexToLinear("#9C6B3C");
  const colTerracotta = hexToLinear("#A65B3A");
  const colTravertine = hexToLinear("#CBBFA8");
  const colBark = hexToLinear("#4A3525");
  const colFoliage = hexToLinear("#3B6E4C");
  const colTactile = hexToLinear("#E5A93B");

  // PBR Materials
  const matConcrete = scene.addMaterial("Concreto_Travertino_Juarez", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matTerrazzo = scene.addMaterial("Terrazzo_Piso_Concourse", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.48,
  });
  const matBronze = scene.addMaterial("Bronce_Acero_SITEUR", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWood = scene.addMaterial("Parota_Bancas_Interior", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.58,
  });
  const matAccent = scene.addMaterial("Senalizacion_L1_L2_Calida", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.38,
  });
  const matGlass = scene.addMaterial("Cristal_Templado_Ambar", {
    baseColorFactor: [0.46, 0.38, 0.27, 0.48],
    metallicFactor: 0.18,
    roughnessFactor: 0.09,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matAmberEmissive = scene.addMaterial("Cove_Ambar_Calido_Emisivo", {
    baseColorFactor: [1, 1, 1, 1],
    emissiveFactor: [1.0, 0.62, 0.22],
    metallicFactor: 0.0,
    roughnessFactor: 0.25,
  });
  const matFoliage = scene.addMaterial("Vegetacion_Banqueta_Juarez", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
    doubleSided: true,
  });

  // 1. Walkable_Floor_Slab_Y0 (exact base at Y = 0.000, apron & raised 0.16m banqueta curbs)
  const grpFloor = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
  const pFloorTerrazzo = createPrimPool(grpFloor, matTerrazzo, "floor_terrazzo");
  const pFloorConc = createPrimPool(grpFloor, matConcrete, "floor_conc");
  const pFloorAccent = createPrimPool(grpFloor, matAccent, "floor_accent");
  const pFloorBronze = createPrimPool(grpFloor, matBronze, "floor_bronze");
  const pFloorFoliage = createPrimPool(grpFloor, matFoliage, "floor_foliage");

  // Main structural floor slab base seated flush at Y = 0.000 (thickness 0.04m inside concourse)
  addBox(pFloorConc, 0, 0.02, 0, 44.0, 0.04, 38.0, shadeColor(colWarmGrey, 0.72), { skipBottom: false, aoStrength: 0.18 });

  // Detailed terrazzo tile grid inside walkable concourse (X: -19..19, Z: -16..16)
  const tileX = 3.8;
  const tileZ = 4.0;
  for (let ix = -5; ix < 5; ix++) {
    for (let iz = -4; iz < 4; iz++) {
      const tx = (ix + 0.5) * tileX;
      const tz = (iz + 0.5) * tileZ;
      const checker = ((ix + iz) & 1) === 0 ? 1.0 : 0.94;
      const isCentral = Math.abs(tx) < 3.4;
      const baseC = isCentral ? colCream : colTravertine;
      addBox(pFloorTerrazzo, tx, 0.032, tz, tileX - 0.06, 0.024, tileZ - 0.06, shadeColor(baseC, checker), { aoStrength: 0.14 });
    }
  }

  // L1 Orange & L2 Emerald directional transfer inlay strips embedded along Y = 0.046
  for (const sx of [-1.45, 1.45]) {
    const stripCol = sx < 0 ? colOrange : colGreen;
    for (let iz = -3; iz <= 3; iz++) {
      addBox(pFloorAccent, sx, 0.044, iz * 4.2, 0.28, 0.012, 3.8, stripCol, { aoStrength: 0.08 });
    }
  }
  // Cross transfer strip linking East/West portals
  for (const sz of [-1.8, 1.8]) {
    const stripCol = sz < 0 ? colGreen : colOrange;
    for (let ix = -4; ix <= 4; ix++) {
      addBox(pFloorAccent, ix * 3.9, 0.044, sz, 3.6, 0.012, 0.26, stripCol, { aoStrength: 0.08 });
    }
  }

  // Tactile podotactil amber guide strip running straight from +Z street apron through entrance_main
  for (let k = 0; k < 28; k++) {
    const gz = 18.6 - k * 1.15;
    addBox(pFloorAccent, 0, 0.046, gz, 0.42, 0.016, 0.72, colTactile, { aoStrength: 0.06 });
  }

  // Raised 0.16m concrete banqueta (sidewalks) flanking the +Z entrance apron & building perimeter
  // Left +Z sidewalk (X: -22..-4.2, Z: 16.5..19.0)
  addBeveledBox(pFloorConc, -13.1, 0.0, 17.75, 17.8, 0.16, 2.5, 0.05, colCream);
  // Right +Z sidewalk (X: 4.2..22, Z: 16.5..19.0)
  addBeveledBox(pFloorConc, 13.1, 0.0, 17.75, 17.8, 0.16, 2.5, 0.05, colCream);
  // Left -Z sidewalk & Right -Z sidewalk flanking rear portal
  addBeveledBox(pFloorConc, -13.0, 0.0, -17.75, 18.0, 0.16, 2.5, 0.05, colCream);
  addBeveledBox(pFloorConc, 13.0, 0.0, -17.75, 18.0, 0.16, 2.5, 0.05, colCream);
  // Sidewalks on ±X flanking side portals (split around ±X portal apron)
  for (const side of [-1, 1]) {
    addBeveledBox(pFloorConc, side * 20.75, 0.0, 10.5, 2.5, 0.16, 12.0, 0.05, colCream);
    addBeveledBox(pFloorConc, side * 20.75, 0.0, -10.5, 2.5, 0.16, 12.0, 0.05, colCream);
  }

  // Tactile wheelchair curb ramps sloping cleanly down to Y=0.04 at +Z entrance apron flanks
  for (const side of [-1, 1]) {
    const rx = side * 3.85;
    addBox(pFloorAccent, rx, 0.08, 17.75, 0.72, 0.10, 2.2, colTactile);
    for (let s = 0; s < 5; s++) {
      const f = s / 4;
      addBox(pFloorConc, side * (4.15 - f * 0.9), 0.12 - f * 0.08, 17.75, 0.24, 0.06, 2.2, colTravertine);
    }
  }

  // Off-walkway raised concrete tree pits with tree clusters on outer +Z banqueta corners
  for (const tx of [-17.5, -11.5, 11.5, 17.5]) {
    const tz = 17.8;
    addBox(pFloorBronze, tx, 0.20, tz, 1.85, 0.08, 1.85, colBronze);
    addBox(pFloorConc, tx, 0.19, tz, 1.62, 0.06, 1.62, colCharcoal);
    const mbF = pFloorFoliage.get(1800);
    mbF.addTreeCluster(tx, 0.20, tz, 2, 1.35, 3.8, colBark, colFoliage, { seed: Math.round(Math.abs(tx) * 13) });
  }

  // Bronze floor drainage grates flanking entrances
  for (const gz of [16.9, -16.9]) {
    for (let g = -5; g <= 5; g++) {
      addBox(pFloorBronze, g * 0.52, 0.045, gz, 0.44, 0.014, 0.26, colCharcoal);
    }
  }

  // 2. Perimeter_Walls_With_Open_Portals (hollow open portals on +Z, -Z, +X, -X)
  const grpWalls = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
  const pWallConc = createPrimPool(grpWalls, matConcrete, "wall_conc");
  const pWallBronze = createPrimPool(grpWalls, matBronze, "wall_bronze");
  const pWallGlass = createPrimPool(grpWalls, matGlass, "wall_glass");
  const pWallAccent = createPrimPool(grpWalls, matAccent, "wall_accent");

  const wallH = 11.2;
  const wallT = 0.72;
  const halfW = 19.5;
  const halfD = 16.5;

  // Helper to build segmented wall with recessed clerestory glazing & pilasters
  const buildWallBay = (cx, cz, spanLen, isAlongX, hasLowerSolid = true) => {
    const yaw = isAlongX ? 0 : Math.PI * 0.5;
    if (hasLowerSolid) {
      // Lower plinth dado
      addBox(pWallConc, cx, 0.65, cz, spanLen, 1.3, wallT, colWarmGrey, { yaw });
      // Mid wall panel
      addBox(pWallConc, cx, 3.1, cz, spanLen, 3.6, wallT * 0.88, colCream, { yaw });
      // Recessed amber-tinted window band
      addBox(pWallGlass, cx, 6.2, cz, spanLen - 0.8, 2.2, 0.14, [0.46, 0.38, 0.27, 0.5], { yaw, aoStrength: 0.1 });
      // Bronze window mullions
      const mullions = Math.max(2, Math.floor(spanLen / 1.8));
      for (let m = 0; m <= mullions; m++) {
        const off = -spanLen * 0.5 + (spanLen * m) / mullions;
        const mx = isAlongX ? cx + off : cx;
        const mz = isAlongX ? cz : cz + off;
        addBox(pWallBronze, mx, 6.2, mz, 0.12, 2.3, 0.28, colBronze, { yaw });
      }
      // Horizontal transom bars
      addBox(pWallBronze, cx, 5.05, cz, spanLen, 0.18, wallT * 0.96, colBronze, { yaw });
      addBox(pWallBronze, cx, 7.35, cz, spanLen, 0.18, wallT * 0.96, colBronze, { yaw });
      // Upper parapet spandrel
      addBox(pWallConc, cx, 9.3, cz, spanLen, 3.8, wallT, colTravertine, { yaw });
    }
    // Exterior cornice ledge
    addCornice(pWallConc, cx, wallH - 0.2, cz, spanLen + 0.16, 0.56, null, colWarmGrey, {
      yaw: isAlongX ? (cz > 0 ? 0 : Math.PI) : (cx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5),
    });
  };

  // +Z Front Wall (Av. Juarez): SPLIT strictly around open 6.0m x 4.6m entrance_main!
  buildWallBay(-11.25, halfD, 16.5, true, true); // Left bay: X in [-19.5, -3.0]
  buildWallBay(11.25, halfD, 16.5, true, true);  // Right bay: X in [3.0, 19.5]
  // Upper transom/lintel strictly above Y = 4.6m opening
  addBox(pWallBronze, 0, 4.78, halfD, 6.6, 0.36, wallT + 0.18, colBronze);
  addBox(pWallGlass, 0, 6.6, halfD, 5.8, 3.2, 0.16, [0.46, 0.38, 0.27, 0.52]);
  for (let m = -2; m <= 2; m++) {
    addBox(pWallBronze, m * 1.4, 6.6, halfD, 0.12, 3.3, 0.3, colBronze);
  }
  addBox(pWallConc, 0, 9.7, halfD, 6.8, 3.0, wallT, colTravertine);
  // Orange SITEUR facade accent band flanking main entrance
  addBox(pWallAccent, -6.2, 4.62, halfD + 0.42, 6.0, 0.34, 0.14, colOrange);
  addBox(pWallAccent, 6.2, 4.62, halfD + 0.42, 6.0, 0.34, 0.14, colGreen);

  // -Z Rear Wall: SPLIT strictly around open 5.2m x 4.4m rear portal!
  buildWallBay(-11.05, -halfD, 16.9, true, true);
  buildWallBay(11.05, -halfD, 16.9, true, true);
  addBox(pWallBronze, 0, 4.58, -halfD, 5.8, 0.36, wallT + 0.18, colBronze);
  addBox(pWallGlass, 0, 6.4, -halfD, 5.0, 3.2, 0.16, [0.46, 0.38, 0.27, 0.52]);
  addBox(pWallConc, 0, 9.6, -halfD, 6.0, 3.2, wallT, colTravertine);

  // ±X Side Walls: SPLIT strictly around open 4.8m x 4.2m East/West transfer portals!
  for (const side of [-1, 1]) {
    const wx = side * halfW;
    buildWallBay(wx, -9.45, 14.1, false, true);
    buildWallBay(wx, 9.45, 14.1, false, true);
    // Upper transom over side portal (Y: 4.2..11.2)
    addBox(pWallBronze, wx, 4.38, 0, wallT + 0.18, 0.36, 5.4, colBronze);
    addBox(pWallGlass, wx, 6.2, 0, 0.16, 3.2, 4.6, [0.46, 0.38, 0.27, 0.52]);
    addBox(pWallConc, wx, 9.5, 0, wallT, 3.4, 5.6, colTravertine);
    // Portal jamb piers
    for (const jz of [-2.6, 2.6]) {
      addBox(pWallBronze, wx, 2.15, jz, wallT + 0.24, 4.3, 0.42, colBronze);
    }
    // Line badge color stripe above side portal
    addBox(pWallAccent, wx + side * 0.42, 4.85, 0, 0.14, 0.36, 5.2, side > 0 ? colGreen : colOrange);
  }

  // Corner masonry buttresses
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(pWallConc, sx * halfW, wallH * 0.5, sz * halfD, 1.45, wallH, 1.45, colCharcoal);
      addBox(pWallBronze, sx * halfW, wallH + 0.12, sz * halfD, 1.62, 0.24, 1.62, colBronze);
    }
  }

  // 3. entrance_main (TRUE OPEN walkable +Z portal with sculpted jambs, marquee canopy & signage)
  const grpEntrance = scene.createMeshGroup("entrance_main");
  const pEntConc = createPrimPool(grpEntrance, matConcrete, "ent_conc");
  const pEntBronze = createPrimPool(grpEntrance, matBronze, "ent_bronze");
  const pEntAccent = createPrimPool(grpEntrance, matAccent, "ent_accent");
  const pEntAmber = createPrimPool(grpEntrance, matAmberEmissive, "ent_amber");

  // Sculpted portal jamb piers (outside 6.0m clear opening: X = ±3.25)
  for (const side of [-1, 1]) {
    const jx = side * 3.35;
    addBox(pEntConc, jx, 2.3, halfD + 0.1, 0.72, 4.6, 1.25, colTravertine);
    addBox(pEntBronze, jx, 2.3, halfD + 0.65, 0.48, 4.6, 0.28, colBronze);
    // Amber vertical beacon strip on jamb edge
    addBox(pEntAmber, side * 3.04, 2.25, halfD + 0.58, 0.08, 3.9, 0.08, colAmber);
  }
  // Cantilevered station marquee canopy projecting outward over Av. Juarez
  addBox(pEntBronze, 0, 4.92, halfD + 1.45, 8.8, 0.38, 2.65, colCharcoal);
  addBox(pEntConc, 0, 5.18, halfD + 1.38, 8.4, 0.18, 2.42, colCream);
  // Orange L1 & green L2 accent fascia on front marquee
  addBox(pEntAccent, -2.05, 4.95, halfD + 2.79, 4.05, 0.32, 0.08, colOrange);
  addBox(pEntAccent, 2.05, 4.95, halfD + 2.79, 4.05, 0.32, 0.08, colGreen);
  // Warm amber indirect soffit lights beneath marquee
  for (let lx = -3.0; lx <= 3.0; lx += 1.5) {
    addBox(pEntAmber, lx, 4.71, halfD + 1.55, 0.92, 0.04, 0.36, colAmber);
  }
  // Overhead interior vestibule frame soffit inside doorway (Y >= 4.65m, keeping 4.6m clear)
  addBox(pEntBronze, 0, 4.78, halfD - 2.4, 6.2, 0.26, 4.4, colBronze);
  // Entrance bollards strictly outside the clear 4.8m central axis
  for (const bx of [-3.6, -2.75, 2.75, 3.6]) {
    addCyl(pEntBronze, bx, 0.04, halfD + 2.1, 0.11, 0.09, 0.92, 12, colBronze);
    addCyl(pEntAmber, bx, 0.88, halfD + 2.1, 0.095, 0.095, 0.09, 12, colAmber);
  }

  // 4. Structural_Columns_And_Arches
  const grpStruct = scene.createMeshGroup("Structural_Columns_And_Arches");
  const pStrConc = createPrimPool(grpStruct, matConcrete, "str_conc");
  const pStrBronze = createPrimPool(grpStruct, matBronze, "str_bronze");
  const pStrAccent = createPrimPool(grpStruct, matAccent, "str_accent");

  const colZRows = [-12.0, -6.0, 0.0, 6.0, 12.0];
  const colXRows = [-14.2, -7.5, 7.5, 14.2];
  for (const cz of colZRows) {
    for (const cx of colXRows) {
      addFlutedStationColumn(pStrConc, pStrBronze, cx, 0.04, cz, 10.6, colCream, colWarmGrey, colBronze);
    }
    // Grand transverse concrete arch spanning the 15m central nave between X = -7.5 and +7.5
    addArch(pStrConc, 0, 6.0, cz, 15.0, 4.8, 1.15, 0.72, 20, colTravertine, {
      aoStrength: 0.34,
    });
    // Bronze arch soffit trim strip
    addArch(pStrBronze, 0, 5.95, cz, 14.5, 4.45, 0.28, 0.14, 18, colBronze);
    // Side aisle beam tie linking outer column to inner column
    for (const side of [-1, 1]) {
      addBox(pStrConc, side * 10.85, 10.25, cz, 6.8, 0.78, 0.92, colWarmGrey);
      addBox(pStrConc, side * 16.85, 10.25, cz, 5.3, 0.78, 0.92, colWarmGrey);
    }
  }
  // Longitudinal arch arcade rows along X = ±7.5m tying the colonnade together
  for (const side of [-1, 1]) {
    const mbArc = pStrConc.get(1800);
    mbArc.addArcadeRow(side * 7.5, 5.6, -12.0, 4, 6.0, 4.8, 0.95, 0.78, colCream, {
      axis: "z",
      segs: 14,
      aoStrength: 0.32,
    });
  }
  // Accent heritage rings on central colonnade columns
  for (const cz of [-6.0, 6.0]) {
    for (const side of [-1, 1]) {
      addCyl(pStrAccent, side * 7.5, 3.2, cz, 0.565, 0.565, 0.24, 16, side < 0 ? colOrange : colGreen);
    }
  }

  // 5. Mezzanine_And_Stair_Core (U-shaped mezzanine at Y = 5.4m + twin open transfer stairs)
  const grpMezz = scene.createMeshGroup("Mezzanine_And_Stair_Core");
  const pMezzConc = createPrimPool(grpMezz, matConcrete, "mezz_conc");
  const pMezzBronze = createPrimPool(grpMezz, matBronze, "mezz_bronze");
  const pMezzGlass = createPrimPool(grpMezz, matGlass, "mezz_glass");
  const pMezzAmber = createPrimPool(grpMezz, matAmberEmissive, "mezz_amber");
  const pMezzAccent = createPrimPool(grpMezz, matAccent, "mezz_accent");

  const mezY = 5.4;
  // West wing deck (X: -19.2..-11.2, Z: -16.1..16.1)
  addBox(pMezzConc, -15.2, mezY - 0.22, 0, 8.0, 0.44, 32.2, colTravertine);
  // East wing deck (X: 11.2..19.2, Z: -16.1..16.1)
  addBox(pMezzConc, 15.2, mezY - 0.22, 0, 8.0, 0.44, 32.2, colTravertine);
  // North cross-bridge deck (X: -11.2..11.2, Z: -16.1..-9.8)
  addBox(pMezzConc, 0, mezY - 0.22, -12.95, 22.4, 0.44, 6.3, colTravertine);
  // South narrow transfer catwalk bridge flanking atrium above entrance clerestory (X: -11.2..11.2, Z: 13.0..16.1)
  addBox(pMezzConc, 0, mezY - 0.22, 14.55, 22.4, 0.44, 3.1, colWarmGrey);
  // Bronze edge fascia around atrium opening
  addBox(pMezzBronze, -11.2, mezY - 0.22, 0, 0.18, 0.50, 32.2, colBronze);
  addBox(pMezzBronze, 11.2, mezY - 0.22, 0, 0.18, 0.50, 32.2, colBronze);
  addBox(pMezzBronze, 0, mezY - 0.22, -9.8, 22.4, 0.50, 0.18, colBronze);
  addBox(pMezzBronze, 0, mezY - 0.22, 13.0, 22.4, 0.50, 0.18, colBronze);

  // Tempered glass + bronze guardrails around full atrium perimeter
  addGuardrailRun(pMezzBronze, pMezzGlass, -11.1, -9.7, -11.1, 12.9, mezY, colBronze, [0.46, 0.38, 0.27, 0.5]);
  addGuardrailRun(pMezzBronze, pMezzGlass, 11.1, -9.7, 11.1, 12.9, mezY, colBronze, [0.46, 0.38, 0.27, 0.5]);
  addGuardrailRun(pMezzBronze, pMezzGlass, -11.1, -9.7, 11.1, -9.7, mezY, colBronze, [0.46, 0.38, 0.27, 0.5]);
  addGuardrailRun(pMezzBronze, pMezzGlass, -11.1, 12.9, 11.1, 12.9, mezY, colBronze, [0.46, 0.38, 0.27, 0.5]);

  // Twin monumental open staircases climbing from Y=0.04 to Y=5.4 along East & West atrium sides
  for (const side of [-1, 1]) {
    const sx = side * 9.35;
    // Lower flight (Y: 0.04 -> 2.72, Z: 9.2 -> 3.0)
    addOpenStairFlight(pMezzConc, pMezzBronze, pMezzAmber, sx, 0.04, 9.2, -1, 2.8, 15, 2.68, 6.2, {
      concCol: colWarmGrey,
      treadCol: colCream,
      bronzeCol: colBronze,
      amberCol: colAmber,
    });
    // Intermediate landing platform at Y = 2.72
    addBox(pMezzConc, sx, 2.54, 1.8, 3.2, 0.36, 2.6, colTravertine);
    addBox(pMezzBronze, sx, 2.54, 1.8, 3.3, 0.14, 2.7, colBronze);
    addGuardrailRun(pMezzBronze, pMezzGlass, sx - 1.5, 0.6, sx - 1.5, 3.0, 2.72, colBronze, [0.46, 0.38, 0.27, 0.5]);
    addGuardrailRun(pMezzBronze, pMezzGlass, sx + 1.5, 0.6, sx + 1.5, 3.0, 2.72, colBronze, [0.46, 0.38, 0.27, 0.5]);
    // Upper flight (Y: 2.72 -> 5.40, Z: 0.6 -> -5.6)
    addOpenStairFlight(pMezzConc, pMezzBronze, pMezzAmber, sx, 2.72, 0.6, -1, 2.8, 15, 2.68, 6.2, {
      concCol: colWarmGrey,
      treadCol: colCream,
      bronzeCol: colBronze,
      amberCol: colAmber,
    });
    // Support column under landing
    addCyl(pMezzBronze, sx, 0.04, 1.8, 0.24, 0.22, 2.5, 12, colBronze);
    // Landing connector bridge to mezzanine edge
    addBox(pMezzConc, side * 11.2, 5.18, -7.8, 4.4, 0.44, 4.4, colTravertine);
    addBox(pMezzAccent, side * 11.2, 5.18, -9.85, 4.4, 0.16, 0.16, side < 0 ? colOrange : colGreen);
  }

  // North glass elevator core connecting ground to mezzanine
  const elevX = 0;
  const elevZ = -12.8;
  for (const ex of [-1.4, 1.4]) {
    for (const ez of [-1.2, 1.2]) {
      addBox(pMezzBronze, elevX + ex, 3.8, elevZ + ez, 0.18, 7.6, 0.18, colBronze);
    }
  }
  addBox(pMezzGlass, elevX, 3.6, elevZ + 1.2, 2.6, 6.6, 0.08, [0.46, 0.38, 0.27, 0.46]);
  addBox(pMezzBronze, elevX, 7.7, elevZ, 3.1, 0.32, 2.7, colCharcoal);

  // 6. Skylight_Or_Ceiling_Ribs (coffered side aisles + central vaulted skylight lantern cresting at Y = 14.0m)
  const grpRoof = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
  const pRoofConc = createPrimPool(grpRoof, matConcrete, "roof_conc");
  const pRoofBronze = createPrimPool(grpRoof, matBronze, "roof_bronze");
  const pRoofGlass = createPrimPool(grpRoof, matGlass, "roof_glass");
  const pRoofTerra = createPrimPool(grpRoof, matAccent, "roof_terra");

  // Side aisle coffered concrete ceiling decks (X: -19.8..-7.2 and 7.2..19.8, Y = 10.75..11.45)
  for (const side of [-1, 1]) {
    addBox(pRoofConc, side * 13.5, 11.15, 0, 12.6, 0.56, 33.8, colWarmGrey);
    // Elastomeric terracotta roof membrane layer above deck
    addBox(pRoofTerra, side * 13.5, 11.50, 0, 12.2, 0.16, 33.4, colTerracotta);
    // Recessed coffer waffle ribs underneath deck
    for (let kz = -14; kz <= 14; kz += 4) {
      addBox(pRoofConc, side * 13.5, 10.72, kz, 12.0, 0.34, 0.42, colCream);
    }
    for (const kx of [side * 9.8, side * 12.8, side * 15.8, side * 18.2]) {
      addBox(pRoofConc, kx, 10.72, 0, 0.42, 0.34, 32.8, colCream);
    }
    // Exterior roof parapet
    addBox(pRoofConc, side * 19.6, 11.88, 0, 0.52, 0.72, 33.8, colCharcoal);
    // Screened HVAC rooftop unit silhouettes
    addBox(pRoofBronze, side * 15.2, 12.15, -8.5, 3.6, 1.15, 2.8, colWarmGrey);
    for (let lv = -1.2; lv <= 1.2; lv += 0.4) {
      addBox(pRoofBronze, side * 15.2 + lv, 12.15, -7.08, 0.24, 0.88, 0.08, colBronze);
    }
  }
  // North & South roof end parapets
  addBox(pRoofConc, 0, 11.45, 16.5, 14.8, 0.9, 0.9, colTravertine);
  addBox(pRoofConc, 0, 11.45, -16.5, 14.8, 0.9, 0.9, colTravertine);

  // Central vaulted skylight lantern rising cleanly to exact Y = 14.00m
  const lanternHalfW = 7.4;
  const lanternBaseY = 11.35;
  const lanternPeakY = 14.0;
  const ribZPositions = [-15, -12, -9, -6, -3, 0, 3, 6, 9, 12, 15];
  for (const rz of ribZPositions) {
    // Arched steel skylight rib
    addArch(pRoofBronze, 0, lanternBaseY, rz, lanternHalfW * 2, lanternPeakY - lanternBaseY - 0.12, 0.34, 0.28, 18, colBronze);
    // Vertical curb stanchions supporting skylight frame
    for (const side of [-1, 1]) {
      addBox(pRoofBronze, side * lanternHalfW, lanternBaseY - 0.1, rz, 0.32, 0.65, 0.36, colCharcoal);
    }
  }
  // Longitudinal purlins & amber-tinted vaulted skylight glazing panels
  const vaultSegs = 12;
  for (let i = 0; i < vaultSegs; i++) {
    const a0 = Math.PI * (i / vaultSegs);
    const a1 = Math.PI * ((i + 1) / vaultSegs);
    const x0 = Math.cos(a0) * lanternHalfW;
    const y0 = lanternBaseY + Math.sin(a0) * (lanternPeakY - lanternBaseY - 0.05);
    const x1 = Math.cos(a1) * lanternHalfW;
    const y1 = lanternBaseY + Math.sin(a1) * (lanternPeakY - lanternBaseY - 0.05);
    const cx = (x0 + x1) * 0.5;
    const cy = (y0 + y1) * 0.5;
    const segLen = Math.hypot(x1 - x0, y1 - y0);
    const mbG = pRoofGlass.get(16);
    mbG.addFlatQuad([x0, y0, -15.4], [x1, y1, -15.4], [x1, y1, 15.4], [x0, y0, 15.4], [0.58, 0.46, 0.30, 0.42], { aoStrength: 0.05 });
    // Purlin bar
    addBox(pRoofBronze, cx, cy, 0, Math.min(segLen, 0.18), 0.16, 30.8, colBronze);
  }
  // Ridge beam capped precisely at Y = 14.00m
  addBox(pRoofBronze, 0, lanternPeakY - 0.09, 0, 0.44, 0.18, 31.2, colCharcoal);

  // 7. Interior_Displays_Benches_Fixtures
  const grpFix = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
  const pFixWood = createPrimPool(grpFix, matWood, "fix_wood");
  const pFixBronze = createPrimPool(grpFix, matBronze, "fix_bronze");
  const pFixConc = createPrimPool(grpFix, matConcrete, "fix_conc");
  const pFixAccent = createPrimPool(grpFix, matAccent, "fix_accent");
  const pFixAmber = createPrimPool(grpFix, matAmberEmissive, "fix_amber");

  // Two symmetrical banks of SITEUR turnstiles on East & West flanks (leaving wide central walkway unobstructed!)
  addTurnstileBank(pFixBronze, pFixAccent, pFixAmber, -5.2, 0.04, 10.6, 4, 0, colBronze, colOrange, colAmber);
  addTurnstileBank(pFixBronze, pFixAccent, pFixAmber, 5.2, 0.04, 10.6, 4, 0, colBronze, colGreen, colAmber);

  // Waiting benches along side aisles & mezzanine
  for (const bz of [-8.8, -3.6, 3.6, 8.8]) {
    addStationBench(pFixWood, pFixBronze, -15.8, 0.04, bz, Math.PI * 0.5, colWood, colBronze);
    addStationBench(pFixWood, pFixBronze, 15.8, 0.04, bz, -Math.PI * 0.5, colWood, colBronze);
  }
  // Upper mezzanine benches overlooking atrium
  for (const bz of [-6.0, 2.0, 8.0]) {
    addStationBench(pFixWood, pFixBronze, -15.2, mezY, bz, Math.PI * 0.5, colWood, colBronze);
    addStationBench(pFixWood, pFixBronze, 15.2, mezY, bz, -Math.PI * 0.5, colWood, colBronze);
  }

  // Wayfinding & L1/L2 transfer map totems
  addWayfindingTotem(pFixBronze, pFixConc, pFixAccent, pFixAmber, -4.6, 0.04, 4.2, 0.3, colBronze, colCream, colOrange, colAmber);
  addWayfindingTotem(pFixBronze, pFixConc, pFixAccent, pFixAmber, 4.6, 0.04, 4.2, -0.3, colBronze, colCream, colGreen, colAmber);
  addWayfindingTotem(pFixBronze, pFixConc, pFixAccent, pFixAmber, -4.6, 0.04, -5.8, -0.25, colBronze, colCream, colOrange, colAmber);
  addWayfindingTotem(pFixBronze, pFixConc, pFixAccent, pFixAmber, 4.6, 0.04, -5.8, 0.25, colBronze, colCream, colGreen, colAmber);

  // Overhead suspended L1 / L2 hanging sign blades
  for (const [sx, sz, col] of [[-4.8, 0, colOrange], [4.8, 0, colGreen], [0, 8.8, colOrange], [0, -8.8, colGreen]]) {
    addCyl(pFixBronze, sx - 1.1, 4.8, sz, 0.025, 0.025, 5.8, 8, colBronze);
    addCyl(pFixBronze, sx + 1.1, 4.8, sz, 0.025, 0.025, 5.8, 8, colBronze);
    addBox(pFixBronze, sx, 4.5, sz, 2.8, 0.68, 0.22, colCharcoal);
    addBox(pFixAccent, sx, 4.5, sz, 2.68, 0.52, 0.25, col);
    addBox(pFixAmber, sx, 4.18, sz, 2.62, 0.05, 0.18, colAmber);
  }

  // Ticket / Mi Movilidad recarga kiosks flanking main lobby
  for (const side of [-1, 1]) {
    const kx = side * 12.2;
    const kz = 13.8;
    addBox(pFixBronze, kx, 1.05, kz, 1.45, 2.02, 0.85, colCharcoal);
    addBox(pFixAccent, kx, 1.85, kz - 0.44, 1.32, 0.34, 0.06, side < 0 ? colOrange : colGreen);
    addBox(pFixAmber, kx, 1.28, kz - 0.44, 0.92, 0.58, 0.04, shadeColor(colAmber, 0.9));
  }

  // 8. Warm_Amber_Lighting_Coves
  const grpLights = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
  const pLightAmber = createPrimPool(grpLights, matAmberEmissive, "light_amber");
  const pLightBronze = createPrimPool(grpLights, matBronze, "light_bronze");

  // Continuous recessed linear warm-amber cove strips along mezzanine soffits
  for (const side of [-1, 1]) {
    for (let kz = -14.0; kz <= 14.0; kz += 3.5) {
      addBox(pLightBronze, side * 11.4, mezY - 0.52, kz, 0.28, 0.12, 3.2, colBronze);
      addBox(pLightAmber, side * 11.4, mezY - 0.58, kz, 0.18, 0.06, 3.1, colAmber);
    }
  }
  // Cross-bridge cove strips
  for (const bz of [-9.9, 13.1]) {
    for (let kx = -9.6; kx <= 9.6; kx += 3.2) {
      addBox(pLightBronze, kx, mezY - 0.52, bz, 2.9, 0.12, 0.28, colBronze);
      addBox(pLightAmber, kx, mezY - 0.58, bz, 2.8, 0.06, 0.18, colAmber);
    }
  }
  // Clerestory amber cove strips lining base of vaulted skylight
  for (const side of [-1, 1]) {
    addBox(pLightAmber, side * 7.05, 11.15, 0, 0.22, 0.16, 30.8, colAmber);
  }
  // Suspended pendant ring luminaires inside central atrium
  for (const pz of [-9.0, -3.0, 3.0, 9.0]) {
    addPendantAt(pLightBronze, pLightAmber, 0, pz, 11.9, 3.6, 1.15, colBronze, colAmber);
    addPendantAt(pLightBronze, pLightAmber, -4.4, pz, 11.2, 3.0, 0.62, colBronze, colAmber);
    addPendantAt(pLightBronze, pLightAmber, 4.4, pz, 11.2, 3.0, 0.62, colBronze, colAmber);
  }
  // Ground-level warm-amber wall-wash sconces along side colonnades
  for (const side of [-1, 1]) {
    for (const sz of [-12.0, -6.0, 0.0, 6.0, 12.0]) {
      addBox(pLightBronze, side * 19.0, 2.8, sz, 0.24, 0.86, 0.34, colBronze);
      addBox(pLightAmber, side * 18.88, 2.8, sz, 0.06, 0.72, 0.26, colAmber);
    }
  }

  // Assemble exact scene hierarchy with rootName containing all non-root requiredParts + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childGroups = [
    ["Walkable_Floor_Slab_Y0", grpFloor],
    ["Perimeter_Walls_With_Open_Portals", grpWalls],
    ["entrance_main", grpEntrance],
    ["Structural_Columns_And_Arches", grpStruct],
    ["Mezzanine_And_Stair_Core", grpMezz],
    ["Skylight_Or_Ceiling_Ribs", grpRoof],
    ["Interior_Displays_Benches_Fixtures", grpFix],
    ["Warm_Amber_Lighting_Coves", grpLights],
  ];

  const childNodeIndices = [];
  const manifestParts = [rootName];
  for (const [partName, grp] of childGroups) {
    const idx = scene.addNode({ name: partName, mesh: grp.index });
    childNodeIndices.push(idx);
    manifestParts.push(partName);
  }

  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
  });

  const { glb, stats } = scene.buildGlb();
  fs.writeFileSync(outGlb, glb);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: AUTHOR_ALIAS,
    glbFile: entry.glbFile,
    builderScript: BUILDER_NAME,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: manifestParts,
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: halfD,
        widthM: 6.0,
        heightM: 4.6,
        hollowDepthM: 6.5,
      },
    ],
    stats: {
      bytes: glb.byteLength,
      kb: Number((glb.byteLength / 1024).toFixed(2)),
      vertices: stats.vertices,
      triangles: stats.triangles,
      nodes: scene.nodes.length,
      meshes: scene.meshGroups.length,
      materials: scene.materials.length,
      bboxMin: stats.bboxMin.map((v) => Number(v.toFixed(4))),
      bboxMax: stats.bboxMax.map((v) => Number(v.toFixed(4))),
    },
  };

  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(
    `[BUILD] ${entry.id}: ${manifest.stats.triangles} tris, ${manifest.stats.kb} KB, ${manifest.stats.nodes} nodes, Y=[${manifest.stats.bboxMin[1]}, ${manifest.stats.bboxMax[1]}]`
  );
}

buildI26();
