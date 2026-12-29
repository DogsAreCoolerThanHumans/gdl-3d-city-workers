#!/usr/bin/env node
/**
 * Wave-8 Landmark Shard Builder: L135
 * Glorieta La Normal Estacion y Obelisco (Guadalajara, Av. de los Maestros / Linea 3)
 * Pure procedural MIT glTF 2.0 builder — zero external dependencies.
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
const SHARD_ID = "L135";
const BUILDER_NAME = "build_L135.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. de los Maestros";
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

function addPatch(pool, nu, nv, evalPos, evalCol, opts = {}) {
  const mb = pool.get((nu + 1) * (nv + 1));
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.34;
  const uvU = opts.uvScaleU ?? 1.0;
  const uvV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);
  const stride = nu + 1;

  const pts = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      pts[iv * stride + iu] = evalPos(iu / nu, v);
    }
  }

  const ids = new Int32Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const iv0 = Math.max(0, iv - 1);
    const iv1 = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iu0 = Math.max(0, iu - 1);
      const iu1 = Math.min(nu, iu + 1);
      const p = pts[iv * stride + iu];
      const pu0 = pts[iv * stride + iu0];
      const pu1 = pts[iv * stride + iu1];
      const pv0 = pts[iv0 * stride + iu];
      const pv1 = pts[iv1 * stride + iu];
      let [nx, ny, nz] = norm3(
        ...cross3(
          pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2],
          pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]
        )
      );
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const h = Math.max(0, p[1] - groundY);
      const gf = (1 - aoStr) + aoStr * (1 - Math.exp(-h / 3.6));
      const ds = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
      const col = typeof evalCol === "function" ? evalCol(u, v, p) : evalCol;
      ids[iv * stride + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvU, v * uvV,
        shadeColor(col, clamp(gf * ds, 0.25, 1.06))
      );
    }
  }

  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = ids[iv * stride + iu];
      const b = ids[iv * stride + iu + 1];
      const c = ids[(iv + 1) * stride + iu + 1];
      const d = ids[(iv + 1) * stride + iu];
      if (!flip) mb.addQuad(a, b, c, d);
      else mb.addQuad(a, d, c, b);
    }
  }
}

function addTaperedPrism(mb, cx, y0, cz, halfBot, halfTop, height, rgba, opts = {}) {
  const y1 = y0 + height;
  const b0 = [cx - halfBot, y0, cz + halfBot];
  const b1 = [cx + halfBot, y0, cz + halfBot];
  const b2 = [cx + halfBot, y0, cz - halfBot];
  const b3 = [cx - halfBot, y0, cz - halfBot];
  const t0 = [cx - halfTop, y1, cz + halfTop];
  const t1 = [cx + halfTop, y1, cz + halfTop];
  const t2 = [cx + halfTop, y1, cz - halfTop];
  const t3 = [cx - halfTop, y1, cz - halfTop];

  mb.addFlatQuad(b0, b1, t1, t0, rgba, opts); // +Z
  mb.addFlatQuad(b1, b2, t2, t1, shadeColor(rgba, 0.96), opts); // +X
  mb.addFlatQuad(b2, b3, t3, t2, rgba, opts); // -Z
  mb.addFlatQuad(b3, b0, t0, t3, shadeColor(rgba, 0.94), opts); // -X
  if (halfTop > 1e-4 && !opts.skipTop) {
    mb.addFlatQuad(t0, t1, t2, t3, shadeColor(rgba, 1.04), opts);
  }
  if (halfBot > 1e-4 && !opts.skipBottom) {
    mb.addFlatQuad(b3, b2, b1, b0, shadeColor(rgba, 0.78), opts);
  }
}

function buildL135() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L135_Glorieta_La_Normal_Estacion_Obelisco");

  // Warm Zero-Blue OLED Civic Palette from WORK_QUEUE.json
  const colStoneLight = hexToLinear("#DCD6CC");
  const colStoneMid = hexToLinear("#A69B8D");
  const colStoneDark = hexToLinear("#524D47");
  const colAsphalt = hexToLinear("#2A2826");
  const colConcrete = hexToLinear("#C5BDB1");
  const colBronze = hexToLinear("#D8914E");
  const colBronzeDeep = hexToLinear("#8F5D2D");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3F7C58");
  const colPrimavera = hexToLinear("#E6A335");
  const colWood = hexToLinear("#734A2C");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");

  // PBR Materials (Zero-Blue glazing & warm amber OLED accents)
  const matStone = scene.addMaterial("Cantera_Y_Concreto_LaNormal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matBasalt = scene.addMaterial("Recinto_Y_Asfalto_LaNormal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.85,
  });
  const matBronze = scene.addMaterial("Bronce_Obelisco_LaNormal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.28,
  });
  const matWood = scene.addMaterial("Madera_Pergolas_LaNormal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_MiTren", {
    baseColorFactor: [0.40, 0.31, 0.22, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Glorieta_LaNormal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matAmberOled = scene.addMaterial("OLED_Ambar_MiTren_L3", {
    baseColorFactor: [1.0, 0.85, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.15,
    emissiveFactor: [0.98, 0.54, 0.10],
    doubleSided: true,
  });

  // Spatial Plan: X in [-24, +24] (48m), Z in [-24, +24] (48m), Y in [0.000, 22.000m]
  // Circular glorieta banqueta island: R = 20.6m at Y = 0.16m
  // Obelisk centerpiece: centered at (0, obZ = -4.2), apex cleanly at Y = 22.000m
  // Estacion La Normal (Mi Tren L3) headhouse: X in [-9.2, +9.2], Z in [+7.6, +15.0]
  // Hollow entrance_main: localX = 0, localZ = +15.0, width = 5.4m, height = 4.4m, hollowDepth = 7.4m

  const obZ = -4.2;
  const stFacadeZ = 15.0;
  const stBackZ = 7.6;
  const stMidZ = (stFacadeZ + stBackZ) * 0.5;
  const stDepth = stFacadeZ - stBackZ;
  const stWallH = 5.65;
  const walkY = 0.16;

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (Y=0.000m roadway, circular 0.16m banqueta, ADA ramps & obelisk stepped plinth)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolRoad = createPrimPool(grp, matBasalt, "lanormal_asphalt_curbs");
    const poolStone = createPrimPool(grp, matStone, "lanormal_circular_plaza");
    const poolJade = createPrimPool(grp, matBotanical, "lanormal_reflecting_basin");
    const poolTact = createPrimPool(grp, matAmberOled, "lanormal_ada_tactile");
    const poolBronze = createPrimPool(grp, matBronze, "lanormal_plaza_drains");

    // Strict Y = 0.0000m base roadway plate (48m x 48m)
    poolRoad.get(64).addBox(0, 0.008, 0, 48.0, 0.016, 48.0, colAsphalt, { groundY: 0.0 });

    // Subtle circular roundabout asphalt lane ring texture & crosswalk zebra bars on 4 cardinal sides
    const mbSt = poolStone.get(1600);
    for (const [cx, cz, alongZ] of [[0, 22.3, true], [0, -22.3, true], [-22.3, 0, false], [22.3, 0, false]]) {
      for (let k = -2; k <= 2; k++) {
        const x = alongZ ? cx + k * 0.92 : cx;
        const z = alongZ ? cz : cz + k * 0.92;
        mbSt.addBox(x, 0.024, z, alongZ ? 0.44 : 2.5, 0.012, alongZ ? 2.5 : 0.44, colStoneLight, { groundY: 0.0 });
      }
    }

    // Circular raised 0.16m glorieta banqueta island (R = 20.6m) via high-res radial parametric patch
    const rOuter = 20.6;
    addPatch(
      poolStone,
      96,
      22,
      (u, v) => {
        const a = u * TAU;
        const r = 1.0 + v * (rOuter - 1.0);
        return [Math.cos(a) * r, walkY + 0.004 * (Math.floor(v * 11) % 2), Math.sin(a) * r];
      },
      (u, v) => {
        if (v > 0.91) return colStoneDark;
        if (v > 0.72) return (Math.floor(u * 48) + Math.floor(v * 14)) % 2 === 0 ? colConcrete : colStoneMid;
        return (Math.floor(u * 32) + Math.floor(v * 12)) % 2 === 0 ? colStoneLight : colConcrete;
      },
      { groundY: 0.0, uvScaleU: 32, uvScaleV: 14 }
    );
    // Close center (0,0) aperture cleanly with a sculpted Guadalajara compass-rose bronze & stone medallion
    poolStone.get(200).addCylinder(0, 0.016, 0, 1.12, 1.12, walkY - 0.012, 32, colStoneLight, { groundY: 0.0 });
    poolBronze.get(240).addRing(0, walkY + 0.004, 0, 0.82, 1.06, 0.022, 32, colBronze, { groundY: walkY });
    poolBronze.get(240).addCylinder(0, walkY + 0.006, 0, 0.36, 0.34, 0.024, 16, colBronzeDeep, { groundY: walkY });
    // Solid outer cylindrical skirt/beveled curb down to Y = 0.012m
    poolRoad.get(2400).addRing(0, 0.012, 0, rOuter - 0.35, rOuter + 0.14, 0.152, 72, colStoneDark, { groundY: 0.0 });
    // South +Z axial pedestrian approach landing connecting crosswalk directly to station entrance
    poolStone.get(200).addBox(0, walkY * 0.5, 19.6, 8.8, walkY, 2.6, colConcrete, { groundY: 0.0 });
    poolRoad.get(100).addBox(-4.48, walkY * 0.5, 19.6, 0.18, walkY, 2.6, colStoneDark, { groundY: 0.0 });
    poolRoad.get(100).addBox(4.48, walkY * 0.5, 19.6, 0.18, walkY, 2.6, colStoneDark, { groundY: 0.0 });

    // 4 Cardinal ADA yellow tactile wheelchair ramps (Warm Amber / Orange, Zero-Blue!)
    const mbTc = poolTact.get(2800);
    for (const [rx, rz] of [[0, 20.1], [0, -19.7], [-19.7, 0], [19.7, 0]]) {
      mbTc.addBox(rx, 0.115, rz, Math.abs(rx) > 1 ? 1.3 : 2.1, 0.09, Math.abs(rz) > 1 ? 1.3 : 2.1, colAmber, {
        groundY: 0.0,
        aoStrength: 0.05,
      });
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          const dx = Math.abs(rx) > 1 ? iz * 0.32 : ix * 0.36;
          const dz = Math.abs(rx) > 1 ? ix * 0.36 : iz * 0.32;
          mbTc.addCylinder(rx + dx, 0.158, rz + dz, 0.036, 0.024, 0.018, 6, colOrange, {
            groundY: 0.14,
            capBottom: false,
          });
        }
      }
    }

    // Concentric Obelisk Monument Plinth & Dark-Jade Reflecting Ring Channel centered at (0, obZ = -4.2)
    poolRoad.get(1200).addRing(0, walkY, obZ, 6.75, 7.25, 0.34, 48, colStoneDark, { groundY: walkY });
    poolBronze.get(1000).addRing(0, walkY + 0.33, obZ, 6.72, 7.28, 0.07, 48, colBronze, { groundY: walkY + 0.3 });
    // Warm-jade slate reflecting pool ring (zero cool-blue!)
    poolJade.get(1200).addRing(0, walkY + 0.02, obZ, 5.20, 6.76, 0.18, 48, colJade, { groundY: walkY });
    // 12 sculpted bronze fountain jet nozzles & glowing amber uplight lenses around reflecting ring
    const mbNoz = poolBronze.get(2200);
    const mbLit = poolTact.get(1200);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      const nx = Math.cos(a) * 6.0;
      const nz = obZ + Math.sin(a) * 6.0;
      mbNoz.addLathe(nx, walkY + 0.18, nz, [[0.18, 0], [0.14, 0.14], [0.06, 0.30], [0.04, 0.42]], 10, colBronze, {
        groundY: walkY + 0.18,
      });
      mbLit.addCylinder(Math.cos(a) * 6.45, walkY + 0.19, obZ + Math.sin(a) * 6.45, 0.12, 0.12, 0.04, 10, colAmber, {
        groundY: walkY + 0.18,
        aoStrength: 0.02,
      });
    }
    // 3 Stepped octagonal stone podium tiers rising from Y = 0.16m to Y = 1.48m
    mbSt.addCylinder(0, walkY, obZ, 5.25, 5.15, 0.44, 24, colStoneMid, { groundY: walkY });
    mbSt.addCylinder(0, walkY + 0.44, obZ, 4.45, 4.35, 0.44, 24, colStoneLight, { groundY: walkY + 0.4 });
    mbSt.addCylinder(0, walkY + 0.88, obZ, 3.65, 3.55, 0.44, 24, colStoneMid, { groundY: walkY + 0.8 });
    // Warm amber uplight strips tucked along podium risers
    poolTact.get(900).addRing(0, walkY + 0.42, obZ, 4.44, 4.54, 0.05, 36, colOrange, { groundY: walkY + 0.4, aoStrength: 0.02 });
    poolTact.get(900).addRing(0, walkY + 0.86, obZ, 3.64, 3.74, 0.05, 36, colAmber, { groundY: walkY + 0.8, aoStrength: 0.02 });

    // Sculpted bronze safety rail posts & catenary chains encircling outer rim of reflecting pool
    const nPosts = 16;
    const postR = 7.75;
    for (let k = 0; k < nPosts; k++) {
      const a0 = (k / nPosts) * TAU;
      const a1 = ((k + 1) / nPosts) * TAU;
      const px0 = Math.cos(a0) * postR;
      const pz0 = obZ + Math.sin(a0) * postR;
      const px1 = Math.cos(a1) * postR;
      const pz1 = obZ + Math.sin(a1) * postR;
      mbNoz.addLathe(px0, walkY, pz0, [[0.11, 0], [0.09, 0.14], [0.055, 0.72], [0.075, 0.80], [0.0, 0.86]], 8, colStoneDark, {
        groundY: walkY,
      });
      if (k !== 3 && k !== 4) { // Leave clear South vista step axis toward entrance_main!
        const pts = [];
        for (let s = 0; s <= 6; s++) {
          const t = s / 6;
          pts.push([
            px0 + (px1 - px0) * t,
            walkY + 0.72 - 0.16 * Math.sin(t * Math.PI),
            pz0 + (pz1 - pz0) * t,
          ]);
        }
        mbNoz.addTube(pts, 0.026, 6, colBronze, { groundY: walkY });
      }
    }

    // Raised curved landscaped jade planter berms on -X / +X flanks
    for (const sx of [-1, 1]) {
      const aStart = sx > 0 ? -0.35 : Math.PI - 0.35;
      addPatch(
        poolJade,
        18,
        8,
        (u, v) => {
          const a = aStart + u * 0.70 * sx;
          const r = 9.4 + v * 2.1;
          return [Math.cos(a) * r, walkY + 0.26 + 0.16 * Math.sin(v * Math.PI), Math.sin(a) * r + obZ * 0.25];
        },
        (u, v) => ((Math.floor(u * 12) + Math.floor(v * 4)) % 2 === 0 ? colJade : colFoliage),
        { groundY: walkY, uvScaleU: 8, uvScaleV: 3 }
      );
    }

    // Small flush storm-drain grates around inner ring
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + Math.PI / 8;
      poolBronze.get(80).addBox(Math.cos(a) * 19.2, walkY + 0.01, Math.sin(a) * 19.2, 0.50, 0.018, 0.50, colStoneDark, {
        yaw: a,
        groundY: walkY,
      });
    }

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main (Hollow 7.4m-deep Mi Tren L3 Atrium Vestibule at localX=0, localZ=+15.0)
  //    Opening: X in [-2.7, +2.7] (5.4m), Y in [0.16, 4.56] (4.4m), depth 7.4m (Z: 15.0 -> 7.6)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matStone, "lanormal_station_atrium_stone");
    const poolBronze = createPrimPool(grp, matBronze, "lanormal_portal_bronze");
    const poolWood = createPrimPool(grp, matWood, "lanormal_atrium_ceiling_wood");
    const poolGlass = createPrimPool(grp, matGlass, "lanormal_retracted_doors");
    const poolGlow = createPrimPool(grp, matAmberOled, "lanormal_wayfinding_oled");

    const mbS = poolStone.get(1600);
    const mbB = poolBronze.get(2200);
    const mbW = poolWood.get(1600);
    const mbGl = poolGlass.get(400);
    const mbO = poolGlow.get(1800);

    // Sculpted bronze jambs & retracted sliding glass doors parked flush at X = ±2.58m
    for (const sx of [-1, 1]) {
      mbB.addBox(sx * 2.92, walkY + 2.28, stFacadeZ + 0.08, 0.44, 4.56, 0.88, colStoneDark, { groundY: walkY });
      mbB.addBox(sx * 2.68, walkY + 2.28, stFacadeZ + 0.44, 0.14, 4.56, 0.18, colBronze, { groundY: walkY });
      mbGl.addBox(sx * 2.58, walkY + 2.08, stFacadeZ - 1.12, 0.06, 4.10, 2.05, colAmber, { groundY: walkY });
      mbB.addBox(sx * 2.58, walkY + 2.08, stFacadeZ - 2.16, 0.08, 4.14, 0.08, colBronze, { groundY: walkY });
    }

    // Sweeping cantilevered modernist marquee canopy strictly ABOVE Y = 4.60m!
    mbB.addBox(0, 4.86, stFacadeZ + 1.35, 8.2, 0.34, 2.85, colStoneDark, { groundY: 4.6 });
    mbB.addBox(0, 5.08, stFacadeZ + 1.42, 8.4, 0.14, 3.00, colBronze, { groundY: 4.9 });
    // Illuminated warm-amber Mi Tren L3 fascia bar facing Av. de los Maestros
    mbO.addBox(0, 4.88, stFacadeZ + 2.80, 7.6, 0.22, 0.06, colOrange, { groundY: 4.6, aoStrength: 0.02 });
    mbO.addBox(0, 4.68, stFacadeZ + 1.35, 5.2, 0.04, 0.22, colAmber, { groundY: 4.6, aoStrength: 0.02 });

    // Walkable 7.4m-deep Atrium Floor (X: -8.6..+8.6, Z: 7.6..15.0)
    addPatch(
      poolStone,
      18,
      12,
      (u, v) => [-8.6 + u * 17.2, walkY + 0.014, stFacadeZ - v * stDepth],
      (u, v) => {
        const centralLane = Math.abs(u - 0.5) < 0.16;
        if (centralLane) return colStoneLight;
        return (Math.floor(u * 12) + Math.floor(v * 6)) % 2 === 0 ? colConcrete : colStoneMid;
      },
      { groundY: walkY, uvScaleU: 8, uvScaleV: 4 }
    );
    // Warm-amber tactile guide lanes leading straight from entrance to obelisk rear arch
    for (const sx of [-1, 1]) {
      mbO.addBox(sx * 1.15, walkY + 0.019, stMidZ, 0.22, 0.012, stDepth - 0.4, colAmber, { groundY: walkY, aoStrength: 0.03 });
    }

    // Slatted acoustic wood atrium ceiling ribs (Y = 5.0..5.3m)
    for (let z = stBackZ + 0.4; z <= stFacadeZ - 0.4; z += 0.65) {
      mbW.addBox(0, 5.18, z, 17.0, 0.18, 0.22, colWood, { groundY: 4.8 });
    }

    // Interior side partition pilasters (keeping atrium bright & open to side glass walls)
    for (const sx of [-1, 1]) {
      mbS.addBox(sx * 8.55, walkY + 2.55, stMidZ, 0.45, 5.10, stDepth, colStoneLight, { groundY: walkY });
      // Mi Tren Fare-Gate Turnstile Banks flanking X = ±4.2..±6.8 (leaving central 5.4m walkway WIDE open!)
      for (let t = 0; t < 4; t++) {
        const tx = sx * (4.15 + t * 0.85);
        mbB.addBox(tx, walkY + 0.56, stMidZ + 0.6, 0.22, 1.04, 1.48, colStoneDark, { groundY: walkY });
        mbB.addBox(tx, walkY + 1.09, stMidZ + 0.6, 0.24, 0.06, 1.50, colBronze, { groundY: walkY + 1.0 });
        mbO.addBox(tx, walkY + 0.94, stMidZ + 1.35, 0.14, 0.14, 0.03, t % 2 === 0 ? colOrange : colAmber, {
          groundY: walkY + 0.8,
          aoStrength: 0.02,
        });
      }
      // Curved indoor bench
      mbW.addBox(sx * 7.5, walkY + 0.42, stMidZ - 1.2, 0.56, 0.10, 2.8, colWood, { groundY: walkY });
      mbB.addBox(sx * 7.5, walkY + 0.22, stMidZ - 2.2, 0.48, 0.36, 0.12, colStoneDark, { groundY: walkY });
      mbB.addBox(sx * 7.5, walkY + 0.22, stMidZ - 0.2, 0.48, 0.36, 0.12, colStoneDark, { groundY: walkY });
    }
    // Ticket Kiosk Totem on West side (X = -6.9, Z = +13.0)
    mbB.addBox(-6.9, walkY + 1.05, 13.0, 0.86, 2.02, 0.56, colStoneDark, { groundY: walkY });
    mbO.addBox(-6.9, walkY + 1.35, 13.30, 0.58, 0.72, 0.04, colAmber, { groundY: walkY + 1.0, aoStrength: 0.02 });

    // Overhead concentric OLED warm-amber halo fixtures inside atrium
    for (const cz of [9.6, 12.6]) {
      mbB.addCylinder(0, 4.45, cz, 0.03, 0.03, 0.75, 8, colBronze, { groundY: 4.4 });
      mbO.addRing(0, 4.38, cz, 0.88, 1.04, 0.08, 22, colAmber, { groundY: 4.3, aoStrength: 0.02 });
      mbB.addRing(0, 4.34, cz, 0.84, 1.08, 0.05, 22, colStoneDark, { groundY: 4.3 });
    }

    // Rear open archway frame looking straight out toward Obelisco de La Normal (Z = +7.6)
    mbB.addBox(-3.1, walkY + 2.28, stBackZ, 0.52, 4.56, 0.58, colStoneDark, { groundY: walkY });
    mbB.addBox(3.1, walkY + 2.28, stBackZ, 0.52, 4.56, 0.58, colStoneDark, { groundY: walkY });
    mbB.addBox(0, 4.86, stBackZ, 6.72, 0.56, 0.62, colStoneDark, { groundY: 4.6 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Primary_Architectural_Volume (Obelisk Monument Shaft + Station Shell + Rear Exedra Wall)
  //    Front station wall STRICTLY split around entrance_main (X in [-2.7, +2.7], Y <= 4.56)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolStone = createPrimPool(grp, matStone, "lanormal_obelisk_and_station_core");
    const poolDark = createPrimPool(grp, matBasalt, "lanormal_pedestal_base");

    const mbS = poolStone.get(2200);
    const mbD = poolDark.get(800);

    // --- Hero Obelisk Pedestal & Soaring Faceted Shaft at (0, obZ = -4.2) ---
    // Monumental tapered Art-Deco pedestal (Y: 1.48 -> 5.85m)
    addTaperedPrism(mbD, 0, 1.48, obZ, 2.02, 1.88, 1.05, colStoneDark, { groundY: 1.4 });
    addTaperedPrism(mbS, 0, 2.53, obZ, 1.76, 1.54, 3.12, colStoneLight, { groundY: 2.5 });
    addTaperedPrism(mbD, 0, 5.65, obZ, 1.66, 1.42, 0.42, colStoneDark, { groundY: 5.5 });

    // Tall sculpted tapered Obelisk shaft (Y: 6.07 -> 19.65m, 3 stacked subtly stepped Art-Deco tiers!)
    addTaperedPrism(mbS, 0, 6.07, obZ, 1.24, 1.04, 4.80, colStoneLight, { groundY: 6.0 });
    addTaperedPrism(mbS, 0, 10.87, obZ, 0.99, 0.80, 4.80, colStoneLight, { groundY: 10.8 });
    addTaperedPrism(mbS, 0, 15.67, obZ, 0.77, 0.58, 3.98, colStoneLight, { groundY: 15.6 });

    // --- Estacion La Normal Headhouse Solid Corner Cores (front split around entrance_main!) ---
    const wingW = 9.2 - 2.7; // 6.5m per flanking front wing
    // Solid outer corner structural masonry piers flanking the front glass curtain walls
    mbS.addBox(-9.05, walkY + stWallH * 0.5, stFacadeZ, 1.2, stWallH, 1.2, colStoneLight, { groundY: walkY });
    mbS.addBox(9.05, walkY + stWallH * 0.5, stFacadeZ, 1.2, stWallH, 1.2, colStoneLight, { groundY: walkY });
    // Low front knee walls under side glass bays ONLY (strictly outside X in [-2.7, +2.7]!)
    mbD.addBox(-2.7 - wingW * 0.5, walkY + 0.34, stFacadeZ, wingW, 0.68, 0.48, colStoneDark, { groundY: walkY });
    mbD.addBox(2.7 + wingW * 0.5, walkY + 0.34, stFacadeZ, wingW, 0.68, 0.48, colStoneDark, { groundY: walkY });
    // Upper transom lintel wall strictly above Y = 4.56m
    mbS.addBox(0, (4.56 + walkY + stWallH) * 0.5, stFacadeZ - 0.12, 5.5, walkY + stWallH - 4.56, 0.62, colStoneLight, {
      groundY: 4.5,
    });
    // Rear flanking low knee walls & structural corners (Z = +7.6)
    mbS.addBox(-9.05, walkY + stWallH * 0.5, stBackZ, 1.2, stWallH, 1.2, colStoneLight, { groundY: walkY });
    mbS.addBox(9.05, walkY + stWallH * 0.5, stBackZ, 1.2, stWallH, 1.2, colStoneLight, { groundY: walkY });
    mbD.addBox(-2.7 - wingW * 0.5, walkY + 0.34, stBackZ, wingW, 0.68, 0.48, colStoneDark, { groundY: walkY });
    mbD.addBox(2.7 + wingW * 0.5, walkY + 0.34, stBackZ, wingW, 0.68, 0.48, colStoneDark, { groundY: walkY });

    // Curved Rear Memorial Exedra Wall on -Z quadrant framing the Obelisco from behind
    const nSeg = 14;
    const exR = 14.6;
    for (let i = 0; i < nSeg; i++) {
      const a0 = -Math.PI * 0.80 + (i / nSeg) * (Math.PI * 0.60);
      const a1 = -Math.PI * 0.80 + ((i + 1) / nSeg) * (Math.PI * 0.60);
      const am = (a0 + a1) * 0.5;
      const segLen = exR * (a1 - a0) + 0.08;
      const wx = Math.cos(am) * exR;
      const wz = Math.sin(am) * exR;
      mbS.addBox(wx, walkY + 2.05, wz, segLen, 4.10, 0.90, colStoneLight, {
        yaw: -am + Math.PI * 0.5,
        groundY: walkY,
      });
      mbD.addBox(wx, walkY + 0.42, wz, segLen + 0.04, 0.84, 1.04, colStoneDark, {
        yaw: -am + Math.PI * 0.5,
        groundY: walkY,
      });
    }

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Sculpted_Facade_Or_Colonade (Obelisk Buttresses & Flutes, Station V-Piers, Flanking Curved Pergolas & Exedra Arches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolStone = createPrimPool(grp, matStone, "lanormal_piers_colonades");
    const poolBronze = createPrimPool(grp, matBronze, "lanormal_obelisk_bronze_ribs");

    const mbS = poolStone.get(4000);
    const mbB = poolBronze.get(3200);

    // 4 Radial Cantilevered Stone Prow Buttresses anchoring the Obelisk Pedestal
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI * 0.25;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      for (let tier = 0; tier < 3; tier++) {
        const dist = 2.05 + (2 - tier) * 0.36;
        const h = 1.4 + tier * 1.15;
        mbS.addBox(ca * dist, 1.48 + h * 0.5, obZ + sa * dist, 0.68, h, 0.92, colStoneMid, {
          yaw: -a + Math.PI * 0.5,
          groundY: 1.4,
        });
      }
      // Sculpted bronze vertical accent spine rising cleanly up all 4 chamfers of the Obelisk shaft!
      mbB.addTube(
        [
          [ca * 1.66, 6.07, obZ + sa * 1.66],
          [ca * 1.38, 10.87, obZ + sa * 1.38],
          [ca * 1.08, 15.67, obZ + sa * 1.08],
          [ca * 0.80, 19.65, obZ + sa * 0.80],
        ],
        0.095,
        8,
        colBronze,
        { groundY: 6.0 }
      );
    }

    // Center fluted bronze vertical fins on each of the 4 Obelisk faces
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const tx = -sa;
      const tz = ca;
      for (const off of [-0.28, 0.0, 0.28]) {
        mbB.addTube(
          [
            [ca * 1.25 + tx * off, 6.20, obZ + sa * 1.25 + tz * off],
            [ca * 0.99 + tx * (off * 0.8), 10.87, obZ + sa * 0.99 + tz * (off * 0.8)],
            [ca * 0.77 + tx * (off * 0.6), 15.67, obZ + sa * 0.77 + tz * (off * 0.6)],
            [ca * 0.59 + tx * (off * 0.45), 19.55, obZ + sa * 0.59 + tz * (off * 0.45)],
          ],
          0.055,
          6,
          colBronzeDeep,
          { groundY: 6.0 }
        );
      }
    }

    // Sculpted Modernist V-Piers & Louver Colonnade wrapping Estacion La Normal Headhouse
    for (const sx of [-1, 1]) {
      for (const px of [3.8, 6.6]) {
        mbS.addBox(sx * px, walkY + 2.85, stFacadeZ + 0.42, 0.46, 5.7, 0.62, colStoneLight, { groundY: walkY });
        mbB.addBox(sx * px, walkY + 2.85, stFacadeZ + 0.76, 0.14, 5.7, 0.12, colBronze, { groundY: walkY });
        mbS.addBox(sx * px, walkY + 2.85, stBackZ - 0.42, 0.46, 5.7, 0.62, colStoneLight, { groundY: walkY });
      }
      // Sculpted diagonal roof-support struts flanking side walls
      for (const pz of [9.0, 11.3, 13.6]) {
        mbB.addTube([[sx * 9.55, walkY, pz], [sx * 10.15, 6.0, pz]], 0.14, 8, colStoneDark, { groundY: walkY });
      }
    }

    // Twin Curved Flanking Transit Pergola Colonnades on -X and +X Glorieta quadrants
    for (const sx of [-1, 1]) {
      const nPiers = 6;
      const rIn = 12.6;
      const rOut = 15.6;
      for (let i = 0; i < nPiers; i++) {
        const t = i / (nPiers - 1);
        const ang = (sx > 0 ? -0.30 : Math.PI - 0.30) + t * 0.60 * sx;
        const pxIn = Math.cos(ang) * rIn;
        const pzIn = Math.sin(ang) * rIn;
        const pxOut = Math.cos(ang) * rOut;
        const pzOut = Math.sin(ang) * rOut;
        mbS.addCylinder(pxIn, walkY, pzIn, 0.24, 0.22, 3.65, 12, colStoneLight, { groundY: walkY });
        mbS.addCylinder(pxOut, walkY, pzOut, 0.24, 0.22, 3.95, 12, colStoneMid, { groundY: walkY });
        mbB.addBox(pxIn, walkY + 0.18, pzIn, 0.62, 0.36, 0.62, colStoneDark, { groundY: walkY });
        mbB.addBox(pxOut, walkY + 0.18, pzOut, 0.62, 0.36, 0.62, colStoneDark, { groundY: walkY });
        // Sloped cantilever bronze beam linking inner & outer piers
        mbB.addTube([[pxIn, 3.80, pzIn], [pxOut, 4.10, pzOut]], 0.11, 6, colBronzeDeep, { groundY: 3.7 });
      }
    }

    // Rear Curved Memorial Exedra engaged colonnade piers & sculpted arches
    for (let i = 0; i < 7; i++) {
      const a0 = -Math.PI * 0.80 + (i / 7) * (Math.PI * 0.60);
      const a1 = -Math.PI * 0.80 + ((i + 1) / 7) * (Math.PI * 0.60);
      const am = (a0 + a1) * 0.5;
      const span = 14.0 * (a1 - a0);
      mbS.addArch(Math.cos(am) * 14.0, walkY, Math.sin(am) * 14.0, span, 4.05, 0.56, 0.34, 12, colStoneLight, {
        yaw: -am + Math.PI * 0.5,
        keystone: true,
        groundY: walkY,
      });
    }
    for (let i = 0; i <= 7; i++) {
      const a = -Math.PI * 0.80 + (i / 7) * (Math.PI * 0.60);
      const px = Math.cos(a) * 13.75;
      const pz = Math.sin(a) * 13.75;
      mbS.addCylinder(px, walkY, pz, 0.32, 0.28, 3.85, 16, colStoneLight, {
        flutes: 10,
        fluteDepth: 0.06,
        groundY: walkY,
      });
      mbB.addBox(px, walkY + 3.92, pz, 0.78, 0.24, 0.78, colBronze, { yaw: -a, groundY: 3.8 });
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames (Station curtain walls, louvers, bronze pedestal relief tablets)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolGlass = createPrimPool(grp, matGlass, "lanormal_station_glazing");
    const poolBronze = createPrimPool(grp, matBronze, "lanormal_curtainwall_mullions");
    const poolGlow = createPrimPool(grp, matAmberOled, "lanormal_relief_accents");

    const mbGl = poolGlass.get(1600);
    const mbB = poolBronze.get(2800);
    const mbO = poolGlow.get(800);

    // Front (+Z) & Rear (-Z) Station Flanking Curtain-Wall Glazing (strictly outside entrance_main!)
    for (const sx of [-1, 1]) {
      const cx = sx * 5.95;
      for (const fz of [stFacadeZ - 0.14, stBackZ + 0.14]) {
        mbGl.addBox(cx, walkY + 2.86, fz, 5.4, 4.35, 0.08, colAmber, { groundY: walkY + 0.6 });
        for (let m = -2; m <= 2; m++) {
          mbB.addBox(cx + m * 1.15, walkY + 2.86, fz + (fz > 10 ? 0.06 : -0.06), 0.08, 4.38, 0.16, colStoneDark, {
            groundY: walkY + 0.6,
          });
        }
        mbB.addBox(cx, walkY + 3.45, fz + (fz > 10 ? 0.06 : -0.06), 5.48, 0.08, 0.16, colBronze, { groundY: walkY + 3.0 });
      }
      // Side glazing panels on Estacion flanks
      for (let z = stBackZ + 0.8; z <= stFacadeZ - 0.8; z += 1.65) {
        mbB.addBox(sx * 9.02, walkY + 2.85, z, 0.14, 4.9, 0.08, colBronze, { groundY: walkY + 0.5 });
      }
    }

    // 4 Framed Bronze Bas-Relief Commemorative Tablets on Obelisk Pedestal Faces
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const yaw = Math.atan2(ca, sa);
      mbB.addBox(ca * 1.68, 4.08, obZ + sa * 1.68, 1.48, 1.92, 0.14, colBronzeDeep, { yaw, groundY: 3.0 });
      mbB.addBox(ca * 1.75, 4.08, obZ + sa * 1.75, 1.18, 1.56, 0.08, colBronze, { yaw, groundY: 3.0 });
      mbO.addBox(ca * 1.78, 3.08, obZ + sa * 1.78, 1.32, 0.08, 0.06, colOrange, { yaw, groundY: 3.0, aoStrength: 0.02 });
    }

    // Memorial bronze plaque inlays inside curved rear Exedra niches
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.76 + (i / 6) * (Math.PI * 0.52);
      const wx = Math.cos(a) * 14.08;
      const wz = Math.sin(a) * 14.08;
      mbB.addBox(wx, walkY + 2.15, wz, 1.18, 1.55, 0.10, colBronze, { yaw: -a + Math.PI * 0.5, groundY: walkY + 1.2 });
    }

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim (Stepped Art-Deco Cornices, Station Fascia & Warm OLED Night Accents)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolStone = createPrimPool(grp, matStone, "lanormal_cornices_caps");
    const poolBronze = createPrimPool(grp, matBronze, "lanormal_fascia_trim");
    const poolGlow = createPrimPool(grp, matAmberOled, "lanormal_night_oled_strips");

    const mbS = poolStone.get(1600);
    const mbB = poolBronze.get(1600);
    const mbO = poolGlow.get(1600);

    // Stepped Art-Deco cornice collars wrapping Obelisk pedestal & tier transitions
    mbS.addCorniceProfile(0, 5.56, obZ, 0, 0.36, null, colStoneLight, { wrapRect: [3.26, 3.26], height: 0.38, groundY: 5.5 });
    mbB.addBox(0, 10.87, obZ, 2.12, 0.24, 2.12, colBronze, { groundY: 10.7 });
    mbB.addBox(0, 15.67, obZ, 1.66, 0.22, 1.66, colBronze, { groundY: 15.5 });
    mbB.addBox(0, 19.62, obZ, 1.28, 0.24, 1.28, colBronze, { groundY: 19.5 });

    // Glowing warm-amber OLED night-lighting spine strips ascending all 4 obelisk faces!
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      mbO.addTube(
        [
          [ca * 1.29, 6.25, obZ + sa * 1.29],
          [ca * 1.03, 10.87, obZ + sa * 1.03],
          [ca * 0.80, 15.67, obZ + sa * 0.80],
          [ca * 0.61, 19.55, obZ + sa * 0.61],
        ],
        0.042,
        6,
        colOrange,
        { groundY: 6.0, aoStrength: 0.02 }
      );
    }

    // Station roof wrap cornice fascia & warm-amber OLED perimeter trim (strictly above Y = 5.5m!)
    mbB.addCorniceProfile(0, 5.65, stMidZ, 0, 0.42, null, colBronze, {
      wrapRect: [19.4, 8.8],
      height: 0.38,
      groundY: 5.5,
    });
    mbO.addBox(0, 5.98, stFacadeZ + 0.90, 19.8, 0.08, 0.08, colAmber, { groundY: 5.8, aoStrength: 0.02 });
    mbO.addBox(0, 5.98, stBackZ - 0.90, 19.8, 0.08, 0.08, colAmber, { groundY: 5.8, aoStrength: 0.02 });

    // Curved Rear Memorial Exedra stepped stone cornice cap + warm uplight strip
    const nSeg = 14;
    for (let i = 0; i < nSeg; i++) {
      const a0 = -Math.PI * 0.80 + (i / nSeg) * (Math.PI * 0.60);
      const a1 = -Math.PI * 0.80 + ((i + 1) / nSeg) * (Math.PI * 0.60);
      const am = (a0 + a1) * 0.5;
      const segLen = 14.6 * (a1 - a0) + 0.14;
      const wx = Math.cos(am) * 14.6;
      const wz = Math.sin(am) * 14.6;
      mbS.addBox(wx, walkY + 4.24, wz, segLen, 0.28, 1.24, colStoneLight, { yaw: -am + Math.PI * 0.5, groundY: 4.1 });
      mbO.addBox(Math.cos(am) * 14.08, walkY + 4.06, Math.sin(am) * 14.08, segLen * 0.9, 0.06, 0.06, colAmber, {
        yaw: -am + Math.PI * 0.5,
        groundY: 4.0,
        aoStrength: 0.02,
      });
    }

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail (Obelisk Pyramidion Spire to Y=22.000m, Curved Station Wave Roof & Pergola Slats)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolStone = createPrimPool(grp, matStone, "lanormal_station_wave_roof");
    const poolBronze = createPrimPool(grp, matBronze, "lanormal_pyramidion_solar");
    const poolWood = createPrimPool(grp, matWood, "lanormal_pergola_slats");
    const poolGlass = createPrimPool(grp, matGlass, "lanormal_roof_skylights");
    const poolGlow = createPrimPool(grp, matAmberOled, "lanormal_apex_beacon");

    // --- Hero Obelisk Stepped Bronze Pyramidion & Finial Spire (Y: 19.65 -> EXACTLY 22.000m!) ---
    const mbB = poolBronze.get(1600);
    addTaperedPrism(mbB, 0, 19.65, obZ, 0.62, 0.44, 0.55, colBronze, { groundY: 19.6 });
    mbB.addLathe(0, 20.20, obZ, [[0.56, 0], [0.28, 0.85], [0.09, 1.35], [0.0, 1.50]], 4, colBronzeDeep, {
      phase: Math.PI * 0.25,
      groundY: 20.2,
    });
    // Glowing amber apex beacon orb & vertical bronze lightning needle ending at Y = 22.000m!
    poolGlow.get(400).addSphere(0, 21.62, obZ, 0.14, 0.14, 0.14, 8, 10, colAmber, { groundY: 21.5, aoStrength: 0.02 });
    mbB.addCylinder(0, 21.74, obZ, 0.045, 0.022, 0.26, 8, colBronze, { groundY: 21.7 });

    // --- Dramatic Aerodynamic Curved Wave Roof on Estacion La Normal Headhouse ---
    addPatch(
      poolStone,
      64,
      24,
      (u, v) => {
        const x = -10.8 + u * 21.6;
        const z = (stBackZ - 1.1) + v * (stDepth + 2.2);
        const arch = 1.18 * Math.sin(u * Math.PI);
        const wingSweep = 0.42 * Math.sin(v * Math.PI);
        return [x, 6.02 + arch + wingSweep, z];
      },
      (u, v) => (Math.floor(u * 24) % 2 === 0 ? colStoneLight : colConcrete),
      { groundY: 6.0, uvScaleU: 16, uvScaleV: 8 }
    );
    // Soffit underside slab to close roof thickness visually
    addPatch(
      poolStone,
      48,
      16,
      (u, v) => {
        const x = -10.6 + u * 21.2;
        const z = (stBackZ - 0.9) + v * (stDepth + 1.8);
        return [x, 5.76 + 1.12 * Math.sin(u * Math.PI) + 0.36 * Math.sin(v * Math.PI), z];
      },
      colStoneMid,
      { groundY: 5.7, flip: true, uvScaleU: 14, uvScaleV: 6 }
    );
    // Sculptural bronze roof ribs & raised central skylight lantern glazing
    for (let rx = -9.6; rx <= 9.61; rx += 1.6) {
      const u = (rx + 10.8) / 21.6;
      const ry = 6.06 + 1.18 * Math.sin(u * Math.PI);
      mbB.addBox(rx, ry + 0.16, stMidZ, 0.14, 0.26, stDepth + 2.1, colStoneDark, { groundY: 6.0 });
    }
    poolGlass.get(400).addBox(0, 7.62, stMidZ, 8.8, 0.26, 2.4, colAmber, { groundY: 7.4 });
    mbB.addBox(0, 7.78, stMidZ, 9.0, 0.08, 2.55, colBronze, { groundY: 7.5 });
    // Subtle rooftop bronze solar PV slats on flanking roof slopes
    for (const sx of [-1, 1]) {
      for (let pv = 0; pv < 4; pv++) {
        mbB.addBox(sx * 6.8, 7.12 + pv * 0.02, stMidZ - 2.3 + pv * 0.8, 3.8, 0.10, 0.62, colStoneDark, { groundY: 7.0 });
      }
    }

    // Twin Curved Flanking Transit Pergola Shade Slats (radial wood & bronze louvers)
    const mbW = poolWood.get(4800);
    for (const sx of [-1, 1]) {
      const nSlats = 28;
      for (let i = 0; i < nSlats; i++) {
        const t = i / (nSlats - 1);
        const ang = (sx > 0 ? -0.30 : Math.PI - 0.30) + t * 0.60 * sx;
        const rMid = 14.1;
        mbW.addBox(Math.cos(ang) * rMid, 4.08, Math.sin(ang) * rMid, 3.55, 0.12, 0.18, colWood, {
          yaw: -ang,
          groundY: 4.0,
        });
      }
      // Curved bronze tie purlins spanning across slats
      const ptsIn = [];
      const ptsOut = [];
      for (let i = 0; i <= 18; i++) {
        const ang = (sx > 0 ? -0.30 : Math.PI - 0.30) + (i / 18) * 0.60 * sx;
        ptsIn.push([Math.cos(ang) * 12.6, 3.92, Math.sin(ang) * 12.6]);
        ptsOut.push([Math.cos(ang) * 15.6, 4.20, Math.sin(ang) * 15.6]);
      }
      mbB.addTube(ptsIn, 0.095, 8, colBronze, { groundY: 3.8 });
      mbB.addTube(ptsOut, 0.095, 8, colBronze, { groundY: 4.1 });
    }

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps (12 Off-Asphalt Tree Pits, Modernist Twin-Arm Lamps, Bollards, Benches & Bike Hoops)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolStone = createPrimPool(grp, matStone, "lanormal_tree_pits_benches");
    const poolBronze = createPrimPool(grp, matBronze, "lanormal_lamps_bollards_bikes");
    const poolGlow = createPrimPool(grp, matAmberOled, "lanormal_lamp_heads");
    const poolTree = createPrimPool(grp, matBotanical, "lanormal_glorieta_trees");

    const mbS = poolStone.get(2200);
    const mbB = poolBronze.get(3600);
    const mbO = poolGlow.get(1600);

    // Circular ring of cast-bronze anti-ram bollards around roundabout curb (R = 19.6m, clear of 4 cardinal crosswalks!)
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * TAU;
      const bx = Math.cos(a) * 19.7;
      const bz = Math.sin(a) * 19.7;
      if (Math.abs(bx) < 3.6 || Math.abs(bz) < 2.2) continue;
      mbB.addLathe(bx, walkY, bz, [[0.13, 0], [0.11, 0.14], [0.085, 0.72], [0.10, 0.82], [0.0, 0.88]], 10, colStoneDark, {
        groundY: walkY,
      });
    }

    // 10 Guadalajara Modernist Twin-Arm Streetlamps ringing the plaza (R = 16.4m, clear of +Z entrance!)
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU + 0.31;
      const lx = Math.cos(a) * 16.6;
      const lz = Math.sin(a) * 16.6;
      if (lz > 13.5 && Math.abs(lx) < 6.0) continue;
      mbB.addLathe(lx, walkY, lz, [[0.22, 0], [0.19, 0.32], [0.11, 0.72], [0.08, 4.6]], 10, colStoneDark, { groundY: walkY });
      const tx = -Math.sin(a);
      const tz = Math.cos(a);
      mbB.addTube([[lx - tx * 0.78, 4.78, lz - tz * 0.78], [lx, 4.55, lz], [lx + tx * 0.78, 4.78, lz + tz * 0.78]], 0.04, 6, colBronze, {
        groundY: 4.5,
      });
      for (const s of [-1, 1]) {
        mbO.addSphere(lx + s * tx * 0.78, 4.92, lz + s * tz * 0.78, 0.18, 0.10, 0.18, 6, 8, colAmber, {
          groundY: 4.8,
          aoStrength: 0.02,
        });
      }
    }

    // Curved concrete & wood benches inside the plaza ring
    for (const [ang, rad] of [[0.18, 10.6], [-0.18, 10.6], [Math.PI - 0.18, 10.6], [Math.PI + 0.18, 10.6], [-Math.PI * 0.5, 11.4]]) {
      const bx = Math.cos(ang) * rad;
      const bz = Math.sin(ang) * rad;
      mbS.addBox(bx, walkY + 0.28, bz, 2.2, 0.42, 0.62, colStoneMid, { yaw: -ang + Math.PI * 0.5, groundY: walkY });
      mbB.addBox(bx, walkY + 0.51, bz, 2.28, 0.08, 0.68, colWood, { yaw: -ang + Math.PI * 0.5, groundY: walkY + 0.4 });
    }

    // Mi Tren Transit Bike-Rack Hoops flanking station headhouse (+X and -X)
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const bx = sx * 12.2;
        const bz = 9.2 + i * 1.1;
        mbB.addTube([[bx - 0.32, walkY, bz], [bx - 0.32, walkY + 0.78, bz], [bx + 0.32, walkY + 0.78, bz], [bx + 0.32, walkY, bz]], 0.03, 6, colBronze, {
          groundY: walkY,
        });
      }
    }

    // 2 Civic Wayfinding Totems framing the +Z Av. de los Maestros approach
    for (const sx of [-1, 1]) {
      mbB.addBox(sx * 5.2, walkY + 1.35, 17.6, 0.72, 2.70, 0.24, colStoneDark, { groundY: walkY });
      mbO.addBox(sx * 5.2, walkY + 2.05, 17.74, 0.54, 0.90, 0.04, colOrange, { groundY: walkY + 1.6, aoStrength: 0.02 });
    }

    // 10 Off-Asphalt Tree Pits (R = 17.4m, strictly clear of +Z entrance corridor & cardinal crosswalks)
    const treeAngs = [0.60, 0.96, 1.98, 2.34, 2.72, 3.56, 3.94, 4.32, 5.10, 5.52];
    for (let i = 0; i < treeAngs.length; i++) {
      const a = treeAngs[i];
      const tx = Math.cos(a) * 17.4;
      const tz = Math.sin(a) * 17.4;
      if (tz > 13.0 && Math.abs(tx) < 8.5) continue;
      mbS.addRing(tx, walkY, tz, 0.85, 1.18, 0.28, 16, colStoneMid, { groundY: walkY });
      const fCol = i % 3 === 0 ? colPrimavera : colFoliage;
      poolTree.get(6000).addTreeCluster(tx, walkY, tz, 2, 0.55, 6.8 + (i % 3) * 0.7, colWood, fCol, {
        seed: 1350 + i * 37,
        trunkSegs: 8,
        canopyLatSegs: 8,
        canopyLonSegs: 10,
        groundY: walkY,
      });
    }

    // Lush sculpted jade shrubs & agave rosettes atop the curved flanking planter berms
    for (const sx of [-1, 1]) {
      const aStart = sx > 0 ? -0.32 : Math.PI - 0.32;
      for (let i = 0; i < 6; i++) {
        const a = aStart + (i / 5) * 0.64 * sx;
        const r = 10.45 + (i % 2 === 0 ? -0.35 : 0.35);
        const gx = Math.cos(a) * r;
        const gz = Math.sin(a) * r + obZ * 0.25;
        poolTree.get(600).addSphere(gx, walkY + 0.62, gz, 0.72, 0.42, 0.72, 8, 10, i % 2 === 0 ? colJade : colFoliage, {
          groundY: walkY + 0.3,
        });
      }
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // Build hierarchical root with every NON-root required part + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = [...nonRootParts, "entrance_main"];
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
  const streetFrontAzimuthDeg = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0;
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
    yawDeg: entry.yawDeg ?? streetFrontAzimuthDeg,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: stFacadeZ,
        widthM: 5.4,
        heightM: 4.4,
        hollowDepthM: stDepth,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL135();
