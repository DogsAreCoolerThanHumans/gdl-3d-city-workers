#!/usr/bin/env node
/**
 * Wave-7 Interior Shard Builder: I36
 * Sala de Amplificadores de Bulbos y Cabinas (Av. Rafael Sanzio, Zapopan)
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
const SHARD_ID = "I36";
const BUILDER_NAME = "build_I36.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  if (!Number.isFinite(l) || l < 1e-9) return [0, 1, 0];
  return [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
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

function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.34;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);
  const skipCell = opts.skipCell ?? null;

  const gridPts = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const ivPrev = Math.max(0, iv - 1);
    const ivNext = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iuPrev = Math.max(0, iu - 1);
      const iuNext = Math.min(nu, iu + 1);
      const p = gridPts[iv * (nu + 1) + iu];
      const pu0 = gridPts[iv * (nu + 1) + iuPrev];
      const pu1 = gridPts[iv * (nu + 1) + iuNext];
      const pv0 = gridPts[ivPrev * (nu + 1) + iu];
      const pv1 = gridPts[ivNext * (nu + 1) + iu];

      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.2));
      const dirShade = ny < -0.25 ? 0.72 : ny > 0.55 ? 1.03 : 0.95;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.30, 1.06));
      vIds[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shaded
      );
    }
  }

  const stride = nu + 1;
  for (let iv = 0; iv < nv; iv++) {
    const vMid = (iv + 0.5) / nv;
    for (let iu = 0; iu < nu; iu++) {
      const uMid = (iu + 0.5) / nu;
      if (skipCell && skipCell(uMid, vMid, iu, iv)) continue;
      const a = vIds[iv * stride + iu];
      const b = vIds[iv * stride + iu + 1];
      const c = vIds[(iv + 1) * stride + iu + 1];
      const d = vIds[(iv + 1) * stride + iu];
      if (!flip) {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(a, d, c, b);
      }
    }
  }
}

function addTubeAmpHead(mbWood, mbMetal, mbGlow, cx, y0, cz, yaw, w, h, d, cabCol, cols) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [
    cx + lx * c + lz * s,
    y0 + ly,
    cz - lx * s + lz * c,
  ];
  // Rubber isolation feet
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const fp = xf(sx * (w * 0.42), 0.025, sz * (d * 0.38));
      mbMetal.addCylinder(fp[0], fp[1] - 0.025, fp[2], 0.028, 0.032, 0.05, 8, cols.steelDark, { groundY: y0 });
    }
  }
  const by = 0.05;
  // Wooden/Tolex Head Cabinet Shell
  mbWood.addBox(...xf(0, by + h * 0.5, 0), w, h, d, cabCol, { yaw, groundY: y0 });
  // Brass corner protectors
  for (const sx of [-1, 1]) {
    for (const sy of [0, 1]) {
      const cp = xf(sx * (w * 0.49), by + (sy ? h - 0.03 : 0.03), d * 0.48);
      mbMetal.addBox(cp[0], cp[1], cp[2], 0.055, 0.06, 0.055, cols.copper, { yaw, groundY: y0 });
    }
  }
  // Control Faceplate (front lower band) + Vent Grille (upper band revealing glowing tubes!)
  mbMetal.addBox(...xf(0, by + h * 0.28, d * 0.51), w * 0.90, h * 0.36, 0.02, cols.copper, { yaw, groundY: y0 });
  // 7 Vintage Brass/Bakelite Knobs + Toggle Switch + Glowing Amber Pilot Jewel
  const nKnobs = 7;
  for (let k = 0; k < nKnobs; k++) {
    const lx = -w * 0.36 + (k / (nKnobs - 1)) * (w * 0.62);
    const kp = xf(lx, by + h * 0.28, d * 0.53);
    mbMetal.addBox(kp[0], kp[1], kp[2], 0.032, 0.032, 0.038, cols.steelDark, { yaw, groundY: y0 });
  }
  // Pilot jewel light on right
  mbGlow.addSphere(...xf(w * 0.38, by + h * 0.28, d * 0.535), 0.024, 0.024, 0.020, 5, 6, cols.amber, { groundY: y0, aoStrength: 0.02 });
  // Open-front glowing amber tube bay proud of cabinet front
  mbMetal.addBox(...xf(0, by + h * 0.68, d * 0.505), w * 0.86, h * 0.36, 0.026, cols.steelDark, { yaw, groundY: y0 });
  const nTubes = Math.max(4, Math.round(w / 0.14));
  for (let t = 0; t < nTubes; t++) {
    const tx = -w * 0.34 + (t / (nTubes - 1)) * (w * 0.68);
    const tp = xf(tx, by + h * 0.53, d * 0.53);
    mbGlow.addCylinder(tp[0], tp[1], tp[2], 0.026, 0.024, h * 0.27, 6, t % 2 === 0 ? cols.amber : cols.orange, { groundY: y0, aoStrength: 0.02 });
  }
  // Chrome handle on top
  mbMetal.addTube(
    [xf(-w * 0.18, by + h + 0.01, 0), xf(-w * 0.12, by + h + 0.075, 0), xf(w * 0.12, by + h + 0.075, 0), xf(w * 0.18, by + h + 0.01, 0)],
    0.018,
    5,
    cols.copper,
    { groundY: y0 + h }
  );
}

function addSpeakerCab(mbWood, mbCloth, mbMetal, cx, y0, cz, yaw, w, h, d, cabCol, clothCol, cols, gridCols = 2, gridRows = 2) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [
    cx + lx * c + lz * s,
    y0 + ly,
    cz - lx * s + lz * c,
  ];
  // Plinth skids/casters
  for (const sx of [-1, 1]) {
    mbMetal.addBox(...xf(sx * (w * 0.40), 0.03, 0), 0.08, 0.06, d * 0.90, cols.steelDark, { yaw, groundY: y0 });
  }
  const by = 0.06;
  // Cabinet body
  mbWood.addBox(...xf(0, by + h * 0.5, 0), w, h, d, cabCol, { yaw, groundY: y0 });
  // Cream piping border framing woven grille cloth
  mbCloth.addBox(...xf(0, by + h * 0.5, d * 0.48), w * 0.92, h * 0.90, 0.04, cols.cream, { yaw, groundY: y0 });
  mbCloth.addBox(...xf(0, by + h * 0.5, d * 0.495), w * 0.87, h * 0.85, 0.03, clothCol, { yaw, groundY: y0 });
  // Recessed circular speaker cones (subtle relief through grille)
  const spR = Math.min((w * 0.40) / gridCols, (h * 0.40) / gridRows);
  for (let gx = 0; gx < gridCols; gx++) {
    for (let gy = 0; gy < gridRows; gy++) {
      const lx = (gx - (gridCols - 1) * 0.5) * (w * 0.80 / gridCols);
      const ly = by + h * 0.5 + (gy - (gridRows - 1) * 0.5) * (h * 0.78 / gridRows);
      const spPos = xf(lx, ly, d * 0.522);
      // Outer ring frame
      const rPts = [];
      for (let k = 0; k <= 8; k++) {
        const a = (TAU * k) / 8;
        rPts.push(xf(lx + Math.cos(a) * spR, ly + Math.sin(a) * spR, d * 0.522));
      }
      mbMetal.addTube(rPts, 0.014, 4, shadeColor(clothCol, 0.65), { groundY: y0 });
      mbMetal.addSphere(spPos[0], spPos[1], spPos[2], spR * 0.30, spR * 0.30, 0.024, 5, 6, cols.steelDark, { groundY: y0 });
    }
  }
  // Side recessed carry handles
  for (const sx of [-1, 1]) {
    mbMetal.addBox(...xf(sx * (w * 0.505), by + h * 0.54, 0), 0.025, 0.14, 0.18, cols.steelDark, { yaw, groundY: y0 });
  }
}

function addAcousticBooth(mbWood, mbFelt, mbMetal, mbGlass, mbGlow, mbCloth, cx, cz, yaw, cols) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [
    cx + lx * c + lz * s,
    ly,
    cz - lx * s + lz * c,
  ];
  const bw = 4.6, bd = 4.2, bh = 3.35, wt = 0.18;
  // Acoustic raised floor platform (0.08m beveled step inside booth)
  mbWood.addBox(...xf(0, 0.05, 0), bw, 0.08, bd, cols.parota, { yaw, groundY: 0.02 });
  // Back wall (-Z local) + Side walls (left closed with slats, right has big warm observation window!)
  mbWood.addBox(...xf(0, bh * 0.5, -bd * 0.5 + wt * 0.5), bw, bh, wt, cols.parota, { yaw, groundY: 0.02 });
  mbFelt.addBox(...xf(0, bh * 0.5, -bd * 0.5 + wt + 0.02), bw - 0.36, bh - 0.3, 0.06, cols.emerald, { yaw, groundY: 0.02 });
  // Acoustic vertical wood slat diffusers on rear interior wall
  for (let x = -bw * 0.44; x <= bw * 0.44; x += 0.24) {
    mbWood.addBox(...xf(x, bh * 0.5, -bd * 0.5 + wt + 0.07), 0.06, bh - 0.4, 0.08, cols.parotaLight, { yaw, groundY: 0.02 });
  }
  // Left closed acoustic wall
  mbWood.addBox(...xf(-bw * 0.5 + wt * 0.5, bh * 0.5, 0), wt, bh, bd, cols.parota, { yaw, groundY: 0.02 });
  mbFelt.addBox(...xf(-bw * 0.5 + wt + 0.02, bh * 0.5, 0), 0.06, bh - 0.3, bd - 0.36, cols.emerald, { yaw, groundY: 0.02 });
  for (let z = -bd * 0.42; z <= bd * 0.42; z += 0.26) {
    mbWood.addBox(...xf(-bw * 0.5 + wt + 0.07, bh * 0.5, z), 0.08, bh - 0.4, 0.06, cols.parotaLight, { yaw, groundY: 0.02 });
  }
  // Right observation window wall
  mbWood.addBox(...xf(bw * 0.5 - wt * 0.5, 0.55, 0), wt, 1.1, bd, cols.parota, { yaw, groundY: 0.02 });
  mbWood.addBox(...xf(bw * 0.5 - wt * 0.5, bh - 0.35, 0), wt, 0.70, bd, cols.parota, { yaw, groundY: 2.5 });
  mbWood.addBox(...xf(bw * 0.5 - wt * 0.5, bh * 0.5, -bd * 0.42), wt, bh, 0.72, cols.parota, { yaw, groundY: 0.02 });
  mbWood.addBox(...xf(bw * 0.5 - wt * 0.5, bh * 0.5, bd * 0.42), wt, bh, 0.72, cols.parota, { yaw, groundY: 0.02 });
  mbGlass.addBox(...xf(bw * 0.5 - wt * 0.5, 1.88, 0), 0.05, 1.56, bd - 1.44, cols.amber, { yaw, groundY: 1.0 });

  // Front wall (+Z local) with WIDE OPEN 2.2m doorway (ZERO blocking box!)
  mbWood.addBox(...xf(-1.70, bh * 0.5, bd * 0.5 - wt * 0.5), 1.20, bh, wt, cols.parota, { yaw, groundY: 0.02 });
  mbWood.addBox(...xf(1.70, bh * 0.5, bd * 0.5 - wt * 0.5), 1.20, bh, wt, cols.parota, { yaw, groundY: 0.02 });
  mbWood.addBox(...xf(0, bh - 0.34, bd * 0.5 - wt * 0.5), 2.20, 0.68, wt, cols.parota, { yaw, groundY: 2.6 });
  // Roof slab + warm indirect perimeter LED cove inside booth
  mbWood.addBox(...xf(0, bh + 0.09, 0), bw + 0.14, 0.18, bd + 0.14, cols.steelDark, { yaw, groundY: bh });
  mbGlow.addBox(...xf(0, bh - 0.02, -bd * 0.36), bw - 0.6, 0.05, 0.08, cols.amber, { yaw, groundY: bh - 0.1, aoStrength: 0.02 });
  mbGlow.addBox(...xf(0, bh - 0.02, bd * 0.32), bw - 0.6, 0.05, 0.08, cols.amber, { yaw, groundY: bh - 0.1, aoStrength: 0.02 });

  // Interior Half-Stack Tube Amp + Listening Bench + Guitar Stand inside booth!
  addSpeakerCab(mbWood, mbCloth, mbMetal, ...xf(-0.9, 0.09, -1.2), yaw, 0.86, 0.82, 0.42, cols.cream, cols.steelDark, cols, 2, 2);
  addTubeAmpHead(mbWood, mbMetal, mbGlow, ...xf(-0.9, 0.97, -1.2), yaw, 0.82, 0.34, 0.34, cols.copper, cols);
  addSpeakerCab(mbWood, mbCloth, mbMetal, ...xf(0.95, 0.09, -1.25), yaw - 0.16, 0.72, 0.64, 0.36, cols.parotaLight, cols.sand, cols, 1, 2);
  addTubeAmpHead(mbWood, mbMetal, mbGlow, ...xf(0.95, 0.79, -1.25), yaw - 0.16, 0.66, 0.28, 0.28, cols.emerald, cols);
  // Leather/copper listening bench
  mbMetal.addCylinder(...xf(0, 0.09, 0.72), 0.22, 0.16, 0.06, 12, cols.steelDark, { groundY: 0.09 });
  mbMetal.addCylinder(...xf(0, 0.15, 0.72), 0.04, 0.04, 0.44, 8, cols.copper, { groundY: 0.15 });
  mbWood.addCylinder(...xf(0, 0.59, 0.72), 0.28, 0.26, 0.09, 14, cols.copper, { groundY: 0.55 });
  // Coiled instrument cable on booth floor
  mbMetal.addTube([xf(-0.85, 0.12, -0.92), xf(-0.4, 0.10, -0.2), xf(0.1, 0.10, 0.22), xf(0.6, 0.12, -0.2)], 0.018, 5, cols.steelDark, { groundY: 0.09 });
}

function buildI36() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I36_Sala_De_Amplificadores_De_Bulbos_Y_Cabinas");

  // Strictly Zero-Blue Warm Acoustic Showroom PBR Materials
  const matPlaster = scene.addMaterial("Estuco_Travertino_Acustico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matTravertine = scene.addMaterial("Piso_Travertino_Y_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
  });
  const matParotaWood = scene.addMaterial("Parota_Y_Gabinetes_Bulbos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.52,
    doubleSided: true,
  });
  const matMetalCopper = scene.addMaterial("Cobre_Bronce_Y_Acero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.85,
    roughnessFactor: 0.26,
  });
  const matAcousticFelt = scene.addMaterial("Fieltro_Acustico_Esmeralda", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.01,
    roughnessFactor: 0.90,
    doubleSided: true,
  });
  const matGrilleCloth = scene.addMaterial("Tela_Acustica_Bafles", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Acustico_Ambar", {
    baseColorFactor: [0.46, 0.36, 0.24, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matAmberOled = scene.addMaterial("Bulbos_Y_Coves_OLED_Ambar", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.60, 0.15],
    doubleSided: true,
  });

  // Warm Zero-Blue Palette from WORK_QUEUE + acoustic studio finishes
  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colCopper = hexToLinear("#B86B43");
  const colIvory = hexToLinear("#F2EFE9");
  const colSteelDark = hexToLinear("#4A4845");
  const colCharcoal = hexToLinear("#2C2926");
  const colEmerald = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#467E59");
  const colParota = hexToLinear("#6E4326");
  const colParotaLight = hexToLinear("#9A653E");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF8C24");

  const ampCols = {
    cream: colCream,
    sand: colSand,
    copper: colCopper,
    ivory: colIvory,
    steelDark: colCharcoal,
    emerald: colEmerald,
    parota: colParota,
    parotaLight: colParotaLight,
    amber: colAmber,
    orange: colOrange,
  };

  // Spatial Layout:
  //   Outer Parcel: X in [-22.0, +22.0] (44.0m), Z in [-19.0, +19.0] (38.0m), minY = 0.0000m
  //   Exterior 0.16m apron curb surrounding building shell (flush Y=0.02m entry promenade at X in [-3.0,+3.0], Z in [+15.4,+19.0]!)
  //   Building Shell: X in [-18.4, +18.4] (36.8m), Z in [-15.4, +15.4] (30.8m), walls Y = 0.02..10.6m
  //   entrance_main on +Z facade at (localX = 0, localZ = +15.4): TRUE open cutout 3.70m wide x 4.08m tall (declared 3.6m x 4.0m)!
  //   Rear (-Z) & Side (-X, +X) open portals for full 360° walkable traversal!
  //   Mezzanine balcony wrapping West/East/Rear at Y = 4.60m, open double-height nave X in [-10.6, +10.6], Z in [-8.4, +14.9]
  //   Central Skylight Monitor peak Y = 14.00m exact!

  const nodeMap = new Map();

  // =========================================================================
  // 1. Walkable_Floor_Slab_Y0 (minY = 0.0000m, interior Y = 0.020m, outer 0.16m apron curb)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const poolFloor = createPrimPool(grp, matTravertine, "i36_floor_slab_y0");
    const poolWood = createPrimPool(grp, matParotaWood, "i36_parota_floor_inlay");
    const poolMetal = createPrimPool(grp, matMetalCopper, "i36_brass_floor_strips");
    const poolRug = createPrimPool(grp, matAcousticFelt, "i36_acoustic_floor_rugs");

    // Full parcel base slab strictly anchored at Y = 0.0000m (top = 0.020m walkable level!)
    poolFloor.get(64).addBox(0, 0.010, 0, 44.0, 0.020, 38.0, colSteelDark, { groundY: 0.0 });

    // Raised 0.16m exterior perimeter sidewalk/apron border curbs (flush ramp gap at +Z entry X in [-3.0,+3.0]!)
    const mbF = poolFloor.get(4000);
    mbF.addBox(-12.5, 0.08, 17.2, 19.0, 0.16, 3.6, colSand, { groundY: 0.0 });
    mbF.addBox(12.5, 0.08, 17.2, 19.0, 0.16, 3.6, colSand, { groundY: 0.0 });
    mbF.addBox(0, 0.08, -17.2, 44.0, 0.16, 3.6, colSand, { groundY: 0.0 });
    mbF.addBox(-20.2, 0.08, 0, 3.6, 0.16, 30.8, colSand, { groundY: 0.0 });
    mbF.addBox(20.2, 0.08, 0, 3.6, 0.16, 30.8, colSand, { groundY: 0.0 });
    // Flush entry promenade runner right through entrance_main threshold
    mbF.addBox(0, 0.016, 17.2, 6.0, 0.012, 3.6, colIvory, { groundY: 0.0 });

    // High-resolution patterned interior travertine floor across X in [-18.2,+18.2], Z in [-15.2,+15.2]
    addParametricPatch(
      poolFloor,
      36,
      30,
      (u, v) => [-18.2 + u * 36.4, 0.024, -15.2 + v * 30.4],
      (u, v) => {
        const x = -18.2 + u * 36.4;
        if (Math.abs(x) < 2.8) return colIvory; // Clear central walkway ribbon
        return (Math.floor(u * 18) + Math.floor(v * 15)) % 2 === 0 ? colCream : colSand;
      },
      { groundY: 0.0, uvScaleU: 18, uvScaleV: 15 }
    );

    // Side parota parquet listening zones (West & East under mezzanine!)
    const mbW = poolWood.get(1500);
    for (const sx of [-1, 1]) {
      mbW.addBox(sx * 14.2, 0.032, 0, 7.2, 0.016, 26.8, colParotaLight, { groundY: 0.0 });
    }
    // Brass expansion divider strips running along central aisle & cross axis
    const mbB = poolMetal.get(1000);
    for (const bx of [-2.85, 2.85, -10.55, 10.55]) {
      mbB.addBox(bx, 0.028, 0, 0.08, 0.010, 29.8, colCopper, { groundY: 0.0 });
    }
    // Woven emerald & terracotta acoustic rugs beneath central demo islands
    const mbR = poolRug.get(400);
    for (const sx of [-1, 1]) {
      mbR.addBox(sx * 5.2, 0.036, -3.2, 3.8, 0.014, 6.2, sx < 0 ? colEmerald : colCopper, { groundY: 0.02 });
    }

    nodeMap.set("Walkable_Floor_Slab_Y0", scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Perimeter_Walls_With_Open_Portals (TRUE Open Portals on +Z, -Z, -X, +X — NO blocking boxes!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const poolWall = createPrimPool(grp, matPlaster, "i36_perimeter_walls");
    const poolWood = createPrimPool(grp, matParotaWood, "i36_exterior_fins");
    const poolMetal = createPrimPool(grp, matMetalCopper, "i36_facade_frames");
    const poolGlass = createPrimPool(grp, matWarmGlass, "i36_showroom_glazing");

    const mbW = poolWall.get(8000);
    const mbP = poolWood.get(8000);
    const mbM = poolMetal.get(4000);
    const mbG = poolGlass.get(2000);

    const wt = 0.48;
    const h = 10.6;

    // +Z Front Wall (Z = +15.16): TRUE open entrance_main cutout X in [-1.85, +1.85], Y in [0.02, 4.10]!
    // Left bay (X: -18.4..-1.85) with showroom glass bay cutout X in [-12.6..-5.4], Y in [0.9..5.5]
    mbW.addBox(-15.5, h * 0.5, 15.16, 5.8, h, wt, colCream, { groundY: 0.0 });
    mbW.addBox(-3.625, h * 0.5, 15.16, 3.55, h, wt, colCream, { groundY: 0.0 });
    mbW.addBox(-9.0, 0.45, 15.16, 7.2, 0.90, wt, colSand, { groundY: 0.0 });
    mbW.addBox(-9.0, 8.05, 15.16, 7.2, 5.10, wt, colCream, { groundY: 5.5 });
    // Right bay (X: +1.85..+18.4)
    mbW.addBox(15.5, h * 0.5, 15.16, 5.8, h, wt, colCream, { groundY: 0.0 });
    mbW.addBox(3.625, h * 0.5, 15.16, 3.55, h, wt, colCream, { groundY: 0.0 });
    mbW.addBox(9.0, 0.45, 15.16, 7.2, 0.90, wt, colSand, { groundY: 0.0 });
    mbW.addBox(9.0, 8.05, 15.16, 7.2, 5.10, wt, colCream, { groundY: 5.5 });
    // Upper transom wall strictly ABOVE entrance_main doorway (Y = 4.10..10.60)
    mbW.addBox(0, 7.35, 15.16, 3.70, 6.50, wt, colCream, { groundY: 4.1 });

    // Panoramic acoustic showroom windows flanking +Z entrance
    for (const sx of [-1, 1]) {
      const wx = sx * 9.0;
      mbG.addBox(wx, 3.20, 15.16, 7.12, 4.56, 0.08, colAmber, { groundY: 0.9 });
      for (const mx of [-2.4, 0, 2.4]) {
        mbM.addBox(wx + mx, 3.20, 15.16, 0.12, 4.60, 0.24, colCopper, { groundY: 0.9 });
      }
      mbM.addBox(wx, 3.20, 15.16, 7.2, 0.12, 0.24, colCopper, { groundY: 3.1 });
      mbM.addBox(wx, 0.92, 15.32, 7.4, 0.16, 0.36, colSand, { groundY: 0.8 });
    }

    // -Z Rear Wall (Z = -15.16): TRUE open rear courtyard portal X in [-1.6, +1.6], Y in [0.02, 3.60]
    mbW.addBox(-10.0, h * 0.5, -15.16, 16.8, h, wt, colCream, { groundY: 0.0 });
    mbW.addBox(10.0, h * 0.5, -15.16, 16.8, h, wt, colCream, { groundY: 0.0 });
    mbW.addBox(0, 7.10, -15.16, 3.20, 7.00, wt, colCream, { groundY: 3.6 });
    mbM.addBox(-1.66, 1.80, -15.16, 0.16, 3.60, 0.56, colCopper, { groundY: 0.0 });
    mbM.addBox(1.66, 1.80, -15.16, 0.16, 3.60, 0.56, colCopper, { groundY: 0.0 });
    mbM.addBox(0, 3.68, -15.16, 3.52, 0.20, 0.56, colCopper, { groundY: 3.6 });

    // -X & +X Side Walls (X = ±18.16): TRUE open side portals Z in [-1.5, +1.5], Y in [0.02, 3.60]
    for (const sx of [-1, 1]) {
      const wx = sx * 18.16;
      mbW.addBox(wx, h * 0.5, -8.45, wt, h, 13.9, colCream, { groundY: 0.0 });
      mbW.addBox(wx, h * 0.5, 8.45, wt, h, 13.9, colCream, { groundY: 0.0 });
      mbW.addBox(wx, 7.10, 0, wt, 7.00, 3.00, colCream, { groundY: 3.6 });
      mbM.addBox(wx, 1.80, -1.56, 0.56, 3.60, 0.16, colCopper, { groundY: 0.0 });
      mbM.addBox(wx, 1.80, 1.56, 0.56, 3.60, 0.16, colCopper, { groundY: 0.0 });
      mbM.addBox(wx, 3.68, 0, 0.56, 0.20, 3.32, colCopper, { groundY: 3.6 });
      // Clerestory ribbon windows visible on both exterior & interior upper side walls
      for (const rz of [-10.0, -5.2, 5.2, 10.0]) {
        mbG.addBox(wx + sx * 0.27, 8.15, rz, 0.06, 1.85, 3.2, colAmber, { groundY: 7.2 });
        mbG.addBox(wx - sx * 0.27, 8.15, rz, 0.06, 1.85, 3.2, colAmber, { groundY: 7.2 });
        mbM.addBox(wx + sx * 0.31, 8.15, rz, 0.10, 1.95, 0.12, colSteelDark, { groundY: 7.2 });
        mbM.addBox(wx - sx * 0.31, 8.15, rz, 0.10, 1.95, 0.12, colSteelDark, { groundY: 7.2 });
      }
      // Vertical parota brise-soleil acoustic louver fins on upper exterior facade
      for (let z = -14.0; z <= 14.0; z += 0.92) {
        if (Math.abs(z) < 2.2) continue;
        mbP.addBox(wx + sx * 0.34, 8.1, z, 0.26, 4.1, 0.08, colParotaLight, { groundY: 6.0 });
      }
    }

    // Upper Exterior Parota Acoustic Fins along +Z & -Z facades
    for (let x = -17.4; x <= 17.4; x += 0.88) {
      if (Math.abs(x) < 2.4) continue;
      mbP.addBox(x, 8.1, 15.52, 0.08, 4.0, 0.28, colParotaLight, { groundY: 6.0 });
      mbP.addBox(x, 8.1, -15.52, 0.08, 4.0, 0.28, colParotaLight, { groundY: 6.0 });
    }
    // Lower exterior travertine dado trim wrapping building base
    for (const sx of [-1, 1]) {
      mbW.addBox(sx * 18.42, 0.45, 8.5, 0.12, 0.90, 13.8, colSand, { groundY: 0.0 });
      mbW.addBox(sx * 18.42, 0.45, -8.5, 0.12, 0.90, 13.8, colSand, { groundY: 0.0 });
    }
    // Copper horizontal cornice belt wrapping exterior at Y = 6.05m & Y = 10.65m
    mbM.addCorniceProfile(0, 10.35, 0, 0, 0.42, null, colCopper, {
      wrapRect: [36.9, 30.9],
      height: 0.48,
      groundY: 10.2,
    });
    mbM.addCorniceProfile(0, 5.75, 0, 0, 0.26, null, colSand, {
      wrapRect: [36.9, 30.9],
      height: 0.30,
      groundY: 5.6,
    });

    nodeMap.set("Perimeter_Walls_With_Open_Portals", scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Structural_Columns_And_Arches (Fluted Columns at X=±10.6 + Grand Transverse Nave Arches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const poolCol = createPrimPool(grp, matTravertine, "i36_fluted_columns");
    const poolArch = createPrimPool(grp, matPlaster, "i36_structural_arches");
    const poolMetal = createPrimPool(grp, matMetalCopper, "i36_column_collars_ties");

    const mbC = poolCol.get(12000);
    const mbA = poolArch.get(10000);
    const mbM = poolMetal.get(4000);

    const colZs = [-12.4, -7.2, -2.0, 3.2, 8.4, 13.4];

    for (const side of [-1, 1]) {
      const cx = side * 10.6;
      for (const cz of colZs) {
        // Octagonal plinth base + copper collar ring + fluted travertine column shaft
        mbC.addBox(cx, 0.34, cz, 0.88, 0.64, 0.88, colSand, { groundY: 0.02 });
        mbM.addRing(cx, 0.66, cz, 0.34, 0.44, 0.08, 16, colCopper, { groundY: 0.66 });
        mbC.addCylinder(cx, 0.74, cz, 0.36, 0.32, 9.0, 20, colCream, {
          flutes: 12,
          fluteDepth: 0.075,
          rings: 4,
          groundY: 0.74,
        });
        mbM.addRing(cx, 4.46, cz, 0.32, 0.42, 0.14, 16, colCopper, { groundY: 4.4 }); // Mezzanine bracket collar
        mbC.addBox(cx, 9.92, cz, 0.92, 0.36, 0.92, colSand, { groundY: 9.7 });
      }
      // Longitudinal Arcade Arches connecting adjacent columns along X = ±10.6 at mezzanine gallery level
      for (let i = 0; i < colZs.length - 1; i++) {
        const zMid = (colZs[i] + colZs[i + 1]) * 0.5;
        const span = colZs[i + 1] - colZs[i];
        mbA.addArch(cx, 5.75, zMid, span, 2.95, 0.44, 0.38, 14, colCream, {
          yaw: Math.PI / 2,
          pointed: false,
          spandrel: false,
          keystone: true,
          groundY: 5.7,
        });
      }
    }

    // Grand Overhead Transverse Acoustic Vault Arches spanning 21.2m across Central Nave!
    for (const cz of colZs) {
      const pts = [];
      const segs = 22;
      for (let k = 0; k <= segs; k++) {
        const t = k / segs;
        const px = -10.55 + t * 21.1;
        const py = 7.45 + 3.05 * Math.sin(t * Math.PI);
        pts.push([px, py, cz]);
      }
      mbA.addTube(pts, 0.24, 8, colSand, { groundY: 7.4 });
      // Copper acoustic tie-rod + central turnbuckle spanning cleanly between springings
      mbM.addTube([[-10.5, 7.65, cz], [10.5, 7.65, cz]], 0.032, 6, colCopper, { groundY: 7.6 });
      mbM.addCylinder(0, 7.57, cz, 0.075, 0.075, 0.16, 10, colSteelDark, { groundY: 7.5 });
    }

    nodeMap.set("Structural_Columns_And_Arches", scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Mezzanine_And_Stair_Core (U-Shaped Balcony Y=4.60m, Twin Open Floating Stairs, Guardrails)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const poolSlab = createPrimPool(grp, matTravertine, "i36_mezzanine_slabs");
    const poolWood = createPrimPool(grp, matParotaWood, "i36_stairs_treads");
    const poolMetal = createPrimPool(grp, matMetalCopper, "i36_guardrails_stringers");
    const poolGlass = createPrimPool(grp, matWarmGlass, "i36_balcony_glass");

    const mbS = poolSlab.get(4000);
    const mbW = poolWood.get(5000);
    const mbM = poolMetal.get(6000);
    const mbG = poolGlass.get(1500);

    // U-Shaped Mezzanine Deck at Y = 4.60m (top = 4.60, slab = 0.36m thick)
    mbS.addBox(-14.28, 4.42, 0, 7.36, 0.36, 29.8, colCream, { groundY: 4.2 }); // West wing X: -17.96..-10.60
    mbS.addBox(14.28, 4.42, 0, 7.36, 0.36, 29.8, colCream, { groundY: 4.2 });  // East wing X: +10.60..+17.96
    mbS.addBox(0, 4.42, -11.68, 21.2, 0.36, 6.56, colCream, { groundY: 4.2 }); // Rear North bridge Z: -14.96..-8.40

    // Parota wood soffit cladding strips underneath mezzanine edges
    for (const sx of [-1, 1]) {
      mbW.addBox(sx * 10.75, 4.42, 0, 0.32, 0.42, 29.8, colParota, { groundY: 4.2 });
    }
    mbW.addBox(0, 4.42, -8.40, 21.4, 0.42, 0.32, colParota, { groundY: 4.2 });

    // Mezzanine Glass-and-Bronze Guardrails (1.12m high) leaving stair landing openings at Z in [-6.8..-4.6]!
    const addGlassRail = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      mbM.addBox(mx, 5.70, mz, 0.08, 0.07, len, colCopper, { yaw, groundY: 4.6 });
      mbM.addBox(mx, 4.66, mz, 0.09, 0.08, len, colSteelDark, { yaw, groundY: 4.6 });
      mbG.addBox(mx, 5.18, mz, 0.03, 0.96, len - 0.14, colAmber, { yaw, groundY: 4.6 });
      const posts = Math.max(2, Math.round(len / 2.2));
      for (let i = 0; i <= posts; i++) {
        const px = x0 + (x1 - x0) * (i / posts);
        const pz = z0 + (z1 - z0) * (i / posts);
        mbM.addCylinder(px, 4.60, pz, 0.032, 0.032, 1.12, 8, colCopper, { groundY: 4.6 });
      }
    };
    addGlassRail(-10.6, -8.4, -10.6, 14.9);
    addGlassRail(10.6, -8.4, 10.6, 14.9);
    addGlassRail(-10.6, -8.4, -8.6, -8.4);
    addGlassRail(8.6, -8.4, 10.6, -8.4);
    addGlassRail(-6.2, -8.4, 6.2, -8.4); // Opening at X in [-8.6..-6.2] and [+6.2..+8.6] for twin open feature stairs!

    // Twin Open-Riser Parota & Steel Floating Staircases (X = ±7.4, climbing Z = +1.0 -> -8.4 up to Y = 4.60m!)
    for (const side of [-1, 1]) {
      const sx = side * 7.4;
      const steps = 22;
      const zStart = 1.0, zEnd = -8.2;
      const yEnd = 4.58;
      // Twin diagonal steel stringer beams
      for (const ox of [-0.78, 0.78]) {
        mbM.addTube(
          [[sx + ox, 0.12, zStart], [sx + ox, yEnd * 0.5 + 0.04, (zStart + zEnd) * 0.5], [sx + ox, yEnd, zEnd]],
          0.085,
          6,
          colSteelDark,
          { groundY: 0.02 }
        );
        // Continuous brushed-bronze handrail
        mbM.addTube(
          [[sx + ox, 1.06, zStart], [sx + ox, 1.06 + yEnd, zEnd]],
          0.034,
          8,
          colCopper,
          { groundY: 0.9 }
        );
      }
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const ty = 0.02 + t * yEnd;
        const tz = zStart + (zEnd - zStart) * t;
        mbW.addBox(sx, ty, tz, 2.05, 0.07, 0.36, colParotaLight, { groundY: ty - 0.1 });
        if (i % 3 === 0 || i === 1 || i === steps) {
          for (const ox of [-0.78, 0.78]) {
            mbM.addCylinder(sx + ox, ty, tz, 0.020, 0.020, 1.02, 6, colSteelDark, { groundY: ty });
          }
        }
      }
    }

    nodeMap.set("Mezzanine_And_Stair_Core", scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Skylight_Or_Ceiling_Ribs (Coffered Ceiling, Azotea Roof, Central Vaulted Monitor Skylight -> Y=14.00m!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const poolSlab = createPrimPool(grp, matPlaster, "i36_ceiling_coffer_roof");
    const poolWood = createPrimPool(grp, matParotaWood, "i36_acoustic_ceiling_ribs");
    const poolMetal = createPrimPool(grp, matMetalCopper, "i36_skylight_truss_hvac");
    const poolGlass = createPrimPool(grp, matWarmGlass, "i36_monitor_skylight_glass");

    const mbS = poolSlab.get(4000);
    const mbW = poolWood.get(8000);
    const mbM = poolMetal.get(5000);
    const mbG = poolGlass.get(2000);

    // Outer flat azotea roof deck surrounding central skylight void (X in [-8.2,+8.2], Z in [-10.0,+10.0])
    mbS.addBox(-13.3, 10.65, 0, 10.2, 0.42, 30.8, colCream, { groundY: 10.4 });
    mbS.addBox(13.3, 10.65, 0, 10.2, 0.42, 30.8, colCream, { groundY: 10.4 });
    mbS.addBox(0, 10.65, -12.7, 16.4, 0.42, 5.4, colCream, { groundY: 10.4 });
    mbS.addBox(0, 10.65, 12.7, 16.4, 0.42, 5.4, colCream, { groundY: 10.4 });
    // Parapet walls rising to Y=11.45m around azotea perimeter
    mbS.addBox(0, 11.15, 15.26, 36.8, 0.65, 0.30, colSand, { groundY: 10.8 });
    mbS.addBox(0, 11.15, -15.26, 36.8, 0.65, 0.30, colSand, { groundY: 10.8 });
    mbS.addBox(-18.25, 11.15, 0, 0.30, 0.65, 30.5, colSand, { groundY: 10.8 });
    mbS.addBox(18.25, 11.15, 0, 0.30, 0.65, 30.5, colSand, { groundY: 10.8 });

    // Underside Coffered Parota Ceiling Grid over side galleries & mezzanine
    for (const sx of [-1, 1]) {
      for (let z = -14.0; z <= 14.0; z += 3.5) {
        mbW.addBox(sx * 14.3, 10.30, z, 7.2, 0.34, 0.24, colParota, { groundY: 10.1 });
      }
      for (let x = 10.8; x <= 17.6; x += 2.2) {
        mbW.addBox(sx * x, 10.32, 0, 0.20, 0.28, 29.6, colParotaLight, { groundY: 10.1 });
      }
    }

    // Raised Central Monitor Skylight Frame & Warm-Tinted Diffusing Glazing peaking at EXACT Y = 14.00m!
    mbM.addBox(0, 11.15, 10.0, 16.6, 0.68, 0.34, colSteelDark, { groundY: 10.8 });
    mbM.addBox(0, 11.15, -10.0, 16.6, 0.68, 0.34, colSteelDark, { groundY: 10.8 });
    mbM.addBox(-8.2, 11.15, 0, 0.34, 0.68, 20.0, colSteelDark, { groundY: 10.8 });
    mbM.addBox(8.2, 11.15, 0, 0.34, 0.68, 20.0, colSteelDark, { groundY: 10.8 });

    // Pitched amber-tinted skylight roof slopes rising Y=11.48 -> Y=13.92m + ridge beam cap top = 14.00m exact!
    mbG.addGabledRoof(0, 11.48, 0, 16.4, 2.34, 20.2, colAmber, {
      ridgeAlong: "z",
      overhang: 0.28,
      thickness: 0.12,
      gableWalls: true,
      gableRgba: colAmber,
      ridgeCap: false,
      groundY: 11.4,
    });
    // Exact Y=14.00m copper ridge spine
    mbM.addBox(0, 13.91, 0, 0.36, 0.18, 20.8, colCopper, { groundY: 13.8 });

    // Steel structural skylight truss ribs + timber acoustic sun-baffles hanging below skylight!
    for (let z = -9.6; z <= 9.6; z += 2.4) {
      mbM.addTube([[-8.2, 11.48, z], [0, 13.82, z], [8.2, 11.48, z]], 0.11, 6, colSteelDark, { groundY: 11.4 });
      mbM.addBox(0, 11.38, z, 16.4, 0.10, 0.10, colCopper, { groundY: 11.3 });
    }
    for (let z = -9.0; z <= 9.0; z += 0.90) {
      mbW.addBox(0, 10.85, z, 15.6, 0.42, 0.08, colParotaLight, { groundY: 10.6 });
    }

    // Exterior Low-Profile Rooftop Acoustic HVAC Units on North-West / North-East azotea
    for (const sx of [-1, 1]) {
      mbM.addBox(sx * 13.6, 11.55, -8.5, 2.4, 1.35, 1.8, colSteelDark, { groundY: 10.8 });
      mbM.addRing(sx * 13.6, 12.24, -8.5, 0.28, 0.56, 0.08, 12, colCopper, { groundY: 12.2 });
    }

    nodeMap.set("Skylight_Or_Ceiling_Ribs", scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Interior_Displays_Benches_Fixtures (Tube Amp Stacks, 4 Acoustic Booths, Benches, Mezzanine Archive)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const poolWood = createPrimPool(grp, matParotaWood, "i36_amps_booths_wood");
    const poolFelt = createPrimPool(grp, matAcousticFelt, "i36_acoustic_felt_plants");
    const poolMetal = createPrimPool(grp, matMetalCopper, "i36_amp_hardware_stands");
    const poolCloth = createPrimPool(grp, matGrilleCloth, "i36_speaker_grilles");
    const poolGlass = createPrimPool(grp, matWarmGlass, "i36_booth_windows_vitrine");
    const poolGlow = createPrimPool(grp, matAmberOled, "i36_vacuum_tube_glow");

    const mbW = poolWood.get(16000);
    const mbF = poolFelt.get(6000);
    const mbM = poolMetal.get(14000);
    const mbC = poolCloth.get(6000);
    const mbGl = poolGlass.get(2000);
    const mbG = poolGlow.get(8000);

    // 4 Walk-in Acoustic Listening Booths ("Cabinas Acústicas") tucked cleanly beneath mezzanine!
    addAcousticBooth(mbW, mbF, mbM, mbGl, mbG, mbC, -14.6, 5.2, Math.PI / 2, ampCols);
    addAcousticBooth(mbW, mbF, mbM, mbGl, mbG, mbC, -14.6, -1.8, Math.PI / 2, ampCols);
    addAcousticBooth(mbW, mbF, mbM, mbGl, mbG, mbC, 14.6, 5.2, -Math.PI / 2, ampCols);
    addAcousticBooth(mbW, mbF, mbM, mbGl, mbG, mbC, 14.6, -1.8, -Math.PI / 2, ampCols);

    // Twin Flanking Stepped Amplifier Demo Islands (keeping central X in [-2.6, +2.6] 100% open!)
    const finishCols = [colCopper, colParota, colCream, colEmerald, colSteelDark];
    const clothCols = [colSand, colCharcoal, colCopper, colCream, colParota];
    for (const side of [-1, 1]) {
      const ix = side * 5.2;
      const yaw = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      // Low stepped parota podium deck
      mbW.addBox(ix, 0.16, -3.2, 2.8, 0.28, 5.4, colParota, { groundY: 0.02 });
      mbW.addBox(ix - side * 0.45, 0.44, -3.2, 1.4, 0.30, 5.0, colParotaLight, { groundY: 0.28 });

      // Row of iconic Half-Stacks & Full-Stacks facing inward toward the promenade!
      for (let k = 0; k < 3; k++) {
        const az = -5.0 + k * 1.8;
        const fc = finishCols[(k + (side > 0 ? 2 : 0)) % finishCols.length];
        const cc = clothCols[(k + (side > 0 ? 1 : 0)) % clothCols.length];
        addSpeakerCab(mbW, mbC, mbM, ix + side * 0.25, 0.59, az, yaw, 0.90, 0.88, 0.44, fc, cc, ampCols, 2, 2);
        if (k === 1) {
          // Centerpiece Full Stack!
          addSpeakerCab(mbW, mbC, mbM, ix + side * 0.25, 1.53, az, yaw, 0.90, 0.84, 0.42, fc, cc, ampCols, 2, 2);
          addTubeAmpHead(mbW, mbM, mbG, ix + side * 0.25, 2.43, az, yaw, 0.84, 0.36, 0.36, colCopper, ampCols);
        } else {
          addTubeAmpHead(mbW, mbM, mbG, ix + side * 0.25, 1.53, az, yaw, 0.82, 0.34, 0.34, colCream, ampCols);
        }
        // Combo amp tucked cleanly on lower front tier
        addSpeakerCab(mbW, mbC, mbM, ix - side * 0.72, 0.30, az, yaw, 0.64, 0.50, 0.32, colParotaLight, colSand, ampCols, 2, 1);
      }
    }

    // 4 Mid-Century Parota & Terracotta-Copper Listening Benches lining promenade edges (center >= 5.2m wide!)
    for (const side of [-1, 1]) {
      for (const bz of [4.8, 9.6]) {
        const bx = side * 6.4;
        const yaw = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        mbW.addBox(bx, 0.50, bz, 2.6, 0.12, 0.68, colCopper, { yaw, groundY: 0.02 });
        mbW.addBox(bx, 0.40, bz, 2.5, 0.08, 0.62, colParota, { yaw, groundY: 0.02 });
        for (const lz of [-1.05, 1.05]) {
          mbM.addBox(bx, 0.22, bz + lz, 0.58, 0.38, 0.08, colSteelDark, { yaw, groundY: 0.02 });
        }
      }
    }

    // Front Reception & Tube-Headphone Patch-Bay Counter (West-front X=-6.6, Z=+12.2, clear of entrance!)
    mbW.addBox(-6.8, 0.54, 12.2, 3.6, 1.04, 0.92, colParota, { groundY: 0.02 });
    mbW.addBox(-6.8, 1.10, 12.2, 3.8, 0.08, 1.06, colCream, { groundY: 1.0 });
    addTubeAmpHead(mbW, mbM, mbG, -6.8, 1.14, 12.2, Math.PI, 0.72, 0.32, 0.32, colCopper, ampCols);

    // Sculpted Ceramic Floor Planters with Indoor Emerald Foliage
    const planters = [
      [-4.2, 13.4], [4.2, 13.4],
      [-4.2, 2.4], [4.2, 2.4],
      [-4.2, -13.2], [4.2, -13.2],
      [-12.2, -11.4], [12.2, -11.4],
    ];
    for (let i = 0; i < planters.length; i++) {
      const [px, pz] = planters[i];
      mbW.addLathe(px, 0.02, pz, [[0.34, 0], [0.46, 0.38], [0.42, 0.72], [0.38, 0.76]], 12, colCopper, { groundY: 0.02 });
      mbF.addTreeCluster(px, 0.58, pz, 1, 0.0, 2.1 + (i % 2) * 0.4, colParota, i % 2 === 0 ? colEmerald : colFoliage, {
        seed: 3600 + i * 29,
        trunkSegs: 6,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: 0.58,
      });
    }

    // --- Mezzanine Level Displays (Y = 4.60m): Gallery Amp Rows + Giant Illuminated Vacuum-Tube Vitrine! ---
    for (const side of [-1, 1]) {
      const myaw = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      for (let z = -6.0; z <= 10.5; z += 3.3) {
        addSpeakerCab(mbW, mbC, mbM, side * 14.8, 4.60, z, myaw, 0.84, 0.78, 0.40, colParotaLight, colSand, ampCols, 2, 2);
        addTubeAmpHead(mbW, mbM, mbG, side * 14.8, 5.44, z, myaw, 0.78, 0.32, 0.32, colCopper, ampCols);
      }
    }
    // Giant Sculptural Vacuum-Tube Display Vitrine on Rear North Mezzanine (X=0, Y=4.60, Z=-11.6)
    mbW.addBox(0, 5.05, -11.6, 5.8, 0.90, 1.4, colParota, { groundY: 4.6 });
    mbGl.addBox(0, 6.22, -11.6, 5.6, 1.45, 1.25, colAmber, { groundY: 5.5 });
    for (let t = -2; t <= 2; t++) {
      const tx = t * 0.96;
      mbM.addCylinder(tx, 5.52, -11.6, 0.22, 0.22, 0.20, 12, colSteelDark, { groundY: 5.5 });
      mbG.addCylinder(tx, 5.72, -11.6, 0.16, 0.15, 0.78, 12, t % 2 === 0 ? colAmber : colOrange, { groundY: 5.7, aoStrength: 0.02 });
      mbG.addSphere(tx, 6.50, -11.6, 0.15, 0.12, 0.15, 6, 10, colAmber, { groundY: 6.4, aoStrength: 0.02 });
    }

    nodeMap.set("Interior_Displays_Benches_Fixtures", scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Warm_Amber_Lighting_Coves (Indirect Coves, Stair Tread Glow, 6 Brass Halo Chandeliers!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const poolGlow = createPrimPool(grp, matAmberOled, "i36_warm_coves_oled");
    const poolMetal = createPrimPool(grp, matMetalCopper, "i36_chandelier_hardware");

    const mbG = poolGlow.get(8000);
    const mbM = poolMetal.get(5000);

    // Mezzanine Underside Continuous Recessed Lighting Coves
    for (const sx of [-1, 1]) {
      mbG.addBox(sx * 10.62, 4.20, 0, 0.08, 0.06, 29.2, colAmber, { groundY: 4.18, aoStrength: 0.02 });
    }
    mbG.addBox(0, 4.20, -8.42, 20.8, 0.06, 0.08, colAmber, { groundY: 4.18, aoStrength: 0.02 });

    // Skylight Perimeter Indirect Amber Cove Strips at Y = 10.82m
    mbG.addBox(0, 10.82, 9.86, 16.0, 0.08, 0.08, colAmber, { groundY: 10.7, aoStrength: 0.02 });
    mbG.addBox(0, 10.82, -9.86, 16.0, 0.08, 0.08, colAmber, { groundY: 10.7, aoStrength: 0.02 });
    mbG.addBox(-8.06, 10.82, 0, 0.08, 0.08, 19.6, colAmber, { groundY: 10.7, aoStrength: 0.02 });
    mbG.addBox(8.06, 10.82, 0, 0.08, 0.08, 19.6, colAmber, { groundY: 10.7, aoStrength: 0.02 });

    // 6 Dramatic Concentric Brass & Warm-Amber Halo Chandeliers hanging down Central Nave
    for (const [cx, cz, dropY] of [[-4.2, 6.2, 7.2], [4.2, 6.2, 7.2], [-4.2, -1.2, 7.4], [4.2, -1.2, 7.4], [0, 2.5, 8.0], [0, -6.4, 7.8]]) {
      mbM.addCylinder(cx, dropY + 0.12, cz, 0.028, 0.028, 11.4 - (dropY + 0.12), 8, colCopper, { groundY: dropY });
      mbG.addRing(cx, dropY, cz, 0.96, 1.12, 0.09, 24, colAmber, { groundY: dropY, aoStrength: 0.02 });
      mbG.addRing(cx, dropY - 0.34, cz, 0.54, 0.66, 0.07, 20, colOrange, { groundY: dropY - 0.4, aoStrength: 0.02 });
    }

    // Subtle Exterior Perimeter Bollard Wash Lights along front apron
    for (const bx of [-16.0, -10.5, -5.0, 5.0, 10.5, 16.0]) {
      mbM.addCylinder(bx, 0.16, 17.6, 0.10, 0.09, 0.72, 10, colSteelDark, { groundY: 0.16 });
      mbG.addCylinder(bx, 0.88, 17.6, 0.09, 0.09, 0.16, 10, colAmber, { groundY: 0.88, aoStrength: 0.02 });
      mbM.addCylinder(bx, 1.04, 17.6, 0.11, 0.09, 0.04, 10, colCopper, { groundY: 1.0 });
    }

    nodeMap.set("Warm_Amber_Lighting_Coves", scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  // =========================================================================
  // 8. entrance_main (Open +Z 3.60m x 4.00m+ Portal + 6.0m-Deep Sculpted Hollow Vestibule Zone!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolMetal = createPrimPool(grp, matMetalCopper, "i36_entrance_canopy_doors");
    const poolWood = createPrimPool(grp, matParotaWood, "i36_entrance_soffit_slats");
    const poolGlass = createPrimPool(grp, matWarmGlass, "i36_entrance_open_doors");
    const poolGlow = createPrimPool(grp, matAmberOled, "i36_entrance_sign_lights");

    const mbM = poolMetal.get(3000);
    const mbW = poolWood.get(3000);
    const mbGl = poolGlass.get(1000);
    const mbG = poolGlow.get(2000);

    const fz = 15.40;
    // Jamb portal framing leaving X in [-1.80, +1.80] (3.60m clear!), Y in [0.02, 4.06] (4.04m clear!)
    for (const side of [-1, 1]) {
      mbM.addBox(side * 1.94, 2.08, fz - 0.18, 0.24, 4.12, 0.72, colCopper, { groundY: 0.02 });
      // Swung-open bronze & glass pivot doors parked flush inside vestibule side reveals (Z = 13.7..15.2)
      mbGl.addBox(side * 1.72, 1.98, fz - 0.96, 0.05, 3.88, 1.56, colAmber, { groundY: 0.02 });
      mbM.addBox(side * 1.72, 1.98, fz - 1.72, 0.08, 3.92, 0.08, colCopper, { groundY: 0.02 });
      mbM.addCylinder(side * 1.62, 1.15, fz - 1.48, 0.02, 0.02, 1.25, 8, colCopper, { groundY: 1.0 });
    }

    // Cantilevered Brushed-Copper & Parota-Slat Marquee Canopy strictly ABOVE Y = 4.14m!
    mbM.addBox(0, 4.30, fz + 1.10, 6.2, 0.32, 2.40, colSteelDark, { groundY: 4.14 });
    mbW.addBox(0, 4.52, fz + 1.10, 6.38, 0.14, 2.52, colParota, { groundY: 4.3 });
    for (let s = -12; s <= 12; s++) {
      mbW.addBox(s * 0.24, 4.12, fz + 1.10, 0.10, 0.05, 2.24, colParotaLight, { groundY: 4.10 });
    }
    mbM.addBox(0, 4.86, fz + 2.26, 4.8, 0.44, 0.12, colSteelDark, { groundY: 4.6 });
    mbG.addBox(0, 4.86, fz + 2.34, 4.4, 0.24, 0.04, colAmber, { groundY: 4.6, aoStrength: 0.02 });

    // 6.0m-Deep Interior Sculpted Vestibule Slat Ceiling Zone (Z = +9.40..+15.40, open sides & rear into showroom!)
    for (let s = -10; s <= 10; s++) {
      mbW.addBox(s * 0.26, 4.22, 12.4, 0.09, 0.16, 5.8, colParotaLight, { groundY: 4.14 });
    }
    for (const side of [-1, 1]) {
      // Decorative slender bronze vestibule guide pylons flanking threshold (outside X in [-2.6,+2.6])
      mbM.addBox(side * 2.85, 2.08, 9.6, 0.22, 4.12, 0.22, colCopper, { groundY: 0.02 });
      mbG.addBox(side * 2.85, 2.08, 9.72, 0.06, 3.60, 0.04, colAmber, { groundY: 0.2, aoStrength: 0.02 });
    }
    // Flush warm-amber linear light bars tucked into vestibule slat ceiling (full >= 4.04m clear height!)
    for (const cz of [13.8, 11.2]) {
      mbM.addBox(0, 4.13, cz, 2.4, 0.06, 0.12, colCopper, { groundY: 4.08 });
      mbG.addBox(0, 4.08, cz, 2.2, 0.04, 0.08, colAmber, { groundY: 4.04, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // Build strict hierarchy: rootName (no mesh) -> nonRootParts + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = [...nonRootParts];
  if (!childNames.includes("entrance_main")) {
    childNames.push("entrance_main");
  }
  const orderedChildren = childNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);

  const entrances = [
    {
      id: "entrance_main",
      streetName: "Av. Rafael Sanzio",
      side: "+Z",
      localX: 0,
      localZ: 15.4,
      widthM: 3.6,
      heightM: 4.0,
      hollowDepthM: 6.0,
    },
  ];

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
    streetFrontAzimuthDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildI36();
