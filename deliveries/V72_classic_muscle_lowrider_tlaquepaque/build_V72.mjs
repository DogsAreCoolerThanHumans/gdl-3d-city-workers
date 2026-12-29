#!/usr/bin/env node
/**
 * Wave-9 Tier-S Vehicle Shard Builder: V72
 * Tlaquepaque Classic Lowrider Cruiser with Wire Spokes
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
const SHARD_ID = "V72";
const BUILDER_NAME = "build_V72.mjs";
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

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function evalSpline1D(knots, z) {
  if (z <= knots[0][0]) return knots[0][1];
  const last = knots[knots.length - 1];
  if (z >= last[0]) return last[1];
  for (let i = 0; i < knots.length - 1; i++) {
    const [z0, v0] = knots[i];
    const [z1, v1] = knots[i + 1];
    if (z >= z0 && z <= z1) {
      return lerp(v0, v1, smoothstep(z0, z1, z));
    }
  }
  return last[1];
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
  const aoStr = opts.aoStrength ?? 0.28;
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 0.80));
      const dirShade = ny < -0.25 ? 0.66 : ny > 0.55 ? 1.04 : 0.96;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.24, 1.06));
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

function addLatheX(pool, cx, cy, cz, profile, segs, rgbaOrFn, opts = {}) {
  const nSeg = Math.max(8, segs);
  const mb = pool.get(profile.length * (nSeg + 1) * 2);
  const aoStr = opts.aoStrength ?? 0.24;
  const flip = Boolean(opts.flip);

  for (let s = 0; s < profile.length - 1; s++) {
    const [xo0, r0] = profile[s];
    const [xo1, r1] = profile[s + 1];
    const dx = xo1 - xo0;
    const dr = r1 - r0;
    const segLen = Math.hypot(dx, dr);
    if (segLen < 1e-7) continue;

    let nxBase = -dr / segLen;
    let nrBase = dx / segLen;
    if (flip) {
      nxBase = -nxBase;
      nrBase = -nrBase;
    }

    const baseCol = typeof rgbaOrFn === "function" ? rgbaOrFn(s, (r0 + r1) * 0.5, (xo0 + xo1) * 0.5) : rgbaOrFn;

    const start0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r0 * sa;
      const z = cz + r0 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.55, 0.18, 1.0), 0.32, 1.04);
      mb.addVertex(cx + xo0, y, z, nxBase, nrBase * sa, nrBase * ca, i / nSeg, s / profile.length, shadeColor(baseCol, f));
    }
    const start1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r1 * sa;
      const z = cz + r1 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.55, 0.18, 1.0), 0.32, 1.04);
      mb.addVertex(cx + xo1, y, z, nxBase, nrBase * sa, nrBase * ca, i / nSeg, (s + 1) / profile.length, shadeColor(baseCol, f));
    }

    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (!flip) {
        if (deg0) mb.addTriangle(start0 + i, start1 + i, start1 + i + 1);
        else if (deg1) mb.addTriangle(start0 + i, start1 + i, start0 + i + 1);
        else mb.addQuad(start0 + i, start1 + i, start1 + i + 1, start0 + i + 1);
      } else {
        if (deg0) mb.addTriangle(start0 + i, start1 + i + 1, start1 + i);
        else if (deg1) mb.addTriangle(start0 + i, start0 + i + 1, start1 + i);
        else mb.addQuad(start0 + i, start0 + i + 1, start1 + i + 1, start1 + i);
      }
    }
  }
}

function buildV72() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("V72_Tlaquepaque_Classic_Lowrider_Cruiser");

  // Strictly Zero-Blue Candy Tangerine-Gold Metallic Flake, Mirror Chrome, Velvet Interior & Whitewall Tire Materials
  const matCandyPaint = scene.addMaterial("Pintura_Candy_Mandarina_Y_Perla_Lowrider", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.16,
    doubleSided: true,
  });
  const matRubberChassis = scene.addMaterial("Chasis_Hidraulico_Y_Cara_Blanca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matMirrorChrome = scene.addMaterial("Cromo_Espejo_Y_Oro_24k_Rayos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.94,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matVelvetCabin = scene.addMaterial("Terciopelo_Vino_Capitonado_Lowrider", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matWarmTintGlass = scene.addMaterial("Cristal_Clasico_Ambar_Suave", {
    baseColorFactor: [0.30, 0.24, 0.18, 0.40],
    metallicFactor: 0.15,
    roughnessFactor: 0.06,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matHalogenRuby = scene.addMaterial("Faros_Cuadruples_Y_Seis_Calaveras", {
    baseColorFactor: [1.0, 0.90, 0.65, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.12,
    emissiveFactor: [0.97, 0.58, 0.16],
    doubleSided: true,
  });

  // Strictly Zero-Blue Linear Tlaquepaque Lowrider Palette
  const colCandyTangerine = hexToLinear("#D84A18");
  const colCandyGold = hexToLinear("#EF9A28");
  const colCandyBurgundy = hexToLinear("#7E1E16");
  const colPearlIvory = hexToLinear("#F6EFE2");
  const colChrome = hexToLinear("#F2EBE0");
  const colGold24k = hexToLinear("#E8AC38");
  const colTireBlack = hexToLinear("#1A1817");
  const colWhitewall = hexToLinear("#F7F2E8");
  const colChassisDark = hexToLinear("#221E1C");
  const colVelvetWine = hexToLinear("#8C241B");
  const colVelvetGold = hexToLinear("#C97B2E");
  const colHalogenWarm = hexToLinear("#FFF0C8");
  const colAmberTurn = hexToLinear("#FFB74D");
  const colRubyJet = hexToLinear("#D81C14");

  // 1964 Impala-Inspired Tlaquepaque Classic Lowrider Cruiser Proportions (+Z Front, +X Left, -X Right):
  //   Length: 5.38 m (Z in [-2.69, +2.69]) | Width: 1.98 m (X in [-0.99, +0.99]) | Slammed Height: 1.30 m (Y in [0.0000, 1.30])
  //   Wheelbase: 3.04 m -> Front Axle Z = +1.52 m, Rear Axle Z = -1.52 m
  //   14-Inch Wire-Spoke Whitewall Tire Radius: R_TIRE = 0.2950 m -> Axle Y = 0.2950 m -> Tire Bottom Y = 0.0000 m!
  const R_TIRE = 0.2950;
  const Z_FRONT_AXLE = 1.52;
  const Z_REAR_AXLE = -1.52;
  const X_TRACK_HALF = 0.84;

  // Classic 1960s Pillarless Hardtop Coupe Lowrider Profile Splines (Long Hood + Crisp C-Pillar + Long Flat Fin Deck!)
  const roofKnots = [
    [-2.68, 0.44], [-2.62, 0.78], [-1.85, 0.82], [-1.15, 0.85], [-0.62, 1.275],
    [0.18, 1.285], [0.76, 0.86], [1.65, 0.84], [2.52, 0.79], [2.66, 0.68], [2.68, 0.36],
  ];
  const beltKnots = [
    [-2.68, 0.42], [-2.60, 0.80], [-1.52, 0.83], [0.0, 0.82], [1.52, 0.83],
    [2.56, 0.78], [2.68, 0.38],
  ];
  const sillKnots = [
    [-2.68, 0.22], [-2.20, 0.18], [-1.52, 0.165], [0.0, 0.145], [1.52, 0.16],
    [2.25, 0.18], [2.68, 0.21],
  ];
  const halfWidthBodyKnots = [
    [-2.68, 0.86], [-2.45, 0.93], [-1.52, 0.96], [0.0, 0.95], [1.52, 0.96],
    [2.48, 0.93], [2.68, 0.85],
  ];
  const halfWidthRoofKnots = [
    [-2.68, 0.82], [-1.85, 0.85], [-1.15, 0.82], [-0.60, 0.68], [0.18, 0.69],
    [0.76, 0.83], [1.80, 0.86], [2.55, 0.83], [2.68, 0.78],
  ];

  // Classic Lowrider Wheel Wells: Open round arch in front (+1.52), Sleek Cruiser Fender Skirt covering upper half in rear (-1.52)!
  const evalWheelWellMinY = (z, baseSill) => {
    const df = z - Z_FRONT_AXLE;
    const rFront = 0.342;
    if (Math.abs(df) < rFront) {
      return Math.max(baseSill, R_TIRE + Math.sqrt(Math.max(0, rFront * rFront - df * df)) * 0.92);
    }
    // Rear cruiser fender skirt: drops low (Y = 0.25 m) straight across the upper half of the rear whitewall wheel!
    const dr = z - Z_REAR_AXLE;
    if (Math.abs(dr) < 0.36) {
      return Math.max(baseSill, 0.245);
    }
    return baseSill;
  };

  const evalLowriderSurface = (z, sSigned) => {
    const sign = sSigned >= 0 ? 1 : -1;
    const s = Math.abs(sSigned);

    const yRoof = evalSpline1D(roofKnots, z);
    const yBelt = evalSpline1D(beltKnots, z);
    const ySill = evalWheelWellMinY(z, evalSpline1D(sillKnots, z));
    const wBody = evalSpline1D(halfWidthBodyKnots, z);
    const wRoof = evalSpline1D(halfWidthRoofKnots, z);

    let xAbs = 0;
    let y = yRoof;

    if (s <= 0.35) {
      const t = s / 0.35;
      xAbs = wRoof * t;
      // Classic 1964 center hood wind-split spear & rear trunk deck fin crease!
      const centerSpear = (z > 0.82 || z < -1.18) && t < 0.12 ? 0.018 * (1 - t / 0.12) : 0;
      const finRise = z < -1.25 && t > 0.78 ? 0.045 * ((t - 0.78) / 0.22) * smoothstep(-1.25, -2.55, z) : 0;
      y = yRoof + 0.016 * (1 - t * t) + centerSpear + finRise;
    } else if (s <= 0.60) {
      const t = (s - 0.35) / 0.25;
      xAbs = lerp(wRoof, wBody * 0.98, smoothstep(0, 1, t));
      y = lerp(yRoof, yBelt, t);
    } else {
      const t = (s - 0.60) / 0.40;
      // Crisp horizontal 1960s body crease & sculpted side cove!
      const sideCrease = t < 0.25 ? 0.026 * Math.sin((t / 0.25) * Math.PI) : 0;
      const tuck = t > 0.76 ? -0.05 * ((t - 0.76) / 0.24) : 0;
      xAbs = wBody * 0.98 + sideCrease + tuck;
      y = lerp(yBelt, ySill, t);
    }

    return [sign * xAbs, y, z];
  };

  const nodeMap = new Map();

  // =========================================================================
  // 1. chassis_body_curved (156x88 Candy Lowrider Body, Pearl Hardtop, Chrome Wrap Bumpers, Spear Trim & Dual Exhausts)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const poolCandy = createPrimPool(grp, matCandyPaint, "lowrider_candy_body_pearl_roof");
    const poolChassis = createPrimPool(grp, matRubberChassis, "lowrider_hydraulic_underbody");
    const poolChrome = createPrimPool(grp, matMirrorChrome, "lowrider_chrome_bumpers_trim");

    // Pillarless 1960s Hardtop Coupe Window Cutouts (NO B-pillar — wide-open panoramic side coupe windows!)
    const isHardtopWindowOpen = (uMid, vMid) => {
      const z = -2.68 + uMid * 5.36;
      const s = Math.abs(vMid * 2 - 1);
      // 1. Panoramic Wraparound Front Windshield (z in [+0.20, +0.74], s < 0.31)
      if (z > 0.20 && z < 0.74 && s < 0.305) return true;
      // 2. Classic Sloped Rear Backlight Window (z in [-1.12, -0.64], s < 0.29)
      if (z > -1.12 && z < -0.64 && s < 0.285) return true;
      // 3. Pillarless Hardtop Coupe Side Windows (z in [-0.88, +0.54], s in [0.365, 0.585])
      if (z > -0.88 && z < 0.54 && s > 0.365 && s < 0.585) return true;
      return false;
    };

    addParametricPatch(
      poolCandy,
      156,
      88,
      (u, v) => evalLowriderSurface(-2.68 + u * 5.36, -1.0 + v * 2.0),
      (u, v, p) => {
        const s = Math.abs(-1.0 + v * 2.0);
        // Pearl-Ivory Painted Hardtop Roof & C-Pillars!
        if (p[2] > -1.16 && p[2] < 0.76 && p[1] > 0.87) return colPearlIvory;
        // Two-tone Candy Gold-Scallop Side Cove Band & Deep Burgundy Lower Panels + Candy Tangerine Upper Deck!
        if (s > 0.64 && s < 0.80) return colCandyGold;
        if (s >= 0.80) return colCandyBurgundy;
        return colCandyTangerine;
      },
      {
        groundY: 0.0,
        flip: true,
        uvScaleU: 5.4,
        uvScaleV: 3.4,
        skipCell: isHardtopWindowOpen,
      }
    );

    // Hydraulic Chassis Frame, Gold Differential Pumpkin & 4 Wheel-Well Liners
    addParametricPatch(
      poolChassis,
      44,
      18,
      (u, v) => {
        const z = -2.60 + u * 5.20;
        const sSigned = -1.0 + v * 2.0;
        const edge = evalLowriderSurface(z, sSigned >= 0 ? 1.0 : -1.0);
        return [edge[0] * Math.abs(sSigned), lerp(0.135, edge[1], Math.pow(Math.abs(sSigned), 1.5)), z];
      },
      colChassisDark,
      { groundY: 0.12, flip: false, uvScaleU: 5.2, uvScaleV: 1.8 }
    );

    for (const sx of [-1, 1]) {
      for (const az of [Z_FRONT_AXLE, Z_REAR_AXLE]) {
        addParametricPatch(
          poolChassis,
          20,
          8,
          (u, v) => {
            const ang = Math.PI * u;
            return [sx * (0.56 + v * 0.38), R_TIRE + Math.sin(ang) * 0.33, az + Math.cos(ang) * 0.34];
          },
          colChassisDark,
          { groundY: 0.12, flip: sx < 0, uvScaleU: 1.1, uvScaleV: 0.4 }
        );
      }
    }

    // HEAVY MIRROR-CHROME WRAPAROUND 1964 FRONT & REAR BUMPERS, OVERRIDERS, EGGCRATE GRILLE & SIDE SPEARS!
    const mbCh = poolChrome.get(16000);

    // Sculpted Wraparound Front & Rear Chrome Bumpers (lofted curved chrome blades!)
    for (const [zSign, zBase] of [[1, 2.66], [-1, -2.66]]) {
      addParametricPatch(
        poolChrome,
        36,
        10,
        (u, v) => {
          const x = -0.96 + u * 1.92;
          const wrap = Math.pow(Math.abs(x) / 0.96, 3.2) * 0.24;
          const profileAng = (v - 0.5) * Math.PI;
          const rOut = 0.065 * Math.cos(profileAng);
          const y = 0.30 + 0.095 * Math.sin(profileAng);
          const z = zBase - zSign * wrap + zSign * rOut;
          return [x, y, z];
        },
        colChrome,
        { groundY: 0.2, flip: zSign < 0, uvScaleU: 2.0, uvScaleV: 0.3 }
      );
      // Twin Vertical Chrome Bumper Overrider Guards + Gold License Plate Frame
      for (const ox of [-0.42, 0.42]) {
        mbCh.addBox(ox, 0.33, zBase + zSign * 0.055, 0.065, 0.22, 0.08, colChrome, { groundY: 0.2 });
      }
      mbCh.addBox(0.0, 0.29, zBase + zSign * 0.065, 0.32, 0.15, 0.03, colGold24k, { groundY: 0.2 });
    }

    // Full-Width Front Chrome Eggcrate Grille Bar & Center Hood Ornament Crest (Z = +2.65)
    mbCh.addBox(0.0, 0.56, 2.63, 1.72, 0.20, 0.06, colChassisDark, { groundY: 0.45 });
    for (let gy = 0.48; gy <= 0.64; gy += 0.04) {
      mbCh.addTube([[-0.84, gy, 2.65], [0.0, gy, 2.68], [0.84, gy, 2.65]], 0.008, 6, colChrome, { groundY: 0.45 });
    }
    mbCh.addTube([[-0.52, 0.56, 2.685], [0.52, 0.56, 2.685]], 0.016, 8, colGold24k, { groundY: 0.5 });
    // Center Hood Wind-Split Chrome Spear + Flying Goddess Hood Ornament
    mbCh.addTube([[0.0, 0.855, 0.90], [0.0, 0.825, 2.52]], 0.011, 6, colChrome, { groundY: 0.8 });
    mbCh.addTube([[0.0, 0.81, 2.52], [0.0, 0.86, 2.60], [0.0, 0.85, 2.44]], 0.012, 6, colGold24k, { groundY: 0.8 });

    // Full-Length Side Chrome Spear Moldings, Cruiser Fender-Skirt Scuff Plates, Dual Chrome Exhausts & Twin Rear Antennas!
    for (const sx of [-1, 1]) {
      mbCh.addTube(
        [
          [sx * 0.93, 0.77, 2.54],
          [sx * 0.975, 0.81, 1.52],
          [sx * 0.965, 0.80, 0.0],
          [sx * 0.975, 0.81, -1.52],
          [sx * 0.93, 0.78, -2.56],
        ],
        0.014,
        7,
        colChrome,
        { groundY: 0.75 }
      );
      // Lower Rocker Chrome Trim & Rear Fender Skirt Chrome Lip
      mbCh.addTube([[sx * 0.93, 0.25, -1.88], [sx * 0.94, 0.25, -1.16]], 0.013, 6, colChrome, { groundY: 0.2 });
      // Round Vintage Chrome Peep Side Mirror & Chrome Door Handle
      mbCh.addTube([[sx * 0.86, 0.84, 0.58], [sx * 0.98, 0.91, 0.55]], 0.010, 6, colChrome, { groundY: 0.8 });
      mbCh.addCylinder(sx * 0.99, 0.91, 0.54, 0.048, 0.048, 0.022, 14, colChrome, { groundY: 0.85 });
      mbCh.addTube([[sx * 0.96, 0.74, -0.22], [sx * 0.99, 0.74, -0.32], [sx * 0.96, 0.74, -0.40]], 0.011, 6, colChrome, { groundY: 0.7 });

      // Slashed Chrome Bellflower Lowrider Dual Exhaust Tips extending under rear bumper!
      mbCh.addTube([[sx * 0.62, 0.18, -2.25], [sx * 0.68, 0.17, -2.73]], 0.036, 14, colChrome, { groundY: 0.13 });
    }
    // Twin Slanted Rear Quarter Chrome Whip Antennas
    mbCh.addTube([[-0.82, 0.82, -2.25], [-0.82, 1.44, -2.48]], 0.006, 5, colChrome, { groundY: 0.8 });
    mbCh.addTube([[0.82, 0.82, -2.25], [0.82, 1.44, -2.48]], 0.006, 5, colChrome, { groundY: 0.8 });

    // Rear Cove Horizontal Chrome Accent Panel (housing the 6 round Impala taillights at Z = -2.63!)
    mbCh.addBox(0.0, 0.60, -2.62, 1.74, 0.22, 0.05, colChrome, { groundY: 0.5 });

    nodeMap.set("chassis_body_curved", scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // =========================================================================
  // 2. cabin_interior_seats (Diamond-Tufted Velvet Bench Seats, Chrome Chain-Link Steering Wheel & Hydraulic Switch Console!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const poolVelvet = createPrimPool(grp, matVelvetCabin, "lowrider_tufted_velvet_benches");
    const poolChrome = createPrimPool(grp, matMirrorChrome, "lowrider_chain_wheel_switches");

    // Plush Velvet Carpeted Cabin Floor
    addParametricPatch(
      poolVelvet,
      22,
      16,
      (u, v) => {
        const z = -1.35 + u * 2.10;
        const x = -0.78 + v * 1.56;
        const hump = Math.abs(x) < 0.16 ? 0.12 * Math.cos((x / 0.16) * Math.PI * 0.5) : 0;
        return [x, 0.24 + hump, z];
      },
      colVelvetWine,
      { groundY: 0.2, uvScaleU: 2.1, uvScaleV: 1.5 }
    );

    // Helper: Full-Width Button-Tufted 1960s Velvet Lowrider Bench Seat (Front & Rear Benches!)
    const addTuftedBenchSeat = (zBase, width = 1.44) => {
      addParametricPatch(
        poolVelvet,
        24,
        10,
        (u, v) => {
          const x = -width * 0.5 + u * width;
          const z = zBase + v * 0.48;
          const tuft = 0.018 * Math.abs(Math.sin(u * Math.PI * 10) * Math.sin(v * Math.PI * 4));
          return [x, 0.38 + tuft, z];
        },
        (u) => (Math.floor(u * 10) % 2 === 0 ? colVelvetWine : colVelvetGold),
        { groundY: 0.35, uvScaleU: 1.4, uvScaleV: 0.5 }
      );
      addParametricPatch(
        poolVelvet,
        24,
        12,
        (u, v) => {
          const x = -width * 0.5 + u * width;
          const tuft = 0.018 * Math.abs(Math.sin(u * Math.PI * 10) * Math.sin(v * Math.PI * 5));
          return [x, 0.40 + v * 0.48, zBase - v * 0.14 + tuft];
        },
        (u) => (Math.floor(u * 10) % 2 === 0 ? colVelvetWine : colVelvetGold),
        { groundY: 0.38, uvScaleU: 1.4, uvScaleV: 0.5 }
      );
    };

    addTuftedBenchSeat(-0.08, 1.46); // Front Lowrider Bench Seat
    addTuftedBenchSeat(-0.88, 1.40); // Rear Lowrider Bench Seat

    // Candy-Painted Metal & Chrome 1960s Dashboard + 6-Switch Hydraulic Toggle Box + Tall Eight-Ball Shifter!
    const mbVl = poolVelvet.get(1500);
    const mbCh = poolChrome.get(6000);
    mbVl.addBox(0.0, 0.75, 0.58, 1.54, 0.22, 0.36, colCandyTangerine, { groundY: 0.65 });
    mbCh.addTube([[-0.74, 0.76, 0.40], [0.74, 0.76, 0.40]], 0.018, 8, colChrome, { groundY: 0.7 });

    // Hydraulic Switch Bank ("6-Switch Box") on Center Console + Tall Chrome Shifter
    mbCh.addBox(0.0, 0.42, 0.18, 0.20, 0.10, 0.26, colGold24k, { groundY: 0.35 });
    for (let sw = -2; sw <= 2; sw++) {
      mbCh.addCylinder(sw * 0.032, 0.47, 0.18, 0.005, 0.005, 0.05, 6, colChrome, { groundY: 0.45 });
    }
    mbCh.addTube([[0.0, 0.36, 0.34], [0.02, 0.56, 0.28], [0.0, 0.70, 0.24]], 0.010, 7, colChrome, { groundY: 0.35 });
    mbVl.addSphere(0.0, 0.72, 0.24, 0.028, 0.028, 0.028, 8, 10, colPearlIvory, { groundY: 0.7 });

    // ICONIC CHROME & 24K-GOLD CHAIN-LINK LOWRIDER STEERING WHEEL at (+0.40, 0.76, +0.26)!
    const swX = 0.40;
    const swY = 0.77;
    const swZ = 0.26;
    const tilt = 0.38;
    mbCh.addTube([[swX, 0.72, 0.48], [swX, swY, swZ]], 0.030, 10, colChrome, { groundY: 0.7 });
    // 14 Sculpted Chain Links forming the small-diameter deep-dish lowrider wheel rim!
    for (let lk = 0; lk < 14; lk++) {
      const a = (TAU * lk) / 14;
      const cxL = swX + 0.135 * Math.cos(a);
      const cyL = swY + 0.135 * Math.sin(a) * Math.cos(tilt);
      const czL = swZ - 0.135 * Math.sin(a) * Math.sin(tilt);
      mbCh.addRing(cxL, cyL - 0.01, czL, 0.014, 0.026, 0.018, 10, lk % 2 === 0 ? colChrome : colGold24k, {
        groundY: 0.65,
      });
    }
    for (const spAng of [-0.4, Math.PI + 0.4, -Math.PI * 0.5]) {
      mbCh.addTube(
        [[swX, swY, swZ + 0.03], [swX + 0.13 * Math.cos(spAng), swY + 0.13 * Math.sin(spAng) * Math.cos(tilt), swZ - 0.13 * Math.sin(spAng) * Math.sin(tilt)]],
        0.011,
        6,
        colGold24k,
        { groundY: 0.65 }
      );
    }

    // Golden Fuzzy Dice hanging from Chrome Rearview Mirror!
    mbCh.addBox(0.0, 1.21, 0.30, 0.18, 0.045, 0.03, colChrome, { groundY: 1.15 });
    mbVl.addBox(-0.03, 1.11, 0.29, 0.045, 0.045, 0.045, colVelvetGold, { yaw: 0.4, groundY: 1.05 });
    mbVl.addBox(0.03, 1.09, 0.30, 0.045, 0.045, 0.045, colVelvetGold, { yaw: -0.3, groundY: 1.05 });

    nodeMap.set("cabin_interior_seats", scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // =========================================================================
  // 3. glass_windshield_tinted (Transparent Warm-Amber Classic Glazing Revealing Tufted Benches & Chain Wheel!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const poolGlass = createPrimPool(grp, matWarmTintGlass, "lowrider_hardtop_glass");
    const poolChrome = createPrimPool(grp, matMirrorChrome, "lowrider_chrome_vent_frames");

    // 1. Panoramic Wraparound Front Windshield (z in [+0.18, +0.76])
    addParametricPatch(
      poolGlass,
      24,
      20,
      (u, v) => {
        const p = evalLowriderSurface(0.18 + u * 0.58, -0.31 + v * 0.62);
        return [p[0], p[1] - 0.006, p[2]];
      },
      colHalogenWarm,
      { groundY: 0.85, flip: true, uvScaleU: 1.4, uvScaleV: 1.2 }
    );

    // 2. Classic Sloped Rear Backlight Glass (z in [-1.14, -0.62])
    addParametricPatch(
      poolGlass,
      22,
      18,
      (u, v) => {
        const p = evalLowriderSurface(-1.14 + u * 0.52, -0.295 + v * 0.59);
        return [p[0], p[1] - 0.006, p[2]];
      },
      colHalogenWarm,
      { groundY: 0.85, flip: true, uvScaleU: 1.3, uvScaleV: 1.0 }
    );

    // 3. Pillarless Hardtop Side Coupe Windows + Triangle Vent-Window Chrome Frames!
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolGlass,
        28,
        10,
        (u, v) => {
          const p = evalLowriderSurface(-0.90 + u * 1.46, sx * (0.36 + v * 0.23));
          return [p[0] - sx * 0.006, p[1], p[2]];
        },
        colHalogenWarm,
        { groundY: 0.82, flip: sx > 0, uvScaleU: 1.8, uvScaleV: 0.45 }
      );
      // Classic 1960s triangular front quarter-vent chrome divider bar at Z = +0.34
      const pT = evalLowriderSurface(0.34, sx * 0.36);
      const pB = evalLowriderSurface(0.34, sx * 0.59);
      poolChrome.get(160).addTube([pB, pT], 0.012, 6, colChrome, { groundY: 0.82 });
    }

    // Dual Chrome Windshield Wipers
    const mbCh = poolChrome.get(400);
    mbCh.addTube([[-0.46, 0.87, 0.74], [0.02, 0.92, 0.68]], 0.008, 6, colChrome, { groundY: 0.85 });
    mbCh.addTube([[0.02, 0.87, 0.74], [0.48, 0.92, 0.68]], 0.008, 6, colChrome, { groundY: 0.85 });

    nodeMap.set("glass_windshield_tinted", scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  // =========================================================================
  // 4..7. wheel_fl..rr (4 X-Lathed Cross-Laced Wire-Spoke Gold-Knockoff Lowrider Wheels with Crisp Whitewalls at Y = 0.0000 m!)
  // =========================================================================
  const buildLowriderWireWheel = (nodeName, wx, wz, isLeft) => {
    const grp = scene.createMeshGroup(nodeName);
    const poolTire = createPrimPool(grp, matRubberChassis, `${nodeName}_whitewall_tire`);
    const poolWire = createPrimPool(grp, matMirrorChrome, `${nodeName}_wire_spokes_gold_knockoff`);

    const dir = isLeft ? 1 : -1;
    const wHalf = 0.105; // Classic 5.20-14 skinny whitewall lowrider tire!

    // 14-Inch Whitewall Tire Profile with Crisp Ivory Whitewall Band on Outer Sidewall!
    // Segments 8..11 on outer sidewall receive colWhitewall!
    const tireProfRaw = [
      [-wHalf * 0.82, 0.188],
      [-wHalf * 0.98, 0.235],
      [-wHalf * 0.94, 0.285],
      [-wHalf * 0.72, R_TIRE],
      [-wHalf * 0.22, R_TIRE],
      [-wHalf * 0.18, R_TIRE - 0.006],
      [-wHalf * 0.12, R_TIRE],
      [wHalf * 0.12, R_TIRE],
      [wHalf * 0.18, R_TIRE - 0.006],
      [wHalf * 0.22, R_TIRE],
      [wHalf * 0.72, R_TIRE],
      [wHalf * 0.95, 0.282],
      [wHalf * 1.00, 0.256], // outer black shoulder
      [wHalf * 1.01, 0.250], // WHITEWALL OUTER EDGE
      [wHalf * 1.01, 0.206], // WHITEWALL INNER EDGE
      [wHalf * 0.96, 0.198],
      [wHalf * 0.84, 0.188],
    ];
    const tireProf = dir > 0 ? tireProfRaw : tireProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
    addLatheX(
      poolTire,
      wx,
      R_TIRE,
      wz,
      tireProf,
      48,
      (_s, rAvg, xAvg) => (dir * xAvg > wHalf * 0.97 && rAvg >= 0.203 && rAvg <= 0.253 ? colWhitewall : colTireBlack)
    );

    // Deep-Dish Reverse Chrome Rim Barrel + 24K Gold Center Hub Cone
    const rimProfRaw = [
      [-wHalf * 0.78, 0.182],
      [-wHalf * 0.78, 0.190],
      [wHalf * 0.82, 0.190],
      [wHalf * 0.90, 0.194],
      [wHalf * 0.90, 0.180],
      [wHalf * 0.42, 0.168],
      [wHalf * 0.22, 0.058],
      [wHalf * 0.62, 0.050],
      [wHalf * 0.74, 0.022],
      [wHalf * 0.74, 0.0],
    ];
    const rimProf = dir > 0 ? rimProfRaw : rimProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
    addLatheX(
      poolWire,
      wx,
      R_TIRE,
      wz,
      rimProf,
      36,
      (_s, rAvg) => (rAvg < 0.065 ? colGold24k : colChrome)
    );

    // 28 Cross-Laced Stainless & 24K-Gold Wire Spokes + 3-Ear Knockoff Gold Spinner!
    const mbWr = poolWire.get(6500);
    for (let layer = 0; layer < 2; layer++) {
      const nSpokes = 14;
      const twist = layer === 0 ? 0.34 : -0.34;
      const xHub = wx + dir * (layer === 0 ? 0.025 : 0.055);
      const xRim = wx + dir * (layer === 0 ? 0.072 : 0.042);
      for (let sp = 0; sp < nSpokes; sp++) {
        const a0 = (TAU * sp) / nSpokes;
        const a1 = a0 + twist;
        mbWr.addTube(
          [
            [xHub, R_TIRE + 0.054 * Math.sin(a0), wz + 0.054 * Math.cos(a0)],
            [xRim, R_TIRE + 0.176 * Math.sin(a1), wz + 0.176 * Math.cos(a1)],
          ],
          0.0042,
          5,
          layer === 0 ? colChrome : colGold24k,
          { groundY: 0.1 }
        );
      }
    }
    // 3-Ear Gold Knockoff Spinner Wing Nut!
    for (let ear = 0; ear < 3; ear++) {
      const ea = (TAU * ear) / 3;
      mbWr.addTube(
        [
          [wx + dir * 0.072, R_TIRE, wz],
          [wx + dir * 0.088, R_TIRE + 0.055 * Math.sin(ea), wz + 0.055 * Math.cos(ea)],
        ],
        0.009,
        6,
        colGold24k,
        { groundY: 0.2 }
      );
    }

    // Chrome Brake Drum / Rotor behind Wire Spokes
    addLatheX(poolWire, wx - dir * 0.022, R_TIRE, wz, [[-0.035, 0.04], [-0.035, 0.135], [-0.005, 0.135], [-0.005, 0.04]], 24, colCandyGold);

    nodeMap.set(
      nodeName,
      scene.addNode({
        name: nodeName,
        mesh: grp.index,
        extras: { axleCenter: [wx, R_TIRE, wz] },
      })
    );
  };

  buildLowriderWireWheel("wheel_fl", X_TRACK_HALF, Z_FRONT_AXLE, true);
  buildLowriderWireWheel("wheel_fr", -X_TRACK_HALF, Z_FRONT_AXLE, false);
  buildLowriderWireWheel("wheel_rl", X_TRACK_HALF, Z_REAR_AXLE, true);
  buildLowriderWireWheel("wheel_rr", -X_TRACK_HALF, Z_REAR_AXLE, false);

  // =========================================================================
  // 8. lights_head_tail (Quad Round Chrome-Bezel Sealed-Beam Headlamps & 6 Classic Round 1964 Impala Jet Taillights!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const poolChrome = createPrimPool(grp, matMirrorChrome, "lowrider_lamp_chrome_rings");
    const poolGlow = createPrimPool(grp, matHalogenRuby, "lowrider_quad_halogens_6_taillights");

    const mbCh = poolChrome.get(6000);
    const mbGl = poolGlow.get(8000);

    // Front Quad Round Sealed-Beam Halogen Headlamps (2 per side at X = ±0.58 & ±0.76, Y = 0.58, Z = +2.64) + Amber Bumper Park Lamps!
    for (const sx of [-1, 1]) {
      for (const lx of [0.58, 0.76]) {
        mbCh.addTube(
          Array.from({ length: 19 }, (_, k) => {
            const a = (TAU * k) / 18;
            return [sx * lx + 0.072 * Math.cos(a), 0.58 + 0.072 * Math.sin(a), 2.64];
          }),
          0.011,
          7,
          colChrome,
          { groundY: 0.5 }
        );
        mbGl.addSphere(sx * lx, 0.58, 2.63, 0.064, 0.064, 0.032, 10, 14, colHalogenWarm, {
          groundY: 0.5,
          aoStrength: 0.01,
        });
      }
      // Front bumper amber parking/turn signal lens
      mbGl.addBox(sx * 0.68, 0.30, 2.68, 0.14, 0.055, 0.03, colAmberTurn, { groundY: 0.25, aoStrength: 0.01 });
    }

    // Iconic 1964 Impala 6 Round Chrome-Ringed Jet-Cone Taillights (3 per side across Rear Cove at Z = -2.64, Y = 0.60)!
    for (const sx of [-1, 1]) {
      const txList = [0.44, 0.61, 0.78];
      for (let t = 0; t < txList.length; t++) {
        const tx = sx * txList[t];
        mbCh.addTube(
          Array.from({ length: 19 }, (_, k) => {
            const a = (TAU * k) / 18;
            return [tx + 0.062 * Math.cos(a), 0.60 + 0.062 * Math.sin(a), -2.645];
          }),
          0.010,
          7,
          colChrome,
          { groundY: 0.5 }
        );
        mbGl.addSphere(tx, 0.60, -2.65, 0.054, 0.054, 0.036, 10, 14, t === 1 ? colAmberTurn : colRubyJet, {
          groundY: 0.5,
          aoStrength: 0.01,
        });
      }
    }

    nodeMap.set("lights_head_tail", scene.addNode({ name: "lights_head_tail", mesh: grp.index }));
  }

  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  const rootName = `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      tier: entry.tier,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);

  const dimensionsM = entry.dimensionsM ?? {
    widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
    heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
    depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
  };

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
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg } : {}),
    dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...entry.requiredParts],
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0 ? { entrances: entry.entrances } : {}),
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildV72();
