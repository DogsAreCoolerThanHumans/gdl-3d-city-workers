#!/usr/bin/env node
/**
 * Wave-8 Landmark Shard Builder: L132
 * Zoologico Guadalajara Acceso Principal Barranca (Huentitan, Guadalajara)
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
const SHARD_ID = "L132";
const BUILDER_NAME = "build_L132.mjs";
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
  const aoStr = opts.aoStrength ?? 0.36;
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.5));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.26, 1.06));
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

function buildL132() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L132_Zoologico_Guadalajara_Acceso_Barranca");

  // Strictly Zero-Blue Zoologico Guadalajara / Barranca de Huentitan PBR Materials
  const matCanteraPlaza = scene.addMaterial("Cantera_Y_Adoquin_Zoologico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.80,
  });
  const matBarrancaRock = scene.addMaterial("Roca_Basaltica_Barranca_Huentitan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.86,
    doubleSided: true,
  });
  const matTerracottaStucco = scene.addMaterial("Muros_Terracota_Y_Ocre_Acceso", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matTimberThatch = scene.addMaterial("Madera_Parota_Y_Palapa_Safari", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.64,
    doubleSided: true,
  });
  const matSkyZooSteel = scene.addMaterial("Acero_SkyZoo_Y_Torniquetes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.28,
  });
  const matWarmGlass = scene.addMaterial("Taquillas_Y_Mirador_Ambar", {
    baseColorFactor: [0.40, 0.33, 0.24, 1],
    metallicFactor: 0.20,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Palmas_Y_Selva_Barranca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matAmberGlow = scene.addMaterial("Antorchas_Y_Letrero_OLED_Ambar", {
    baseColorFactor: [1.0, 0.88, 0.54, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.97, 0.58, 0.14],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json (#E6C79C, #C8643C, #9E3B2B, #4B3E35, #2D6A4F, #FFB74D)
  const colSandCantera = hexToLinear("#E6C79C");
  const colTerra = hexToLinear("#C8643C");
  const colBarrancaRed = hexToLinear("#9E3B2B");
  const colRockWood = hexToLinear("#4B3E35");
  const colJungleJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colRoadDark = hexToLinear("#302925");
  const colFoliageLight = hexToLinear("#478056");
  const colPrimavera = hexToLinear("#F0AD38");
  const colIvory = hexToLinear("#F4EBDC");
  const colOrange = hexToLinear("#FF6B00");

  // Exact Target Envelope: widthX = 54.0 m (-27..+27), heightY = 18.0 m (0..18.0), depthZ = 44.0 m (-22..+22)
  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (54x44m Grounded Y=0.0000m Forecourt, 0.16m Curbs, ADA Ramps, Stepped Esplanade & Sun Compass)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolBase = createPrimPool(grp, matCanteraPlaza, "zoo_plaza_plinth");
    const poolTact = createPrimPool(grp, matAmberGlow, "zoo_ada_tactile");

    // Strict Y = 0.0000..0.0140 m ground anchor across 54.0 x 44.0 m
    poolBase.get(64).addBox(0, 0.007, 0, 54.0, 0.014, 44.0, colRoadDark, { groundY: 0.0 });

    // Raised 0.160m Outer Arrival Sidewalk & Stepped 0.36m Central Ticket Esplanade + Gentle Flanking ADA Ramps!
    addParametricPatch(
      poolBase,
      108,
      88,
      (u, v) => {
        const x = -26.2 + u * 52.4;
        const z = 21.2 - v * 42.4;
        // Outer corner ADA wheelchair ramps down to Y = 0.016 m
        if (Math.abs(x) > 23.8 && Math.abs(z) > 18.8) {
          const tx = clamp((26.2 - Math.abs(x)) / 2.4, 0, 1);
          const tz = clamp((21.2 - Math.abs(z)) / 2.4, 0, 1);
          return [x, 0.016 + 0.144 * Math.min(1, (tx + tz) * 0.65), z];
        }
        // Central elevated gatehouse & Barranca overlook esplanade (Z in [-20.2, +11.5])
        if (z < 11.5 && z > -20.5 && Math.abs(x) < 23.5) {
          const rampZ = z > 9.0 ? clamp((11.5 - z) / 2.5, 0, 1) : 1.0;
          return [x, 0.160 + 0.200 * rampZ, z];
        }
        return [x, 0.160, z];
      },
      (u, v, p) => {
        const rMed = Math.hypot(p[0], p[2] - 14.5);
        if (Math.abs(rMed - 3.6) < 0.38 || Math.abs(rMed - 1.8) < 0.28) return colTerra;
        if (p[1] > 0.34) return (Math.floor(u * 54) + Math.floor(v * 44)) % 2 === 0 ? colSandCantera : colIvory;
        return (Math.floor(u * 27) + Math.floor(v * 22)) % 2 === 0 ? colSandCantera : shadeColor(colSandCantera, 0.90);
      },
      { groundY: 0.0, uvScaleU: 27, uvScaleV: 22 }
    );

    // 0.16m Beveled Perimeter Curbs + Ceremonial Broad Plaza Steps at Z = +9.2..+11.5
    const mbPl = poolBase.get(3000);
    mbPl.addBox(0, 0.085, 21.15, 52.4, 0.16, 0.22, colIvory, { groundY: 0.0 });
    mbPl.addBox(0, 0.085, -21.15, 52.4, 0.16, 0.22, colIvory, { groundY: 0.0 });
    mbPl.addBox(-26.15, 0.085, 0, 0.22, 0.16, 42.4, colIvory, { groundY: 0.0 });
    mbPl.addBox(26.15, 0.085, 0, 0.22, 0.16, 42.4, colIvory, { groundY: 0.0 });

    const mbTc = poolTact.get(4000);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 25.0;
        const cz = sz * 20.0;
        mbTc.addBox(cx, 0.095, cz, 1.4, 0.02, 1.4, colAmber, { groundY: 0.0, aoStrength: 0.05 });
        for (let ix = -1; ix <= 1; ix++) {
          for (let iz = -1; iz <= 1; iz++) {
            mbTc.addCylinder(cx + ix * 0.35, 0.106, cz + iz * 0.35, 0.04, 0.026, 0.018, 8, colOrange, { groundY: 0.08, capBottom: false });
          }
        }
      }
    }

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume (Twin Ticket-Pavilion Gatehouse Wings + Barranca Overlook Amphitheater Wings!)
  //    Central 3-Portal Gateway Zone (X in [-10.2, +10.2]) left WIDE OPEN for walkable entry!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolWall = createPrimPool(grp, matTerracottaStucco, "zoo_gatehouse_wings");

    // West (-X in [-21.5, -9.8]) & East (+X in [+9.8, +21.5]) Sculpted Curved Gatehouse Ticket Pavilions (Z in [-4.5, +5.5], H = 6.8m)
    for (const sx of [-1, 1]) {
      const x0 = sx < 0 ? -21.5 : 9.8;
      const w = 11.7;
      for (const sz of [1, -1]) {
        addParametricPatch(
          poolWall,
          30,
          18,
          (u, v) => {
            const x = sz > 0 ? x0 + u * w : x0 + w - u * w;
            const y = 0.36 + v * 6.40;
            const batter = (1 - v) * 0.35; // Pre-Hispanic / canyon battered sloped wall!
            const flute = 0.04 * Math.sin(u * w * Math.PI * 2.0);
            return [x, y, sz * (4.8 + batter) + sz * Math.max(0, flute)];
          },
          (u, v) => (v < 0.18 ? colBarrancaRed : (sx < 0 ? colTerra : shadeColor(colTerra, 1.06))),
          { groundY: 0.36, uvScaleU: 6, uvScaleV: 3.2 }
        );
      }
      const mbW = poolWall.get(800);
      mbW.addBox(x0 + w * 0.5, 3.56, 0.0, w - 0.1, 6.38, 9.6, colTerra, { groundY: 0.36 });

      // Curved Rear Barranca Visitor Gallery & Safari Gift-Pavilion Wing extending along X = ±19.0, Z = -14.5..-4.5
      mbW.addBox(sx * 18.8, 2.86, -10.5, 5.2, 5.00, 11.5, colSandCantera, { groundY: 0.36 });
    }

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Sculpted_Facade_Or_Colonade (Organic Barranca Basalt Canyon Rockwork Outcrops + Triple Open Safari Entry Arches!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolRock = createPrimPool(grp, matBarrancaRock, "huentitan_canyon_rockwork");
    const poolArch = createPrimPool(grp, matCanteraPlaza, "zoo_triple_entry_arches");

    // Sculpted Stratified Huentitan Basalt Canyon Rock Formations flanking the Gatehouse (X = ±11.2 & ±22.4)!
    const rockClusters = [
      { cx: -11.0, cz: 5.2, rx: 2.6, ry: 5.6, rz: 2.4, seed: 1.1 },
      { cx: 11.0, cz: 5.2, rx: 2.6, ry: 5.6, rz: 2.4, seed: 2.3 },
      { cx: -22.2, cz: 3.8, rx: 3.2, ry: 6.4, rz: 3.4, seed: 3.7 },
      { cx: 22.2, cz: 3.8, rx: 3.2, ry: 6.4, rz: 3.4, seed: 4.9 },
      { cx: -14.5, cz: -16.5, rx: 3.6, ry: 4.8, rz: 3.0, seed: 5.5 },
      { cx: 14.5, cz: -16.5, rx: 3.6, ry: 4.8, rz: 3.0, seed: 6.8 },
    ];
    for (const rc of rockClusters) {
      addParametricPatch(
        poolRock,
        28,
        18,
        (u, v) => {
          const a = u * TAU;
          const hT = v;
          const strata = 1.0 + 0.14 * Math.sin(v * Math.PI * 7 + rc.seed) + 0.12 * Math.cos(a * 5 + rc.seed * 2);
          const taper = Math.sin(Math.max(0.08, (1.0 - hT * 0.88)) * Math.PI * 0.5);
          const x = rc.cx + rc.rx * taper * strata * Math.cos(a);
          const z = rc.cz + rc.rz * taper * strata * Math.sin(a);
          const y = 0.36 + hT * rc.ry;
          return [x, y, z];
        },
        (u, v) => (Math.floor(v * 9) % 2 === 0 ? colRockWood : colBarrancaRed),
        { groundY: 0.36, flip: true, uvScaleU: 5, uvScaleV: 3 }
      );
    }

    // Monumental Triple Walkable Stone & Timber Entry Portal Colonnade spanning X in [-9.8, +9.8] at Z = +2.2 & Z = -2.2!
    //   Central Grand Arch at X = 0.0 (5.6m wide x 6.4m tall, 100% OPEN!), Flanking Arches at X = ±6.4 (3.6m wide, 100% OPEN!)
    const mbAr = poolArch.get(14000);
    const pierXs = [-9.4, -4.2, 4.2, 9.4];
    for (const sz of [2.2, -2.2]) {
      for (const px of pierXs) {
        mbAr.addCylinder(px, 0.36, sz, 0.52, 0.44, 6.60, 20, colSandCantera, {
          flutes: 12,
          fluteDepth: 0.08,
          rings: 4,
          groundY: 0.36,
        });
      }
      mbAr.addArch(0.0, 4.20, sz, 7.60, 3.60, 0.75, 0.68, 22, colTerra, {
        spandrel: true,
        keystone: true,
        groundY: 4.0,
      });
      for (const side of [-1, 1]) {
        mbAr.addArch(side * 6.8, 3.80, sz, 4.40, 2.90, 0.62, 0.58, 16, colSandCantera, {
          spandrel: true,
          keystone: true,
          groundY: 3.6,
        });
      }
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Recessed_Glazing_And_Frames (6 Ticket-Booth Taquillas, Flanking Turnstiles & Barranca Overlook Balustrade!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolGlass = createPrimPool(grp, matWarmGlass, "zoo_taquilla_mirador_glass");
    const poolFrame = createPrimPool(grp, matSkyZooSteel, "zoo_turnstiles_frames");
    const poolSill = createPrimPool(grp, matCanteraPlaza, "zoo_taquilla_counters");

    const mbGl = poolGlass.get(3000);
    const mbFr = poolFrame.get(8000);
    const mbSl = poolSill.get(3000);

    // 6 Recessed Ticket Booth Windows ("Taquillas") on +Z Gatehouse Wings (X = -19, -15.6, -12.4 and +12.4, +15.6, +19)
    for (const tx of [-19.0, -15.7, -12.4, 12.4, 15.7, 19.0]) {
      mbGl.addBox(tx, 2.25, 5.06, 2.10, 1.95, 0.08, colAmber, { groundY: 1.2 });
      mbSl.addBox(tx, 1.22, 5.26, 2.40, 0.16, 0.48, colSandCantera, { groundY: 1.0 });
      mbFr.addArch(tx, 1.30, 5.14, 2.30, 2.15, 0.16, 0.18, 12, colRockWood, { spandrel: false, keystone: true, groundY: 1.2 });
      for (let b = -2; b <= 2; b++) {
        mbFr.addCylinder(tx + b * 0.38, 1.30, 5.16, 0.015, 0.015, 1.85, 6, colRockWood, { groundY: 1.2 });
      }
    }

    // Stainless Entry Turnstiles inside the Left & Right Flanking Arches ONLY (central 7.2m archway stays 100% unobstructed!)
    for (const side of [-1, 1]) {
      for (const ox of [-1.1, 1.1]) {
        const kx = side * 6.8 + ox;
        mbFr.addBox(kx, 0.88, 0.0, 0.24, 1.04, 1.15, colSandCantera, { groundY: 0.36 });
        mbFr.addTube([[kx, 1.18, -0.35], [kx + 0.48, 1.02, 0.0]], 0.022, 6, colIvory, { groundY: 0.9 });
      }
    }

    // Panoramic Barranca de Huentitan Canyon-Rim Glass & Steel Viewing Balustrade along Z = -19.8!
    mbFr.addTube([[-22.0, 1.44, -19.8], [22.0, 1.44, -19.8]], 0.042, 8, colRockWood, { groundY: 0.36 });
    mbGl.addBox(0.0, 0.90, -19.8, 43.6, 0.88, 0.05, colAmber, { groundY: 0.36 });
    for (let x = -21.0; x <= 21.0; x += 3.0) {
      mbFr.addCylinder(x, 0.36, -19.8, 0.036, 0.036, 1.10, 8, colRockWood, { groundY: 0.36 });
    }

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Cornice_And_Parapet_Trim (Stepped Pre-Hispanic Canyon Friezes, Carved Cornices & Exposed Parota Viga Rafters)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolTrim = createPrimPool(grp, matCanteraPlaza, "zoo_stepped_cornices");
    const poolVigas = createPrimPool(grp, matTimberThatch, "zoo_parota_vigas");

    const mbTr = poolTrim.get(6000);
    const mbVg = poolVigas.get(6000);

    for (const sx of [-1, 1]) {
      const cx = sx * 15.65;
      mbTr.addCorniceProfile(cx, 6.55, 0.0, 0, 0.48, null, colSandCantera, {
        wrapRect: [11.8, 9.8],
        height: 0.46,
        groundY: 6.4,
      });
      // Stepped Fretwork ("Grecas") Relief Blocks along upper parapet
      for (let g = -4; g <= 4; g++) {
        mbTr.addBox(cx + g * 1.15, 7.22, 4.92, 0.72, 0.44, 0.28, g % 2 === 0 ? colSandCantera : colBarrancaRed, { groundY: 7.0 });
      }
      // Projecting Parota Timber Vigas (Rafter Tails)
      for (let v = -5; v <= 5; v++) {
        mbVg.addCylinder(cx + v * 1.02, 6.32, 5.15, 0.08, 0.08, 0.75, 8, colRockWood, { groundY: 6.2 });
      }
    }

    // Central Gateway Entablature Beam & Stepped Crest Parapet (Y = 7.4..8.4 m)
    mbTr.addBox(0.0, 7.75, 0.0, 19.6, 0.65, 5.4, colSandCantera, { groundY: 7.4 });

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Roof_Cupola_Or_Azotea_Detail (Sweeping Safari Palapa Canopy, Mirador Cupola & 17.9m SkyZoo Aerial Gondola Tower!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolPalapa = createPrimPool(grp, matTimberThatch, "zoo_safari_palapa_canopy");
    const poolTower = createPrimPool(grp, matSkyZooSteel, "skyzoo_aerial_tram_pylon");
    const poolGlow = createPrimPool(grp, matAmberGlow, "zoo_crown_sign_beacon");

    // Sweeping Doubly-Curved Parabolic Safari Palapa-Timber Canopy over the Triple-Arch Entrance (Y = 8.1..11.8 m)!
    addParametricPatch(
      poolPalapa,
      56,
      36,
      (u, v) => {
        const x = -13.5 + u * 27.0;
        const z = 7.6 - v * 15.2;
        const archX = 2.65 * Math.sin(u * Math.PI);
        const archZ = 0.95 * Math.sin(v * Math.PI);
        const reedRib = 0.05 * Math.abs(Math.sin(u * Math.PI * 28));
        return [x, 8.15 + archX + archZ + reedRib, z];
      },
      (u) => (Math.floor(u * 28) % 2 === 0 ? colRockWood : shadeColor(colSandCantera, 0.76)),
      { groundY: 8.0, uvScaleU: 13.5, uvScaleV: 7.6 }
    );

    // West Wing Octagonal Mirador Safari Cupola Dome (X = -15.65, Z = 0.0, Y = 6.8..10.6 m)
    const mbPl = poolPalapa.get(4000);
    mbPl.addCylinder(-15.65, 6.80, 0.0, 2.35, 2.25, 1.65, 8, colTerra, { groundY: 6.8 });
    mbPl.addLathe(-15.65, 8.45, 0.0, [[2.65, 0], [1.65, 1.15], [0.35, 1.95], [0.0, 2.15]], 16, colRockWood, { groundY: 8.4 });

    // ICONIC ZOOLOGICO GUADALAJARA "SKYZOO" AERIAL GONDOLA TRAM PYLON TOWER & SUSPENDED CABIN (X = +15.65, Z = -10.5, Top Y = 17.92 m)!
    const tx = 15.65;
    const tz = -10.5;
    const mbTw = poolTower.get(10000);
    mbTw.addCylinder(tx, 5.30, tz, 0.68, 0.42, 12.10, 18, colBarrancaRed, { groundY: 5.3 });
    // Horizontal cross-arm & twin rotating cable bullwheels at Y = 17.45 m
    mbTw.addBox(tx, 17.35, tz, 4.40, 0.36, 0.48, colRockWood, { groundY: 17.0 });
    for (const wxOff of [-1.85, 1.85]) {
      mbTw.addRing(tx + wxOff, 17.52, tz, 0.72, 0.92, 0.14, 24, colTerra, { groundY: 17.2 });
      // Aerial SkyZoo cable spanning across the canyon plaza (Z = -21.5..+2.0)
      mbTw.addTube([[tx + wxOff, 17.58, -21.5], [tx + wxOff, 17.60, tz], [tx + wxOff, 16.40, 2.5]], 0.024, 6, colRockWood, {
        groundY: 16.0,
      });
    }
    // Suspended Open-Air SkyZoo Safari Gondola Cabin hanging at (tx - 1.85, Y = 13.8..15.6, Z = -4.5)!
    mbTw.addTube([[tx - 1.85, 16.95, -4.5], [tx - 1.85, 15.45, -4.5]], 0.035, 7, colRockWood, { groundY: 15.0 });
    mbTw.addBox(tx - 1.85, 14.55, -4.5, 1.65, 1.55, 1.85, colAmber, { groundY: 13.8 });
    poolGlow.get(512).addSphere(tx, 17.80, tz, 0.12, 0.12, 0.12, 8, 10, colOrange, { groundY: 17.6, aoStrength: 0.01 });

    // Glowing "ZOOLOGICO GUADALAJARA" Archway Crown Marquee at (0.0, 11.1, 6.2)
    mbTw.addBox(0.0, 10.65, 6.2, 8.80, 0.92, 0.24, colRockWood, { groundY: 10.2 });
    poolGlow.get(512).addBox(0.0, 10.65, 6.34, 8.30, 0.62, 0.06, colAmber, { groundY: 10.2, aoStrength: 0.02 });

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Plaza_Bollards_Trees_Lamps (14 Lush Tropical Huentitan Canopy Trees, Agave Planters, Totem Bollards & Safari Torches!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolFlora = createPrimPool(grp, matBotanical, "zoo_tropical_trees_agaves");
    const poolStone = createPrimPool(grp, matCanteraPlaza, "zoo_planters_benches_bollards");
    const poolGlow = createPrimPool(grp, matAmberGlow, "zoo_safari_lanterns");

    const trees = [
      [-22.5, 15.5, 0.16, colPrimavera, 9.2], [-13.5, 15.5, 0.16, colJungleJade, 8.8],
      [13.5, 15.5, 0.16, colFoliageLight, 8.8], [22.5, 15.5, 0.16, colPrimavera, 9.2],
      [-23.5, -6.5, 0.16, colJungleJade, 9.4], [23.5, -6.5, 0.16, colJungleJade, 9.4],
      [-21.5, -17.5, 0.36, colPrimavera, 8.6], [-10.0, -17.5, 0.36, colFoliageLight, 8.4],
      [10.0, -17.5, 0.36, colFoliageLight, 8.4], [21.5, -17.5, 0.36, colPrimavera, 8.6],
      [-7.5, -9.5, 0.36, colJungleJade, 7.6], [7.5, -9.5, 0.36, colJungleJade, 7.6],
    ];

    const mbSt = poolStone.get(10000);
    const mbFl = poolFlora.get(38000);
    const mbGl = poolGlow.get(6000);

    for (let i = 0; i < trees.length; i++) {
      const [tx, tz, ty, tCol, th] = trees[i];
      mbSt.addRing(tx, ty, tz, 0.78, 1.15, 0.32, 18, colSandCantera, { groundY: ty });
      mbFl.addTreeCluster(tx, ty + 0.04, tz, 2, 0.90, th, colRockWood, tCol, {
        seed: 1320 + i * 43,
        trunkSegs: 8,
        canopyLatSegs: 9,
        canopyLonSegs: 11,
        groundY: ty,
      });
    }

    // 10 Carved Stone Safari Totem Bollards & 8 Warm Amber Safari Torch Lamps across the Forecourt & Overlook
    for (const bx of [-16.0, -12.0, -8.0, 8.0, 12.0, 16.0]) {
      mbSt.addLathe(bx, 0.16, 19.6, [[0.18, 0], [0.18, 0.18], [0.13, 0.72], [0.17, 0.84], [0.0, 0.96]], 14, colTerra, {
        groundY: 0.16,
      });
    }
    const lampCoords = [
      [-9.2, 0.36, 8.6], [9.2, 0.36, 8.6], [-18.0, 0.16, 13.5], [18.0, 0.16, 13.5],
      [-6.5, 0.36, -15.5], [6.5, 0.36, -15.5], [-16.5, 0.36, -15.5], [16.5, 0.36, -15.5],
    ];
    for (const [lx, ly, lz] of lampCoords) {
      mbSt.addCylinder(lx, ly, lz, 0.11, 0.08, 4.10, 12, colRockWood, { groundY: ly });
      mbGl.addLathe(lx, ly + 4.08, lz, [[0.08, 0], [0.24, 0.20], [0.26, 0.42], [0.10, 0.56], [0.0, 0.60]], 14, colAmber, {
        groundY: ly + 4.0,
        aoStrength: 0.02,
      });
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // Wave-8 entry.requiredParts starts with `${id}_Root`!
  const rootName = entry.requiredParts[0];
  const childPartNames = entry.requiredParts.slice(1);
  const orderedChildren = childPartNames.map((partName) => {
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
    yawDeg: entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL132();
